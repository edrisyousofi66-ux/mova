import { useCallback, useEffect, useState } from 'react';
import {
  CustomTransitionDefinition,
  DEFAULT_SETTINGS,
  DEFAULT_TRACKS,
  LanguageCode,
  MovaProject,
  MovaSettings,
  normalizeClip,
} from './types/mova';
import { isRtlLanguage, TRANSLATIONS } from './i18n/translations';
import { WelcomeScreen } from './components/WelcomeScreen';
import { EditorWorkspace } from './components/EditorWorkspace';
import { NewProjectModal } from './components/NewProjectModal';
import { SettingsModal } from './components/SettingsModal';
import { SourceExplorerModal } from './components/SourceExplorerModal';

const STORAGE_PROJECTS_KEY = 'mova_phase1_projects_v1';
const STORAGE_SETTINGS_KEY = 'mova_phase1_settings_v1';
const STORAGE_CUSTOM_TRANSITIONS_KEY = 'mova_custom_transitions_v1';
const STORAGE_RECOVERY_KEY = 'mova_autosave_recovery_v1';

function upgradeProjectSchema(raw: Partial<MovaProject>): MovaProject {
  const now = new Date().toISOString();
  return {
    id: raw.id || `proj_${Date.now()}`,
    name: raw.name || 'MOVA Sequence',
    savePath: raw.savePath || '',
    width: raw.width || 1920,
    height: raw.height || 1080,
    frameRate: raw.frameRate || 30,
    previewQuality: raw.previewQuality || 'half',
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
    tracks:
      Array.isArray(raw.tracks) && raw.tracks.length > 0
        ? raw.tracks.map((tr) => ({ ...tr, hidden: tr.hidden ?? false }))
        : DEFAULT_TRACKS.map((tr) => ({ ...tr })),
    clips: Array.isArray(raw.clips) ? raw.clips.map((c) => normalizeClip(c)) : [],
    subtitles: Array.isArray(raw.subtitles) ? raw.subtitles : [],
    mediaCatalog: Array.isArray(raw.mediaCatalog) ? raw.mediaCatalog : [],
    markers: Array.isArray(raw.markers) ? raw.markers : [],
  };
}

function loadSavedProjects(): MovaProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(upgradeProjectSchema) : [];
  } catch {
    return [];
  }
}

function loadSavedSettings(): MovaSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadCustomTransitions(): CustomTransitionDefinition[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_TRANSITIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadRecoveryDraft(): MovaProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_RECOVERY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MovaProject>;
    if (!parsed || !parsed.name) return null;
    return upgradeProjectSchema(parsed);
  } catch {
    return null;
  }
}

export default function App() {
  const [settings, setSettings] = useState<MovaSettings>(loadSavedSettings);
  const [recentProjects, setRecentProjects] = useState<MovaProject[]>(loadSavedProjects);
  const [customTransitions, setCustomTransitions] =
    useState<CustomTransitionDefinition[]>(loadCustomTransitions);
  const [activeProject, setActiveProject] = useState<MovaProject | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<MovaProject | null>(loadRecoveryDraft);
  const [importError, setImportError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // Real Undo/Redo History Stack for Active Project
  const [undoStack, setUndoStack] = useState<MovaProject[]>([]);
  const [redoStack, setRedoStack] = useState<MovaProject[]>([]);

  // Modals
  const [showNewProject, setShowNewProject] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSourceExplorer, setShowSourceExplorer] = useState(false);

  const t = TRANSLATIONS[settings.language];
  const isRtl = isRtlLanguage(settings.language);

  useEffect(() => {
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = settings.language;
    document.documentElement.dataset.theme = settings.theme;
    const clampedScale = Math.max(0.85, Math.min(1.25, settings.uiScale || 1));
    document.documentElement.style.setProperty('--mova-ui-scale', String(clampedScale));
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, isRtl]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(recentProjects));
  }, [recentProjects]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CUSTOM_TRANSITIONS_KEY, JSON.stringify(customTransitions));
  }, [customTransitions]);

  const handleLanguageChange = (lang: LanguageCode) => {
    setSettings((prev) => ({ ...prev, language: lang }));
  };

  const handleCreateProject = (params: {
    name: string;
    savePath: string;
    width: number;
    height: number;
    frameRate: number;
  }) => {
    const now = new Date().toISOString();
    const safeFile = params.name.replace(/[^a-zA-Z0-9_\-\s\u0600-\u06FF]/g, '_');
    const newProj: MovaProject = {
      id: `proj_${Date.now()}`,
      name: params.name,
      savePath: `${params.savePath}\\${safeFile}.movaproj`,
      width: params.width,
      height: params.height,
      frameRate: params.frameRate,
      createdAt: now,
      updatedAt: now,
      tracks: DEFAULT_TRACKS.map((tr) => ({ ...tr })),
      clips: [],
      subtitles: [],
      markers: [],
    };
    setRecentProjects((prev) => [newProj, ...prev.filter((p) => p.id !== newProj.id)].slice(0, 12));
    setActiveProject(newProj);
    setUndoStack([]);
    setRedoStack([]);
    setDirty(false);
    setShowNewProject(false);
  };

  const handleOpenProject = (proj: MovaProject) => {
    setActiveProject(upgradeProjectSchema(proj));
    setUndoStack([]);
    setRedoStack([]);
    setDirty(false);
  };

  const handleImportProjectFile = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<MovaProject>;
      if (!parsed || typeof parsed !== 'object' || !parsed.name) {
        setImportError(
          settings.language === 'en'
            ? `Invalid MOVA project file: "${file.name}" is missing a project name.`
            : `فایل پروژه نامعتبر است: «${file.name}» ساختار استاندارد MOVA ندارد.`
        );
        return;
      }
      const loaded = upgradeProjectSchema({
        ...parsed,
        savePath: parsed.savePath || `${settings.defaultProjectPath}\\${file.name}`,
      });
      setRecentProjects((prev) => [loaded, ...prev.filter((p) => p.id !== loaded.id)].slice(0, 12));
      setActiveProject(loaded);
      setUndoStack([]);
      setRedoStack([]);
      setDirty(false);
      localStorage.removeItem(STORAGE_RECOVERY_KEY);
      setRecoveryDraft(null);
    } catch {
      setImportError(
        settings.language === 'en'
          ? `Could not parse "${file.name}". Please select a valid .movaproj or .json project file.`
          : `خواندن فایل «${file.name}» ممکن نشد. لطفاً یک فایل معتبر .movaproj یا .json انتخاب کنید.`
      );
    }
  };

  const handleSaveProject = useCallback(() => {
    if (!activeProject) return;
    const updated: MovaProject = {
      ...activeProject,
      updatedAt: new Date().toISOString(),
    };
    setActiveProject(updated);
    setRecentProjects((prev) => [updated, ...prev.filter((p) => p.id !== updated.id)].slice(0, 12));
    localStorage.removeItem(STORAGE_RECOVERY_KEY);
    setRecoveryDraft(null);
    setDirty(false);
  }, [activeProject]);

  const handleSaveProjectAs = useCallback(
    (newName: string) => {
      if (!activeProject) return;
      const trimmed = newName.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const safeFile = trimmed.replace(/[^a-zA-Z0-9_\-\s\u0600-\u06FF]/g, '_');
      const copy: MovaProject = {
        ...activeProject,
        id: `proj_${Date.now()}`,
        name: trimmed,
        savePath: `${settings.defaultProjectPath}\\${safeFile}.movaproj`,
        createdAt: now,
        updatedAt: now,
      };
      setActiveProject(copy);
      setRecentProjects((prev) => [copy, ...prev.filter((p) => p.id !== copy.id)].slice(0, 12));
      localStorage.removeItem(STORAGE_RECOVERY_KEY);
      setRecoveryDraft(null);
      setDirty(false);
    },
    [activeProject, settings.defaultProjectPath]
  );

  const handleRecoverDraft = () => {
    if (!recoveryDraft) return;
    setActiveProject(recoveryDraft);
    setUndoStack([]);
    setRedoStack([]);
    setDirty(true);
    setImportError(null);
  };

  const handleDiscardRecoveryDraft = () => {
    localStorage.removeItem(STORAGE_RECOVERY_KEY);
    setRecoveryDraft(null);
  };

  const handleExportProjectJson = useCallback(() => {
    if (!activeProject) return;
    const updated: MovaProject = {
      ...activeProject,
      updatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(updated, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${updated.name.replace(/\s+/g, '_')}.movaproj.json`;
    a.click();
    URL.revokeObjectURL(url);
    handleSaveProject();
  }, [activeProject, handleSaveProject]);

  const handleUpdateProject = useCallback(
    (updater: (prev: MovaProject) => MovaProject, recordUndo = false) => {
      setActiveProject((prev) => {
        if (!prev) return prev;
        if (recordUndo) {
          setUndoStack((stack) => [...stack.slice(-49), prev]);
          setRedoStack([]);
        }
        return updater(prev);
      });
      setDirty(true);
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (!activeProject || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, activeProject]);
    setActiveProject(previous);
    setDirty(true);
  }, [activeProject, undoStack]);

  const handleRedo = useCallback(() => {
    if (!activeProject || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, activeProject]);
    setActiveProject(next);
    setDirty(true);
  }, [activeProject, redoStack]);

  const handleSaveCustomTransition = (def: CustomTransitionDefinition) => {
    setCustomTransitions((prev) => [def, ...prev.filter((c) => c.id !== def.id)]);
  };

  const handleDeleteCustomTransition = (id: string) => {
    setCustomTransitions((prev) => prev.filter((c) => c.id !== id));
  };

  // Immediate autosave recovery snapshot while dirty (protects against crash/reload before save)
  useEffect(() => {
    if (!activeProject || !dirty) return;
    try {
      localStorage.setItem(STORAGE_RECOVERY_KEY, JSON.stringify(activeProject));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [activeProject, dirty]);

  // Auto-save timer when project is open & dirty
  useEffect(() => {
    if (!activeProject || !dirty) return;
    const timer = window.setInterval(() => {
      handleSaveProject();
    }, Math.max(30, settings.autoSaveIntervalSec) * 1000);
    return () => window.clearInterval(timer);
  }, [activeProject, dirty, settings.autoSaveIntervalSec, handleSaveProject]);

  // Global keyboard shortcuts (Ctrl+S, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's' && activeProject) {
        e.preventDefault();
        handleSaveProject();
      } else if (key === 'z' && activeProject) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (key === 'y' && activeProject) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject, handleSaveProject, handleUndo, handleRedo]);

  return (
    <div className="h-screen w-screen overflow-hidden">
      {!activeProject ? (
        <WelcomeScreen
          t={t}
          language={settings.language}
          isRtl={isRtl}
          recentProjects={recentProjects}
          recoveryDraft={recoveryDraft}
          importError={importError}
          onClearImportError={() => setImportError(null)}
          onRecoverDraft={handleRecoverDraft}
          onDiscardRecoveryDraft={handleDiscardRecoveryDraft}
          onChangeLanguage={handleLanguageChange}
          onNewProject={() => setShowNewProject(true)}
          onOpenProject={handleOpenProject}
          onImportProjectFile={handleImportProjectFile}
          onDeleteRecentProject={(id) =>
            setRecentProjects((prev) => prev.filter((p) => p.id !== id))
          }
          onOpenSettings={() => setShowSettings(true)}
        />
      ) : (
        <EditorWorkspace
          t={t}
          language={settings.language}
          project={activeProject}
          customTransitions={customTransitions}
          dirty={dirty}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onChangeLanguage={handleLanguageChange}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSaveProject={handleSaveProject}
          onSaveProjectAs={handleSaveProjectAs}
          onImportProjectFile={handleImportProjectFile}
          onExportProjectJson={handleExportProjectJson}
          onNewProject={() => setShowNewProject(true)}
          onReturnWelcome={() => {
            if (dirty) handleSaveProject();
            setActiveProject(null);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onOpenSourceExplorer={() => setShowSourceExplorer(true)}
          onUpdateProject={handleUpdateProject}
          onSaveCustomTransition={handleSaveCustomTransition}
          onDeleteCustomTransition={handleDeleteCustomTransition}
        />
      )}

      {showNewProject && (
        <NewProjectModal
          t={t}
          defaultPath={settings.defaultProjectPath}
          onClose={() => setShowNewProject(false)}
          onCreate={handleCreateProject}
        />
      )}

      {showSettings && (
        <SettingsModal
          t={t}
          settings={settings}
          onUpdate={setSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showSourceExplorer && (
        <SourceExplorerModal onClose={() => setShowSourceExplorer(false)} />
      )}
    </div>
  );
}
