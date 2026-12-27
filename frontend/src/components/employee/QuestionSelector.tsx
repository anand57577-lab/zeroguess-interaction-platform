import { useState } from 'react';
import { CheckCircle2, Clock, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { QuestionData } from '../../types';
import { Button } from '../ui/Button';

interface QuestionSelectorProps {
  questions: QuestionData[];
  readOnly: boolean;
  sending: boolean;
  onSend: (
    questionIds: string[],
    customQuestions: Array<{ question: string; relatedItemId: string }>
  ) => Promise<void>;
}

export function QuestionSelector({
  questions,
  readOnly,
  sending,
  onSend,
}: QuestionSelectorProps) {
  const unsent = questions.filter((q) => !q.askedBy);
  const sent = questions.filter((q) => Boolean(q.askedBy));

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customDraft, setCustomDraft] = useState('');
  const [customList, setCustomList] = useState<
    Array<{ question: string; relatedItemId: string }>
  >([]);

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function addCustom() {
    const trimmed = customDraft.trim();
    if (trimmed.length < 5) return;
    setCustomList((prev) => [...prev, { question: trimmed, relatedItemId: 'general' }]);
    setCustomDraft('');
  }

  function removeCustom(index: number) {
    setCustomList((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSend() {
    if (selectedIds.length === 0 && customList.length === 0) return;
    await onSend(selectedIds, customList);
    setSelectedIds([]);
    setCustomList([]);
  }

  const totalSelected = selectedIds.length + customList.length;

  return (
    <section className="rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#F8FAFC]">
            Clarification Questions
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Select suggested clarification questions or write your own, then send them to the
            client.
          </p>
        </div>

        {!readOnly && totalSelected > 0 && (
          <Button
            variant="primary"
            size="sm"
            loading={sending}
            onClick={handleSend}
          >
            {!sending && <Send className="h-3.5 w-3.5" />}
            {sending ? 'Sending...' : `Send ${totalSelected} to Client`}
          </Button>
        )}
      </div>

      {/* Suggested (Unsent) */}
      {!readOnly && (
        <div className="mt-5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#22D3EE]">
            <Sparkles className="h-3.5 w-3.5" />
            Suggested Drafts ({unsent.length})
          </div>
          {unsent.length === 0 ? (
            <p className="mt-2.5 text-xs text-[#64748B] italic">
              All suggested clarification questions have already been sent.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {unsent.map((q) => {
                const checked = selectedIds.includes(q.id);
                return (
                  <label
                    key={q.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm cursor-pointer transition ${
                      checked
                        ? 'border-[#8B5CF6]/55 bg-[#8B5CF6]/10'
                        : 'border-white/[0.08] bg-[#0D1220] hover:border-white/20'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(q.id)}
                      className="mt-1 h-4 w-4 rounded border-white/20 bg-[#111827] accent-[#8B5CF6]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#F8FAFC] leading-snug">
                        {q.question}
                      </p>
                      <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                        Resolves:
                        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]">
                          {q.relatedItemId}
                        </code>
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          {/* Custom questions */}
          <div className="mt-5">
            <label
              htmlFor="custom-question-input"
              className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]"
            >
              Add Custom Question
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="custom-question-input"
                type="text"
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addCustom();
                  }
                }}
                placeholder="e.g., Do you already own a domain name and brand guidelines?"
                className="flex-1 h-10 rounded-xl border border-white/10 bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
              />
              <Button variant="secondary" size="md" onClick={addCustom}>
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
            {customList.length > 0 && (
              <ul className="mt-3 space-y-2">
                {customList.map((cq, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3.5 py-2 text-xs text-[#E2E8F0]"
                  >
                    <span>{cq.question}</span>
                    <button
                      type="button"
                      onClick={() => removeCustom(idx)}
                      aria-label="Remove custom question"
                      className="rounded p-1 text-[#94A3B8] hover:text-red-400 hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Sent & Answered */}
      {sent.length > 0 && (
        <div className="mt-6 border-t border-white/[0.08] pt-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
            Sent to Client ({sent.length})
          </div>
          <div className="mt-3 space-y-2.5">
            {sent.map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-white/[0.08] bg-[#0D1220] p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-[#F8FAFC] text-[13px]">{q.question}</p>
                  {q.status === 'ANSWERED' ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Answered
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                      <Clock className="h-3 w-3" /> Pending
                    </span>
                  )}
                </div>
                {q.response && (
                  <p className="mt-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] p-3 text-xs leading-relaxed text-[#E2E8F0]">
                    {q.response.answerText}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
