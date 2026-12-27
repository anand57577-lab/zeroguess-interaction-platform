import { useEffect, useState } from 'react';
import { AlertTriangle, FileText, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { StructuredBrief } from '../../types';
import { Button } from '../ui/Button';

interface StructuredBriefPanelProps {
  briefId: string;
  initialBrief: StructuredBrief | null | undefined;
  readOnly: boolean;
  onUpdated: (brief: StructuredBrief) => void;
}

type ListField =
  | 'objectives'
  | 'confirmedFeatures'
  | 'deliverables'
  | 'agreedDeadlines'
  | 'constraints'
  | 'dependencies'
  | 'acceptanceCriteria';

const LIST_SECTIONS: Array<{ key: ListField; label: string; placeholder: string }> = [
  { key: 'objectives', label: 'Objectives', placeholder: 'Add an objective...' },
  {
    key: 'confirmedFeatures',
    label: 'Confirmed Features',
    placeholder: 'Add a confirmed feature...',
  },
  { key: 'deliverables', label: 'Deliverables', placeholder: 'Add a deliverable...' },
  {
    key: 'agreedDeadlines',
    label: 'Agreed Deadlines',
    placeholder: 'Add an agreed deadline...',
  },
  { key: 'constraints', label: 'Constraints', placeholder: 'Add a constraint...' },
  { key: 'dependencies', label: 'Dependencies', placeholder: 'Add a dependency...' },
  {
    key: 'acceptanceCriteria',
    label: 'Acceptance Criteria',
    placeholder: 'Add an acceptance criterion...',
  },
];

export function StructuredBriefPanel({
  briefId,
  initialBrief,
  readOnly,
  onUpdated,
}: StructuredBriefPanelProps) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<StructuredBrief | null>(initialBrief ?? null);
  const [dirty, setDirty] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newItems, setNewItems] = useState<Record<string, string>>({});

  useEffect(() => {
    setDraft(initialBrief ?? null);
    setDirty(false);
  }, [briefId, initialBrief]);

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await apiFetch<{ structuredBrief: StructuredBrief }>(
        `/api/briefs/${briefId}/structured/generate`,
        { method: 'POST' }
      );
      setDraft(res.structuredBrief);
      setDirty(false);
      onUpdated(res.structuredBrief);
      showToast('Structured project brief generated.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'structured'), 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ structuredBrief: StructuredBrief }>(
        `/api/briefs/${briefId}/structured`,
        {
          method: 'PUT',
          body: JSON.stringify({ structuredBrief: draft }),
        }
      );
      setDraft(res.structuredBrief);
      setDirty(false);
      onUpdated(res.structuredBrief);
      showToast('Structured brief saved.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSaving(false);
    }
  }

  function addListItem(field: ListField) {
    if (!draft) return;
    const text = (newItems[field] || '').trim();
    if (!text) return;
    setDraft({ ...draft, [field]: [...draft[field], text] });
    setNewItems((prev) => ({ ...prev, [field]: '' }));
    setDirty(true);
  }

  function removeListItem(field: ListField, idx: number) {
    if (!draft) return;
    setDraft({ ...draft, [field]: draft[field].filter((_, i) => i !== idx) });
    setDirty(true);
  }

  return (
    <section
      aria-labelledby="structured-brief-heading"
      className="rounded-2xl border border-white/10 bg-[#F4F6FA] p-4 sm:p-6 lg:p-8 text-[#1E293B]"
    >
      <div className="mx-auto max-w-5xl rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-8 shadow-sm">
        {/* Document Toolbar */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8B5CF6]/10 text-[#8B5CF6]">
                <FileText className="h-4 w-4" />
              </span>
              <h2
                id="structured-brief-heading"
                className="font-display text-lg font-bold text-[#1E293B]"
              >
                Structured Project Brief
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-[#64748B] max-w-2xl">
              Executive specification built from verified requirements and client answers.
              Unresolved decisions stay explicitly marked rather than assumed.
            </p>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              {draft && (
                <Button
                  tone="light"
                  variant="secondary"
                  size="sm"
                  disabled={!dirty}
                  loading={saving}
                  onClick={handleSave}
                >
                  {!saving && <Save className="h-3.5 w-3.5" />}
                  {saving ? 'Saving...' : dirty ? 'Save Brief' : 'Saved'}
                </Button>
              )}
              <Button
                tone="light"
                variant="primary"
                size="sm"
                loading={generating}
                onClick={handleGenerate}
              >
                {!generating && <Sparkles className="h-3.5 w-3.5" />}
                {generating
                  ? 'Generating...'
                  : draft
                  ? 'Regenerate Brief'
                  : 'Generate with AI'}
              </Button>
            </div>
          )}
        </div>

        {/* Generating Skeleton */}
        {generating && (
          <div className="mt-6 rounded-xl border border-violet-200 bg-violet-50/70 p-5">
            <div className="flex items-center gap-3 text-sm font-semibold text-[#1E293B]">
              <progress
                aria-label="Generating structured brief"
                className="zg-spinner shrink-0"
                style={{ width: '18px', height: '18px' }}
              />
              <span>Synthesizing structured specification document...</span>
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-16 rounded-lg zg-skeleton-shimmer-light" />
              <div className="h-16 rounded-lg zg-skeleton-shimmer-light" />
            </div>
          </div>
        )}

        {/* Empty State */}
        {!draft && !generating ? (
          <div className="mt-6 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F4F6FA] p-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-[#64748B]" />
            <h3 className="mt-3 font-display text-sm font-bold text-[#1E293B]">
              No structured project brief yet
            </h3>
            <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
              Generate a clean, editable business specification from confirmed facts and client
              clarifications.
            </p>
            {!readOnly && (
              <div className="mt-4">
                <Button variant="primary" size="sm" onClick={handleGenerate}>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate with AI
                </Button>
              </div>
            )}
          </div>
        ) : (
          draft &&
          !generating && (
            <div className="mt-6 space-y-7">
              {/* Project Overview */}
              <div>
                <label
                  htmlFor="structured-overview"
                  className="block text-[11px] font-bold uppercase tracking-[0.1em] text-[#475569]"
                >
                  Project Overview
                </label>
                <textarea
                  id="structured-overview"
                  rows={4}
                  disabled={readOnly}
                  value={draft.overview}
                  onChange={(e) => {
                    setDraft({ ...draft, overview: e.target.value });
                    setDirty(true);
                  }}
                  className="mt-2 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm leading-relaxed text-[#1E293B] disabled:bg-[#F4F6FA] disabled:text-[#475569] focus:border-[#8B5CF6] focus:outline-none transition"
                />
              </div>

              {/* Structured Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {LIST_SECTIONS.map(({ key, label, placeholder }) => (
                  <div
                    key={key}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F4F6FA]/70 p-4 flex flex-col"
                  >
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#334155]">
                        {label}
                      </span>
                      <span className="rounded-full bg-white border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-semibold text-[#475569] tabular-nums">
                        {draft[key].length}
                      </span>
                    </div>

                    <ul className="mt-3 space-y-2 flex-1">
                      {draft[key].length === 0 ? (
                        <li className="text-xs italic text-[#64748B]">None specified yet.</li>
                      ) : (
                        draft[key].map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start justify-between gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#1E293B]"
                          >
                            <span className="flex-1 leading-snug">{item}</span>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => removeListItem(key, idx)}
                                aria-label={`Remove item from ${label}`}
                                className="rounded p-0.5 text-[#64748B] hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </li>
                        ))
                      )}
                    </ul>

                    {!readOnly && (
                      <div className="mt-3 flex gap-1.5 pt-2 border-t border-[#E2E8F0]/70">
                        <input
                          type="text"
                          value={newItems[key] || ''}
                          onChange={(e) =>
                            setNewItems((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              addListItem(key);
                            }
                          }}
                          placeholder={placeholder}
                          aria-label={placeholder}
                          className="flex-1 h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#1E293B] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addListItem(key)}
                          aria-label={`Add to ${label}`}
                          className="inline-flex h-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#1E293B] hover:bg-slate-100 transition cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Unresolved Items */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-amber-800">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Unresolved Items ({draft.unresolvedItems.length})
                </div>
                {draft.unresolvedItems.length === 0 ? (
                  <p className="mt-2 text-xs text-amber-800/80">
                    No unresolved items flagged in this brief.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {draft.unresolvedItems.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-lg border border-amber-200 bg-white p-3 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              u.status === 'MISSING'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {u.status}
                          </span>
                          <span className="font-semibold text-[#1E293B]">{u.topic}</span>
                        </div>
                        <p className="mt-1.5 text-[#475569] leading-snug">{u.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}
