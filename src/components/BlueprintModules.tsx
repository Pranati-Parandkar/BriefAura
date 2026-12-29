import React, { useState } from 'react';
import { Check, Copy, Download, History, RefreshCw, Save } from 'lucide-react';
import {
  AlignmentItem,
  AlignmentMismatchType,
  Blueprint,
  BriefProject,
} from '../types/briefaura';
import { blueprintToMarkdown } from '../services/pdfExport';
import { PIXEL_IMAGES } from './PixelArt';

/* ============================================================
   05 / CLIENT–DEVELOPER ALIGNMENT (Editable both sides + mismatch types)
============================================================ */
interface AlignmentProps {
  project: BriefProject;
  busyLabel: string | null;
  onUpdateAlignment: (items: AlignmentItem[], note?: string) => void;
  onRunAlignmentCheck: () => void;
}

const MISMATCH_LABELS: Record<AlignmentMismatchType, { label: string; color: string }> = {
  matching: { label: 'MATCHING', color: '#A6D900' },
  missing_feature: { label: 'MISSING FEATURE', color: '#FF8500' },
  technical_misunderstanding: { label: 'TECH GAP', color: '#397BFF' },
  scope_mismatch: { label: 'SCOPE MISMATCH', color: '#F52232' },
  integration_gap: { label: 'INTEGRATION GAP', color: '#FF70B5' },
  unresolved_decision: { label: 'UNRESOLVED', color: '#FFE45E' },
};

export const AlignmentView: React.FC<AlignmentProps> = ({
  project,
  busyLabel,
  onUpdateAlignment,
  onRunAlignmentCheck,
}) => {
  const [filterType, setFilterType] = useState<'all' | AlignmentMismatchType>('all');

  const updateField = (id: string, patch: Partial<AlignmentItem>, note?: string) => {
    onUpdateAlignment(
      project.alignment.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      note
    );
  };

  const statusColor: Record<AlignmentItem['status'], string> = {
    aligned: '#A6D900',
    needs_review: '#FFE45E',
    conflict: '#F52232',
  };

  const visible = project.alignment.filter(
    (a) => filterType === 'all' || (a.mismatchType || 'unresolved_decision') === filterType
  );

  const conflictCount = project.alignment.filter((a) => a.status === 'conflict').length;
  const alignedCount = project.alignment.filter((a) => a.status === 'aligned').length;

  return (
    <div className="space-y-6">
      <div className="pixel-border pixel-shadow bg-[#FFD932] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={PIXEL_IMAGES.alignment}
            alt="Client and developer alignment pixel illustration"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-24 h-16 object-contain pixel-border bg-[#FFD932] pixel-crisp shrink-0"
          />
          <div>
            <p className="font-pixel text-[9px] text-[#111111] mb-1.5">
              05 / CLIENT–DEVELOPER ALIGNMENT
            </p>
            <h2 className="font-pixel text-[15px] sm:text-[18px] text-[#111111]">
              DUAL-PERSPECTIVE REVIEW
            </h2>
            <p className="text-sm text-[#111111]/90 mt-1">
              Edit both sides directly to surface mismatches and lock an agreed engineering decision.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={Boolean(busyLabel)}
          onClick={onRunAlignmentCheck}
          className="pixel-btn bg-[#111111] text-white px-4 py-2.5 font-pixel text-[9px] flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busyLabel ? 'animate-spin' : ''}`} />
          <span>{busyLabel || 'RE-CHECK ALIGNMENT'}</span>
        </button>
      </div>

      {/* Summary & Mismatch Type Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-mono-tech flex items-center gap-3">
          <span>Aligned: <strong>{alignedCount}</strong></span>
          <span>·</span>
          <span>Conflicts: <strong className="text-[#F52232]">{conflictCount}</strong></span>
          <span>·</span>
          <span>Total: <strong>{project.alignment.length}</strong></span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-2.5 py-1 pixel-border font-pixel text-[7px] cursor-pointer ${
              filterType === 'all' ? 'bg-[#111111] text-white' : 'bg-white'
            }`}
          >
            ALL
          </button>
          {(Object.keys(MISMATCH_LABELS) as AlignmentMismatchType[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterType(k)}
              className={`px-2.5 py-1 pixel-border font-pixel text-[7px] cursor-pointer ${
                filterType === k ? 'bg-[#111111] text-white' : 'bg-white hover:bg-[#FAF9F5]'
              }`}
            >
              {MISMATCH_LABELS[k].label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {visible.length === 0 ? (
          <div className="pixel-border bg-white p-8 text-center space-y-2">
            <p className="font-pixel text-[10px] text-[#111111]">
              NO ALIGNMENT ITEMS MATCH THIS FILTER
            </p>
            <p className="text-xs text-[#555555]">
              Switch back to ALL or click RE-CHECK ALIGNMENT to refresh expectation pairs.
            </p>
          </div>
        ) : (
        visible.map((item) => {
          const mType = item.mismatchType || 'unresolved_decision';
          const mMeta = MISMATCH_LABELS[mType];
          return (
            <div key={item.id} className="pixel-border pixel-shadow bg-white overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF9F5] border-b-2 border-[#111111] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="w-3 h-3 pixel-border shrink-0"
                    style={{ backgroundColor: statusColor[item.status] }}
                    aria-hidden="true"
                  />
                  <h3 className="font-bold text-[15px] text-[#111111]">
                    {item.topic}
                  </h3>
                  <span
                    className="px-2 py-0.5 pixel-border font-pixel text-[7px] text-[#111111]"
                    style={{
                      backgroundColor: mMeta.color,
                      color: mType === 'scope_mismatch' || mType === 'technical_misunderstanding' ? '#FFFFFF' : '#111111',
                    }}
                  >
                    {mMeta.label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech text-[11px] uppercase text-[#555555]">
                    Risk: {item.gapRisk}
                  </span>
                  <select
                    value={item.status}
                    onChange={(e) =>
                      updateField(
                        item.id,
                        { status: e.target.value as AlignmentItem['status'] },
                        `Alignment "${item.topic}" set to ${e.target.value}`
                      )
                    }
                    className="pixel-border bg-white px-2 py-1 text-xs font-semibold cursor-pointer"
                  >
                    <option value="needs_review">Needs Review</option>
                    <option value="conflict">Conflict</option>
                    <option value="aligned">Aligned</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y-2 md:divide-y-0 md:divide-x-2 divide-[#111111]">
                <div className="p-4 space-y-1.5">
                  <label className="block font-pixel text-[8px] text-[#397BFF]">
                    CLIENT EXPECTATIONS (EDITABLE)
                  </label>
                  <textarea
                    rows={3}
                    value={item.clientExpectation}
                    onChange={(e) =>
                      updateField(item.id, { clientExpectation: e.target.value })
                    }
                    className="w-full pixel-border bg-white px-3 py-2 text-[13px] leading-relaxed"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <label className="block font-pixel text-[8px] text-[#FF8500]">
                    DEVELOPER INTERPRETATION (EDITABLE)
                  </label>
                  <textarea
                    rows={3}
                    value={item.developerInterpretation}
                    onChange={(e) =>
                      updateField(item.id, { developerInterpretation: e.target.value })
                    }
                    className="w-full pixel-border bg-white px-3 py-2 text-[13px] leading-relaxed"
                  />
                </div>
              </div>

              <div className="p-4 border-t-2 border-[#111111] bg-[#FAF9F5] space-y-2">
                <p className="text-xs text-[#555555]">
                  <span className="font-semibold text-[#111111]">Gap reason: </span>
                  {item.frictionReason}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="font-pixel text-[8px] text-[#111111]">
                    AGREED RESOLUTION
                  </label>
                  {item.status !== 'aligned' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          item.id,
                          { status: 'aligned', mismatchType: 'matching' },
                          `Resolved alignment mismatch on "${item.topic}"`
                        )
                      }
                      className="pixel-btn bg-[#A6D900] px-2.5 py-1 font-pixel text-[7px] cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      MARK RESOLVED
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={item.agreedResolution}
                  onChange={(e) =>
                    updateField(item.id, { agreedResolution: e.target.value })
                  }
                  className="w-full pixel-border bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          );
        })
        )}
      </div>
    </div>
  );
};

/* ============================================================
   06 / PROJECT BLUEPRINT GENERATOR (8 sections + regen + revision log)
============================================================ */
interface BlueprintProps {
  project: BriefProject;
  busyLabel: string | null;
  onGenerateBlueprint: (sectionToRegenerate?: string) => void;
  onUpdateBlueprint: (bp: Blueprint) => void;
  onExportPdf: () => void;
  onSaveProject: () => void;
}

export const BlueprintView: React.FC<BlueprintProps> = ({
  project,
  busyLabel,
  onGenerateBlueprint,
  onUpdateBlueprint,
  onExportPdf,
  onSaveProject,
}) => {
  const [copied, setCopied] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const bp = project.blueprint;

  const approvedReqs = project.requirements.filter(
    (r) => r.confirmationStatus === 'confirmed'
  );
  const pendingReqs = project.requirements.filter(
    (r) => r.confirmationStatus !== 'confirmed' && r.confirmationStatus !== 'rejected'
  );

  const handleCopyMarkdown = async () => {
    const md = blueprintToMarkdown(project);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const updateList = (
    field:
      | 'targetUsers'
      | 'objectives'
      | 'scopeIn'
      | 'scopeOut'
      | 'functionalRequirements'
      | 'nonFunctionalRequirements'
      | 'constraintsAndDependencies'
      | 'userFlows'
      | 'suggestedStack'
      | 'acceptanceCriteria'
      | 'unresolvedQuestions',
    raw: string
  ) => {
    if (!bp) return;
    onUpdateBlueprint({
      ...bp,
      [field]: raw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="pixel-border pixel-shadow bg-[#BFF5F7] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={PIXEL_IMAGES.blueprint}
            alt="Project blueprint pixel illustration"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-24 h-16 object-contain pixel-border bg-[#BFF5F7] pixel-crisp shrink-0"
          />
          <div>
            <p className="font-pixel text-[9px] text-[#111111] mb-1.5">
              06 / PROJECT BLUEPRINT GENERATOR
            </p>
            <h2 className="font-pixel text-[15px] sm:text-[18px] text-[#111111]">
              8-SECTION SPECIFICATION
            </h2>
            <p className="text-sm text-[#111111]/90 mt-1">
              Edit sections inline, regenerate individual sections with AI, track revisions, or export PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={() => onGenerateBlueprint()}
            className="pixel-btn bg-white text-[#111111] px-3 py-2.5 font-pixel text-[8px] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyLabel ? 'animate-spin' : ''}`} />
            <span>{busyLabel || (bp ? 'REGENERATE ALL' : 'GENERATE BLUEPRINT')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRevisions((v) => !v)}
            className="pixel-btn bg-white text-[#111111] px-3 py-2.5 font-pixel text-[8px] flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>REVISIONS ({project.revisionHistory?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={onSaveProject}
            className="pixel-btn bg-[#FFE45E] text-[#111111] px-3 py-2.5 font-pixel text-[8px] flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>SAVE</span>
          </button>
          {bp && (
            <>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="pixel-btn bg-white text-[#111111] px-3 py-2.5 font-pixel text-[8px] flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'COPIED' : 'COPY MD'}</span>
              </button>
              <button
                type="button"
                onClick={onExportPdf}
                className="pixel-btn bg-[#111111] text-white px-3 py-2.5 font-pixel text-[8px] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>EXPORT PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Human Approval vs Pending AI Traceability Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono-tech bg-white pixel-border px-4 py-2.5">
        <span>
          Human-Approved Requirements: <strong className="text-[#16A34A]">{approvedReqs.length}</strong>
        </span>
        <span>·</span>
        <span>
          Pending AI Suggestions: <strong className="text-[#FF8500]">{pendingReqs.length}</strong>
        </span>
        <span>·</span>
        <span>
          Selected Path: <strong>{bp?.selectedScenarioName || 'Unselected'}</strong>
        </span>
      </div>

      {/* Revision History Drawer */}
      {showRevisions && (
        <div className="pixel-border pixel-shadow bg-white p-5 space-y-3">
          <h3 className="font-pixel text-[9px] text-[#111111] border-b-2 border-[#111111] pb-2">
            REVISION HISTORY
          </h3>
          {(project.revisionHistory || []).length === 0 ? (
            <p className="text-xs text-[#666666]">
              No revisions logged yet. Editing requirements, submitting answers, or saving changes records entries here.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(project.revisionHistory || []).map((rev) => (
                <div
                  key={rev.id}
                  className="text-xs flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F5] pixel-border px-3 py-2"
                >
                  <div>
                    <span className="font-pixel text-[7px] mr-2 uppercase">
                      {rev.actor === 'human' ? 'HUMAN' : 'AI'}
                    </span>
                    <span className="font-bold text-[#111111]">{rev.module}: </span>
                    <span className="text-[#333333]">{rev.summary}</span>
                  </div>
                  <span className="font-mono-tech text-[10px] text-[#666666]">
                    {new Date(rev.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!bp ? (
        <div className="pixel-border pixel-shadow bg-white p-10 text-center space-y-4">
          <p className="font-pixel text-[12px] text-[#111111]">
            NO BLUEPRINT GENERATED YET
          </p>
          <p className="text-sm text-[#444444] max-w-md mx-auto">
            Synthesize your confirmed requirements, interview answers, chosen scenario, and alignment agreements into an 8-section specification.
          </p>
          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={() => onGenerateBlueprint()}
            className="pixel-btn bg-[#FFE45E] text-[#111111] px-6 py-3.5 font-pixel text-[10px] cursor-pointer"
          >
            {busyLabel || 'GENERATE 8-SECTION BLUEPRINT'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 1. Overview & Objectives */}
          <div className="pixel-border pixel-shadow bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-[#111111] pb-2">
              <h3 className="font-pixel text-[10px] text-[#111111]">
                01 / PROJECT OVERVIEW &amp; OBJECTIVES
              </h3>
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={() => onGenerateBlueprint('executiveSummary and objectives')}
                className="font-pixel text-[7px] text-[#397BFF] hover:underline cursor-pointer"
              >
                REGEN SECTION
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8">
                <label className="block font-pixel text-[8px] text-[#555555] mb-1.5">
                  PROJECT TITLE
                </label>
                <input
                  type="text"
                  value={bp.projectTitle}
                  onChange={(e) =>
                    onUpdateBlueprint({ ...bp, projectTitle: e.target.value })
                  }
                  className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 font-bold text-base"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block font-pixel text-[8px] text-[#555555] mb-1.5">
                  DELIVERY PATH
                </label>
                <div className="pixel-border bg-[#FFE45E] px-3 py-2 text-sm font-bold truncate">
                  {bp.selectedScenarioName || 'Standard Scope'}
                </div>
              </div>
            </div>
            <textarea
              rows={3}
              value={bp.executiveSummary}
              onChange={(e) =>
                onUpdateBlueprint({ ...bp, executiveSummary: e.target.value })
              }
              className="w-full pixel-border bg-white px-3 py-2 text-sm leading-relaxed"
            />
            <textarea
              rows={2}
              value={bp.problemStatement}
              onChange={(e) =>
                onUpdateBlueprint({ ...bp, problemStatement: e.target.value })
              }
              className="w-full pixel-border bg-white px-3 py-2 text-sm leading-relaxed"
            />
          </div>

          {/* Sections 2–8 Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[
              {
                key: 'functionalRequirements' as const,
                label: '02 / FUNCTIONAL REQUIREMENTS',
                bg: '#A6D900',
              },
              {
                key: 'nonFunctionalRequirements' as const,
                label: '03 / NON-FUNCTIONAL REQUIREMENTS',
                bg: '#C8F4F9',
              },
              {
                key: 'scopeIn' as const,
                label: '04 / FEATURES & IN-SCOPE',
                bg: '#FFE45E',
              },
              {
                key: 'scopeOut' as const,
                label: '05 / EXPLICIT SCOPE EXCLUSIONS',
                bg: '#FF8500',
              },
              {
                key: 'constraintsAndDependencies' as const,
                label: '06 / CONSTRAINTS & DEPENDENCIES',
                bg: '#FF70B5',
              },
              {
                key: 'acceptanceCriteria' as const,
                label: '07 / ACCEPTANCE CRITERIA',
                bg: '#A6D900',
              },
              {
                key: 'unresolvedQuestions' as const,
                label: '08 / UNRESOLVED QUESTIONS',
                bg: '#F52232',
                lightText: true,
              },
              {
                key: 'userFlows' as const,
                label: 'CORE USER FLOWS',
                bg: '#FFFFFF',
              },
            ].map((section) => (
              <div key={section.key} className="pixel-border pixel-shadow bg-white">
                <div
                  className="px-4 py-2 border-b-2 border-[#111111] flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: section.bg,
                    color: section.lightText ? '#FFFFFF' : '#111111',
                  }}
                >
                  <span className="font-pixel text-[8px]">{section.label}</span>
                  <button
                    type="button"
                    disabled={Boolean(busyLabel)}
                    onClick={() => onGenerateBlueprint(section.key)}
                    className="font-pixel text-[7px] underline cursor-pointer shrink-0"
                  >
                    REGEN
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={(bp[section.key] || []).join('\n')}
                  onChange={(e) => updateList(section.key, e.target.value)}
                  className="w-full p-3.5 text-sm leading-relaxed focus:outline-none bg-white"
                  placeholder="One item per line..."
                />
              </div>
            ))}
          </div>

          {/* Architecture & Milestones */}
          <div className="pixel-border pixel-shadow bg-white p-5 space-y-4">
            <h3 className="font-pixel text-[10px] text-[#111111] border-b-2 border-[#111111] pb-2">
              ARCHITECTURE, STACK &amp; MILESTONES
            </h3>
            <textarea
              rows={3}
              value={bp.architectureNotes}
              onChange={(e) =>
                onUpdateBlueprint({ ...bp, architectureNotes: e.target.value })
              }
              className="w-full pixel-border bg-white px-3 py-2 text-sm leading-relaxed"
            />
            <textarea
              rows={2}
              value={(bp.suggestedStack || []).join('\n')}
              onChange={(e) => updateList('suggestedStack', e.target.value)}
              className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 font-mono-tech text-xs"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {(bp.milestones || []).map((m, idx) => (
                <div key={idx} className="pixel-border bg-[#FAF9F5] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-[8px] text-[#397BFF]">
                      PHASE 0{idx + 1}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#111111]">
                      {m.duration}
                    </span>
                  </div>
                  <div className="font-bold text-[14px] text-[#111111]">{m.phase}</div>
                  <ul className="text-xs text-[#333333] space-y-1">
                    {(m.deliverables || []).map((d, i) => (
                      <li key={i}>• {d}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
