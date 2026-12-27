import { ReactNode, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  BriefCategory,
  BriefContent,
  ConfirmedItem,
  MissingItem,
  UnclearItem,
} from '../../types';

const CATEGORIES: BriefCategory[] = [
  'pages/features',
  'design/UI',
  'payments',
  'integrations',
  'tech stack',
  'timeline',
  'budget',
  'content',
  'hosting/maintenance',
  'other',
];

type BucketKey = 'confirmed' | 'unclear' | 'missing';

interface BucketColumnsProps {
  content: BriefContent;
  readOnly: boolean;
  onChange: (updated: BriefContent) => void;
  onSelectQuote: (quote: string | null, tone: 'confirmed' | 'unclear' | null) => void;
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface HorizontalLaneProps {
  title: string;
  count: number;
  icon: ReactNode;
  accentBorder: string;
  headerText: string;
  badgeClass: string;
  addBtnClass: string;
  readOnly: boolean;
  onStartAdd: () => void;
  addForm: ReactNode;
  emptyText: string;
  hasItems: boolean;
  children: ReactNode;
}

function HorizontalLane({
  title,
  count,
  icon,
  accentBorder,
  headerText,
  badgeClass,
  addBtnClass,
  readOnly,
  onStartAdd,
  addForm,
  emptyText,
  hasItems,
  children,
}: HorizontalLaneProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByOffset(delta: number) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <section
      aria-label={title}
      className={`min-w-0 rounded-2xl border bg-[#111827] p-4 shadow-md ${accentBorder}`}
    >
      {/* Lane Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className={`font-display text-sm font-bold ${headerText}`}>{title}</h3>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badgeClass}`}
          >
            {count}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasItems && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => scrollByOffset(-340)}
                aria-label={`Scroll ${title} left`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#0D1220] text-[#94A3B8] hover:border-white/25 hover:text-[#F8FAFC] transition cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => scrollByOffset(340)}
                aria-label={`Scroll ${title} right`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#0D1220] text-[#94A3B8] hover:border-white/25 hover:text-[#F8FAFC] transition cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={onStartAdd}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${addBtnClass}`}
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          )}
        </div>
      </div>

      {addForm}

      {!hasItems ? (
        <div className="mt-3 rounded-xl border border-dashed border-white/10 bg-[#0D1220]/60 py-6 text-center text-xs text-[#64748B] italic">
          {emptyText}
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="mt-3 flex flex-row flex-nowrap items-stretch gap-3 overflow-x-auto pb-2 scroll-smooth snap-x snap-proximity"
        >
          {children}
        </div>
      )}
    </section>
  );
}

export function BucketColumns({
  content,
  readOnly,
  onChange,
  onSelectQuote,
}: BucketColumnsProps) {
  const [addingBucket, setAddingBucket] = useState<BucketKey | null>(null);
  const [newCategory, setNewCategory] = useState<BriefCategory>('pages/features');
  const [newText, setNewText] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [newQuote, setNewQuote] = useState('');

  const [editing, setEditing] = useState<{
    bucket: BucketKey;
    id: string;
    category: BriefCategory;
    text: string;
    detail: string;
    quote: string;
  } | null>(null);

  function startAdd(bucket: BucketKey) {
    setAddingBucket(bucket);
    setNewCategory('pages/features');
    setNewText('');
    setNewDetail('');
    setNewQuote('');
  }

  function confirmAdd() {
    if (!addingBucket || !newText.trim()) return;

    if (addingBucket === 'confirmed') {
      const item: ConfirmedItem = {
        id: makeId('conf'),
        category: newCategory,
        requirement: newText.trim(),
        sourceQuote: newQuote.trim() || 'Added by reviewer',
      };
      onChange({ ...content, confirmed: [...content.confirmed, item] });
    } else if (addingBucket === 'unclear') {
      const item: UnclearItem = {
        id: makeId('unc'),
        category: newCategory,
        requirement: newText.trim(),
        reason: newDetail.trim() || 'Needs clarification',
        sourceQuote: newQuote.trim() || 'Added by reviewer',
      };
      onChange({ ...content, unclear: [...content.unclear, item] });
    } else {
      const item: MissingItem = {
        id: makeId('miss'),
        category: newCategory,
        decisionNeeded: newText.trim(),
        whyItMatters: newDetail.trim() || 'Impacts scope or implementation',
      };
      onChange({ ...content, missing: [...content.missing, item] });
    }

    setAddingBucket(null);
  }

  function deleteItem(bucket: BucketKey, id: string) {
    onChange({
      ...content,
      [bucket]: content[bucket].filter((item) => item.id !== id),
    });
  }

  function moveItem(from: BucketKey, to: BucketKey, id: string) {
    if (from === to) return;
    const next: BriefContent = {
      ...content,
      confirmed: [...content.confirmed],
      unclear: [...content.unclear],
      missing: [...content.missing],
    };

    const sourceList = next[from];
    const idx = sourceList.findIndex((x) => x.id === id);
    if (idx === -1) return;
    const [raw] = sourceList.splice(idx, 1);

    const primaryText: string =
      'requirement' in raw ? raw.requirement : raw.decisionNeeded;
    const secondary: string =
      'reason' in raw
        ? String(raw.reason)
        : 'whyItMatters' in raw
        ? String(raw.whyItMatters)
        : 'Moved by reviewer';
    const quote: string =
      'sourceQuote' in raw ? String(raw.sourceQuote) : 'Confirmed by reviewer';

    if (to === 'confirmed') {
      next.confirmed.push({
        id: raw.id,
        category: raw.category,
        requirement: primaryText,
        sourceQuote: quote,
      });
    } else if (to === 'unclear') {
      next.unclear.push({
        id: raw.id,
        category: raw.category,
        requirement: primaryText,
        reason: secondary,
        sourceQuote: quote,
      });
    } else {
      next.missing.push({
        id: raw.id,
        category: raw.category,
        decisionNeeded: primaryText,
        whyItMatters: secondary,
      });
    }

    onChange(next);
  }

  function saveEdit() {
    if (!editing || !editing.text.trim()) return;

    if (editing.bucket === 'confirmed') {
      onChange({
        ...content,
        confirmed: content.confirmed.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                category: editing.category,
                requirement: editing.text.trim(),
                sourceQuote: editing.quote.trim() || item.sourceQuote,
              }
            : item
        ),
      });
    } else if (editing.bucket === 'unclear') {
      onChange({
        ...content,
        unclear: content.unclear.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                category: editing.category,
                requirement: editing.text.trim(),
                reason: editing.detail.trim() || item.reason,
                sourceQuote: editing.quote.trim() || item.sourceQuote,
              }
            : item
        ),
      });
    } else {
      onChange({
        ...content,
        missing: content.missing.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                category: editing.category,
                decisionNeeded: editing.text.trim(),
                whyItMatters: editing.detail.trim() || item.whyItMatters,
              }
            : item
        ),
      });
    }

    setEditing(null);
  }

  function renderAddForm(bucket: BucketKey) {
    if (addingBucket !== bucket) return null;
    return (
      <div className="mt-3 rounded-xl border border-white/15 bg-[#0D1220] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1">
            Category
          </label>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as BriefCategory)}
            aria-label="Requirement category"
            className="w-full h-9 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-xs text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1">
            {bucket === 'missing' ? 'Decision Needed' : 'Requirement'}
          </label>
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder={bucket === 'missing' ? 'Decision needed...' : 'Requirement...'}
            className="w-full h-9 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>

        {bucket !== 'confirmed' && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1">
              {bucket === 'unclear' ? 'Reason for Uncertainty' : 'Why It Matters'}
            </label>
            <input
              type="text"
              value={newDetail}
              onChange={(e) => setNewDetail(e.target.value)}
              placeholder={
                bucket === 'unclear' ? 'Why is it unclear?' : 'Why does it matter?'
              }
              className="w-full h-9 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
        )}

        {bucket !== 'missing' && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1">
              Source Quote
            </label>
            <input
              type="text"
              value={newQuote}
              onChange={(e) => setNewQuote(e.target.value)}
              placeholder="Verbatim client quote"
              className="w-full h-9 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
        )}

        <div className="flex justify-end gap-1.5 sm:col-span-2 lg:col-span-4">
          <button
            type="button"
            onClick={() => setAddingBucket(null)}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmAdd}
            className="rounded-lg bg-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
          >
            Add Item
          </button>
        </div>
      </div>
    );
  }

  function renderMoveButtons(from: BucketKey, id: string) {
    if (readOnly) return null;
    const targets: BucketKey[] = (['confirmed', 'unclear', 'missing'] as BucketKey[]).filter(
      (b) => b !== from
    );
    return (
      <div className="mt-auto pt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06]">
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#64748B]">
          <ArrowRightLeft className="h-3 w-3" />
          Move:
        </span>
        {targets.map((t) => (
          <button
            key={t}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              moveItem(from, t, id);
            }}
            className="rounded-md border border-white/10 bg-[#111827] px-2 py-0.5 text-[10px] font-semibold capitalize text-[#CBD5E1] hover:border-[#8B5CF6]/50 hover:text-[#F8FAFC] transition cursor-pointer"
          >
            {t}
          </button>
        ))}
      </div>
    );
  }

  const cardWidthClass = 'w-[280px] sm:w-[320px] shrink-0 snap-start flex flex-col justify-between';

  return (
    <div className="space-y-4 min-w-0">
      {/* Lane 1: Confirmed Requirements (Green/Teal) */}
      <HorizontalLane
        title="Confirmed Requirements"
        count={content.confirmed.length}
        icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
        accentBorder="border-emerald-500/25"
        headerText="text-emerald-300"
        badgeClass="bg-emerald-500/15 border-emerald-500/25 text-emerald-300"
        addBtnClass="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
        readOnly={readOnly}
        onStartAdd={() => startAdd('confirmed')}
        addForm={renderAddForm('confirmed')}
        hasItems={content.confirmed.length > 0}
        emptyText="No confirmed requirements recorded yet."
      >
        {content.confirmed.map((item) => {
          const isEditing = editing?.bucket === 'confirmed' && editing.id === item.id;
          return (
            <article
              key={item.id}
              onClick={() => onSelectQuote(item.sourceQuote, 'confirmed')}
              className={`${cardWidthClass} rounded-xl border border-emerald-500/25 bg-[#0D1220] p-3.5 hover:border-emerald-400/60 hover:bg-[#131C30] transition cursor-pointer`}
            >
              {isEditing ? (
                <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as BriefCategory })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={editing.text}
                    onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                  />
                  <input
                    type="text"
                    value={editing.quote}
                    onChange={(e) => setEditing({ ...editing, quote: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                    placeholder="Source quote"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="rounded p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                      aria-label="Cancel edit"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="rounded p-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      aria-label="Save edit"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2 mb-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {item.category}
                      </span>
                      {!readOnly && (
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                bucket: 'confirmed',
                                id: item.id,
                                category: item.category,
                                text: item.requirement,
                                detail: '',
                                quote: item.sourceQuote,
                              })
                            }
                            className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.06] cursor-pointer"
                            aria-label="Edit item"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteItem('confirmed', item.id)}
                            className="rounded p-1 text-[#64748B] hover:text-red-400 hover:bg-white/[0.06] cursor-pointer"
                            aria-label="Delete item"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-[13px] font-semibold text-[#F8FAFC] leading-snug">
                      {item.requirement}
                    </p>
                    <p className="text-xs text-[#94A3B8] italic border-l-2 border-emerald-500/40 pl-2 leading-snug">
                      “{item.sourceQuote}”
                    </p>
                  </div>
                  {renderMoveButtons('confirmed', item.id)}
                </>
              )}
            </article>
          );
        })}
      </HorizontalLane>

      {/* Lane 2: Unclear Requirements (Amber) */}
      <HorizontalLane
        title="Unclear Requirements"
        count={content.unclear.length}
        icon={<AlertTriangle className="h-4 w-4 text-amber-400" />}
        accentBorder="border-amber-500/25"
        headerText="text-amber-300"
        badgeClass="bg-amber-500/15 border-amber-500/25 text-amber-300"
        addBtnClass="border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
        readOnly={readOnly}
        onStartAdd={() => startAdd('unclear')}
        addForm={renderAddForm('unclear')}
        hasItems={content.unclear.length > 0}
        emptyText="No unclear requirements remaining."
      >
        {content.unclear.map((item) => {
          const isEditing = editing?.bucket === 'unclear' && editing.id === item.id;
          return (
            <article
              key={item.id}
              onClick={() => onSelectQuote(item.sourceQuote, 'unclear')}
              className={`${cardWidthClass} rounded-xl border border-amber-500/25 bg-[#0D1220] p-3.5 hover:border-amber-400/60 hover:bg-[#131C30] transition cursor-pointer`}
            >
              {isEditing ? (
                <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as BriefCategory })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={editing.text}
                    onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                  />
                  <input
                    type="text"
                    value={editing.detail}
                    onChange={(e) => setEditing({ ...editing, detail: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                    placeholder="Why unclear"
                  />
                  <input
                    type="text"
                    value={editing.quote}
                    onChange={(e) => setEditing({ ...editing, quote: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                    placeholder="Source quote"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="rounded p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                      aria-label="Cancel edit"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="rounded p-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      aria-label="Save edit"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2 mb-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        {item.category}
                      </span>
                      {!readOnly && (
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                bucket: 'unclear',
                                id: item.id,
                                category: item.category,
                                text: item.requirement,
                                detail: item.reason,
                                quote: item.sourceQuote,
                              })
                            }
                            className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.06] cursor-pointer"
                            aria-label="Edit item"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteItem('unclear', item.id)}
                            className="rounded p-1 text-[#64748B] hover:text-red-400 hover:bg-white/[0.06] cursor-pointer"
                            aria-label="Delete item"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-[13px] font-semibold text-[#F8FAFC] leading-snug">
                      {item.requirement}
                    </p>
                    <p className="text-xs text-amber-200/90 leading-snug">{item.reason}</p>
                    <p className="text-xs text-[#94A3B8] italic border-l-2 border-amber-500/40 pl-2 leading-snug">
                      “{item.sourceQuote}”
                    </p>
                  </div>
                  {renderMoveButtons('unclear', item.id)}
                </>
              )}
            </article>
          );
        })}
      </HorizontalLane>

      {/* Lane 3: Missing Information (Orange) */}
      <HorizontalLane
        title="Missing Information"
        count={content.missing.length}
        icon={<HelpCircle className="h-4 w-4 text-orange-400" />}
        accentBorder="border-orange-500/25"
        headerText="text-orange-300"
        badgeClass="bg-orange-500/15 border-orange-500/25 text-orange-300"
        addBtnClass="border-orange-500/30 bg-orange-500/10 text-orange-300 hover:bg-orange-500/20"
        readOnly={readOnly}
        onStartAdd={() => startAdd('missing')}
        addForm={renderAddForm('missing')}
        hasItems={content.missing.length > 0}
        emptyText="No missing decisions remaining."
      >
        {content.missing.map((item) => {
          const isEditing = editing?.bucket === 'missing' && editing.id === item.id;
          return (
            <article
              key={item.id}
              onClick={() => onSelectQuote(null, null)}
              className={`${cardWidthClass} rounded-xl border border-orange-500/25 bg-[#0D1220] p-3.5 hover:border-orange-400/50 transition`}
            >
              {isEditing ? (
                <div className="space-y-2">
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as BriefCategory })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={editing.text}
                    onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                  />
                  <input
                    type="text"
                    value={editing.detail}
                    onChange={(e) => setEditing({ ...editing, detail: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#111827] px-2 py-1 text-xs text-[#F8FAFC]"
                    placeholder="Why it matters"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="rounded p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                      aria-label="Cancel edit"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="rounded p-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      aria-label="Save edit"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2 mb-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex rounded-md bg-orange-500/10 border border-orange-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                        {item.category}
                      </span>
                      {!readOnly && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                bucket: 'missing',
                                id: item.id,
                                category: item.category,
                                text: item.decisionNeeded,
                                detail: item.whyItMatters,
                                quote: '',
                              })
                            }
                            className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.06] cursor-pointer"
                            aria-label="Edit item"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteItem('missing', item.id)}
                            className="rounded p-1 text-[#64748B] hover:text-red-400 hover:bg-white/[0.06] cursor-pointer"
                            aria-label="Delete item"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-[13px] font-semibold text-[#F8FAFC] leading-snug">
                      {item.decisionNeeded}
                    </p>
                    <p className="text-xs text-orange-200/85 leading-snug">
                      {item.whyItMatters}
                    </p>
                  </div>
                  {renderMoveButtons('missing', item.id)}
                </>
              )}
            </article>
          );
        })}
      </HorizontalLane>
    </div>
  );
}
