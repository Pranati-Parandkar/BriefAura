import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  MessageSquare,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BriefProject,
  ClarificationQuestion,
  PriorityLevel,
  QuestionPriorityBand,
  RequirementCategory,
  RequirementItem,
} from '../types/briefaura';
import { PIXEL_IMAGES } from './PixelArt';

/* ============================================================
   01 / BRIEF DETECTIVE
============================================================ */
interface BriefDetectiveProps {
  project: BriefProject;
  onUpdateRequirements: (requirements: RequirementItem[], summaryNote?: string) => void;
  onGoToInterview: () => void;
}

const REQ_META: Record<
  RequirementCategory,
  { title: string; subtitle: string; bg: string; textDark: boolean }
> = {
  confirmed: {
    title: 'CONFIRMED',
    subtitle: 'Explicitly grounded in client input',
    bg: '#A6D900',
    textDark: true,
  },
  inferred: {
    title: 'INFERRED',
    subtitle: 'AI assumptions — require human review',
    bg: '#FFE45E',
    textDark: true,
  },
  missing: {
    title: 'MISSING INFO',
    subtitle: 'Critical gaps not yet defined',
    bg: '#FF8500',
    textDark: true,
  },
  conflicting: {
    title: 'CONFLICTING',
    subtitle: 'Contradictions or scope tensions',
    bg: '#F52232',
    textDark: false,
  },
};

export const BriefDetectiveView: React.FC<BriefDetectiveProps> = ({
  project,
  onUpdateRequirements,
  onGoToInterview,
}) => {
  const [filterPriority, setFilterPriority] = useState<'all' | PriorityLevel>('all');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<RequirementItem>>({});

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newEvidence, setNewEvidence] = useState('');
  const [newCat, setNewCat] = useState<RequirementCategory>('confirmed');
  const [newPrio, setNewPrio] = useState<PriorityLevel>('medium');

  const categories: RequirementCategory[] = [
    'confirmed',
    'inferred',
    'missing',
    'conflicting',
  ];

  const handleConfirm = (id: string) => {
    const req = project.requirements.find((r) => r.id === id);
    onUpdateRequirements(
      project.requirements.map((r) =>
        r.id === id
          ? {
              ...r,
              category: 'confirmed',
              confirmationStatus: 'confirmed',
              updatedAt: new Date().toISOString(),
            }
          : r
      ),
      `Client-confirmed ${id}${req ? ` (${req.title})` : ''}`
    );
  };

  const handleReject = (id: string) => {
    onUpdateRequirements(
      project.requirements.map((r) =>
        r.id === id
          ? { ...r, confirmationStatus: 'rejected', updatedAt: new Date().toISOString() }
          : r
      ),
      `Marked ${id} rejected`
    );
  };

  const handleReclassify = (id: string, target: RequirementCategory) => {
    onUpdateRequirements(
      project.requirements.map((r) =>
        r.id === id
          ? {
              ...r,
              category: target,
              // Never auto-confirm inferred/missing/conflicting items
              confirmationStatus: target === 'confirmed' ? r.confirmationStatus : 'pending',
              updatedAt: new Date().toISOString(),
            }
          : r
      ),
      `Reclassified ${id} to ${target}`
    );
  };

  const handleDelete = (id: string) => {
    onUpdateRequirements(
      project.requirements.filter((r) => r.id !== id),
      `Deleted ${id}`
    );
  };

  const startEdit = (item: RequirementItem) => {
    setEditingId(item.id);
    setEditDraft({
      title: item.title,
      description: item.description,
      evidence: item.evidence,
      priority: item.priority,
      category: item.category,
    });
  };

  const saveEdit = (id: string) => {
    const cleanTitle = String(editDraft.title || '').trim();
    if (!cleanTitle) return;
    onUpdateRequirements(
      project.requirements.map((r) =>
        r.id === id
          ? {
              ...r,
              ...editDraft,
              title: cleanTitle,
              origin: 'human_edited',
              updatedAt: new Date().toISOString(),
            }
          : r
      ),
      `Edited ${id}`
    );
    setEditingId(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const maxExisting = project.requirements.reduce((max, r) => {
      const m = /^REQ-(\d+)$/i.exec(r.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    const item: RequirementItem = {
      id: `REQ-${String(maxExisting + 1).padStart(3, '0')}`,
      category: newCat,
      title: newTitle.trim(),
      description: newDesc.trim() || 'Added manually during discovery review.',
      evidence: newEvidence.trim() || 'Entered manually by reviewer',
      explanation: 'Manually authored requirement.',
      priority: newPrio,
      confirmationStatus: newCat === 'confirmed' ? 'confirmed' : 'pending',
      origin: 'human_added',
      updatedAt: new Date().toISOString(),
    };
    onUpdateRequirements([item, ...project.requirements], `Added ${item.id}`);
    setNewTitle('');
    setNewDesc('');
    setNewEvidence('');
    setShowAdd(false);
  };

  const matchesFilter = (r: RequirementItem) => {
    if (filterPriority !== 'all' && r.priority !== filterPriority) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.evidence.toLowerCase().includes(q)
      );
    }
    return true;
  };

  const confirmedByHuman = project.requirements.filter(
    (r) => r.confirmationStatus === 'confirmed'
  ).length;
  const vagueCount = project.requirements.filter(
    (r) => r.vagueTerms && r.vagueTerms.length > 0
  ).length;
  const contradictionCount = project.requirements.filter(
    (r) => r.contradictionWith && r.contradictionWith.length > 0
  ).length;

  return (
    <div className="space-y-6">
      <div className="pixel-border pixel-shadow bg-[#B8DC00] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={PIXEL_IMAGES.detective}
            alt="Brief detective pixel illustration"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-24 h-16 object-contain pixel-border bg-[#B8DC00] pixel-crisp shrink-0"
          />
          <div>
            <p className="font-pixel text-[9px] text-[#111111] mb-1.5">
              01 / AI BRIEF DETECTIVE
            </p>
            <h2 className="font-pixel text-[15px] sm:text-[18px] text-[#111111]">
              REQUIREMENT LEDGER
            </h2>
            <p className="text-sm text-[#111111]/90 mt-1 max-w-[65ch]">
              {project.executiveTakeaway ||
                'AI-extracted items always start pending review—confirm, edit, reject, or reclassify before locking the blueprint.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="pixel-btn bg-white text-[#111111] px-3.5 py-2.5 font-pixel text-[9px] flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ADD REQ</span>
          </button>
          <button
            type="button"
            onClick={onGoToInterview}
            className="pixel-btn bg-[#111111] text-white px-3.5 py-2.5 font-pixel text-[9px] cursor-pointer"
          >
            SMART QUESTIONS →
          </button>
        </div>
      </div>

      {/* Deterministic Validation Summary Strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono-tech text-[#111111] border-y-2 border-[#111111] bg-white px-4 py-2.5">
        <span>Total: <strong>{project.requirements.length}</strong></span>
        <span>·</span>
        <span>Human-confirmed: <strong>{confirmedByHuman}</strong></span>
        <span>·</span>
        <span>Vague wording flags: <strong className="text-[#FF8500]">{vagueCount}</strong></span>
        <span>·</span>
        <span>Cross-contradictions: <strong className="text-[#F52232]">{contradictionCount}</strong></span>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="pixel-border pixel-shadow bg-[#FAF9F5] p-5 grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          <div className="md:col-span-4">
            <label className="block font-pixel text-[8px] mb-1.5">TITLE</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Export monthly invoice CSV"
              className="w-full pixel-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block font-pixel text-[8px] mb-1.5">DESCRIPTION</label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short clear specification"
              className="w-full pixel-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-pixel text-[8px] mb-1.5">CATEGORY</label>
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as RequirementCategory)}
              className="w-full pixel-border bg-white px-2 py-2 text-sm"
            >
              <option value="confirmed">Confirmed</option>
              <option value="inferred">Inferred</option>
              <option value="missing">Missing</option>
              <option value="conflicting">Conflicting</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block font-pixel text-[8px] mb-1.5">PRIORITY</label>
            <select
              value={newPrio}
              onChange={(e) => setNewPrio(e.target.value as PriorityLevel)}
              className="w-full pixel-border bg-white px-2 py-2 text-sm"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className="md:col-span-12">
            <label className="block font-pixel text-[8px] mb-1.5">SOURCE QUOTATION</label>
            <input
              type="text"
              value={newEvidence}
              onChange={(e) => setNewEvidence(e.target.value)}
              placeholder="Exact quote from client call or document"
              className="w-full pixel-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-12 flex items-center gap-3">
            <button
              type="submit"
              className="pixel-btn bg-[#FFE45E] px-4 py-2 font-pixel text-[9px] cursor-pointer"
            >
              SAVE REQUIREMENT
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-2 text-xs font-semibold underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search & Priority Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search REQ ID, title, or quote..."
          className="pixel-border bg-white px-3.5 py-2 text-sm w-full sm:w-80"
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'high', 'medium', 'low'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setFilterPriority(p)}
              className={`px-3 py-1.5 pixel-border font-pixel text-[8px] uppercase cursor-pointer ${
                filterPriority === p
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#FFE45E]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Category Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {categories.map((cat) => {
          const meta = REQ_META[cat];
          const items = project.requirements.filter(
            (r) => r.category === cat && matchesFilter(r)
          );
          return (
            <div key={cat} className="pixel-border pixel-shadow bg-white flex flex-col">
              <div
                className="px-4 py-3 border-b-2 border-[#111111]"
                style={{
                  backgroundColor: meta.bg,
                  color: meta.textDark ? '#111111' : '#FFFFFF',
                }}
              >
                <h3 className="font-pixel text-[10px] sm:text-[11px]">
                  {meta.title} ({items.length})
                </h3>
                <p className="text-xs opacity-90 mt-0.5">{meta.subtitle}</p>
              </div>

              <div className="p-4 space-y-3 flex-1 bg-white">
                {items.length === 0 ? (
                  <p className="text-xs text-[#666666] py-6 text-center">
                    No matching requirements in this category.
                  </p>
                ) : (
                  items.map((item) => {
                    const isEditing = editingId === item.id;
                    const isConfirmed = item.confirmationStatus === 'confirmed';
                    const isRejected = item.confirmationStatus === 'rejected';

                    return (
                      <div
                        key={item.id}
                        className={`pixel-border p-3.5 space-y-2 ${
                          isRejected
                            ? 'bg-neutral-100 opacity-65'
                            : isConfirmed
                              ? 'bg-[#F4FBE0]'
                              : 'bg-[#FAF9F5]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tech text-[#444444]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#111111]">{item.id}</span>
                            <span>·</span>
                            <span className="uppercase">{item.priority}</span>
                            <span>·</span>
                            <span className="uppercase font-bold">
                              {isConfirmed
                                ? 'HUMAN CONFIRMED'
                                : isRejected
                                  ? 'REJECTED'
                                  : 'AI PENDING REVIEW'}
                            </span>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2 pt-1">
                            <input
                              type="text"
                              value={editDraft.title || ''}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, title: e.target.value }))
                              }
                              className="w-full pixel-border bg-white px-2.5 py-1.5 text-sm font-bold"
                            />
                            <textarea
                              rows={2}
                              value={editDraft.description || ''}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, description: e.target.value }))
                              }
                              className="w-full pixel-border bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={editDraft.evidence || ''}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, evidence: e.target.value }))
                              }
                              placeholder="Original client quote"
                              className="w-full pixel-border bg-white px-2.5 py-1.5 text-xs"
                            />
                            <select
                              aria-label={`Priority for ${item.id}`}
                              value={editDraft.priority || item.priority}
                              onChange={(e) =>
                                setEditDraft((d) => ({
                                  ...d,
                                  priority: e.target.value as PriorityLevel,
                                }))
                              }
                              className="pixel-border bg-white px-2 py-1 text-xs font-semibold"
                            >
                              <option value="high">High priority</option>
                              <option value="medium">Medium priority</option>
                              <option value="low">Low priority</option>
                            </select>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={!String(editDraft.title || '').trim()}
                                onClick={() => saveEdit(item.id)}
                                className="pixel-btn bg-[#A6D900] px-3 py-1 font-pixel text-[7px] cursor-pointer"
                              >
                                SAVE
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="pixel-btn bg-white px-3 py-1 font-pixel text-[7px] cursor-pointer"
                              >
                                CANCEL
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <h4
                              className={`font-bold text-[14px] text-[#111111] leading-snug ${
                                isRejected ? 'line-through' : ''
                              }`}
                            >
                              {item.title}
                            </h4>
                            <p className="text-[13px] text-[#333333] leading-relaxed">
                              {item.description}
                            </p>
                            <div className="text-[11px] text-[#444444] bg-white pixel-border px-2.5 py-1.5">
                              <span className="font-bold text-[#111111]">Quote: </span>
                              &ldquo;{item.evidence}&rdquo;
                            </div>
                            {item.explanation && (
                              <p className="text-[11px] text-[#555555]">
                                <span className="font-semibold text-[#111111]">Why: </span>
                                {item.explanation}
                              </p>
                            )}
                            {item.vagueTerms && item.vagueTerms.length > 0 && (
                              <p className="text-[11px] font-mono-tech text-[#B45309]">
                                Vague wording: {item.vagueTerms.join(', ')}
                              </p>
                            )}
                            {item.contradictionWith && item.contradictionWith.length > 0 && (
                              <p className="text-[11px] font-mono-tech text-[#F52232]">
                                Contradicts: {item.contradictionWith.join(', ')}
                              </p>
                            )}
                          </>
                        )}

                        {!isEditing && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#111111]/15">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {!isConfirmed && (
                                <button
                                  type="button"
                                  onClick={() => handleConfirm(item.id)}
                                  className="px-2 py-1 pixel-border bg-[#A6D900] text-[#111111] font-pixel text-[7px] hover:brightness-95 cursor-pointer flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" />
                                  CONFIRM
                                </button>
                              )}
                              {!isRejected && (
                                <button
                                  type="button"
                                  onClick={() => handleReject(item.id)}
                                  className="px-2 py-1 pixel-border bg-white text-[#F52232] font-pixel text-[7px] hover:bg-[#FEE2E2] cursor-pointer flex items-center gap-1"
                                >
                                  <X className="w-3 h-3" />
                                  REJECT
                                </button>
                              )}
                              <select
                                aria-label={`Reclassify ${item.id}`}
                                value={item.category}
                                onChange={(e) =>
                                  handleReclassify(
                                    item.id,
                                    e.target.value as RequirementCategory
                                  )
                                }
                                className="pixel-border bg-white px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer"
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="inferred">Inferred</option>
                                <option value="missing">Missing</option>
                                <option value="conflicting">Conflicting</option>
                              </select>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                aria-label={`Edit ${item.id}`}
                                className="p-1 text-[#444444] hover:text-[#111111] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                aria-label={`Remove ${item.id}`}
                                className="p-1 text-[#555555] hover:text-[#F52232] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================
   02 / CONTEXT-AWARE SMART QUESTIONING ENGINE (P0 / P1 / P2)
============================================================ */
interface SmartInterviewProps {
  project: BriefProject;
  busyLabel: string | null;
  onAnswerChange: (id: string, answer: string) => void;
  onRunInterview: (mode: 'integrate' | 'followup') => void;
}

const BAND_COLOR: Record<QuestionPriorityBand, string> = {
  P0: '#F52232',
  P1: '#FF8500',
  P2: '#397BFF',
};

export const SmartInterviewView: React.FC<SmartInterviewProps> = ({
  project,
  busyLabel,
  onAnswerChange,
  onRunInterview,
}) => {
  const [viewMode, setViewMode] = useState<'all' | 'step'>('all');
  const [bandFilter, setBandFilter] = useState<'all' | QuestionPriorityBand>('all');
  const [stepIdx, setStepIdx] = useState(0);
  const [shareChannel, setShareChannel] = useState<'whatsapp' | 'email' | 'slack' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const normalized = useMemo(
    () =>
      project.questions.map((q) => ({
        ...q,
        band: (q.priorityBand ||
          (q.priority === 'high' ? 'P0' : q.priority === 'medium' ? 'P1' : 'P2')) as QuestionPriorityBand,
      })),
    [project.questions]
  );

  const visible = normalized.filter(
    (q) => bandFilter === 'all' || q.band === bandFilter
  );

  const answeredCount = normalized.filter(
    (q) => q.answer && q.answer.trim().length > 0
  ).length;
  const pct =
    normalized.length > 0 ? Math.round((answeredCount / normalized.length) * 100) : 0;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(label);
      setTimeout(() => setCopiedId((prev) => (prev === label ? null : prev)), 2000);
    } catch {
      setCopiedId(`err:${label}`);
      setTimeout(() => setCopiedId((prev) => (prev === `err:${label}` ? null : prev)), 2500);
    }
  };

  const buildShareMessage = (channel: 'whatsapp' | 'email' | 'slack') => {
    const unanswered = normalized.filter((q) => !q.answer?.trim());
    const list = unanswered.length > 0 ? unanswered : normalized;
    const lines = list.map(
      (q, i) => `${i + 1}. [${q.band}] ${q.question}`
    );
    if (channel === 'whatsapp') {
      return `Hi! Quick questions to finalize scope for *${project.title}*:\n\n${lines.join('\n\n')}\n\nShort replies are totally fine — thanks!`;
    }
    if (channel === 'slack') {
      return `*${project.title} — Clarification Questions*\n${lines.map((l) => `> ${l}`).join('\n')}\nPlease reply in thread when you have a moment!`;
    }
    return `Subject: Quick questions to finalize ${project.title} scope\n\nHi,\n\nTo lock down the specification for ${project.title} without guesswork, could you confirm the following?\n\n${lines.join('\n\n')}\n\nBest regards,\nBriefAura Studio`;
  };

  const safeStepIdx = Math.min(stepIdx, Math.max(0, visible.length - 1));
  const displayed = viewMode === 'step' && visible[safeStepIdx] ? [visible[safeStepIdx]] : visible;

  return (
    <div className="space-y-6">
      <div className="pixel-border pixel-shadow bg-[#FF8800] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={PIXEL_IMAGES.interview}
            alt="Smart interview pixel illustration"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-24 h-16 object-contain pixel-border bg-[#FF8800] pixel-crisp shrink-0"
          />
          <div>
            <p className="font-pixel text-[9px] text-[#111111] mb-1.5">
              02 / SMART QUESTIONING ENGINE
            </p>
            <h2 className="font-pixel text-[15px] sm:text-[18px] text-[#111111]">
              P0 / P1 / P2 CLARIFICATIONS
            </h2>
            <p className="text-sm text-[#111111]/90 mt-1">
              Answer contextual questions or copy ready-made messages for WhatsApp, Email, and Slack.
            </p>
          </div>
        </div>
        <div className="font-mono-tech text-xs bg-[#111111] text-white px-3 py-2 pixel-border shrink-0">
          {answeredCount} / {normalized.length} ({pct}%)
        </div>
      </div>

      {/* Progress Bar */}
      <div className="pixel-border bg-white h-4 overflow-hidden" aria-label={`Progress ${pct}%`}>
        <div
          className="h-full bg-[#A6D900] transition-all duration-200 border-r-2 border-[#111111]"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Toolbar: Priority filter + View switcher + Copy/Share */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'P0', 'P1', 'P2'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                setBandFilter(b);
                setStepIdx(0);
              }}
              className={`px-3 py-1.5 pixel-border font-pixel text-[8px] cursor-pointer ${
                bandFilter === b
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#FFE45E]'
              }`}
            >
              {b === 'all' ? 'ALL' : b}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'all' ? 'step' : 'all'))}
            className="px-3 py-1.5 pixel-border bg-[#C8F4F9] font-pixel text-[8px] cursor-pointer ml-1"
          >
            {viewMode === 'all' ? 'STEP VIEW' : 'SHOW ALL'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              copyText(
                normalized
                  .map((q, i) => `${i + 1}. [${q.band}] ${q.question}`)
                  .join('\n'),
                'all'
              )
            }
            className="pixel-border bg-white px-2.5 py-1.5 font-pixel text-[7px] hover:bg-[#FFE45E] flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3 h-3" />
            {copiedId === 'all' ? 'COPIED' : 'COPY ALL'}
          </button>
          {(['whatsapp', 'email', 'slack'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setShareChannel((prev) => (prev === ch ? null : ch))}
              className={`pixel-border px-2.5 py-1.5 font-pixel text-[7px] uppercase flex items-center gap-1 cursor-pointer ${
                shareChannel === ch ? 'bg-[#111111] text-white' : 'bg-[#FAF9F5] hover:bg-[#FFE45E]'
              }`}
            >
              <MessageSquare className="w-3 h-3" />
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* Share-Ready Outreach Box */}
      {shareChannel && (
        <div className="pixel-border pixel-shadow bg-[#FAF9F5] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-pixel text-[8px] uppercase">
              COPY-READY {shareChannel} MESSAGE
            </span>
            <button
              type="button"
              onClick={() => copyText(buildShareMessage(shareChannel), shareChannel)}
              className="pixel-btn bg-[#FFE45E] px-3 py-1 font-pixel text-[7px] cursor-pointer"
            >
              {copiedId === shareChannel ? 'COPIED!' : 'COPY MESSAGE'}
            </button>
          </div>
          <pre className="whitespace-pre-wrap text-xs font-mono-tech bg-white pixel-border p-3 text-[#222222]">
            {buildShareMessage(shareChannel)}
          </pre>
        </div>
      )}

      {/* Question Cards */}
      <div className="space-y-4">
        {displayed.length === 0 ? (
          <div className="pixel-border bg-white p-8 text-center space-y-2">
            <p className="font-pixel text-[10px] text-[#111111]">
              NO QUESTIONS MATCH THIS PRIORITY FILTER
            </p>
            <p className="text-xs text-[#555555]">
              Switch back to ALL or generate adaptive follow-up questions below.
            </p>
          </div>
        ) : (
        displayed.map((q) => (
          <div key={q.id} className="pixel-border pixel-shadow bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 font-pixel text-[8px] text-white pixel-border"
                  style={{ backgroundColor: BAND_COLOR[q.band] }}
                >
                  {q.band}
                </span>
                <span className="font-pixel text-[8px] text-[#111111]">
                  {q.id} · {q.relatedArea.toUpperCase()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyText(`[${q.band}] ${q.question}`, q.id)}
                className="text-xs font-semibold flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copiedId === q.id ? 'Copied' : 'Copy'}
              </button>
            </div>

            <h3 className="text-[16px] font-bold text-[#111111] leading-snug">
              {q.question}
            </h3>
            <p className="text-[13px] text-[#444444]">
              Why this matters: {q.context}
            </p>

            {q.options.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {q.options.map((opt) => {
                  const selected = q.answer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onAnswerChange(q.id, opt)}
                      className={`px-3 py-2 text-xs font-semibold pixel-border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#FFE45E] text-[#111111] pixel-shadow-sm'
                          : 'bg-[#FAF9F5] text-[#111111] hover:bg-[#C8F4F9]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            <textarea
              rows={2}
              value={q.answer || ''}
              onChange={(e) => onAnswerChange(q.id, e.target.value)}
              placeholder="Or type your custom client response..."
              className="w-full pixel-border bg-white px-3 py-2.5 text-sm resize-y"
            />
          </div>
        ))
        )}
      </div>

      {/* Step Navigation */}
      {viewMode === 'step' && visible.length > 1 && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={safeStepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="pixel-btn bg-white px-4 py-2 font-pixel text-[8px] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            PREVIOUS
          </button>
          <span className="font-mono-tech text-xs">
            Question {safeStepIdx + 1} of {visible.length}
          </span>
          <button
            type="button"
            disabled={safeStepIdx >= visible.length - 1}
            onClick={() => setStepIdx((i) => Math.min(visible.length - 1, i + 1))}
            className="pixel-btn bg-white px-4 py-2 font-pixel text-[8px] flex items-center gap-1 cursor-pointer"
          >
            NEXT
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="button"
          disabled={Boolean(busyLabel)}
          onClick={() => onRunInterview('integrate')}
          className="pixel-btn bg-[#A6D900] text-[#111111] px-5 py-3.5 font-pixel text-[10px] flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${busyLabel ? 'animate-spin' : ''}`} />
          <span>{busyLabel || 'SUBMIT ANSWERS & UPDATE REQS'}</span>
        </button>

        <button
          type="button"
          disabled={Boolean(busyLabel)}
          onClick={() => onRunInterview('followup')}
          className="pixel-btn bg-white text-[#111111] px-5 py-3.5 font-pixel text-[10px] hover:bg-[#FFE45E] cursor-pointer"
        >
          ADAPTIVE FOLLOW-UPS
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   04 / WHAT-IF SIMULATOR
============================================================ */
interface WhatIfProps {
  project: BriefProject;
  busyLabel: string | null;
  onSelectScenario: (id: string) => void;
  onRegenerateScenarios: (constraint: string) => void;
}

const SCENARIO_COLORS = ['#C8F4F9', '#FFE45E', '#A6D900'];

export const WhatIfView: React.FC<WhatIfProps> = ({
  project,
  busyLabel,
  onSelectScenario,
  onRegenerateScenarios,
}) => {
  const [constraint, setConstraint] = useState('');
  const [showMatrix, setShowMatrix] = useState(false);

  return (
    <div className="space-y-6">
      <div className="pixel-border pixel-shadow bg-[#FF67B1] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={PIXEL_IMAGES.whatIf}
            alt="What-If simulator crossroads pixel illustration"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-24 h-16 object-contain pixel-border bg-[#FF67B1] pixel-crisp shrink-0"
          />
          <div>
            <p className="font-pixel text-[9px] text-[#111111] mb-1.5">
              04 / WHAT-IF LAB
            </p>
            <h2 className="font-pixel text-[15px] sm:text-[18px] text-[#111111]">
              ALTERNATIVE SCENARIOS
            </h2>
            <p className="text-sm text-[#111111]/90 mt-1">
              Compare scope, complexity, dependencies, and trade-offs. All estimates are AI-generated suggestions, not guaranteed commitments.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowMatrix((v) => !v)}
          className="pixel-btn bg-white px-3.5 py-2.5 font-pixel text-[8px] cursor-pointer shrink-0"
        >
          {showMatrix ? 'CARD VIEW' : 'COMPARE TABLE'}
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onRegenerateScenarios(constraint);
        }}
        className="pixel-border bg-[#FAF9F5] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <input
          type="text"
          value={constraint}
          onChange={(e) => setConstraint(e.target.value)}
          placeholder="Test a constraint: e.g. launch in 4 weeks, drop mobile app, or add enterprise SSO..."
          className="flex-1 pixel-border bg-white px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={Boolean(busyLabel)}
          className="pixel-btn bg-[#111111] text-white px-4 py-2.5 font-pixel text-[9px] whitespace-nowrap cursor-pointer"
        >
          {busyLabel || 'SIMULATE PATHS'}
        </button>
      </form>

      {showMatrix ? (
        <div className="pixel-border pixel-shadow bg-white overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#111111] text-white">
                <th className="p-3 font-pixel text-[8px] w-40">DIMENSION</th>
                {project.scenarios.map((sc) => (
                  <th key={sc.id} className="p-3 font-bold text-sm border-l border-neutral-700">
                    {sc.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#111111]/15">
              <tr>
                <td className="p-3 font-bold">Complexity</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15 font-mono-tech">
                    {sc.complexity || 'Medium'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold">Est. Duration (AI)</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15 font-mono-tech">
                    {sc.timeline}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold">Budget Band (AI)</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15 font-mono-tech">
                    {sc.budgetBand}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold">Dependencies</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15">
                    {(sc.dependencies || []).join(', ') || 'Standard web stack'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold">Advantages</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15">
                    {(sc.advantages || sc.included.slice(0, 2)).join('; ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold">Limitations</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15">
                    {(sc.limitations || sc.excluded.slice(0, 2)).join('; ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold">Select</td>
                {project.scenarios.map((sc) => (
                  <td key={sc.id} className="p-3 border-l-2 border-[#111111]/15">
                    <button
                      type="button"
                      onClick={() => onSelectScenario(sc.id)}
                      className={`pixel-btn px-3 py-1.5 font-pixel text-[8px] cursor-pointer ${
                        project.selectedScenarioId === sc.id
                          ? 'bg-[#111111] text-white'
                          : 'bg-[#FFE45E]'
                      }`}
                    >
                      {project.selectedScenarioId === sc.id ? 'SELECTED' : 'CHOOSE'}
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {project.scenarios.map((sc, idx) => {
            const isSelected = project.selectedScenarioId === sc.id;
            return (
              <div
                key={sc.id}
                className={`pixel-border flex flex-col bg-white ${
                  isSelected ? 'pixel-shadow-lg ring-2 ring-[#111111]' : 'pixel-shadow'
                }`}
              >
                <div
                  className="p-4 border-b-2 border-[#111111]"
                  style={{ backgroundColor: SCENARIO_COLORS[idx % SCENARIO_COLORS.length] }}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-pixel text-[8px] text-[#111111]">
                      PATH 0{idx + 1} · {(sc.complexity || 'MEDIUM').toUpperCase()}
                    </span>
                    {isSelected && (
                      <span className="font-pixel text-[7px] bg-[#111111] text-white px-2 py-0.5">
                        SELECTED
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-[18px] text-[#111111] leading-snug">
                    {sc.name}
                  </h3>
                  <p className="text-xs text-[#222222] mt-1">{sc.scopeSummary || sc.tagline}</p>
                </div>

                <div className="p-4 space-y-3.5 flex-1 text-[13px]">
                  <div className="grid grid-cols-2 gap-2 border-b border-[#111111]/15 pb-3 font-mono-tech text-xs">
                    <div>
                      <div className="text-[10px] text-[#666666]">EST. DURATION</div>
                      <div className="font-bold text-[#111111]">{sc.timeline}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#666666]">EST. BUDGET</div>
                      <div className="font-bold text-[#111111]">{sc.budgetBand}</div>
                    </div>
                  </div>

                  <div>
                    <div className="font-pixel text-[7px] text-[#111111] mb-1">FEATURES</div>
                    <ul className="space-y-1 text-[#222222]">
                      {sc.included.map((item, i) => (
                        <li key={i} className="flex gap-1.5">
                          <span className="text-[#16A34A] font-bold">+</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {sc.dependencies && sc.dependencies.length > 0 && (
                    <div>
                      <div className="font-pixel text-[7px] text-[#397BFF] mb-1">DEPENDENCIES</div>
                      <p className="text-xs text-[#333333]">{sc.dependencies.join(' · ')}</p>
                    </div>
                  )}

                  {sc.advantages && sc.advantages.length > 0 && (
                    <div>
                      <div className="font-pixel text-[7px] text-[#16A34A] mb-1">ADVANTAGES</div>
                      <p className="text-xs text-[#333333]">{sc.advantages.join('; ')}</p>
                    </div>
                  )}

                  {sc.limitations && sc.limitations.length > 0 && (
                    <div>
                      <div className="font-pixel text-[7px] text-[#F52232] mb-1">LIMITATIONS</div>
                      <p className="text-xs text-[#555555]">{sc.limitations.join('; ')}</p>
                    </div>
                  )}

                  <div className="bg-[#FAF9F5] pixel-border p-2.5 text-[11px] text-[#444444]">
                    <span className="font-semibold text-[#111111]">Best for: </span>
                    {sc.recommendedFor}
                  </div>
                  <p className="text-[10px] font-mono-tech text-[#666666]">
                    *AI-generated estimate — confirm against team capacity.
                  </p>
                </div>

                <div className="p-4 border-t-2 border-[#111111]">
                  <button
                    type="button"
                    onClick={() => onSelectScenario(sc.id)}
                    className={`w-full pixel-btn py-2.5 font-pixel text-[9px] cursor-pointer ${
                      isSelected ? 'bg-[#111111] text-white' : 'bg-[#FFE45E] text-[#111111]'
                    }`}
                  >
                    {isSelected ? 'ACTIVE SCENARIO' : 'SELECT SCENARIO'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
