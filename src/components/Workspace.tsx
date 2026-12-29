import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Menu,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AlignmentItem,
  AppView,
  AuthUser,
  BackendSettings,
  Blueprint,
  BriefProject,
  RequirementItem,
  UploadedDocument,
} from '../types/briefaura';
import { extractDocxText } from '../services/api';
import { AuraMascot, LogoMark, PIXEL_IMAGES } from './PixelArt';
import { IntentMapView } from './IntentMapView';
import {
  BriefDetectiveView,
  SmartInterviewView,
  WhatIfView,
} from './DiscoveryModules';
import { AlignmentView, BlueprintView } from './BlueprintModules';

interface WorkspaceProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  projects: BriefProject[];
  activeProject: BriefProject | null;
  onSelectProject: (project: BriefProject, nextView?: AppView) => void;
  onAnalyzeNewProject: (input: {
    title: string;
    rawDescription: string;
    targetDomain: string;
    clientName: string;
    documents: UploadedDocument[];
  }) => Promise<void>;
  onUpdateRequirements: (reqs: RequirementItem[], summaryNote?: string) => void;
  onAnswerQuestion: (id: string, answer: string) => void;
  onRunInterview: (mode: 'integrate' | 'followup') => Promise<void>;
  onSelectScenario: (id: string) => void;
  onRegenerateScenarios: (constraint: string) => Promise<void>;
  onUpdateAlignment: (items: AlignmentItem[], note?: string) => void;
  onRunAlignmentCheck: () => Promise<void>;
  onGenerateBlueprint: (sectionToRegenerate?: string) => Promise<void>;
  onUpdateBlueprint: (bp: Blueprint) => void;
  onSaveProject: () => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onExportPdf: (project: BriefProject) => void;
  settings: BackendSettings;
  onUpdateSettings: (next: BackendSettings) => void;
  onClearCache: () => void;
  onHealthPing: () => Promise<string>;
  busyLabel: string | null;
  errorMessage: string | null;
  onDismissError: () => void;
  toastMessage: string | null;
  currentUser: AuthUser;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  accent: string;
  needsProject?: boolean;
}> = [
  { id: 'home', label: 'Home', accent: '#FFFFFF' },
  { id: 'dashboard', label: 'Dashboard', accent: '#FFFFFF' },
  { id: 'new-project', label: 'New Project', accent: '#FFE45E' },
  { id: 'detective', label: 'Brief Detective', accent: '#A6D900', needsProject: true },
  { id: 'intent-map', label: 'Intent Mapping', accent: '#397BFF', needsProject: true },
  { id: 'interview', label: 'Smart Interview', accent: '#FF8500', needsProject: true },
  { id: 'what-if', label: 'What-If Simulator', accent: '#FF70B5', needsProject: true },
  { id: 'alignment', label: 'Alignment', accent: '#FFE45E', needsProject: true },
  { id: 'blueprint', label: 'Project Blueprint', accent: '#C8F4F9', needsProject: true },
  { id: 'history', label: 'History', accent: '#FFFFFF' },
  { id: 'settings', label: 'Settings', accent: '#FFFFFF' },
];

const WORKFLOW_STAGES: Array<{
  id: string;
  label: string;
  targetView: AppView;
}> = [
  { id: 'extract_text', label: 'Extract', targetView: 'detective' },
  { id: 'extract_requirements', label: 'Reqs', targetView: 'detective' },
  { id: 'classify_requirements', label: 'Classify', targetView: 'detective' },
  { id: 'validate_contradictions', label: 'Validate', targetView: 'detective' },
  { id: 'intent_mapping', label: 'Intent', targetView: 'intent-map' },
  { id: 'smart_questions', label: 'Questions', targetView: 'interview' },
  { id: 'human_approval', label: 'Approval', targetView: 'detective' },
  { id: 'what_if_scenarios', label: 'Scenarios', targetView: 'what-if' },
  { id: 'alignment', label: 'Alignment', targetView: 'alignment' },
  { id: 'blueprint_ready', label: 'Blueprint', targetView: 'blueprint' },
];

const MODULE_VIEWS: AppView[] = [
  'detective',
  'intent-map',
  'interview',
  'what-if',
  'alignment',
  'blueprint',
];

const ANALYSIS_STAGES: Array<{ label: string; pct: number }> = [
  { label: 'ANALYZING YOUR IDEA...', pct: 16 },
  { label: 'EXTRACTING PROJECT REQUIREMENTS...', pct: 32 },
  { label: 'DETECTING MISSING DETAILS...', pct: 48 },
  { label: 'MAPPING CLIENT INTENT...', pct: 64 },
  { label: 'GENERATING SMART QUESTIONS...', pct: 78 },
  { label: 'PREPARING YOUR PROJECT BLUEPRINT...', pct: 90 },
];

const SAMPLE_IDEAS = [
  {
    label: 'Bakery Pre-Order App',
    title: 'Local Bakery Weekend Pre-Order',
    domain: 'Retail & Food',
    desc: 'We run a neighborhood sourdough bakery and sell out every Saturday. We want a simple app where regulars can pre-order loaves by Wednesday, pay online, pick a morning pickup slot, and get a reminder. Staff need an easy list on a tablet to pack orders without paper tickets. Budget is tight and we want to launch before the holiday season.',
  },
  {
    label: 'Clinic Follow-Up Portal',
    title: 'Dental Clinic Patient Portal',
    domain: 'Healthcare',
    desc: 'Our two dental clinics need a patient portal so people can reschedule cleanings, upload insurance cards, and see post-visit care notes. Receptionists spend too much time on phone calls. Everything needs to be super easy for older patients too, and maybe include WhatsApp or SMS reminders plus automated billing later.',
  },
  {
    label: 'Indie Tutor Marketplace',
    title: 'Peer Coding Tutor Studio',
    domain: 'Education',
    desc: 'Students want to book 45-minute coding help sessions with senior university mentors. Mentors set availability, upload recorded notes, and earn payouts every month. We need real-time chat, video calling, ratings, and admin moderation, ideally working smoothly on phones and laptops from day one.',
  },
];

export const Workspace: React.FC<WorkspaceProps> = ({
  view,
  onNavigate,
  projects,
  activeProject,
  onSelectProject,
  onAnalyzeNewProject,
  onUpdateRequirements,
  onAnswerQuestion,
  onRunInterview,
  onSelectScenario,
  onRegenerateScenarios,
  onUpdateAlignment,
  onRunAlignmentCheck,
  onGenerateBlueprint,
  onUpdateBlueprint,
  onSaveProject,
  onDeleteProject,
  onExportPdf,
  settings,
  onUpdateSettings,
  onClearCache,
  onHealthPing,
  busyLabel,
  errorMessage,
  onDismissError,
  toastMessage,
  currentUser,
  onLogout,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // New project form state
  const [newTitle, setNewTitle] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newDomain, setNewDomain] = useState('Web / Software Product');
  const [newDesc, setNewDesc] = useState('');
  const [docs, setDocs] = useState<UploadedDocument[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // History filter
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<string>('all');

  // Health ping result
  const [pingResult, setPingResult] = useState<string | null>(null);

  // Analysis banner stage rotation (estimated; never hits 100% before completion)
  const isAnalyzingBrief = busyLabel === 'ANALYZING YOUR IDEA...';
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    if (!isAnalyzingBrief) {
      setStageIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setStageIdx((prev) =>
        prev < ANALYSIS_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 2400);
    return () => window.clearInterval(timer);
  }, [isAnalyzingBrief]);

  const renderLoadingBanner = (extraClassName: string) => {
    if (!busyLabel) return null;
    const activeStage = isAnalyzingBrief
      ? ANALYSIS_STAGES[stageIdx]
      : { label: busyLabel, pct: 60 };
    const totalBlocks = 10;
    const filledBlocks = Math.min(
      totalBlocks - 1,
      Math.max(1, Math.round((activeStage.pct / 100) * totalBlocks))
    );
    return (
      <div
        role="status"
        aria-live="polite"
        className={`pixel-border pixel-shadow bg-[#FFE45E] px-4 py-3 flex items-center justify-between gap-3 relative overflow-hidden pixel-banner-shimmer ${extraClassName}`}
      >
        <div className="flex items-center gap-3 min-w-0 relative z-10">
          {/* Animated 2x2 pixel chasing indicator */}
          <span
            className="grid grid-cols-2 gap-[2px] w-3.5 h-3.5 shrink-0"
            aria-hidden="true"
          >
            <span className="bg-[#111111] animate-pixel-chase-1" />
            <span className="bg-[#111111] animate-pixel-chase-2" />
            <span className="bg-[#111111] animate-pixel-chase-4" />
            <span className="bg-[#111111] animate-pixel-chase-3" />
          </span>
          <span
            key={activeStage.label}
            className="font-pixel text-[10px] text-[#111111] truncate animate-pixel-stage-in"
          >
            {activeStage.label}
          </span>
        </div>

        {/* Compact pixel progress bar on the right (capped below 100% until complete) */}
        <div className="flex items-center gap-2 shrink-0 relative z-10">
          {isAnalyzingBrief && (
            <span className="hidden sm:inline font-mono-tech text-[10px] font-bold text-[#111111]">
              ~{activeStage.pct}%
            </span>
          )}
          <div className="flex items-center gap-[2px]" aria-hidden="true">
            {Array.from({ length: totalBlocks }).map((_, idx) => {
              const isDone = idx < filledBlocks - 1;
              const isActive = idx === filledBlocks - 1;
              return (
                <span
                  key={idx}
                  className={`w-1.5 h-2.5 border border-[#111111] ${
                    isDone
                      ? 'bg-[#111111]'
                      : isActive
                        ? 'bg-[#111111] animate-pixel-blink'
                        : 'bg-[#FAF9F5]/80'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const handleFileUpload = async (fileList: FileList | null) => {
    if (!fileList) return;
    setUploadError(null);
    const loaded: UploadedDocument[] = [];
    const skipped: string[] = [];
    for (const file of Array.from(fileList)) {
      if (file.size > 4 * 1024 * 1024) {
        skipped.push(`${file.name} (exceeds 4MB limit)`);
        continue;
      }
      const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const isDocx =
        /\.docx$/i.test(file.name) ||
        file.type ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isText =
        file.type.startsWith('text/') ||
        /\.(txt|md|json|csv|xml|yaml|yml)$/i.test(file.name);
      if (isDocx) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        try {
          const extracted = await extractDocxText({
            fileName: file.name,
            base64Data,
          });
          loaded.push({
            id,
            name: file.name,
            mimeType: 'text/plain',
            size: file.size,
            kind: 'text',
            textContent: extracted.textContent,
          });
        } catch {
          skipped.push(`${file.name} (could not read DOCX content)`);
        }
      } else if (isText) {
        const textContent = await file.text();
        loaded.push({
          id,
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          kind: 'text',
          textContent,
        });
      } else if (
        file.type.startsWith('image/') ||
        file.type === 'application/pdf'
      ) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        loaded.push({
          id,
          name: file.name,
          mimeType: file.type,
          size: file.size,
          kind: 'binary',
          base64Data,
        });
      } else {
        skipped.push(`${file.name} (unsupported file type)`);
      }
    }
    if (skipped.length > 0) {
      setUploadError(`Skipped: ${skipped.join(', ')}`);
    }
    if (loaded.length > 0) {
      setDocs((prev) => [...prev, ...loaded].slice(0, 10));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newDesc.trim().length < 10) return;
    await onAnalyzeNewProject({
      title: newTitle.trim(),
      rawDescription: newDesc.trim(),
      targetDomain: newDomain.trim(),
      clientName: newClient.trim(),
      documents: docs,
    });
    setNewTitle('');
    setNewClient('');
    setNewDesc('');
    setDocs([]);
  };

  const navClick = (id: AppView) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const filteredHistory = projects.filter((p) => {
    if (historyFilter !== 'all' && p.status !== historyFilter) return false;
    if (historySearch.trim()) {
      const q = historySearch.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.rawDescription.toLowerCase().includes(q) ||
        (p.clientName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderEmptyProjectPrompt = (moduleTitle: string) => (
    <div className="pixel-border pixel-shadow bg-white p-10 text-center space-y-5 max-w-2xl mx-auto mt-8">
      <div className="flex justify-center">
        <AuraMascot className="w-20 h-20" />
      </div>
      <h2 className="font-pixel text-[14px] sm:text-[16px] text-[#111111]">
        START A PROJECT TO USE {moduleTitle}
      </h2>
      <p className="text-sm text-[#444444] leading-relaxed">
        Drop in a rough project idea (or pick one of your saved projects) and BriefAura will run Gemini AI discovery across all six modules.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('new-project')}
          className="pixel-btn bg-[#FFE45E] px-5 py-3 font-pixel text-[10px] cursor-pointer"
        >
          NEW PROJECT
        </button>
        {projects.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="pixel-btn bg-white px-5 py-3 font-pixel text-[10px] cursor-pointer"
          >
            OPEN SAVED ({projects.length})
          </button>
        )}
      </div>
    </div>
  );

  const renderMainContent = () => {
    switch (view) {
      case 'dashboard': {
        const totalReqs = projects.reduce((acc, p) => acc + p.requirements.length, 0);
        const totalBlueprints = projects.filter((p) => Boolean(p.blueprint)).length;
        const openGaps = projects.reduce(
          (acc, p) =>
            acc +
            p.requirements.filter(
              (r) => r.category === 'missing' || r.category === 'conflicting'
            ).length,
          0
        );
        return (
          <div className="space-y-6">
            <div className="pixel-border pixel-shadow bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-pixel text-[9px] text-[#397BFF] mb-1.5">
                  WORKSPACE OVERVIEW
                </p>
                <h1 className="font-pixel text-[18px] sm:text-[22px] text-[#111111]">
                  PROJECT DASHBOARD
                </h1>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('new-project')}
                className="pixel-btn bg-[#FFE45E] text-[#111111] px-5 py-3 font-pixel text-[10px] flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>NEW PROJECT</span>
              </button>
            </div>

            {/* Colorful Rectangular Metrics Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'SAVED PROJECTS', value: projects.length, bg: '#C8F4F9' },
                { label: 'REQUIREMENTS', value: totalReqs, bg: '#A6D900' },
                { label: 'OPEN GAPS', value: openGaps, bg: '#FF8500' },
                { label: 'BLUEPRINTS', value: totalBlueprints, bg: '#FFE45E' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="pixel-border pixel-shadow p-4"
                  style={{ backgroundColor: stat.bg }}
                >
                  <div className="font-pixel text-[8px] text-[#111111] mb-2">
                    {stat.label}
                  </div>
                  <div className="font-pixel text-[26px] text-[#111111]">
                    {String(stat.value).padStart(2, '0')}
                  </div>
                </div>
              ))}
            </div>

            {/* Active Project Shortcut Grid */}
            {activeProject && (
              <div className="pixel-border pixel-shadow bg-[#FAF9F5] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-pixel text-[8px] text-[#F52232]">
                      ACTIVE PROJECT
                    </span>
                    <h2 className="text-lg font-extrabold text-[#111111]">
                      {activeProject.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('blueprint')}
                    className="pixel-btn bg-[#111111] text-white px-3.5 py-2 font-pixel text-[8px] cursor-pointer"
                  >
                    OPEN BLUEPRINT →
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { view: 'detective' as AppView, title: '01 Detective', img: PIXEL_IMAGES.detective, bg: '#B8DC00' },
                    { view: 'interview' as AppView, title: '02 Interview', img: PIXEL_IMAGES.interview, bg: '#FF8800' },
                    { view: 'intent-map' as AppView, title: '03 Intent Map', img: PIXEL_IMAGES.intentMap, bg: '#1668FA' },
                    { view: 'what-if' as AppView, title: '04 What-If', img: PIXEL_IMAGES.whatIf, bg: '#FF67B1' },
                    { view: 'alignment' as AppView, title: '05 Alignment', img: PIXEL_IMAGES.alignment, bg: '#FFD932' },
                    { view: 'blueprint' as AppView, title: '06 Blueprint', img: PIXEL_IMAGES.blueprint, bg: '#BFF5F7' },
                  ].map((mod) => (
                    <button
                      key={mod.view}
                      type="button"
                      onClick={() => onNavigate(mod.view)}
                      className="pixel-border bg-white overflow-hidden text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
                    >
                      <div
                        className="h-20 flex items-center justify-center border-b-2 border-[#111111]"
                        style={{ backgroundColor: mod.bg }}
                      >
                        <img
                          src={mod.img}
                          alt={mod.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain pixel-crisp"
                        />
                      </div>
                      <div className="p-2 font-pixel text-[8px] text-[#111111] truncate">
                        {mod.title}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Projects */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-pixel text-[12px] text-[#111111]">
                  RECENT PROJECTS
                </h2>
                {projects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="font-pixel text-[8px] text-[#397BFF] hover:underline cursor-pointer"
                  >
                    VIEW ALL →
                  </button>
                )}
              </div>

              {projects.length === 0 ? (
                <div className="pixel-border pixel-shadow bg-white p-10 text-center space-y-4">
                  <div className="flex justify-center">
                    <AuraMascot className="w-20 h-20" />
                  </div>
                  <p className="font-pixel text-[11px] text-[#111111]">
                    YOUR STUDIO DESK IS EMPTY
                  </p>
                  <p className="text-sm text-[#444444] max-w-md mx-auto">
                    Submit your first rough project idea and BriefAura will unpack every confirmed rule, assumption, blind spot, and trade-off.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('new-project')}
                    className="pixel-btn bg-[#FFE45E] px-5 py-3 font-pixel text-[10px] cursor-pointer"
                  >
                    START FIRST PROJECT
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.slice(0, 6).map((p) => (
                    <div
                      key={p.id}
                      className="pixel-border pixel-shadow bg-white p-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-[#555555] mb-1.5 font-mono-tech">
                          <span>{p.targetDomain || 'Product'}</span>
                          <span>{p.status.replace('_', ' ')}</span>
                        </div>
                        <h3 className="font-bold text-[16px] text-[#111111] mb-1.5 line-clamp-1">
                          {p.title}
                        </h3>
                        <p className="text-xs text-[#444444] line-clamp-3 leading-relaxed">
                          {p.executiveTakeaway || p.rawDescription}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t-2 border-[#111111]/10">
                        <span className="font-mono-tech text-[11px] text-[#111111]">
                          {p.requirements.length} reqs · {p.questions.length} Qs
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectProject(p, 'detective')}
                          className="pixel-btn bg-[#A6D900] px-3 py-1.5 font-pixel text-[8px] cursor-pointer"
                        >
                          OPEN
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'new-project':
        return (
          <div className="max-w-4xl space-y-6">
            <div className="pixel-border pixel-shadow bg-[#FFE45E] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="font-pixel text-[9px] text-[#111111] mb-1.5">
                  STEP 01 / INTAKE
                </p>
                <h1 className="font-pixel text-[16px] sm:text-[20px] text-[#111111]">
                  DROP YOUR IDEA
                </h1>
                <p className="text-sm text-[#111111]/90 mt-1">
                  Messy notes, client emails, or rough feature wishlists all work great.
                </p>
              </div>
              <AuraMascot className="hidden sm:block w-16 h-16" animate={false} />
            </div>

            {/* Quick Sample Idea Loaders */}
            <div className="space-y-2">
              <div className="font-pixel text-[8px] text-[#555555]">
                OR TRY A SAMPLE BRIEF:
              </div>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_IDEAS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setNewTitle(s.title);
                      setNewDomain(s.domain);
                      setNewDesc(s.desc);
                    }}
                    className="pixel-border bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#C8F4F9] cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleCreateSubmit}
              className="pixel-border pixel-shadow bg-white p-6 space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-pixel text-[8px] text-[#111111] mb-2">
                    PROJECT TITLE (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Auto-named if empty"
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-pixel text-[8px] text-[#111111] mb-2">
                    CLIENT / STAKEHOLDER
                  </label>
                  <input
                    type="text"
                    value={newClient}
                    onChange={(e) => setNewClient(e.target.value)}
                    placeholder="e.g., Internal Product Team"
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-pixel text-[8px] text-[#111111] mb-2">
                    DOMAIN
                  </label>
                  <input
                    type="text"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="e.g., Retail, Healthcare, SaaS"
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-pixel text-[8px] text-[#111111] mb-2">
                  PROJECT DESCRIPTION *
                </label>
                <textarea
                  rows={7}
                  required
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe the project in your own words. Paste raw client messages, bullet lists, goals, constraints, or half-formed ideas..."
                  className="w-full pixel-border bg-white px-4 py-3 text-[15px] leading-relaxed resize-y"
                />
                <div className="flex justify-between text-xs text-[#555555] mt-1 font-mono-tech">
                  <span>Include any constraints, users, or must-haves you know.</span>
                  <span>{newDesc.length} chars</span>
                </div>
              </div>

              {/* Supporting Document Upload */}
              <div className="space-y-3">
                <label className="block font-pixel text-[8px] text-[#111111]">
                  SUPPORTING DOCUMENTS (TXT, MD, CSV, JSON, PDF, DOCX, PNG, JPG)
                </label>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className="pixel-border border-dashed bg-[#FAF9F5] p-6 text-center cursor-pointer hover:bg-[#C8F4F9]/40 transition-colors"
                >
                  <Upload className="w-6 h-6 mx-auto mb-2 text-[#111111]" />
                  <p className="text-sm font-semibold text-[#111111]">
                    Click to attach or drag &amp; drop files here
                  </p>
                  <p className="text-xs text-[#555555] mt-1">
                    Max 4MB per file · Documents are sandboxed as untrusted source data
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".txt,.md,.json,.csv,.pdf,.docx,image/png,image/jpeg,image/webp"
                    onChange={(e) => handleFileUpload(e.target.files)}
                    className="hidden"
                  />
                </div>

                {uploadError && (
                  <p className="pixel-border bg-[#F52232] text-white px-3 py-2 text-xs font-semibold">
                    {uploadError}
                  </p>
                )}

                {docs.length > 0 && (
                  <div className="space-y-1.5">
                    {docs.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between pixel-border bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <FileText className="w-4 h-4 shrink-0 text-[#397BFF]" />
                          <span className="font-semibold truncate">{d.name}</span>
                          <span className="font-mono-tech text-[#666666]">
                            ({Math.max(1, Math.round(d.size / 1024))} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDocs((prev) => prev.filter((item) => item.id !== d.id))
                          }
                          aria-label={`Remove ${d.name}`}
                          className="p-1 hover:text-[#F52232] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={Boolean(busyLabel) || newDesc.trim().length < 10}
                  className="pixel-btn bg-[#A6D900] text-[#111111] px-6 py-4 font-pixel text-[11px] cursor-pointer shrink-0"
                >
                  {busyLabel || 'ANALYZE WITH GEMINI AI'}
                </button>
                {isAnalyzingBrief ? (
                  renderLoadingBanner('flex-1 min-w-[260px]')
                ) : (
                  <span className="text-xs text-[#555555]">
                    Extracts requirements, intent map, interview questions, scenarios &amp; alignment in one pass.
                  </span>
                )}
              </div>
            </form>
          </div>
        );

      case 'detective':
        return activeProject ? (
          <BriefDetectiveView
            project={activeProject}
            onUpdateRequirements={onUpdateRequirements}
            onGoToInterview={() => onNavigate('interview')}
          />
        ) : (
          renderEmptyProjectPrompt('BRIEF DETECTIVE')
        );

      case 'intent-map':
        return activeProject ? (
          <IntentMapView project={activeProject} />
        ) : (
          renderEmptyProjectPrompt('INTENT MAPPING')
        );

      case 'interview':
        return activeProject ? (
          <SmartInterviewView
            project={activeProject}
            busyLabel={busyLabel}
            onAnswerChange={onAnswerQuestion}
            onRunInterview={onRunInterview}
          />
        ) : (
          renderEmptyProjectPrompt('SMART INTERVIEW')
        );

      case 'what-if':
        return activeProject ? (
          <WhatIfView
            project={activeProject}
            busyLabel={busyLabel}
            onSelectScenario={onSelectScenario}
            onRegenerateScenarios={onRegenerateScenarios}
          />
        ) : (
          renderEmptyProjectPrompt('WHAT-IF LAB')
        );

      case 'alignment':
        return activeProject ? (
          <AlignmentView
            project={activeProject}
            busyLabel={busyLabel}
            onUpdateAlignment={onUpdateAlignment}
            onRunAlignmentCheck={onRunAlignmentCheck}
          />
        ) : (
          renderEmptyProjectPrompt('ALIGNMENT')
        );

      case 'blueprint':
        return activeProject ? (
          <BlueprintView
            project={activeProject}
            busyLabel={busyLabel}
            onGenerateBlueprint={onGenerateBlueprint}
            onUpdateBlueprint={onUpdateBlueprint}
            onExportPdf={() => onExportPdf(activeProject)}
            onSaveProject={onSaveProject}
          />
        ) : (
          renderEmptyProjectPrompt('PROJECT BLUEPRINT')
        );

      case 'history':
        return (
          <div className="space-y-6">
            <div className="pixel-border pixel-shadow bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-pixel text-[9px] text-[#397BFF] mb-1">ARCHIVE</p>
                <h1 className="font-pixel text-[16px] sm:text-[20px] text-[#111111]">
                  PROJECT HISTORY ({projects.length})
                </h1>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('new-project')}
                className="pixel-btn bg-[#FFE45E] px-4 py-2.5 font-pixel text-[9px] cursor-pointer"
              >
                + NEW PROJECT
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter saved projects..."
                className="pixel-border bg-white px-3.5 py-2 text-sm w-full sm:w-80"
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'ALL' },
                  { id: 'analyzed', label: 'ANALYZED' },
                  { id: 'clarifying', label: 'CLARIFYING' },
                  { id: 'blueprint_ready', label: 'BLUEPRINT READY' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilter(f.id)}
                    className={`px-3 py-1.5 pixel-border font-pixel text-[8px] cursor-pointer ${
                      historyFilter === f.id
                        ? 'bg-[#111111] text-white'
                        : 'bg-white text-[#111111] hover:bg-[#FFE45E]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="pixel-border bg-white p-10 text-center space-y-3">
                <FolderOpen className="w-8 h-8 mx-auto text-[#555555]" />
                <p className="font-pixel text-[10px] text-[#111111]">
                  NO PROJECTS FOUND
                </p>
                <p className="text-sm text-[#555555]">
                  Create a new project or adjust your search filter.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredHistory.map((p) => (
                  <div
                    key={p.id}
                    className="pixel-border pixel-shadow-sm bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px] text-[#555555] mb-1">
                        <span className="font-bold text-[#111111]">
                          {p.status.replace('_', ' ').toUpperCase()}
                        </span>
                        <span>·</span>
                        <span>{new Date(p.updatedAt).toLocaleDateString()}</span>
                        <span>·</span>
                        <span>{p.requirements.length} requirements</span>
                      </div>
                      <h3 className="font-bold text-[16px] text-[#111111] truncate">
                        {p.title}
                      </h3>
                      <p className="text-xs text-[#444444] truncate mt-0.5">
                        {p.executiveTakeaway || p.rawDescription}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectProject(p, 'detective')}
                        className="pixel-btn bg-[#A6D900] px-3 py-2 font-pixel text-[8px] cursor-pointer"
                      >
                        OPEN
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportPdf(p)}
                        className="pixel-btn bg-white px-3 py-2 font-pixel text-[8px] flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="pixel-btn bg-white text-[#F52232] px-2.5 py-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'settings':
        return (
          <div className="max-w-3xl space-y-6">
            <div className="pixel-border pixel-shadow bg-white p-5">
              <p className="font-pixel text-[9px] text-[#FF8500] mb-1">CONFIG</p>
              <h1 className="font-pixel text-[16px] sm:text-[20px] text-[#111111]">
                STUDIO SETTINGS
              </h1>
            </div>

            <div className="pixel-border pixel-shadow bg-white p-6 space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#111111] pb-2">
                <h2 className="font-pixel text-[10px] text-[#111111]">
                  ACCOUNT &amp; PRIVATE WORKSPACE
                </h2>
                <button
                  type="button"
                  onClick={onLogout}
                  className="pixel-btn bg-white text-[#F52232] px-3 py-1.5 font-pixel text-[7px] cursor-pointer"
                >
                  SIGN OUT
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="font-pixel text-[7px] text-[#555555] block">FULL NAME</span>
                  <span className="font-bold text-[#111111]">{currentUser.fullName}</span>
                </div>
                <div>
                  <span className="font-pixel text-[7px] text-[#555555] block">USERNAME</span>
                  <span className="font-mono-tech font-bold text-[#111111]">@{currentUser.username}</span>
                </div>
                <div>
                  <span className="font-pixel text-[7px] text-[#555555] block">EMAIL</span>
                  <span className="text-[#111111]">{currentUser.email}</span>
                </div>
                <div>
                  <span className="font-pixel text-[7px] text-[#555555] block">EMAIL STATUS</span>
                  <span className="font-mono-tech text-xs">
                    {currentUser.emailVerified ? 'Verified' : 'Pending verification (set EMAIL_PROVIDER_API_KEY in prod)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pixel-border pixel-shadow bg-white p-6 space-y-5">
              <h2 className="font-pixel text-[10px] text-[#111111] border-b-2 border-[#111111] pb-2">
                PERSISTENCE BACKEND ADAPTER
              </h2>
              <p className="text-sm text-[#444444]">
                BriefAura ships with a modular repository layer matching the Python FastAPI + Groq + LangGraph + MongoDB Atlas backend in <span className="font-mono-tech">backend/app/main.py</span> (Vercel-ready via <span className="font-mono-tech">vercel.json</span>).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'local-server' as const,
                    title: 'Built-In Server Store',
                    desc: 'Express JSON repository + browser cache (zero setup).',
                  },
                  {
                    id: 'fastapi-mongo' as const,
                    title: 'FastAPI + MongoDB',
                    desc: 'Connect your self-hosted Python FastAPI backend URL.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ ...settings, storageMode: opt.id })
                    }
                    className={`text-left pixel-border p-4 cursor-pointer ${
                      settings.storageMode === opt.id
                        ? 'bg-[#FFE45E] pixel-shadow-sm'
                        : 'bg-[#FAF9F5] hover:bg-white'
                    }`}
                  >
                    <div className="font-bold text-sm text-[#111111]">{opt.title}</div>
                    <div className="text-xs text-[#333333] mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>

              {settings.storageMode === 'fastapi-mongo' && (
                <div>
                  <label className="block font-pixel text-[8px] text-[#111111] mb-2">
                    FASTAPI BASE URL
                  </label>
                  <input
                    type="url"
                    value={settings.fastApiBaseUrl}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        fastApiBaseUrl: e.target.value,
                      })
                    }
                    placeholder="Leave blank for same-origin /api (recommended on Vercel)"
                    className="w-full pixel-border bg-white px-3 py-2 font-mono-tech text-sm"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const msg = await onHealthPing();
                    setPingResult(msg);
                  }}
                  className="pixel-btn bg-[#111111] text-white px-4 py-2 font-pixel text-[8px] cursor-pointer"
                >
                  TEST CONNECTION
                </button>
                {pingResult && (
                  <span className="font-mono-tech text-xs text-[#111111]">
                    {pingResult}
                  </span>
                )}
              </div>
            </div>

            <div className="pixel-border pixel-shadow bg-white p-6 space-y-4">
              <h2 className="font-pixel text-[10px] text-[#111111] border-b-2 border-[#111111] pb-2">
                PDF EXPORT DEFAULTS
              </h2>
              <div>
                <label className="block font-pixel text-[8px] text-[#111111] mb-2">
                  AUTHOR / STUDIO NAME
                </label>
                <input
                  type="text"
                  value={settings.defaultAuthor}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, defaultAuthor: e.target.value })
                  }
                  className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.includeEvidenceInPdf}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      includeEvidenceInPdf: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#111111]"
                />
                <span>Include requirement evidence notes in exported PDFs</span>
              </label>
            </div>

            <div className="pixel-border bg-[#FAF9F5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-[#111111]">
                  Clear Browser Cache
                </div>
                <p className="text-xs text-[#555555]">
                  Removes any legacy local browser keys without affecting your private server workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={onClearCache}
                className="pixel-btn bg-white text-[#F52232] px-4 py-2 font-pixel text-[8px] cursor-pointer whitespace-nowrap"
              >
                CLEAR CACHE
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#111111] flex flex-col">
      {/* Top Retro Black Bar */}
      <header className="sticky top-0 z-30 bg-[#111111] text-white border-b-2 border-[#111111]">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle studio menu"
              className="lg:hidden p-1.5 hover:bg-[#FFE45E] hover:text-[#111111] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
            >
              <LogoMark className="w-7 h-7" />
              <span className="font-pixel text-[14px] sm:text-[16px] tracking-tight whitespace-nowrap">
                BRIEFAURA
              </span>
            </button>
            {activeProject && (
              <span className="hidden md:inline-block text-xs text-neutral-300 truncate max-w-[300px] border-l border-neutral-600 pl-3">
                {activeProject.title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-block font-mono-tech text-[11px] text-neutral-300 whitespace-nowrap">
              @{currentUser.username}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hidden sm:flex items-center gap-1.5 font-pixel text-[8px] text-neutral-300 hover:text-[#FFE45E] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>SITE HOME</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:inline-block font-pixel text-[8px] text-[#FF70B5] hover:text-white cursor-pointer whitespace-nowrap"
            >
              LOGOUT
            </button>
            <button
              type="button"
              onClick={() => onNavigate('new-project')}
              className="px-3 py-1.5 bg-[#FFE45E] text-[#111111] font-pixel text-[8px] hover:bg-[#A6D900] transition-colors cursor-pointer whitespace-nowrap"
            >
              + NEW
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Sidebar Navigation (Desktop Fixed + Mobile Drawer) */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-14 left-0 z-40 block' : 'hidden'
          } lg:block w-[240px] shrink-0 bg-white border-r-2 border-[#111111] overflow-y-auto`}
        >
          <div className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navClick(item.id)}
                  className={`w-full text-left px-3 py-2.5 flex items-center gap-2.5 text-[13px] font-bold transition-colors cursor-pointer border-2 ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#111111] border-transparent hover:border-[#111111] hover:bg-[#FAF9F5]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 shrink-0 border border-[#111111]"
                    style={{ backgroundColor: item.accent }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                  {item.needsProject && !activeProject && (
                    <span className="ml-auto text-[10px] opacity-40">•</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="m-3 p-3 bg-[#FAF9F5] pixel-border flex flex-col items-center text-center gap-2">
            <AuraMascot className="w-12 h-12" animate={false} />
            <p className="font-pixel text-[7px] leading-relaxed text-[#111111]">
              {busyLabel ? busyLabel : 'FROM MESSY IDEAS TO CLEAR PROJECTS.'}
            </p>
          </div>
        </aside>

        {/* Backdrop for mobile drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 top-14 bg-black/40 z-30 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1220px]">
          {/* Retro Loading Banner (shown inline beside the button on New Project during analysis) */}
          {busyLabel && !(view === 'new-project' && isAnalyzingBrief) && renderLoadingBanner('mb-5')}

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-5 pixel-border pixel-shadow bg-[#F52232] text-white px-4 py-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss error"
                className="p-0.5 hover:bg-black/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Success Toast */}
          {toastMessage && (
            <div className="mb-5 pixel-border pixel-shadow bg-[#A6D900] text-[#111111] px-4 py-2.5 flex items-center gap-2 text-sm font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* 10-Step Workflow Checkpoint Bar */}
          {activeProject && MODULE_VIEWS.includes(view) && (() => {
            let currentIdx = WORKFLOW_STAGES.findIndex(
              (s) => s.id === activeProject.workflowStep
            );
            if (currentIdx === -1) {
              if (activeProject.blueprint) currentIdx = 9;
              else if (activeProject.alignment.length > 0) currentIdx = 8;
              else if (activeProject.scenarios.length > 0) currentIdx = 7;
              else if (activeProject.questions.length > 0) currentIdx = 5;
              else if (activeProject.requirements.length > 0) currentIdx = 3;
              else currentIdx = 0;
            }
            const hasHumanConfirmed = activeProject.requirements.some(
              (r) => r.confirmationStatus === 'confirmed'
            );
            if (hasHumanConfirmed && currentIdx < 6) {
              currentIdx = 6;
            }
            return (
              <nav
                aria-label="Workflow checkpoints"
                className="mb-5 pixel-border bg-white p-2.5 overflow-x-auto"
              >
                <div className="flex items-center justify-between gap-2 mb-2 px-1">
                  <span className="font-pixel text-[7px] text-[#555555] whitespace-nowrap">
                    WORKFLOW CHECKPOINT
                  </span>
                  <span className="font-mono-tech text-[10px] font-bold text-[#111111] whitespace-nowrap">
                    STEP {currentIdx + 1}/10 · {WORKFLOW_STAGES[currentIdx].label.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1 min-w-[460px]">
                  {WORKFLOW_STAGES.map((stage, idx) => {
                    const isCurrent = idx === currentIdx;
                    const isDone = idx < currentIdx;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => onNavigate(stage.targetView)}
                        title={`Step ${idx + 1}: ${stage.label}`}
                        className={`px-1.5 py-1.5 border-2 border-[#111111] text-center transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#FFE45E] text-[#111111]'
                            : isDone
                            ? 'bg-[#A6D900] text-[#111111]'
                            : 'bg-[#FAF9F5] text-[#666666] hover:bg-white hover:text-[#111111]'
                        }`}
                      >
                        <div className="font-pixel text-[6px] leading-none mb-1">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                        <div className="text-[9px] font-bold leading-none truncate">
                          {stage.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </nav>
            );
          })()}

          {renderMainContent()}
        </main>
      </div>
    </div>
  );
};
