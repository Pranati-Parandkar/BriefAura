import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignmentItem,
  AppView,
  AuthUser,
  BackendSettings,
  Blueprint,
  BriefProject,
  RequirementItem,
  RevisionEntry,
  UploadedDocument,
} from './types/briefaura';
import {
  analyzeProjectIdea,
  generateProjectBlueprint,
  regenerateScenarios,
  runAlignmentCheck,
  runSmartInterview,
} from './services/api';
import {
  clearLocalCache,
  createProjectRepository,
  fetchCurrentUser,
  loadSettings,
  logoutUser,
  saveSettings,
} from './services/repository';
import { exportBlueprintToPdf } from './services/pdfExport';
import { Homepage } from './components/Homepage';
import { Workspace } from './components/Workspace';
import { AuthScreen } from './components/AuthScreen';

function addRevision(
  project: BriefProject,
  actor: 'human' | 'ai',
  module: string,
  summary: string
): RevisionEntry[] {
  const entry: RevisionEntry = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    module,
    summary,
  };
  return [entry, ...(project.revisionHistory || [])].slice(0, 60);
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [settings, setSettings] = useState<BackendSettings>(() => loadSettings());
  const [projects, setProjects] = useState<BriefProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const busyRef = useRef(false);

  const repo = useMemo(() => createProjectRepository(settings), [settings]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Check active cookie session on boot
  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((user) => {
      if (!active) return;
      setCurrentUser(user);
      setAuthChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load private user projects when authenticated
  useEffect(() => {
    if (!currentUser) {
      setProjects([]);
      setActiveProjectId(null);
      return;
    }
    let active = true;
    repo.list().then((items) => {
      if (!active) return;
      setProjects(items);
      if (items.length > 0 && !activeProjectId) {
        setActiveProjectId(items[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [repo, currentUser]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const pendingSaveRef = useRef<{ project: BriefProject; timer: ReturnType<typeof setTimeout> } | null>(null);

  const persistProject = useCallback(
    async (updated: BriefProject, announce?: string) => {
      if (pendingSaveRef.current?.project.id === updated.id) {
        clearTimeout(pendingSaveRef.current.timer);
        pendingSaveRef.current = null;
      }
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        return exists
          ? prev.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prev];
      });
      try {
        await repo.save(updated);
        if (announce) showToast(announce);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to save project to server.');
      }
    },
    [repo, showToast]
  );

  const schedulePersistProject = useCallback(
    (updated: BriefProject) => {
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        return exists
          ? prev.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prev];
      });
      if (pendingSaveRef.current) {
        clearTimeout(pendingSaveRef.current.timer);
      }
      const timer = setTimeout(() => {
        const snap = pendingSaveRef.current?.project;
        pendingSaveRef.current = null;
        if (snap) {
          repo.save(snap).catch((err: any) => {
            setErrorMessage(err?.message || 'Unable to auto-save project.');
          });
        }
      }, 350);
      pendingSaveRef.current = { project: updated, timer };
    },
    [repo]
  );

  const flushPendingSave = useCallback(async () => {
    if (!pendingSaveRef.current) return;
    const { project, timer } = pendingSaveRef.current;
    clearTimeout(timer);
    pendingSaveRef.current = null;
    try {
      await repo.save(project);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to save pending edits.');
    }
  }, [repo]);

  useEffect(() => {
    return () => {
      if (pendingSaveRef.current) {
        clearTimeout(pendingSaveRef.current.timer);
      }
    };
  }, []);

  const handleAnalyzeNewProject = async (input: {
    title: string;
    rawDescription: string;
    targetDomain: string;
    clientName: string;
    documents: UploadedDocument[];
  }) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setErrorMessage(null);
    setBusyLabel('ANALYZING YOUR IDEA...');
    try {
      const result = await analyzeProjectIdea(input);
      const now = new Date().toISOString();
      const newProject: BriefProject = {
        id: `proj-${Date.now()}`,
        ownerId: currentUser?.id,
        title: input.title || result.suggestedTitle || 'Untitled Brief',
        rawDescription: input.rawDescription,
        clientName: input.clientName || undefined,
        targetDomain: input.targetDomain || undefined,
        status: 'analyzed',
        workflowStep: 'smart_questions',
        documents: input.documents,
        executiveTakeaway: result.executiveTakeaway,
        intentDiscovery: result.intentDiscovery,
        requirements: result.requirements,
        intentNodes: result.intentNodes,
        intentEdges: result.intentEdges,
        questions: result.questions,
        scenarios: result.scenarios,
        selectedScenarioId: result.scenarios[1]?.id || result.scenarios[0]?.id,
        alignment: result.alignment,
        blueprint: null,
        revisionHistory: [
          {
            id: `rev-${Date.now()}`,
            timestamp: now,
            actor: 'ai',
            module: 'Brief Detective',
            summary: `Extracted ${result.requirements.length} requirements, ${result.questions.length} P0-P2 questions, and ${result.scenarios.length} scenarios`,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      setActiveProjectId(newProject.id);
      await persistProject(newProject, 'Analysis complete — saved to your private workspace.');
      setView('detective');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Unable to analyze your project idea. Please try again.'
      );
    } finally {
      busyRef.current = false;
      setBusyLabel(null);
    }
  };

  const handleUpdateRequirements = (
    requirements: RequirementItem[],
    summaryNote?: string
  ) => {
    if (!activeProject) return;
    persistProject(
      {
        ...activeProject,
        requirements,
        revisionHistory: summaryNote
          ? addRevision(activeProject, 'human', 'Brief Detective', summaryNote)
          : activeProject.revisionHistory,
      },
      summaryNote
    );
  };

  const handleAnswerQuestion = (id: string, answer: string) => {
    if (!activeProject) return;
    const questions = activeProject.questions.map((q) =>
      q.id === id ? { ...q, answer, answeredAt: new Date().toISOString() } : q
    );
    schedulePersistProject({ ...activeProject, questions, status: 'clarifying' });
  };

  const handleRunInterview = async (mode: 'integrate' | 'followup') => {
    if (!activeProject || busyRef.current) return;
    busyRef.current = true;
    await flushPendingSave();
    setErrorMessage(null);
    setBusyLabel(
      mode === 'followup'
        ? 'DRAFTING FOLLOW-UP QUESTIONS...'
        : 'UPDATING REQUIREMENTS...'
    );
    try {
      const res = await runSmartInterview({
        title: activeProject.title,
        rawDescription: activeProject.rawDescription,
        requirements: activeProject.requirements,
        questions: activeProject.questions,
        mode,
      });
      const existingText = new Set(activeProject.questions.map((q) => q.question));
      const additions = (res.newQuestions || []).filter(
        (q) => !existingText.has(q.question)
      );
      const updated: BriefProject = {
        ...activeProject,
        requirements:
          Array.isArray(res.updatedRequirements) &&
          res.updatedRequirements.length > 0
            ? res.updatedRequirements
            : activeProject.requirements,
        questions: [...activeProject.questions, ...additions],
        status: 'clarifying',
        workflowStep: 'human_approval',
        revisionHistory: addRevision(
          activeProject,
          'ai',
          'Smart Interview',
          res.summaryNote || 'Integrated clarification answers'
        ),
      };
      await persistProject(updated, res.summaryNote || 'Smart Interview updated.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Smart Interview failed.');
    } finally {
      busyRef.current = false;
      setBusyLabel(null);
    }
  };

  const handleSelectScenario = (id: string) => {
    if (!activeProject) return;
    const picked = activeProject.scenarios.find((s) => s.id === id);
    persistProject(
      {
        ...activeProject,
        selectedScenarioId: id,
        workflowStep: 'alignment',
        revisionHistory: addRevision(
          activeProject,
          'human',
          'What-If Lab',
          `Selected delivery scenario: ${picked?.name || id}`
        ),
      },
      picked ? `Selected scenario: ${picked.name}` : 'Scenario updated.'
    );
  };

  const handleRegenerateScenarios = async (customConstraint: string) => {
    if (!activeProject || busyRef.current) return;
    busyRef.current = true;
    setErrorMessage(null);
    setBusyLabel('SIMULATING ALTERNATIVE PATHS...');
    try {
      const res = await regenerateScenarios({
        title: activeProject.title,
        rawDescription: activeProject.rawDescription,
        requirements: activeProject.requirements,
        customConstraint,
      });
      const updated: BriefProject = {
        ...activeProject,
        scenarios: res.scenarios,
        selectedScenarioId: res.scenarios[1]?.id || res.scenarios[0]?.id,
        workflowStep: 'what_if_scenarios',
        revisionHistory: addRevision(
          activeProject,
          'ai',
          'What-If Lab',
          customConstraint
            ? `Simulated scenarios for constraint: ${customConstraint}`
            : 'Regenerated 3 delivery scenarios'
        ),
      };
      await persistProject(updated, 'Generated 3 fresh scenarios.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not regenerate scenarios.');
    } finally {
      busyRef.current = false;
      setBusyLabel(null);
    }
  };

  const handleUpdateAlignment = (alignment: AlignmentItem[], note?: string) => {
    if (!activeProject) return;
    const updated: BriefProject = {
      ...activeProject,
      alignment,
      revisionHistory: note
        ? addRevision(activeProject, 'human', 'Alignment', note)
        : activeProject.revisionHistory,
    };
    if (note) {
      persistProject(updated);
    } else {
      schedulePersistProject(updated);
    }
  };

  const handleRunAlignmentCheck = async () => {
    if (!activeProject || busyRef.current) return;
    busyRef.current = true;
    setErrorMessage(null);
    setBusyLabel('CHECKING CLIENT-DEV ALIGNMENT...');
    try {
      const res = await runAlignmentCheck({
        title: activeProject.title,
        rawDescription: activeProject.rawDescription,
        requirements: activeProject.requirements,
        questions: activeProject.questions,
      });
      await persistProject(
        {
          ...activeProject,
          alignment: res.alignment,
          workflowStep: 'alignment',
          revisionHistory: addRevision(
            activeProject,
            'ai',
            'Alignment',
            `Checked ${res.alignment.length} expectation pairs`
          ),
        },
        'Alignment matrix refreshed.'
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Alignment check failed.');
    } finally {
      busyRef.current = false;
      setBusyLabel(null);
    }
  };

  const handleGenerateBlueprint = async (sectionToRegenerate?: string) => {
    if (!activeProject || busyRef.current) return;
    busyRef.current = true;
    await flushPendingSave();
    setErrorMessage(null);
    setBusyLabel(
      sectionToRegenerate
        ? `REGENERATING ${sectionToRegenerate.toUpperCase()}...`
        : 'ASSEMBLING 8-SECTION BLUEPRINT...'
    );
    try {
      const selectedScenario = activeProject.scenarios.find(
        (s) => s.id === activeProject.selectedScenarioId
      );
      const bp = await generateProjectBlueprint({
        title: activeProject.title,
        rawDescription: activeProject.rawDescription,
        requirements: activeProject.requirements,
        questions: activeProject.questions,
        selectedScenario,
        alignment: activeProject.alignment,
        sectionToRegenerate,
        existingBlueprint: activeProject.blueprint,
      });
      await persistProject(
        {
          ...activeProject,
          blueprint: bp,
          status: 'blueprint_ready',
          workflowStep: 'blueprint_ready',
          revisionHistory: addRevision(
            activeProject,
            'ai',
            'Project Blueprint',
            sectionToRegenerate
              ? `Regenerated section: ${sectionToRegenerate}`
              : 'Generated complete 8-section blueprint'
          ),
        },
        sectionToRegenerate
          ? 'Section refreshed.'
          : 'Blueprint ready for review & PDF export.'
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not generate blueprint.');
    } finally {
      busyRef.current = false;
      setBusyLabel(null);
    }
  };

  const handleUpdateBlueprint = (blueprint: Blueprint) => {
    if (!activeProject) return;
    schedulePersistProject({
      ...activeProject,
      blueprint,
      status: 'blueprint_ready',
    });
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await repo.remove(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (activeProjectId === id) {
        setActiveProjectId(null);
      }
      showToast('Project deleted.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not delete project.');
    }
  };

  const handleExportPdf = (project: BriefProject) => {
    exportBlueprintToPdf(project, {
      author: settings.defaultAuthor,
      includeEvidence: settings.includeEvidenceInPdf,
    });
    showToast('PDF downloaded.');
  };

  const handleUpdateSettings = (next: BackendSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleLogout = async () => {
    await flushPendingSave();
    await logoutUser();
    setCurrentUser(null);
    setProjects([]);
    setActiveProjectId(null);
    setView('home');
  };

  // Public retro pixel-art landing page
  if (view === 'home') {
    return (
      <Homepage
        onNavigate={(next) => {
          setView(next);
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
        projects={projects}
        onOpenProject={(proj, targetView) => {
          setActiveProjectId(proj.id);
          setView(targetView || 'detective');
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
      />
    );
  }

  // Loading auth session check
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center">
        <div className="pixel-border pixel-shadow bg-[#FFE45E] px-6 py-4 font-pixel text-[11px]">
          CHECKING SESSION...
        </div>
      </div>
    );
  }

  // Protected private workspace gate
  if (!currentUser) {
    return (
      <AuthScreen
        onAuthenticated={(user, note) => {
          setCurrentUser(user);
          if (note) showToast(note);
        }}
        onBackHome={() => setView('home')}
      />
    );
  }

  return (
    <Workspace
      view={view}
      onNavigate={(next) => {
        setView(next);
        setErrorMessage(null);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }}
      projects={projects}
      activeProject={activeProject}
      onSelectProject={(proj, targetView) => {
        setActiveProjectId(proj.id);
        setView(targetView || 'detective');
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }}
      onAnalyzeNewProject={handleAnalyzeNewProject}
      onUpdateRequirements={handleUpdateRequirements}
      onAnswerQuestion={handleAnswerQuestion}
      onRunInterview={handleRunInterview}
      onSelectScenario={handleSelectScenario}
      onRegenerateScenarios={handleRegenerateScenarios}
      onUpdateAlignment={handleUpdateAlignment}
      onRunAlignmentCheck={handleRunAlignmentCheck}
      onGenerateBlueprint={handleGenerateBlueprint}
      onUpdateBlueprint={handleUpdateBlueprint}
      onSaveProject={async () => {
        if (!activeProject) return;
        await flushPendingSave();
        await persistProject(
          {
            ...activeProject,
            revisionHistory: addRevision(
              activeProject,
              'human',
              'Project Blueprint',
              'Saved project snapshot'
            ),
          },
          'Project saved.'
        );
      }}
      onDeleteProject={handleDeleteProject}
      onExportPdf={handleExportPdf}
      settings={settings}
      onUpdateSettings={handleUpdateSettings}
      onClearCache={() => {
        clearLocalCache();
        showToast('Browser cache cleared.');
      }}
      onHealthPing={async () => {
        try {
          const res = await repo.healthCheck();
          const model = res.groqModel ? ` · ${res.groqModel}` : '';
          const groqStatus = res.groqConfigured === false ? ' · GROQ_API_KEY missing' : '';
          const count = typeof res.projectsCount === 'number' ? ` · ${res.projectsCount} projects` : '';
          return `Connected: ${res.service}${model}${groqStatus}${count}`;
        } catch (err: any) {
          return `Offline: ${err?.message || 'Unable to reach endpoint'}`;
        }
      }}
      busyLabel={busyLabel}
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage(null)}
      toastMessage={toastMessage}
      currentUser={currentUser}
      onLogout={handleLogout}
    />
  );
}
