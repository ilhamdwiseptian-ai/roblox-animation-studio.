import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Clapperboard,
  Download,
  Home,
  Music,
  Menu,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Subtitles,
  Users,
  Volume2,
  VolumeX,
  X,
  Sparkles,
} from 'lucide-react';
import {
  AspectRatio,
  AssetCatalogItem,
  BackendStatusResponse,
  CharacterProfile,
  EnvironmentPresetId,
  SceneItem,
  StudioProject,
} from './types/studio';
import {
  DEFAULT_CHARACTERS,
  MAX_PROJECT_DURATION,
} from './lib/catalog';
import {
  buildProjectFromAiResponse,
  clampScenesToMaxDuration,
  createConnectedScene,
  createStarterProject,
  formatTimecode,
  generateLocalStory,
  getProjectDuration,
  getRemainingDurationBudget,
  getSceneAtTime,
  makeId,
  validateImportedProject,
} from './lib/studioMath';
import {
  deleteCharacter,
  deleteProject,
  loadAllCharacters,
  loadAllProjects,
  saveCharacter,
  saveProject,
} from './lib/indexedDb';
import { fetchBackendStatus, requestAiStory, requestElevenLabsSpeech, getGeminiApiKey, saveGeminiApiKey } from './lib/apiClient';
import {
  ProceduralBgm,
  getAvailableVoices,
  speakDialogue,
  stopVoiceOver,
} from './lib/audioEngine';
import { DashboardView } from './components/DashboardView';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { TimelineBar } from './components/TimelineBar';
import { SceneInspector } from './components/SceneInspector';
import { CharacterManagerView } from './components/CharacterManagerView';
import { AssetLibraryView } from './components/AssetLibraryView';
import { ExportModal } from './components/ExportModal';

type AppTab = 'dashboard' | 'studio' | 'characters' | 'assets';

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'dashboard';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'studio';
  return 'dashboard';
}

export default function App() {
  const [tab, setTab] = useState<AppTab>(getInitialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [characters, setCharacters] = useState<CharacterProfile[]>(DEFAULT_CHARACTERS);
  const [selectedSceneId, setSelectedSceneId] = useState<string>('');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceOverEnabled, setVoiceOverEnabled] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendStatusResponse>({
    ok: false,
    geminiConfigured: false,
    model: 'gemini-helium',
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const viewportRef = useRef<Viewport3DHandle | null>(null);
  const bgmRef = useRef<ProceduralBgm | null>(null);
  const lastSpokenSceneRef = useRef<string>('');
  const elevenAudioRef = useRef<HTMLAudioElement | null>(null);
  const elevenAudioUrlRef = useRef<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  }, []);

  // Load IndexedDB data and check backend Gemini status on boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedProjects, loadedChars, status] = await Promise.all([
          loadAllProjects(),
          loadAllCharacters(),
          fetchBackendStatus(),
        ]);
        if (!active) return;
        setProjects(loadedProjects);
        setCharacters(loadedChars);
        setBackendStatus(status);
        const firstProj = loadedProjects[0] || createStarterProject();
        setActiveProjectId(firstProj.id);
        setSelectedSceneId(firstProj.scenes[0]?.id || '');
      } catch {
        const fallback = createStarterProject();
        setProjects([fallback]);
        setActiveProjectId(fallback.id);
        setSelectedSceneId(fallback.scenes[0]?.id || '');
      } finally {
        if (active) setReady(true);
      }
    })();

    const syncVoices = () => setAvailableVoices(getAvailableVoices());
    syncVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    }

    return () => {
      active = false;
      stopVoiceOver();
      elevenAudioRef.current?.pause();
      if (elevenAudioUrlRef.current) URL.revokeObjectURL(elevenAudioUrlRef.current);
      bgmRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
      }
    };
  }, []);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0] || null;
  }, [projects, activeProjectId]);

  const totalDuration = useMemo(
    () => (activeProject ? getProjectDuration(activeProject.scenes) : 0),
    [activeProject]
  );

  const playheadInfo = useMemo(() => {
    if (!activeProject) {
      return { segment: null, localTime: 0, progress: 0, totalDuration: 0 };
    }
    return getSceneAtTime(activeProject.scenes, currentTime);
  }, [activeProject, currentTime]);

  const currentScene = useMemo(() => {
    if (!activeProject) return null;
    if (isPlaying && playheadInfo.segment) return playheadInfo.segment.scene;
    return (
      activeProject.scenes.find((s) => s.id === selectedSceneId) ||
      playheadInfo.segment?.scene ||
      activeProject.scenes[0] ||
      null
    );
  }, [activeProject, isPlaying, playheadInfo.segment, selectedSceneId]);

  const updateProjectState = useCallback((updated: StudioProject) => {
    const withDuration: StudioProject = {
      ...updated,
      targetDuration: getProjectDuration(updated.scenes),
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => prev.map((p) => (p.id === withDuration.id ? withDuration : p)));
    void saveProject(withDuration);
  }, []);

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying || !activeProject) {
      bgmRef.current?.stop();
      stopVoiceOver();
      elevenAudioRef.current?.pause();
      lastSpokenSceneRef.current = '';
      return;
    }

    if (activeProject.bgmEnabled) {
      const bgm = new ProceduralBgm();
      bgmRef.current = bgm;
      bgm.start(activeProject.bgmMood, false);
    }

    let rafId = 0;
    let lastWall = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastWall) / 1000);
      lastWall = now;

      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      bgmRef.current?.stop();
      stopVoiceOver();
      elevenAudioRef.current?.pause();
    };
  }, [isPlaying, activeProject?.id, activeProject?.bgmEnabled, activeProject?.bgmMood, totalDuration]);

  // Speak active scene dialogue once when playback enters that scene
  useEffect(() => {
    if (!isPlaying || !voiceOverEnabled || !playheadInfo.segment) return;
    const activeScene = playheadInfo.segment.scene;
    if (lastSpokenSceneRef.current === activeScene.id) return;
    lastSpokenSceneRef.current = activeScene.id;
    setSelectedSceneId(activeScene.id);
    elevenAudioRef.current?.pause();
    if (elevenAudioUrlRef.current) {
      URL.revokeObjectURL(elevenAudioUrlRef.current);
      elevenAudioUrlRef.current = null;
    }

    if (activeScene.narratorEnabled && activeScene.dialogue.trim()) {
      const speaker =
        characters.find((c) => c.id === activeScene.speakerId) ||
        characters.find((c) => c.id === activeScene.actors[0]?.characterId);
      const voiceId = speaker?.elevenLabsVoiceId || '';
      const speakWithFallback = () => speakDialogue(activeScene.dialogue, speaker, selectedVoiceURI, activeScene.voiceStyle || 'natural');
      if (!voiceId && !backendStatus.elevenLabsNarratorConfigured) {
        speakWithFallback();
      } else void requestElevenLabsSpeech(activeScene.dialogue, voiceId)
        .then(async (blob) => {
          if (lastSpokenSceneRef.current !== activeScene.id) return;
          if (elevenAudioUrlRef.current) URL.revokeObjectURL(elevenAudioUrlRef.current);
          const url = URL.createObjectURL(blob);
          elevenAudioUrlRef.current = url;
          const audio = new Audio(url);
          elevenAudioRef.current = audio;
          audio.onended = () => {
            URL.revokeObjectURL(url);
            if (elevenAudioUrlRef.current === url) elevenAudioUrlRef.current = null;
          };
          await audio.play();
        })
        .catch(() => {
          if (lastSpokenSceneRef.current === activeScene.id) speakWithFallback();
        });
    }
  }, [isPlaying, voiceOverEnabled, playheadInfo.segment?.scene.id, characters, selectedVoiceURI]);

  // Handlers
  const handleGenerateProject = async (opts: {
    theme: string;
    targetDuration: number;
    aspectRatio: AspectRatio;
    style: EnvironmentPresetId;
    mode: 'gemini' | 'local';
  }) => {
    setGenerationError(null);
    setIsGenerating(true);
    setIsPlaying(false);
    try {
      let newProject: StudioProject;
      if (opts.mode === 'gemini') {
        if (!getGeminiApiKey()) { const entered = window.prompt('Masukkan Gemini API Key. Kunci disimpan hanya di perangkat ini:'); if (!entered?.trim()) throw new Error('Gemini API Key belum dimasukkan.'); saveGeminiApiKey(entered); }
        const aiResult = await requestAiStory({
          theme: opts.theme,
          targetDuration: opts.targetDuration,
          style: opts.style,
          characters: characters.map((c) => ({ id: c.id, name: c.name, role: c.role })),
        });
        newProject = buildProjectFromAiResponse(
          opts.theme,
          opts.aspectRatio,
          aiResult,
          characters
        );
      } else {
        const local = generateLocalStory(
          opts.theme,
          opts.targetDuration,
          opts.style,
          characters
        );
        newProject = { ...local, aspectRatio: opts.aspectRatio };
      }

      await saveProject(newProject);
      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setSelectedSceneId(newProject.scenes[0]?.id || '');
      setCurrentTime(0);
      setTab('studio');
      showNotice(
        opts.mode === 'gemini'
          ? 'Cerita Gemini AI berhasil dibuat dan disimpan.'
          : 'Proyek berhasil dibuat dari Generator Lokal.'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal membuat proyek baru. Silakan coba lagi.';
      setGenerationError(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenProject = (proj: StudioProject) => {
    setIsPlaying(false);
    setActiveProjectId(proj.id);
    setSelectedSceneId(proj.scenes[0]?.id || '');
    setCurrentTime(0);
    setTab('studio');
  };

  const handleDuplicateProject = async (proj: StudioProject) => {
    const now = new Date().toISOString();
    const copy: StudioProject = {
      ...proj,
      id: makeId('proj'),
      title: `${proj.title} (Salinan)`,
      scenes: proj.scenes.map((s) => ({ ...s, id: makeId('scene') })),
      createdAt: now,
      updatedAt: now,
    };
    await saveProject(copy);
    setProjects((prev) => [copy, ...prev]);
    showNotice('Proyek berhasil diduplikat.');
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (remaining.length === 0) {
        const starter = createStarterProject();
        void saveProject(starter);
        setActiveProjectId(starter.id);
        setSelectedSceneId(starter.scenes[0]?.id || '');
        return [starter];
      }
      if (activeProjectId === id) {
        setActiveProjectId(remaining[0].id);
        setSelectedSceneId(remaining[0].scenes[0]?.id || '');
      }
      return remaining;
    });
    showNotice('Proyek dihapus dari IndexedDB.');
  };

  const handleExportProjectJson = (proj: StudioProject) => {
    const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proj.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Backup JSON proyek diunduh.');
  };

  const handleImportProjectFile = async (file: File) => {
    try {
      const raw = JSON.parse(await file.text());
      const imported = validateImportedProject(raw);
      if (!imported) {
        showNotice('File JSON tidak valid untuk proyek studio.');
        return;
      }
      await saveProject(imported);
      setProjects((prev) => [imported, ...prev]);
      setActiveProjectId(imported.id);
      setSelectedSceneId(imported.scenes[0]?.id || '');
      setTab('studio');
      showNotice(`Proyek "${imported.title}" berhasil diimpor.`);
    } catch {
      showNotice('Gagal membaca file JSON.');
    }
  };

  const handleUpdateScene = (updatedScene: SceneItem) => {
    if (!activeProject) return;
    const nextScenes = clampScenesToMaxDuration(
      activeProject.scenes.map((s) => (s.id === updatedScene.id ? updatedScene : s)),
      MAX_PROJECT_DURATION
    );
    updateProjectState({ ...activeProject, scenes: nextScenes });
  };

  const handleAddScene = () => {
    if (!activeProject) return;
    const remaining = getRemainingDurationBudget(activeProject.scenes);
    if (remaining < 2) {
      showNotice('Batas maksimal 60 detik telah tercapai.');
      return;
    }
    const prevScene = activeProject.scenes[activeProject.scenes.length - 1];
    const connected = createConnectedScene(prevScene, characters, remaining);
    const nextScenes = clampScenesToMaxDuration([...activeProject.scenes, connected]);
    updateProjectState({ ...activeProject, scenes: nextScenes });
    setSelectedSceneId(connected.id);
    const startOfNew = getProjectDuration(activeProject.scenes);
    setCurrentTime(startOfNew);
    showNotice('Scene baru ditambahkan & terhubung dengan scene sebelumnya.');
  };

  const handleDuplicateScene = (sceneId: string) => {
    if (!activeProject) return;
    const remaining = getRemainingDurationBudget(activeProject.scenes);
    if (remaining < 2) {
      showNotice('Durasi sudah mencapai batas 60 detik.');
      return;
    }
    const idx = activeProject.scenes.findIndex((s) => s.id === sceneId);
    if (idx < 0) return;
    const src = activeProject.scenes[idx];
    const clone: SceneItem = {
      ...src,
      id: makeId('scene'),
      title: `${src.title} (Copy)`,
      duration: Math.min(src.duration, remaining),
      actors: src.actors.map((a) => ({ ...a, id: makeId('actor') })),
      props: src.props.map((p) => ({ ...p, id: makeId('prop') })),
    };
    const nextScenes = [...activeProject.scenes];
    nextScenes.splice(idx + 1, 0, clone);
    updateProjectState({
      ...activeProject,
      scenes: clampScenesToMaxDuration(nextScenes),
    });
    setSelectedSceneId(clone.id);
    showNotice('Scene berhasil diduplikat.');
  };

  const handleDeleteScene = (sceneId: string) => {
    if (!activeProject || activeProject.scenes.length <= 1) return;
    const nextScenes = activeProject.scenes.filter((s) => s.id !== sceneId);
    updateProjectState({ ...activeProject, scenes: nextScenes });
    setSelectedSceneId(nextScenes[0]?.id || '');
    setCurrentTime(0);
    showNotice('Scene dihapus.');
  };

  const handleMoveScene = (sceneId: string, dir: -1 | 1) => {
    if (!activeProject) return;
    const idx = activeProject.scenes.findIndex((s) => s.id === sceneId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= activeProject.scenes.length) return;
    const nextScenes = [...activeProject.scenes];
    const [moved] = nextScenes.splice(idx, 1);
    nextScenes.splice(target, 0, moved);
    updateProjectState({ ...activeProject, scenes: nextScenes });
  };

  const handleSaveCharacter = async (char: CharacterProfile) => {
    await saveCharacter(char);
    setCharacters((prev) => {
      const exists = prev.some((c) => c.id === char.id);
      return exists ? prev.map((c) => (c.id === char.id ? char : c)) : [...prev, char];
    });
  };

  const handleDeleteCharacter = async (id: string) => {
    await deleteCharacter(id);
    setCharacters((prev) => prev.filter((c) => c.id !== id));
    showNotice('Karakter dihapus.');
  };

  const handleAddCharacterToScene = (ch: CharacterProfile) => {
    if (!activeProject || !currentScene) return;
    const offset = (currentScene.actors.length - 1) * 1.4;
    const updated: SceneItem = {
      ...currentScene,
      actors: [
        ...currentScene.actors,
        {
          id: makeId('actor'),
          characterId: ch.id,
          x: Math.max(-4, Math.min(4, offset)),
          z: 0,
          rotationY: 0,
          animation: 'wave',
          expression: ch.defaultExpression,
        },
      ],
    };
    handleUpdateScene(updated);
    setSelectedSceneId(updated.id);
    setTab('studio');
    showNotice(`${ch.name} ditambahkan ke "${updated.title}".`);
  };

  const handleAddAssetToScene = (item: AssetCatalogItem) => {
    if (!activeProject || !currentScene) return;
    const updated: SceneItem = {
      ...currentScene,
      props: [
        ...currentScene.props,
        {
          id: makeId('prop'),
          assetType: item.type,
          label: item.label,
          x: Math.round(((currentScene.props.length % 5) - 2) * 2.1 * 10) / 10,
          z: -2.4,
          rotationY: 0,
          scale: item.defaultScale,
          color: item.defaultColor,
        },
      ],
    };
    handleUpdateScene(updated);
    setSelectedSceneId(updated.id);
    setTab('studio');
    showNotice(`${item.label} ditambahkan ke "${updated.title}".`);
  };

  const handleStepScene = (dir: -1 | 1) => {
    if (!activeProject) return;
    setIsPlaying(false);
    const idx = activeProject.scenes.findIndex((s) => s.id === (currentScene?.id || ''));
    const nextIdx = Math.max(0, Math.min(activeProject.scenes.length - 1, idx + dir));
    const targetScene = activeProject.scenes[nextIdx];
    let offset = 0;
    for (let i = 0; i < nextIdx; i += 1) offset += activeProject.scenes[i].duration;
    setSelectedSceneId(targetScene.id);
    setCurrentTime(offset);
  };

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'studio', label: 'Studio', icon: Clapperboard },
    { id: 'characters', label: 'Karakter', icon: Users },
    { id: 'assets', label: 'Aset', icon: Box },
  ];

  const activeSpeakerName = useMemo(() => {
    if (!currentScene) return undefined;
    return characters.find((c) => c.id === currentScene.speakerId)?.name;
  }, [currentScene, characters]);

  const localSceneTime =
    isPlaying && playheadInfo.segment?.scene.id === currentScene?.id
      ? playheadInfo.localTime
      : (() => {
          if (!activeProject || !currentScene) return 0;
          let acc = 0;
          for (const s of activeProject.scenes) {
            if (s.id === currentScene.id) {
              return Math.max(0, Math.min(s.duration, currentTime - acc));
            }
            acc += s.duration;
          }
          return 0;
        })();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1115] text-sm text-slate-300">
        Memuat ruang kerja studio...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-100">
      {/* Top Bar Contract: 3 clean zones, 56px height */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-4 border-b border-white/8 bg-[#0f1115]/95 px-3 sm:px-6 pt-safe">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Buka menu" onClick={() => setSidebarOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#171a21] text-slate-200 lg:hidden"><Menu className="h-5 w-5" /></button>
          <button type="button" onClick={() => setTab('dashboard')} className="flex items-center gap-2 text-base font-bold tracking-tight text-white sm:text-lg"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/15 text-orange-400"><Clapperboard className="h-4 w-4" /></span><span>ROBLOX <span className="text-orange-400">STUDIO</span></span></button>
        </div>

        <nav className="hidden" aria-label="Navigasi Utama">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] border-b-2 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'border-orange-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {tab === 'studio' ? (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setExportOpen(true);
              }}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-orange-400 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor Video
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTab('studio')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-orange-400 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              Buka Studio
            </button>
          )}
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="fixed bottom-0 left-0 top-14 z-30 hidden w-64 flex-col border-r border-white/8 bg-[#12151c] lg:flex">
        <div className="border-b border-white/8 p-5"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-500"><Sparkles className="h-4 w-4 text-orange-400" /> Creative workspace</div><p className="mt-2 text-sm font-semibold text-white">AI Animation Studio</p><p className="mt-1 text-xs text-slate-500">Roblox 3D · Max 60 seconds</p></div>
        <div className="px-3 pt-5"><p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Workspace</p>{navItems.map((item) => { const Icon = item.icon; const active = tab === item.id; return <button key={item.id} type="button" onClick={() => setTab(item.id)} className={"mb-1 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium " + (active ? "bg-orange-500/12 text-orange-300" : "text-slate-400 hover:bg-white/5 hover:text-white")}><Icon className="h-4 w-4" />{item.label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-orange-400" />}</button>; })}</div>
        <div className="mt-auto border-t border-white/8 p-4"><div className="rounded-xl border border-white/8 bg-[#191e28] p-3"><p className="text-xs font-semibold text-slate-200">Studio status</p><p className="mt-2 text-[11px] text-slate-500">Generator lokal siap digunakan.</p><p className="mt-2 text-[11px] text-emerald-400">● Local workspace</p></div></div>
      </aside>
      {sidebarOpen && <div className="fixed inset-0 z-50 lg:hidden"><button type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)} className="absolute inset-0 bg-black/65" /><aside className="relative flex h-full w-72 flex-col border-r border-white/10 bg-[#12151c] shadow-2xl"><div className="flex items-center justify-between border-b border-white/8 p-4"><div><p className="text-sm font-bold text-white">ROBLOX <span className="text-orange-400">STUDIO</span></p><p className="mt-1 text-[11px] text-slate-500">Creative workspace</p></div><button type="button" onClick={() => setSidebarOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"><X className="h-4 w-4" /></button></div><div className="p-3"><p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Workspace</p>{navItems.map((item) => { const Icon = item.icon; const active = tab === item.id; return <button key={item.id} type="button" onClick={() => { setTab(item.id); setSidebarOpen(false); }} className={"mb-1 flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium " + (active ? "bg-orange-500/12 text-orange-300" : "text-slate-400 hover:bg-white/5")}><Icon className="h-5 w-5" />{item.label}</button>; })}</div><div className="mt-auto border-t border-white/8 p-4 text-xs text-slate-500">Roblox 3D · Maks. 60 detik</div></aside></div>}

      {/* Main content area */}
      <main className="min-h-[calc(100vh-56px)] pb-8 lg:ml-64">
        {tab === 'dashboard' && (
          <DashboardView
            projects={projects}
            activeProjectId={activeProjectId}
            backendStatus={backendStatus}
            isGenerating={isGenerating}
            generationError={generationError}
            onGenerateProject={handleGenerateProject}
            onOpenProject={handleOpenProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onImportProjectFile={handleImportProjectFile}
            onExportProjectJson={handleExportProjectJson}
          />
        )}

        {tab === 'studio' && activeProject && currentScene && (
          <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 py-4 sm:px-6">
            {/* Project title & quick format row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <input
                  aria-label="Judul proyek"
                  type="text"
                  value={activeProject.title}
                  onChange={(e) =>
                    updateProjectState({ ...activeProject, title: e.target.value })
                  }
                  className="w-full max-w-md bg-transparent text-lg sm:text-xl font-bold text-white focus:outline-none focus:underline decoration-orange-500"
                />
                <p className="text-xs text-slate-400">
                  {activeProject.scenes.length} scene terhubung · Tersimpan otomatis di IndexedDB
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#171a21] p-1">
                {(['16:9', '9:16'] as AspectRatio[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => updateProjectState({ ...activeProject, aspectRatio: ratio })}
                    className={`min-h-[36px] rounded-lg px-3 font-mono text-xs font-medium transition-colors ${
                      activeProject.aspectRatio === ratio
                        ? 'bg-[#252b38] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            {(activeProject.storySummary || activeProject.hook || activeProject.description || activeProject.caption) && (
              <section className="rounded-2xl border border-orange-500/20 bg-[#171a21] p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-orange-400" />
                  <h2 className="text-sm font-bold text-white">AI Director · Rencana Konten</h2>
                </div>
                {activeProject.storySummary && <p className="text-sm leading-relaxed text-slate-300">{activeProject.storySummary}</p>}
                {activeProject.hook && <div><p className="text-[10px] font-semibold uppercase tracking-wider text-orange-300">Hook pembuka</p><p className="mt-1 text-sm text-white">{activeProject.hook}</p></div>}
                {activeProject.description && <div><label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Deskripsi</label><textarea value={activeProject.description} onChange={(e) => updateProjectState({ ...activeProject, description: e.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0f1115] p-2 text-xs leading-relaxed text-slate-200 focus:border-orange-500 focus:outline-none" /></div>}
                {activeProject.caption && <div><label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Caption</label><textarea value={activeProject.caption} onChange={(e) => updateProjectState({ ...activeProject, caption: e.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0f1115] p-2 text-xs leading-relaxed text-slate-200 focus:border-orange-500 focus:outline-none" /></div>}
                {activeProject.hashtags?.length ? <p className="text-xs leading-relaxed text-sky-300">{activeProject.hashtags.join(' ')}</p> : null}
              </section>
            )}

            {/* Studio layout: 3D Stage + Inspector */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-8 space-y-3">
                <Viewport3D
                  ref={viewportRef}
                  scene={currentScene}
                  characters={characters}
                  localTime={localSceneTime}
                  isPlaying={isPlaying}
                  aspectRatio={activeProject.aspectRatio}
                  showSubtitles={showSubtitles}
                  speakerName={activeSpeakerName}
                />

                {/* Playback Transport Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#171a21] px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Ulangi dari awal"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTime(0);
                        setSelectedSceneId(activeProject.scenes[0]?.id || '');
                      }}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-[#1f242e] text-slate-200 hover:bg-[#2a3140]"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Scene sebelumnya"
                      onClick={() => handleStepScene(-1)}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-[#1f242e] text-slate-200 hover:bg-[#2a3140]"
                    >
                      <SkipBack className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={isPlaying ? 'Jeda animasi' : 'Putar animasi'}
                      onClick={() => setIsPlaying((p) => !p)}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-orange-500 px-4 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4" />
                          Jeda
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          Putar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Scene berikutnya"
                      onClick={() => handleStepScene(1)}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-[#1f242e] text-slate-200 hover:bg-[#2a3140]"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                  </div>

                  <span className="font-mono text-xs tabular-nums text-slate-200">
                    {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={voiceOverEnabled ? 'Matikan Voice Over' : 'Nyalakan Voice Over'}
                      onClick={() => {
                        setVoiceOverEnabled((v) => !v);
                        stopVoiceOver();
                      }}
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border ${
                        voiceOverEnabled
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                          : 'border-white/10 bg-[#1f242e] text-slate-400'
                      }`}
                    >
                      {voiceOverEnabled ? (
                        <Volume2 className="h-4 w-4" />
                      ) : (
                        <VolumeX className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={activeProject.bgmEnabled ? 'Matikan Musik Latar' : 'Nyalakan Musik Latar'}
                      onClick={() =>
                        updateProjectState({
                          ...activeProject,
                          bgmEnabled: !activeProject.bgmEnabled,
                        })
                      }
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border ${
                        activeProject.bgmEnabled
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                          : 'border-white/10 bg-[#1f242e] text-slate-400'
                      }`}
                    >
                      <Music className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={showSubtitles ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
                      onClick={() => setShowSubtitles((s) => !s)}
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border ${
                        showSubtitles
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                          : 'border-white/10 bg-[#1f242e] text-slate-400'
                      }`}
                    >
                      <Subtitles className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Timeline */}
                <TimelineBar
                  scenes={activeProject.scenes}
                  activeSceneId={currentScene.id}
                  currentTime={currentTime}
                  onSeek={(t) => {
                    setIsPlaying(false);
                    setCurrentTime(t);
                    const hit = getSceneAtTime(activeProject.scenes, t);
                    if (hit.segment) setSelectedSceneId(hit.segment.scene.id);
                  }}
                  onSelectScene={(sceneId, start) => {
                    setIsPlaying(false);
                    setSelectedSceneId(sceneId);
                    setCurrentTime(start);
                  }}
                  onAddScene={handleAddScene}
                  onDuplicateScene={handleDuplicateScene}
                  onDeleteScene={handleDeleteScene}
                  onMoveScene={handleMoveScene}
                />
              </div>

              <div className="lg:col-span-4">
                <SceneInspector
                  scene={currentScene}
                  remainingBudget={getRemainingDurationBudget(
                    activeProject.scenes,
                    currentScene.id
                  )}
                  characters={characters}
                  selectedVoiceURI={selectedVoiceURI}
                  availableVoices={availableVoices}
                  onChangeVoiceURI={setSelectedVoiceURI}
                  onUpdateScene={handleUpdateScene}
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'characters' && (
          <CharacterManagerView
            characters={characters}
            selectedVoiceURI={selectedVoiceURI}
            onSaveCharacter={handleSaveCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onAddCharacterToActiveScene={handleAddCharacterToScene}
          />
        )}

        {tab === 'assets' && (
          <AssetLibraryView
            activeSceneTitle={currentScene?.title || 'Scene 1'}
            onAddAssetToActiveScene={handleAddAssetToScene}
          />
        )}
      </main>

      {/* Toast Notice */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 z-40 -translate-x-1/2 rounded-xl border border-white/12 bg-[#1f242e] px-4 py-2.5 text-xs font-medium text-white shadow-lg lg:bottom-6"
        >
          {notice}
        </div>
      )}

      {/* Real MediaRecorder Video Export Modal */}
      {activeProject && (
        <ExportModal
          open={exportOpen}
          project={activeProject}
          characters={characters}
          viewportRef={viewportRef}
          onSyncPlayheadForExport={(t) => setCurrentTime(t)}
          onClose={() => setExportOpen(false)}
        />
      )}
    </div>
  );
}
