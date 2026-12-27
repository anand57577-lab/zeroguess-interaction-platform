import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  MessageSquare,
  RefreshCw,
  Send,
  UserCheck,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getFriendlyErrorMessage } from '../lib/errors';
import { ProjectMessage } from '../types';
import { Button } from './ui/Button';
import { ErrorState } from './ui/States';

interface ProjectCommunicationProps {
  id?: string;
  requestId: string;
  perspective: 'client' | 'employee';
  counterpartName?: string;
  onUnreadChange?: (unreadCount: number) => void;
}

const EMPLOYEE_QUICK_UPDATES = [
  {
    label: 'Review Started',
    text: 'We have started reviewing your project requirements and source details. I will follow up shortly if any clarification is needed.',
  },
  {
    label: 'Clarification Needed',
    text: 'I have sent clarification questions regarding a few open scope items. Please review and respond when you have a moment so we can finalize the brief.',
  },
  {
    label: 'Brief Ready',
    text: 'Your structured project brief has been prepared and is ready for final approval. Let me know if you have any final notes.',
  },
];

export function ProjectCommunication({
  id,
  requestId,
  perspective,
  counterpartName,
  onUnreadChange,
}: ProjectCommunicationProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<ProjectMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const markingRef = useRef<Set<string>>(new Set());

  const markUnreadReceived = useCallback(
    async (loaded: ProjectMessage[]) => {
      if (!user) return;
      const unreadReceived = loaded.filter(
        (m) => m.senderId !== user.id && !m.isRead && !markingRef.current.has(m.id)
      );
      if (unreadReceived.length === 0) return;

      for (const m of unreadReceived) {
        markingRef.current.add(m.id);
      }

      try {
        const updatedList = await Promise.all(
          unreadReceived.map((m) =>
            apiFetch<{ message: ProjectMessage }>(`/api/messages/${m.id}/read`, {
              method: 'PATCH',
            }).then((r) => r.message)
          )
        );
        const byId = new Map(updatedList.map((m) => [m.id, m]));
        setMessages((prev) => prev.map((m) => byId.get(m.id) ?? m));
        setUnreadCount(0);
        onUnreadChange?.(0);
      } catch {
        // Non-blocking; next load will retry
        for (const m of unreadReceived) {
          markingRef.current.delete(m.id);
        }
      }
    },
    [user, onUnreadChange]
  );

  const loadConversation = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch<{ messages: ProjectMessage[]; unreadCount: number }>(
          `/api/messages/${requestId}`
        );
        setMessages(res.messages);
        setUnreadCount(res.unreadCount);
        onUnreadChange?.(res.unreadCount);
        void markUnreadReceived(res.messages);
      } catch (err) {
        const msg = getFriendlyErrorMessage(err, 'load');
        setLoadError(msg);
        if (!silent) showToast(msg, 'error');
      } finally {
        setLoading(false);
      }
    },
    [requestId, markUnreadReceived, onUnreadChange, showToast]
  );

  useEffect(() => {
    markingRef.current.clear();
    loadConversation();

    // Poll periodically when tab is visible so client/employee messages arrive without manual refresh
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadConversation(true);
      }
    }, 8000);

    const handleFocus = () => {
      void loadConversation(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadConversation]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;

    setSending(true);
    try {
      const res = await apiFetch<{ message: ProjectMessage }>(
        `/api/messages/${requestId}`,
        {
          method: 'POST',
          body: JSON.stringify({ content }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      showToast('Message sent.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      id={id}
      aria-labelledby="project-communication-heading"
      className="no-print rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#22D3EE]/30 bg-[#22D3EE]/10 text-[#22D3EE]">
            <MessageSquare className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="project-communication-heading"
                className="font-display text-base font-bold text-[#F8FAFC]"
              >
                {perspective === 'employee'
                  ? 'Client Communication'
                  : 'Messages & Project Communication'}
              </h2>
              {unreadCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 px-2 py-0.5 text-[11px] font-semibold text-[#C4B5FD] tabular-nums">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {perspective === 'employee'
                ? `Direct project channel with ${counterpartName || 'the client'}. Messages are saved with your request.`
                : 'Direct project conversation with your assigned delivery team.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadConversation(true)}
          aria-label="Refresh conversation"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D1220] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-white/25 hover:text-[#F8FAFC] transition cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Conversation History */}
      <div
        ref={listRef}
        className="mt-4 rounded-xl border border-white/[0.08] bg-[#0D1220] p-4 max-h-96 overflow-y-auto space-y-3"
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-14 w-3/4 rounded-xl zg-skeleton-shimmer" />
            <div className="ml-auto h-14 w-2/3 rounded-xl zg-skeleton-shimmer" />
          </div>
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={() => loadConversation()} />
        ) : messages.length === 0 ? (
          <div className="py-8 text-center">
            <UserCheck className="mx-auto h-7 w-7 text-[#64748B]" />
            <p className="mt-2.5 text-sm font-medium text-[#CBD5E1]">
              No messages in this thread yet
            </p>
            <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
              {perspective === 'employee'
                ? 'Send a progress update or clarify project details with the client below.'
                : 'Send a message to your project manager to ask questions or share updates.'}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === user?.id;
            const senderIsEmployee =
              msg.sender.role === 'EMPLOYEE' || msg.sender.role === 'DEMO_EMPLOYEE';
            const roleTag = senderIsEmployee ? 'Project Manager' : 'Client';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl border px-4 py-3 text-sm ${
                    isOwn
                      ? 'border-[#8B5CF6]/35 bg-[#8B5CF6]/15 text-[#F8FAFC]'
                      : 'border-white/10 bg-[#111827] text-[#E2E8F0]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1.5">
                    <span className="font-semibold text-[#F8FAFC]">{msg.sender.name}</span>
                    <span
                      className={`rounded-full border px-2 py-0.2 text-[10px] font-semibold ${
                        senderIsEmployee
                          ? 'border-[#22D3EE]/30 bg-[#22D3EE]/10 text-[#67E8F9]'
                          : 'border-white/15 bg-white/[0.05] text-[#CBD5E1]'
                      }`}
                    >
                      {roleTag}
                    </span>
                    <span className="text-[#64748B] tabular-nums">
                      {new Date(msg.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap leading-relaxed text-[13px] text-[#F8FAFC]">
                    {msg.content}
                  </p>

                  {isOwn && (
                    <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-[#94A3B8]">
                      {msg.isRead ? (
                        <>
                          <CheckCheck className="h-3 w-3 text-[#22D3EE]" />
                          <span>
                            Read
                            {msg.readAt
                              ? ` · ${new Date(msg.readAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}`
                              : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3 text-[#64748B]" />
                          <span>Sent</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Employee Quick Progress Update Templates */}
      {perspective === 'employee' && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#64748B]">Quick updates:</span>
          {EMPLOYEE_QUICK_UPDATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => setDraft(tpl.text)}
              className="rounded-lg border border-white/10 bg-[#0D1220] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:border-[#8B5CF6]/45 hover:text-[#F8FAFC] transition cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      )}

      {/* Message Composer */}
      <form onSubmit={handleSend} className="mt-3 space-y-2.5">
        <label htmlFor={`msg-input-${requestId}`} className="visually-hidden">
          Write a message
        </label>
        <textarea
          id={`msg-input-${requestId}`}
          rows={3}
          maxLength={2000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void handleSend(e);
            }
          }}
          placeholder={
            perspective === 'employee'
              ? 'Send a progress update or reply to the client...'
              : 'Write a message to your project manager...'
          }
          className="block w-full rounded-xl border border-white/10 bg-[#0D1220] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[#64748B] tabular-nums">
            {draft.length} / 2000 · Press Ctrl+Enter to send
          </span>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={sending}
            disabled={!draft.trim()}
          >
            {!sending && <Send className="h-3.5 w-3.5" />}
            {sending ? 'Sending...' : 'Send Message'}
          </Button>
        </div>
      </form>
    </section>
  );
}
