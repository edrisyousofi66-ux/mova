import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Undo2,
  Redo2,
  Save,
  Settings,
  Film,
  Sparkles,
  Volume2,
  Type,
  Upload,
  Search,
  Plus,
  Trash2,
  RotateCcw,
  Layers,
  Image as ImageIcon,
  Music,
  Download,
  Sliders,
  Palette,
  Wand2,
  Spline,
  Diamond,
  Layout,
  AudioWaveform,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  AudioClipState,
  BUILT_IN_TRANSITIONS,
  ColorGradeState,
  CustomTransitionDefinition,
  DEFAULT_AUDIO_CLIP,
  DEFAULT_COLOR_GRADE,
  DEFAULT_TEXT_STYLE,
  DEFAULT_VIDEO_TRANSFORM,
  EasingCurve,
  EFFECTS_CATALOG,
  LanguageCode,
  MediaAsset,
  MediaCategory,
  MovaProject,
  SubtitleCue,
  TextLayerStyle,
  TimelineClip,
  TimelineTool,
  TrackType,
  TransitionDirection,
  VideoTransform,
} from '../types/mova';
import { TranslationStrings } from '../i18n/translations';
import { formatBytes, formatShortDuration, probeBrowserMediaFile } from '../utils/mediaUtils';
import {
  interpolateClipVolume,
  packTrackClips,
  rippleDeleteTimelineClip,
  splitTimelineClip,
  stepFrameMs,
} from '../utils/transitionEngine';
import { MovaLogo } from './MovaLogo';
import { WaveformCanvas } from './editor/WaveformCanvas';
import { TimelinePanel } from './editor/TimelinePanel';
import { PreviewMonitor } from './editor/PreviewMonitor';
import { CustomTransitionEditor } from './editor/CustomTransitionEditor';
import { ColorGradingPanel } from './editor/ColorGradingPanel';
import { VideoToolsPanel } from './editor/VideoToolsPanel';
import { SubtitlesTextPanel } from './editor/SubtitlesTextPanel';
import { LocalAIPanel } from './editor/LocalAIPanel';
import { ExportModal } from './editor/ExportModal';

type LeftTab =
  | 'media'
  | 'transitions'
  | 'effects'
  | 'tools'
  | 'color'
  | 'text'
  | 'audio'
  | 'ai';
type TopMenu =
  | 'file'
  | 'edit'
  | 'view'
  | 'playback'
  | 'clip'
  | 'sequence'
  | 'effects'
  | 'transitions'
  | 'window'
  | 'export'
  | 'help'
  | null;
type LayoutPreset = 'editing' | 'color' | 'audio';

interface EditorWorkspaceProps {
  t: TranslationStrings;
  language: LanguageCode;
  project: MovaProject;
  customTransitions: CustomTransitionDefinition[];
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChangeLanguage: (lang: LanguageCode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProject: () => void;
  onSaveProjectAs: (newName: string) => void;
  onImportProjectFile: (file: File) => void;
  onExportProjectJson: () => void;
  onNewProject: () => void;
  onReturnWelcome: () => void;
  onOpenSettings: () => void;
  onOpenSourceExplorer?: () => void;
  onUpdateProject: (updater: (prev: MovaProject) => MovaProject, recordUndo?: boolean) => void;
  onSaveCustomTransition: (def: CustomTransitionDefinition) => void;
  onDeleteCustomTransition: (id: string) => void;
}

export function EditorWorkspace({
  t,
  language,
  project,
  customTransitions,
  dirty,
  canUndo,
  canRedo,
  onChangeLanguage,
  onUndo,
  onRedo,
  onSaveProject,
  onSaveProjectAs,
  onImportProjectFile,
  onExportProjectJson,
  onNewProject,
  onReturnWelcome,
  onOpenSettings,
  onUpdateProject,
  onSaveCustomTransition,
  onDeleteCustomTransition,
}: EditorWorkspaceProps) {
  const isFa = language !== 'en';

  const [openMenu, setOpenMenu] = useState<TopMenu>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('media');
  const [layoutPreset, setLayoutPreset] = useState<LayoutPreset>('editing');

  // Resizable Split Pane Dimensions
  const [leftPanelWidth, setLeftPanelWidth] = useState(330);
  const [rightPanelWidth, setRightPanelWidth] = useState(290);
  const [timelineHeight, setTimelineHeight] = useState(258);
  const resizeDragRef = useRef<{
    axis: 'left' | 'right' | 'timeline';
    startCoord: number;
    startSize: number;
  } | null>(null);

  // Media Library & Search (restore saved project media catalog metadata cleanly)
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(() =>
    (project.mediaCatalog ?? []).map((rec) => ({ ...rec, objectUrl: rec.thumbnailUrl ?? '' }))
  );
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaCategory, setMediaCategory] = useState<'all' | MediaCategory>('all');
  const [effectSearch, setEffectSearch] = useState('');
  const [effectCategory, setEffectCategory] = useState<'all' | 'filters' | 'color' | 'blur'>('all');

  // Multi-Clip Selection, 7 Editing Tools, Clipboard, Snap
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const selectedClipId = selectedClipIds[selectedClipIds.length - 1] ?? null;
  const setSelectedClipId = useCallback((id: string | null) => {
    setSelectedClipIds(id ? [id] : []);
  }, []);
  const [activeTool, setActiveTool] = useState<TimelineTool>('select');
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [clipboardClip, setClipboardClip] = useState<TimelineClip | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);

  // Transition Controls State
  const [transDurationMs, setTransDurationMs] = useState(1000);
  const [transDirection, setTransDirection] = useState<TransitionDirection>('left');
  const [transIntensity, setTransIntensity] = useState(100);
  const [transEasing, setTransEasing] = useState<EasingCurve>('easeInOut');
  const [showCustomTransitionEditor, setShowCustomTransitionEditor] = useState(false);
  const [showSaveAsModal, setShowSaveAsModal] = useState(false);
  const [saveAsName, setSaveAsName] = useState(project.name);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const openProjectInputRef = useRef<HTMLInputElement | null>(null);
  const bgAudioPoolRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  // Playback & Preview State (strictly separates Source vs Timeline monitor modes)
  const [monitorMode, setMonitorMode] = useState<'timeline' | 'source'>('timeline');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadMs, setPlayheadMs] = useState(0);
  const playheadRef = useRef(0);
  playheadRef.current = playheadMs;
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [previewQuality, setPreviewQuality] = useState<'full' | 'half' | 'quarter'>(
    project.previewQuality ?? 'half'
  );
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [timelineZoom, setTimelineZoom] = useState(1.0);

  // Audio Studio Master State + Real Web Audio DSP Graph
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);

  // Draft Text Style (strictly isolated from VideoTransform)
  const [draftTextStyle, setDraftTextStyle] = useState<TextLayerStyle>({
    ...DEFAULT_TEXT_STYLE,
    content: language === 'en' ? 'MOVA Cinema Title' : 'رویای زیبا — MOVA',
    fontFamily: language === 'en' ? 'Plus Jakarta Sans' : 'Vazirmatn',
  });
  const [showDraftText, setShowDraftText] = useState(false);

  // Modals & Toasts
  const [showExportModal, setShowExportModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Web Audio DSP refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const eqLowRef = useRef<BiquadFilterNode | null>(null);
  const eqMidRef = useRef<BiquadFilterNode | null>(null);
  const eqHighRef = useRef<BiquadFilterNode | null>(null);
  const noiseHpfRef = useRef<BiquadFilterNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const pannerRef = useRef<StereoPannerNode | null>(null);
  const connectedMediaElRef = useRef<HTMLMediaElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2500);
  }, []);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) ?? null,
    [project.clips, selectedClipId]
  );

  const activeMedia = useMemo(() => {
    if (selectedClip?.mediaId) {
      const m = mediaAssets.find((a) => a.id === selectedClip.mediaId);
      if (m) return m;
    }
    return mediaAssets.find((a) => a.id === activeMediaId) ?? null;
  }, [selectedClip, mediaAssets, activeMediaId]);

  // Strict separation: Timeline duration depends ONLY on real timeline clips (never activeMedia or fake 10s pad!)
  const timelineDurationMs = useMemo(
    () =>
      project.clips.reduce(
        (acc, c) => (Number.isFinite(c.startMs + c.durationMs) ? Math.max(acc, c.startMs + c.durationMs) : acc),
        0
      ),
    [project.clips]
  );

  const sourceDurationMs = useMemo(() => {
    const raw = activeMedia?.durationMs ?? 0;
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  }, [activeMedia]);

  const effectiveMonitorMode: 'timeline' | 'source' =
    monitorMode === 'source' && activeMedia
      ? 'source'
      : project.clips.length > 0
      ? 'timeline'
      : activeMedia
      ? 'source'
      : 'timeline';

  const previewDurationMs =
    effectiveMonitorMode === 'source' ? sourceDurationMs : timelineDurationMs;

  const pauseAllMediaElements = useCallback(() => {
    videoRef.current?.pause();
    audioRef.current?.pause();
    for (const el of bgAudioPoolRef.current.values()) {
      el.pause();
    }
  }, []);

  const filteredMedia = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return mediaAssets.filter((m) => {
      if (mediaCategory !== 'all' && m.category !== mediaCategory) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [mediaAssets, mediaCategory, mediaSearch]);

  const filteredEffects = useMemo(() => {
    const q = effectSearch.trim().toLowerCase();
    return EFFECTS_CATALOG.filter((e) => {
      if (effectCategory !== 'all' && e.category !== effectCategory) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [effectCategory, effectSearch]);

  // Apply Layout Presets
  const applyLayoutPreset = (preset: LayoutPreset) => {
    setLayoutPreset(preset);
    if (preset === 'editing') {
      setLeftPanelWidth(330);
      setRightPanelWidth(290);
      setTimelineHeight(258);
      setLeftTab('media');
    } else if (preset === 'color') {
      setLeftPanelWidth(365);
      setRightPanelWidth(250);
      setTimelineHeight(210);
      setLeftTab('color');
    } else if (preset === 'audio') {
      setLeftPanelWidth(360);
      setRightPanelWidth(250);
      setTimelineHeight(295);
      setLeftTab('audio');
    }
  };

  // Resizable Split Pane Pointer Handlers
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = resizeDragRef.current;
      if (!d) return;
      const dirMult = document.documentElement.dir === 'rtl' ? -1 : 1;
      if (d.axis === 'left') {
        const delta = (e.clientX - d.startCoord) * dirMult;
        setLeftPanelWidth(Math.max(240, Math.min(480, d.startSize + delta)));
      } else if (d.axis === 'right') {
        const delta = (d.startCoord - e.clientX) * dirMult;
        setRightPanelWidth(Math.max(230, Math.min(440, d.startSize + delta)));
      } else if (d.axis === 'timeline') {
        const delta = d.startCoord - e.clientY;
        setTimelineHeight(Math.max(170, Math.min(440, d.startSize + delta)));
      }
    };
    const onUp = () => {
      resizeDragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Wire Web Audio API live DSP (3-band EQ, Highpass Noise Reduction, Gain dB, Stereo Pan, Fade In/Out)
  useEffect(() => {
    const el = videoRef.current || audioRef.current;
    if (!el || typeof AudioContext === 'undefined') return;

    if (connectedMediaElRef.current !== el) {
      try {
        const ctx = audioCtxRef.current ?? new AudioContext();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaElementSource(el);
        const hpf = ctx.createBiquadFilter();
        hpf.type = 'highpass';
        hpf.frequency.value = 20;

        const low = ctx.createBiquadFilter();
        low.type = 'lowshelf';
        low.frequency.value = 220;

        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1200;
        mid.Q.value = 1.0;

        const high = ctx.createBiquadFilter();
        high.type = 'highshelf';
        high.frequency.value = 4500;

        const gain = ctx.createGain();
        const panner = ctx.createStereoPanner();

        src
          .connect(hpf)
          .connect(low)
          .connect(mid)
          .connect(high)
          .connect(gain)
          .connect(panner)
          .connect(ctx.destination);

        noiseHpfRef.current = hpf;
        eqLowRef.current = low;
        eqMidRef.current = mid;
        eqHighRef.current = high;
        gainNodeRef.current = gain;
        pannerRef.current = panner;
        connectedMediaElRef.current = el;
      } catch {
        // Fallback smoothly to native element volume if already captured
      }
    }
  }, [activeMedia, project.clips.length]);

  // Update real-time Web Audio DSP parameters whenever clip audio settings or playhead change
  useEffect(() => {
    const clipAudio = selectedClip?.audio ?? DEFAULT_AUDIO_CLIP;
    const trackMuted = selectedClip
      ? project.tracks.find((tr) => tr.index === selectedClip.trackIndex)?.muted ?? false
      : false;

    let fadeFactor = 1;
    if (selectedClip) {
      const relSec = Math.max(0, (playheadMs - selectedClip.startMs) / 1000);
      const durSec = selectedClip.durationMs / 1000;
      if (clipAudio.fadeInSec > 0 && relSec < clipAudio.fadeInSec) {
        fadeFactor = Math.min(fadeFactor, relSec / clipAudio.fadeInSec);
      }
      if (clipAudio.fadeOutSec > 0 && durSec - relSec < clipAudio.fadeOutSec) {
        fadeFactor = Math.min(fadeFactor, Math.max(0, (durSec - relSec) / clipAudio.fadeOutSec));
      }
    }

    const keyframedVol = selectedClip
      ? interpolateClipVolume(selectedClip, playheadMs)
      : clipAudio.volume;
    const dbLinear = Math.pow(10, (clipAudio.gainDb || 0) / 20);
    const computedGain =
      muted || trackMuted
        ? 0
        : Math.max(0, Math.min(3, masterVolume * (keyframedVol / 100) * dbLinear * fadeFactor));

    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = computedGain;
    }
    if (eqLowRef.current) eqLowRef.current.gain.value = clipAudio.eqLow;
    if (eqMidRef.current) eqMidRef.current.gain.value = clipAudio.eqMid;
    if (eqHighRef.current) eqHighRef.current.gain.value = clipAudio.eqHigh;
    if (noiseHpfRef.current) {
      noiseHpfRef.current.frequency.value = 20 + (clipAudio.noiseReduction / 100) * 260;
    }
    if (pannerRef.current) {
      pannerRef.current.pan.value = Math.max(-1, Math.min(1, clipAudio.pan));
    }

    const el = videoRef.current || audioRef.current;
    if (el) {
      el.volume = muted || trackMuted ? 0 : Math.min(1, Math.max(0, masterVolume));
    }
  }, [selectedClip, masterVolume, muted, playheadMs, project.tracks]);

  // Playback engine: sync primary media element play/pause & speed
  useEffect(() => {
    const el = videoRef.current || audioRef.current;
    if (el) {
      const rate = Math.max(0.25, Math.min(4, playbackSpeed));
      if (Math.abs(el.playbackRate - rate) > 0.01) {
        el.playbackRate = rate;
      }
    }
    if (isPlaying) {
      if (previewDurationMs <= 0) {
        setIsPlaying(false);
        return;
      }
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      el?.play().catch(() => {});
    } else {
      pauseAllMediaElements();
    }
  }, [isPlaying, activeMedia, playbackSpeed, previewDurationMs, pauseAllMediaElements]);

  // Real parallel timeline audio track playback sync (respects mute, clip gain, speed & exact end)
  useEffect(() => {
    const pool = bgAudioPoolRef.current;
    const mutedTrackIdx = new Set(project.tracks.filter((tr) => tr.muted).map((tr) => tr.index));
    const audioClips =
      effectiveMonitorMode === 'source'
        ? []
        : project.clips.filter((c) => c.trackType === 'audio' && c.mediaId);
    const activeIds = new Set(audioClips.map((c) => c.id));

    for (const [id, el] of pool.entries()) {
      if (!activeIds.has(id)) {
        el.pause();
        pool.delete(id);
      }
    }

    for (const clip of audioClips) {
      const asset = mediaAssets.find((m) => m.id === clip.mediaId);
      if (!asset?.objectUrl) continue;
      if (activeMedia?.id === asset.id && !videoRef.current) continue;

      let aud = pool.get(clip.id);
      if (!aud) {
        aud = new Audio(asset.objectUrl);
        aud.preload = 'auto';
        pool.set(clip.id, aud);
      }

      const inWindow =
        playheadMs >= clip.startMs &&
        playheadMs < clip.startMs + clip.durationMs &&
        playheadMs < timelineDurationMs;
      const isTrackMuted = muted || mutedTrackIdx.has(clip.trackIndex);
      const vol = interpolateClipVolume(clip, playheadMs) / 100;
      aud.volume = isTrackMuted ? 0 : Math.max(0, Math.min(1, masterVolume * vol));
      aud.playbackRate = Math.max(0.25, Math.min(4, playbackSpeed));

      if (isPlaying && inWindow) {
        const expectedSec = Math.max(0, (playheadMs - clip.startMs + (clip.inPointMs ?? 0)) / 1000);
        if (Math.abs(aud.currentTime - expectedSec) > 0.25) {
          aud.currentTime = expectedSec;
        }
        if (aud.paused) aud.play().catch(() => {});
      } else if (!aud.paused) {
        aud.pause();
      }
    }
  }, [
    isPlaying,
    playheadMs,
    project.clips,
    project.tracks,
    mediaAssets,
    activeMedia,
    muted,
    masterVolume,
    playbackSpeed,
    effectiveMonitorMode,
    timelineDurationMs,
  ]);

  useEffect(() => {
    const pool = bgAudioPoolRef.current;
    return () => {
      for (const el of pool.values()) {
        el.pause();
      }
      pool.clear();
    };
  }, []);

  // Deterministic master playback clock (no setState inside updater; exact finite end & loop support)
  useEffect(() => {
    if (!isPlaying || previewDurationMs <= 0) return;
    let last = performance.now();
    let raf = 0;
    let cancelled = false;
    const step = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(60, Math.max(0, now - last)) * playbackSpeed;
      last = now;
      const nextMs = playheadRef.current + dt;
      if (nextMs >= previewDurationMs) {
        if (loopEnabled) {
          playheadRef.current = 0;
          setPlayheadMs(0);
          const el = videoRef.current || audioRef.current;
          if (el && Number.isFinite(el.duration)) el.currentTime = 0;
        } else {
          playheadRef.current = previewDurationMs;
          setPlayheadMs(previewDurationMs);
          pauseAllMediaElements();
          setIsPlaying(false);
          return;
        }
      } else {
        const rounded = Math.round(nextMs);
        playheadRef.current = rounded;
        setPlayheadMs(rounded);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [isPlaying, previewDurationMs, playbackSpeed, loopEnabled, pauseAllMediaElements]);

  // Clip & Project Mutations
  const updateSelectedClip = useCallback(
    (updater: (clip: TimelineClip) => TimelineClip, recordUndo = false) => {
      if (!selectedClipId) return;
      onUpdateProject(
        (prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.id === selectedClipId ? updater(c) : c)),
        }),
        recordUndo
      );
    },
    [selectedClipId, onUpdateProject]
  );

  // Strictly isolated VideoTransform updater (NEVER touches TextLayerStyle)
  const handleUpdateVideoTransform = useCallback(
    (nextVideo: VideoTransform, recordUndo = false) => {
      updateSelectedClip((c) => ({ ...c, video: nextVideo }), recordUndo);
    },
    [updateSelectedClip]
  );

  // Strictly isolated TextLayerStyle updater (NEVER touches VideoTransform)
  const handleUpdateTextStyle = useCallback(
    (nextText: TextLayerStyle) => {
      setDraftTextStyle(nextText);
      setShowDraftText(true);
      if (selectedClip && selectedClip.trackType === 'text') {
        updateSelectedClip(
          (c) => ({
            ...c,
            name: nextText.content.trim().slice(0, 24) || c.name,
            text: nextText,
          }),
          false
        );
      }
    },
    [selectedClip, updateSelectedClip]
  );

  const handleUpdateColorGrade = useCallback(
    (nextColor: ColorGradeState, recordUndo = false) => {
      updateSelectedClip((c) => ({ ...c, color: nextColor }), recordUndo);
    },
    [updateSelectedClip]
  );

  const handleUpdateAudioState = useCallback(
    (patch: Partial<AudioClipState>, recordUndo = false) => {
      updateSelectedClip((c) => ({ ...c, audio: { ...c.audio, ...patch } }), recordUndo);
    },
    [updateSelectedClip]
  );

  // Non-blocking Media Import with file format validation, error reporting & project persistence
  const handleImportMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const results = await Promise.allSettled(files.map((f) => probeBrowserMediaFile(f)));
    const imported: MediaAsset[] = [];
    const errors: string[] = [];

    for (const r of results) {
      if (r.status === 'fulfilled') imported.push(r.value);
      else errors.push(r.reason instanceof Error ? r.reason.message : 'Unsupported file');
    }

    if (imported.length > 0) {
      setMediaAssets((prev) => [...imported, ...prev]);
      setActiveMediaId(imported[0].id);
      onUpdateProject(
        (prev) => ({
          ...prev,
          mediaCatalog: [
            ...imported.map(({ objectUrl: _omit, ...meta }) => meta),
            ...(prev.mediaCatalog ?? []),
          ],
        }),
        false
      );
      showToast(`+${imported.length} ${t.mediaLibrary}`);
    }
    if (errors.length > 0) {
      showToast(errors[0]);
    }
    e.target.value = '';
  };

  const handleRemoveMediaAsset = (assetId: string) => {
    const target = mediaAssets.find((m) => m.id === assetId);
    if (target?.objectUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(target.objectUrl);
    }
    setMediaAssets((prev) => prev.filter((m) => m.id !== assetId));
    onUpdateProject(
      (prev) => ({
        ...prev,
        mediaCatalog: (prev.mediaCatalog ?? []).filter((m) => m.id !== assetId),
      }),
      false
    );
    if (activeMediaId === assetId) setActiveMediaId(null);
  };

  const handleAddMediaToTimeline = (asset: MediaAsset, targetTrackIdx?: number) => {
    const trackType: TrackType = asset.category === 'audio' ? 'audio' : 'video';
    const matchingTrack =
      project.tracks.find((tr) => tr.index === targetTrackIdx) ??
      project.tracks.filter((tr) => tr.type === trackType).slice(-1)[0] ??
      project.tracks[0];
    const trackIndex = matchingTrack ? matchingTrack.index : 2;
    const existingEnd = project.clips
      .filter((c) => c.trackIndex === trackIndex)
      .reduce((acc, c) => Math.max(acc, c.startMs + c.durationMs), 0);

    const newClip: TimelineClip = {
      id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mediaId: asset.id,
      name: asset.name,
      trackIndex,
      trackType,
      startMs: existingEnd,
      inPointMs: 0,
      durationMs: asset.durationMs,
      video: { ...DEFAULT_VIDEO_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      audio: { ...DEFAULT_AUDIO_CLIP },
      effectId: 'none',
      keyframes: [],
    };

    onUpdateProject((prev) => ({ ...prev, clips: [...prev.clips, newClip] }), true);
    setSelectedClipId(newClip.id);
    setActiveMediaId(asset.id);
  };

  const handleAddTextToTimeline = () => {
    setShowDraftText(true);
    const textTrack = project.tracks.find((tr) => tr.type === 'text') ?? project.tracks[0];
    const newClip: TimelineClip = {
      id: `txt_${Date.now()}`,
      name: draftTextStyle.content.trim().slice(0, 24) || 'Text Layer',
      trackIndex: textTrack ? textTrack.index : 0,
      trackType: 'text',
      startMs: playheadMs,
      inPointMs: 0,
      durationMs: 6000,
      video: { ...DEFAULT_VIDEO_TRANSFORM },
      text: { ...draftTextStyle },
      color: { ...DEFAULT_COLOR_GRADE },
      audio: { ...DEFAULT_AUDIO_CLIP },
      effectId: 'none',
      keyframes: [],
    };
    onUpdateProject((prev) => ({ ...prev, clips: [...prev.clips, newClip] }), true);
    setSelectedClipId(newClip.id);
    showToast(t.addTextLayer);
  };

  // Multi-Clip Selection Handler
  const handleSelectClip = useCallback((clipId: string | null, multi = false) => {
    if (!clipId) {
      setSelectedClipIds([]);
      return;
    }
    if (multi) {
      setSelectedClipIds((prev) =>
        prev.includes(clipId) ? prev.filter((id) => id !== clipId) : [...prev, clipId]
      );
    } else {
      setSelectedClipIds([clipId]);
    }
  }, []);

  // Pro Timeline Operations (supports multi-clip move & group move while respecting locked tracks)
  const handleMoveClip = (clipId: string, newStartMs: number) => {
    onUpdateProject((prev) => {
      const target = prev.clips.find((c) => c.id === clipId);
      if (!target) return prev;
      const lockedSet = new Set(prev.tracks.filter((tr) => tr.locked).map((tr) => tr.index));
      if (lockedSet.has(target.trackIndex)) return prev;
      const delta = newStartMs - target.startMs;
      const movingSet = new Set(
        selectedClipIds.includes(clipId) ? selectedClipIds : [clipId]
      );
      return {
        ...prev,
        clips: prev.clips.map((c) => {
          if (lockedSet.has(c.trackIndex)) return c;
          if (c.id === clipId) return { ...c, startMs: newStartMs };
          if (movingSet.has(c.id) || (target.groupId && c.groupId === target.groupId)) {
            return { ...c, startMs: Math.max(0, c.startMs + delta) };
          }
          return c;
        }),
      };
    }, false);
  };

  const handleTrimClip = (
    clipId: string,
    newStartMs: number,
    newInPointMs: number,
    newDurationMs: number
  ) => {
    onUpdateProject(
      (prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === clipId
            ? { ...c, startMs: newStartMs, inPointMs: newInPointMs, durationMs: newDurationMs }
            : c
        ),
      }),
      false
    );
  };

  const handleSplitClipById = useCallback(
    (clipId: string, splitMs: number) => {
      const res = splitTimelineClip(project.clips, clipId, splitMs);
      if (res.newRightId) {
        onUpdateProject((prev) => ({ ...prev, clips: res.clips }), true);
        setSelectedClipId(res.newRightId);
        showToast(isFa ? 'کلیپ با تیغ برش داده شد.' : 'Clip cut with Blade tool.');
      } else {
        showToast(
          isFa ? 'نقطه برش باید داخل بازه کلیپ باشد.' : 'Cut point must be inside the clip bounds.'
        );
      }
    },
    [project.clips, onUpdateProject, setSelectedClipId, showToast, isFa]
  );

  const handleSplitAtTime = useCallback(
    (splitMs: number) => {
      const candidate =
        (selectedClip &&
          splitMs > selectedClip.startMs + 100 &&
          splitMs < selectedClip.startMs + selectedClip.durationMs - 100 &&
          selectedClip) ||
        project.clips.find(
          (c) => splitMs > c.startMs + 100 && splitMs < c.startMs + c.durationMs - 100
        );
      if (!candidate) {
        showToast(
          isFa
            ? 'نشانگر زمان (Playhead) را روی میانه یک کلیپ قرار دهید.'
            : 'Place the playhead inside a clip to split it.'
        );
        return;
      }
      const res = splitTimelineClip(project.clips, candidate.id, splitMs);
      if (res.newRightId) {
        onUpdateProject((prev) => ({ ...prev, clips: res.clips }), true);
        setSelectedClipId(res.newRightId);
        showToast(isFa ? 'کلیپ با موفقیت برش داده شد.' : 'Clip split at playhead.');
      }
    },
    [selectedClip, project.clips, onUpdateProject, setSelectedClipId, showToast, isFa]
  );

  const handleRippleDelete = useCallback(() => {
    if (selectedClipIds.length === 0) return;
    onUpdateProject(
      (prev) => {
        let nextClips = prev.clips;
        for (const id of selectedClipIds) {
          nextClips = rippleDeleteTimelineClip(nextClips, id);
        }
        return { ...prev, clips: nextClips };
      },
      true
    );
    setSelectedClipIds([]);
    showToast(isFa ? 'حذف موجی انجام شد.' : 'Ripple deleted selection.');
  }, [selectedClipIds, onUpdateProject, showToast, isFa]);

  const handleDeleteSelectedClip = useCallback(() => {
    if (selectedClipIds.length === 0) return;
    const toRemove = new Set(selectedClipIds);
    onUpdateProject(
      (prev) => ({ ...prev, clips: prev.clips.filter((c) => !toRemove.has(c.id)) }),
      true
    );
    setSelectedClipIds([]);
  }, [selectedClipIds, onUpdateProject]);

  const handleDuplicateClip = useCallback(() => {
    if (!selectedClip) return;
    const copy: TimelineClip = {
      ...selectedClip,
      id: `clip_${Date.now()}_dup`,
      startMs: selectedClip.startMs + selectedClip.durationMs,
      groupId: undefined,
      keyframes: selectedClip.keyframes.map((k) => ({ ...k, id: `kf_${Date.now()}_${Math.random()}` })),
    };
    onUpdateProject((prev) => ({ ...prev, clips: [...prev.clips, copy] }), true);
    setSelectedClipId(copy.id);
    showToast(isFa ? 'کلیپ تکثیر شد.' : 'Clip duplicated.');
  }, [selectedClip, onUpdateProject, setSelectedClipId, showToast, isFa]);

  const handleCopyClip = useCallback(() => {
    if (!selectedClip) return;
    setClipboardClip(selectedClip);
    showToast(isFa ? 'کلیپ کپی شد.' : 'Clip copied.');
  }, [selectedClip, showToast, isFa]);

  const handlePasteClip = useCallback(() => {
    if (!clipboardClip) return;
    const pasted: TimelineClip = {
      ...clipboardClip,
      id: `clip_${Date.now()}_paste`,
      startMs: playheadMs,
      groupId: undefined,
    };
    onUpdateProject((prev) => ({ ...prev, clips: [...prev.clips, pasted] }), true);
    setSelectedClipId(pasted.id);
    showToast(isFa ? 'کلیپ در محل Playhead چسبانده شد.' : 'Clip pasted at playhead.');
  }, [clipboardClip, playheadMs, onUpdateProject, setSelectedClipId, showToast, isFa]);

  const handleToggleGroup = () => {
    if (!selectedClip) return;
    if (selectedClip.groupId) {
      const gid = selectedClip.groupId;
      onUpdateProject(
        (prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.groupId === gid ? { ...c, groupId: undefined } : c)),
        }),
        true
      );
      showToast(isFa ? 'گروه کلیپ‌ها باز شد.' : 'Clips ungrouped.');
    } else {
      const gid = `grp_${Date.now()}`;
      const multiSet = new Set(selectedClipIds);
      onUpdateProject(
        (prev) => ({
          ...prev,
          clips: prev.clips.map((c) => {
            if (multiSet.size > 1) {
              return multiSet.has(c.id) ? { ...c, groupId: gid } : c;
            }
            const overlaps =
              c.startMs < selectedClip.startMs + selectedClip.durationMs &&
              c.startMs + c.durationMs > selectedClip.startMs;
            return overlaps ? { ...c, groupId: gid } : c;
          }),
        }),
        true
      );
      showToast(isFa ? 'کلیپ‌ها گروه‌بندی شدند.' : 'Clips grouped.');
    }
  };

  const handlePackTrack = (trackIndex: number) => {
    onUpdateProject((prev) => ({ ...prev, clips: packTrackClips(prev.clips, trackIndex) }), true);
    showToast(isFa ? 'فاصله‌های ترک بسته و کلیپ‌ها مرتب شدند.' : 'Track clips packed & aligned.');
  };

  const handleAddKeyframe = () => {
    if (!selectedClip) return;
    const relOffset = Math.max(0, Math.min(selectedClip.durationMs, playheadMs - selectedClip.startMs));
    updateSelectedClip(
      (c) => ({
        ...c,
        keyframes: [
          ...c.keyframes.filter((k) => Math.abs(k.timeOffsetMs - relOffset) > 80),
          {
            id: `kf_${Date.now()}`,
            timeOffsetMs: relOffset,
            posX: c.video.posX,
            posY: c.video.posY,
            scale: c.video.scale,
            rotation: c.video.rotation,
            opacity: c.video.opacity,
            volume: c.audio.volume,
          },
        ].sort((a, b) => a.timeOffsetMs - b.timeOffsetMs),
      }),
      true
    );
    showToast(
      isFa ? 'کی‌فریم (تصویر و صدا) در محل Playhead ثبت شد.' : 'Keyframe (Transform + Volume) added.'
    );
  };

  // Apply Transition to Selected Clip (or second clip on V1 automatically)
  const handleApplyTransition = (transitionId: string, durationOverride?: number, easingOverride?: EasingCurve) => {
    let targetId = selectedClipId;
    if (!targetId) {
      const videoClips = project.clips
        .filter((c) => c.trackType === 'video')
        .sort((a, b) => a.startMs - b.startMs);
      targetId = videoClips[1]?.id ?? videoClips[0]?.id ?? null;
    }
    if (!targetId) {
      showToast(
        isFa ? 'ابتدا حداقل یک کلیپ به خط زمان اضافه کنید.' : 'Add at least one clip to the timeline first.'
      );
      return;
    }
    onUpdateProject(
      (prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === targetId
            ? {
                ...c,
                transitionIn: {
                  transitionId,
                  durationMs: durationOverride ?? transDurationMs,
                  direction: transDirection,
                  intensity: transIntensity,
                  easing: easingOverride ?? transEasing,
                },
              }
            : c
        ),
      }),
      true
    );
    const clip = project.clips.find((c) => c.id === targetId);
    if (clip) {
      setSelectedClipId(targetId);
      setPlayheadMs(Math.max(0, clip.startMs - 200));
      setIsPlaying(true);
    }
    showToast(isFa ? 'ترانزیشن روی کلیپ اعمال و پیش‌نمایش پخش شد!' : 'Transition applied & preview started!');
  };

  // Extract Audio from Video Clip -> adds linked Audio Clip on A1
  const handleExtractAudio = () => {
    if (!selectedClip || selectedClip.trackType !== 'video' || !selectedClip.mediaId) {
      showToast(
        isFa ? 'یک کلیپ ویدیویی از خط زمان انتخاب کنید.' : 'Select a video clip on the timeline to extract audio.'
      );
      return;
    }
    const audioTrack = project.tracks.find((tr) => tr.type === 'audio');
    const audioClip: TimelineClip = {
      id: `aud_ext_${Date.now()}`,
      mediaId: selectedClip.mediaId,
      name: `${selectedClip.name} (Audio)`,
      trackIndex: audioTrack ? audioTrack.index : 3,
      trackType: 'audio',
      startMs: selectedClip.startMs,
      inPointMs: selectedClip.inPointMs ?? 0,
      durationMs: selectedClip.durationMs,
      video: { ...DEFAULT_VIDEO_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      audio: { ...selectedClip.audio },
      keyframes: [],
    };
    onUpdateProject((prev) => ({ ...prev, clips: [...prev.clips, audioClip] }), true);
    setSelectedClipId(audioClip.id);
    showToast(isFa ? 'صدا از ویدیو استخراج و در ترک صوتی قرار گرفت.' : 'Audio extracted to audio track.');
  };

  // Capture Freeze Frame from current video frame -> adds static image clip at playhead
  const handleCaptureFreezeFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2) {
      showToast(isFa ? 'فریم ویدیو برای Freeze آماده نیست.' : 'Play or seek a video clip to capture a freeze frame.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth || 1280;
    canvas.height = vid.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    const asset: MediaAsset = {
      id: `freeze_${Date.now()}`,
      name: `Freeze_${formatShortDuration(playheadMs)}.png`,
      category: 'image',
      objectUrl: dataUrl,
      thumbnailUrl: dataUrl,
      durationMs: 3000,
      width: canvas.width,
      height: canvas.height,
      sizeBytes: dataUrl.length,
      codecLabel: 'PNG Freeze',
    };
    setMediaAssets((prev) => [asset, ...prev]);
    handleAddMediaToTimeline(asset, selectedClip?.trackIndex);
    showToast(isFa ? 'فریم فریز گرفته شد و به خط زمان اضافه گردید.' : 'Freeze frame captured and added to timeline.');
  };

  // Track Management
  const handleAddTrack = (type: TrackType) => {
    onUpdateProject((prev) => {
      const nextIdx = prev.tracks.reduce((m, tr) => Math.max(m, tr.index), -1) + 1;
      const countOfType = prev.tracks.filter((tr) => tr.type === type).length + 1;
      const prefix = type === 'video' ? 'V' : type === 'audio' ? 'A' : 'T';
      return {
        ...prev,
        tracks: [
          ...prev.tracks,
          {
            index: nextIdx,
            id: `${prefix.toLowerCase()}_${Date.now()}`,
            name: `${prefix}${countOfType} ${type[0].toUpperCase() + type.slice(1)}`,
            type,
            muted: false,
            locked: false,
            hidden: false,
          },
        ],
      };
    }, true);
  };

  const handleRemoveTrack = (trackIndex: number) => {
    onUpdateProject(
      (prev) => ({
        ...prev,
        tracks: prev.tracks.filter((tr) => tr.index !== trackIndex),
        clips: prev.clips.filter((c) => c.trackIndex !== trackIndex),
      }),
      true
    );
  };

  const handleSeek = useCallback(
    (ms: number) => {
      const maxMs = Math.max(0, previewDurationMs);
      const safe = Math.max(0, Math.min(maxMs, Number.isFinite(ms) ? ms : 0));
      playheadRef.current = safe;
      setPlayheadMs(safe);
      const el = videoRef.current || audioRef.current;
      if (el && Number.isFinite(el.duration) && el.duration > 0) {
        const activeVid =
          effectiveMonitorMode === 'timeline'
            ? project.clips.find(
                (c) => c.trackType === 'video' && safe >= c.startMs && safe <= c.startMs + c.durationMs
              )
            : undefined;
        const targetSec = activeVid
          ? (safe - activeVid.startMs + (activeVid.inPointMs ?? 0)) / 1000
          : safe / 1000;
        el.currentTime = Math.min(el.duration, Math.max(0, targetSec));
      }
      // Seek all parallel background audio clips cleanly
      for (const clip of project.clips) {
        if (clip.trackType !== 'audio') continue;
        const aud = bgAudioPoolRef.current.get(clip.id);
        if (!aud || !Number.isFinite(aud.duration)) continue;
        if (safe >= clip.startMs && safe < clip.startMs + clip.durationMs) {
          aud.currentTime = Math.min(
            aud.duration,
            Math.max(0, (safe - clip.startMs + (clip.inPointMs ?? 0)) / 1000)
          );
        } else {
          aud.pause();
        }
      }
    },
    [previewDurationMs, effectiveMonitorMode, project.clips]
  );

  const handleTogglePlay = useCallback(() => {
    if (previewDurationMs <= 0) return;
    if (isPlaying) {
      pauseAllMediaElements();
      setIsPlaying(false);
    } else {
      if (playheadRef.current >= previewDurationMs - 20) {
        handleSeek(0);
      }
      setIsPlaying(true);
    }
  }, [isPlaying, previewDurationMs, pauseAllMediaElements, handleSeek]);

  const handleStepFrame = useCallback(
    (dir: -1 | 1) => {
      pauseAllMediaElements();
      setIsPlaying(false);
      const nextMs = stepFrameMs(playheadMs, project.frameRate, dir, previewDurationMs);
      handleSeek(nextMs);
    },
    [playheadMs, project.frameRate, previewDurationMs, pauseAllMediaElements, handleSeek]
  );

  // Keyboard shortcuts (Space, 7 Tools V/B/T/S/M/H/Z, Frame Step Arrows, Ctrl+C/V/D, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepFrame(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepFrame(1);
      } else if (!e.ctrlKey && !e.metaKey) {
        if (key === 'v') setActiveTool('select');
        else if (key === 'b') setActiveTool('blade');
        else if (key === 't') setActiveTool('trim');
        else if (key === 'm') setActiveTool('move');
        else if (key === 'h') setActiveTool('hand');
        else if (key === 'z') setActiveTool('zoom');
        else if (key === 's') {
          e.preventDefault();
          setActiveTool('split');
          handleSplitAtTime(playheadMs);
        } else if (e.key === 'Delete' && selectedClipIds.length > 0) {
          e.preventDefault();
          handleDeleteSelectedClip();
        }
      } else if (key === 'c') {
        e.preventDefault();
        handleCopyClip();
      } else if (key === 'v') {
        e.preventDefault();
        handlePasteClip();
      } else if (key === 'd') {
        e.preventDefault();
        handleDuplicateClip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    playheadMs,
    selectedClipIds.length,
    handleStepFrame,
    handleSplitAtTime,
    handleCopyClip,
    handlePasteClip,
    handleDuplicateClip,
    handleDeleteSelectedClip,
  ]);

  const handleStop = () => {
    pauseAllMediaElements();
    setIsPlaying(false);
    handleSeek(0);
  };

  const navItems: Array<{
    id: LeftTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'media', label: t.mediaLibrary, icon: Film },
    { id: 'transitions', label: t.transitions, icon: Layers },
    { id: 'effects', label: t.effects, icon: Sparkles },
    { id: 'tools', label: isFa ? 'ابزارها' : 'Tools', icon: Sliders },
    { id: 'color', label: t.color, icon: Palette },
    { id: 'text', label: t.text, icon: Type },
    { id: 'audio', label: t.audio, icon: Volume2 },
    { id: 'ai', label: 'MOVA AI', icon: Wand2 },
  ];

  const activeClipAudio = selectedClip?.audio ?? DEFAULT_AUDIO_CLIP;

  return (
    <div
      onClick={() => openMenu && setOpenMenu(null)}
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#070815] text-[#F8FAFC]"
    >
      {/* Top Studio Menu & Action Toolbar */}
      <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#6366F1]/25 bg-[#0D1024] px-3">
        {/* Left: Logo + Menus */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onReturnWelcome}
            title={t.welcomeHome}
            className="flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2 transition-colors hover:bg-[#141833] whitespace-nowrap"
          >
            <MovaLogo size={24} glow={false} />
            <span className="text-sm font-bold tracking-tight text-white">MOVA</span>
          </button>

          <div className="mx-1 h-4 w-px bg-[#6366F1]/25" />

          <input
            ref={openProjectInputRef}
            type="file"
            accept=".json,.movaproj"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportProjectFile(file);
                e.target.value = '';
              }
            }}
          />

          {(
            [
              { id: 'file', label: t.menuFile },
              { id: 'edit', label: t.menuEdit },
              { id: 'view', label: t.menuView },
              { id: 'playback', label: t.menuPlayback },
              { id: 'clip', label: isFa ? 'کلیپ' : 'Clip' },
              { id: 'sequence', label: isFa ? 'سکانس' : 'Sequence' },
              { id: 'effects', label: isFa ? 'افکت‌ها' : 'Effects' },
              { id: 'transitions', label: isFa ? 'ترانزیشن' : 'Transitions' },
              { id: 'window', label: isFa ? 'پنجره' : 'Window' },
              { id: 'export', label: t.menuExport },
              { id: 'help', label: isFa ? 'راهنما' : 'Help' },
            ] as { id: Exclude<TopMenu, null>; label: string }[]
          ).map((menu) => (
            <div key={menu.id} className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenu(openMenu === menu.id ? null : menu.id);
                }}
                className={`h-8 cursor-pointer rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  openMenu === menu.id
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#CBD5E1] hover:bg-[#141833] hover:text-white'
                }`}
              >
                {menu.label}
              </button>

              {openMenu === menu.id && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute start-0 top-9 z-40 w-60 rounded-xl border border-[#6366F1]/35 bg-[#0D1024] p-1.5 shadow-2xl"
                >
                  {menu.id === 'file' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); onNewProject(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{t.newProject}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); openProjectInputRef.current?.click(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{t.openProject}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); onSaveProject(); showToast(t.saved); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{t.save}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Ctrl+S</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); setSaveAsName(`${project.name} Copy`); setShowSaveAsModal(true); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{isFa ? 'ذخیره با نام جدید (Save As)' : 'Save As...'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); onExportProjectJson(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{t.exportProjectJson}</span>
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); onReturnWelcome(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#141833] hover:text-white"
                      >
                        <span>{t.welcomeHome}</span>
                      </button>
                    </>
                  )}
                  {menu.id === 'edit' && (
                    <>
                      <button
                        type="button"
                        disabled={!canUndo}
                        onClick={() => { setOpenMenu(null); onUndo(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        <span>{t.undo}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Ctrl+Z</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canRedo}
                        onClick={() => { setOpenMenu(null); onRedo(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        <span>{t.redo}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Ctrl+Y</span>
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      <button
                        type="button"
                        disabled={!selectedClipId}
                        onClick={() => { setOpenMenu(null); handleCopyClip(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        <span>{isFa ? 'کپی کلیپ' : 'Copy Clip'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Ctrl+C</span>
                      </button>
                      <button
                        type="button"
                        disabled={!clipboardClip}
                        onClick={() => { setOpenMenu(null); handlePasteClip(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        <span>{isFa ? 'چسباندن کلیپ' : 'Paste Clip'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Ctrl+V</span>
                      </button>
                      <button
                        type="button"
                        disabled={!selectedClipId}
                        onClick={() => { setOpenMenu(null); handleDuplicateClip(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        <span>{isFa ? 'تکثیر کلیپ' : 'Duplicate Clip'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Ctrl+D</span>
                      </button>
                      <button
                        type="button"
                        disabled={project.clips.length === 0}
                        onClick={() => { setOpenMenu(null); setSelectedClipIds(project.clips.map((c) => c.id)); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        <span>{isFa ? 'انتخاب همه کلیپ‌ها' : 'Select All Clips'}</span>
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      <button
                        type="button"
                        disabled={selectedClipIds.length === 0}
                        onClick={() => { setOpenMenu(null); handleDeleteSelectedClip(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#FCA5A5] hover:bg-[#EF4444]/15 disabled:opacity-40"
                      >
                        <span>{isFa ? 'حذف انتخاب‌شده' : 'Delete Selected'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Del</span>
                      </button>
                      <button
                        type="button"
                        disabled={selectedClipIds.length === 0}
                        onClick={() => { setOpenMenu(null); handleRippleDelete(); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#F87171] hover:bg-[#EF4444]/15 disabled:opacity-40"
                      >
                        <span>{isFa ? 'حذف موجی (Ripple Delete)' : 'Ripple Delete'}</span>
                      </button>
                    </>
                  )}
                  {menu.id === 'view' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setTimelineZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2)))); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'بزرگ‌نمایی خط زمان' : 'Zoom In Timeline'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setTimelineZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2)))); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'کوچک‌نمایی خط زمان' : 'Zoom Out Timeline'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setTimelineZoom(1.0); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'بازنشانی زوم خط زمان' : 'Reset Timeline Zoom'}
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      {(['full', 'half', 'quarter'] as const).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            setPreviewQuality(q);
                            onUpdateProject((prev) => ({ ...prev, previewQuality: q }), false);
                            setOpenMenu(null);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                        >
                          <span>{isFa ? `کیفیت پیش‌نمایش: ${q}` : `Preview Quality: ${q}`}</span>
                          {previewQuality === q && <span className="text-[#38BDF8]">✓</span>}
                        </button>
                      ))}
                    </>
                  )}
                  {menu.id === 'playback' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setIsPlaying((p) => !p); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{isFa ? 'پخش / توقف' : 'Play / Pause'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">Space</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleStop(); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'توقف و بازگشت به ابتدا' : 'Stop & Rewind'}
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      <button
                        type="button"
                        onClick={() => { handleStepFrame(-1); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{isFa ? 'فریم قبلی' : 'Previous Frame'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">←</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleStepFrame(1); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{isFa ? 'فریم بعدی' : 'Next Frame'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">→</span>
                      </button>
                    </>
                  )}
                  {menu.id === 'clip' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); handleSplitAtTime(playheadMs); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#38BDF8] hover:bg-[#141833]"
                      >
                        <span>{isFa ? 'برش در محل Playhead' : 'Split at Playhead'}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">S</span>
                      </button>
                      <button
                        type="button"
                        disabled={!selectedClipId}
                        onClick={() => { setOpenMenu(null); handleAddKeyframe(); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E879F9] hover:bg-[#141833] disabled:opacity-40"
                      >
                        {isFa ? 'افزودن Keyframe' : 'Add Keyframe at Playhead'}
                      </button>
                      <button
                        type="button"
                        disabled={!selectedClipId}
                        onClick={() => { setOpenMenu(null); handleToggleGroup(); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        {isFa ? 'گروه‌بندی / لغو گروه' : 'Group / Ungroup Clips'}
                      </button>
                      <button
                        type="button"
                        disabled={!selectedClip}
                        onClick={() => {
                          if (!selectedClip) return;
                          onUpdateProject((prev) => ({ ...prev, clips: packTrackClips(prev.clips, selectedClip.trackIndex) }), true);
                          setOpenMenu(null);
                          showToast(isFa ? 'فاصله‌های ترک بسته شد.' : 'Closed gaps on track.');
                        }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833] disabled:opacity-40"
                      >
                        {isFa ? 'بستن فاصله‌های ترک' : 'Close Gaps on Track'}
                      </button>
                    </>
                  )}
                  {menu.id === 'sequence' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { handleAddTrack('video'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#C4B5FD] hover:bg-[#141833]"
                      >
                        {isFa ? '+ افزودن ترک ویدیو' : '+ Add Video Track'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleAddTrack('audio'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#6EE7B7] hover:bg-[#141833]"
                      >
                        {isFa ? '+ افزودن ترک صدا' : '+ Add Audio Track'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleAddTrack('text'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#7DD3FC] hover:bg-[#141833]"
                      >
                        {isFa ? '+ افزودن ترک متن' : '+ Add Text Track'}
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      <button
                        type="button"
                        onClick={() => { setSnapEnabled((s) => !s); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        <span>{isFa ? 'چسبندگی مغناطیسی (Snap)' : 'Magnetic Snap'}</span>
                        <span className="text-[#38BDF8]">{snapEnabled ? 'ON' : 'OFF'}</span>
                      </button>
                    </>
                  )}
                  {menu.id === 'effects' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setLeftTab('effects'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'پنل افکت‌ها و فیلترها' : 'Effects & Filters Panel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setLeftTab('color'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'اصلاح رنگ و LUT' : 'Color Grading & LUT'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setLeftTab('tools'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'ابزارهای ویدیو (برش/ماسک/کروما)' : 'Video Tools (Crop/Mask/Key)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setLeftTab('ai'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#38BDF8] hover:bg-[#141833]"
                      >
                        {isFa ? 'ابزارهای هوشمند محلی (رایگان)' : 'Local AI Tools (Free)'}
                      </button>
                    </>
                  )}
                  {menu.id === 'transitions' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setLeftTab('transitions'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'کتابخانه ۱۱ ترانزیشن واقعی' : '11 Real Transitions Library'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowCustomTransitionEditor(true); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-[#E879F9] hover:bg-[#141833]"
                      >
                        {isFa ? 'ویرایشگر ترانزیشن اختصاصی (Bezier)' : 'Custom Transition Editor (Bezier)'}
                      </button>
                    </>
                  )}
                  {menu.id === 'window' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { applyLayoutPreset('editing'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'چیدمان تدوین (Editing)' : 'Editing Workspace'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { applyLayoutPreset('color'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'چیدمان اصلاح رنگ (Color)' : 'Color Workspace'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { applyLayoutPreset('audio'); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'چیدمان استودیو صدا (Audio)' : 'Audio Workspace'}
                      </button>
                      <div className="my-1 h-px bg-[#6366F1]/20" />
                      <button
                        type="button"
                        onClick={() => {
                          setLeftPanelWidth(330);
                          setRightPanelWidth(290);
                          setTimelineHeight(258);
                          setOpenMenu(null);
                        }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#141833]"
                      >
                        {isFa ? 'بازنشانی اندازه پنل‌ها' : 'Reset Panel Sizes'}
                      </button>
                    </>
                  )}
                  {menu.id === 'export' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); setShowExportModal(true); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#141833]"
                      >
                        {isFa ? 'خروجی ویدیو (MP4 / MOV / MKV / WebM)' : 'Export Video (MP4 / MOV / MKV / WebM)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOpenMenu(null); onExportProjectJson(); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {t.exportProjectJson}
                      </button>
                    </>
                  )}
                  {menu.id === 'help' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setShowHelpModal(true); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {isFa ? 'میانبرهای کیبورد و درباره MOVA' : 'Keyboard Shortcuts & About MOVA'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { onOpenSettings(); setOpenMenu(null); }}
                        className="flex w-full cursor-pointer rounded-lg px-3 py-2 text-xs text-[#E2E8F0] hover:bg-[#141833]"
                      >
                        {t.settings}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Center Layout Presets + Project Info */}
        <div className="hidden 2xl:flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-lg border border-[#6366F1]/25 bg-[#070815] p-0.5">
            {(
              [
                { id: 'editing', label: isFa ? 'تدوین' : 'Editing' },
                { id: 'color', label: isFa ? 'رنگ' : 'Color' },
                { id: 'audio', label: isFa ? 'صدا' : 'Audio' },
              ] as const
            ).map((lp) => (
              <button
                key={lp.id}
                type="button"
                onClick={() => applyLayoutPreset(lp.id)}
                className={`flex h-6 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium ${
                  layoutPreset === lp.id
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Layout className="h-3 w-3" />
                <span>{lp.label}</span>
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-white truncate max-w-[140px]">
            {project.name}
            {dirty ? ' *' : ''}
          </span>
          <span className="font-mono text-[11px] text-[#38BDF8] tabular-nums">
            {project.width}×{project.height} · {project.frameRate}fps
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title={t.undo}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title={t.redo}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              onSaveProject();
              showToast(t.saved);
            }}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#141833] px-2.5 text-xs font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.save}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="mova-gradient-btn flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.menuExport}</span>
          </button>

          <select
            aria-label={t.language}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
            className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/25 bg-[#070815] px-1.5 text-xs text-[#CBD5E1] outline-none"
          >
            <option value="fa">فارسی</option>
            <option value="prs">دری</option>
            <option value="en">EN</option>
          </select>

          <button
            type="button"
            onClick={onOpenSettings}
            title={t.settings}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Vertical Studio Icon Rail */}
        <nav className="flex w-[64px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-e border-[#6366F1]/25 bg-[#0A0D1E] py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = leftTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLeftTab(item.id)}
                className={`flex w-13 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-2 transition-all ${
                  active
                    ? 'bg-gradient-to-b from-[#7C3AED] to-[#4F46E5] text-white shadow-[0_0_16px_rgba(124,58,237,0.45)]'
                    : 'text-[#94A3B8] hover:bg-[#141833] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-[52px] truncate text-[9px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Left Docked Panel Drawer (Resizable) */}
        <aside
          style={{ width: `${leftPanelWidth}px` }}
          className="flex shrink-0 flex-col overflow-hidden bg-[#0D1024]"
        >
          {/* MEDIA LIBRARY */}
          {leftTab === 'media' && (
            <div className="flex h-full flex-col gap-3 p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">{t.mediaLibrary}</h3>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mova-gradient-btn flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.importMedia}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="video/*,image/*,audio/*"
                  className="hidden"
                  onChange={handleImportMedia}
                />
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={mediaSearch}
                  onChange={(e) => setMediaSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] ps-8 pe-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#6366F1]/20 bg-[#070815] p-1">
                {(
                  [
                    { key: 'all', label: t.all },
                    { key: 'video', label: t.video },
                    { key: 'image', label: t.image },
                    { key: 'audio', label: t.audio },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setMediaCategory(cat.key)}
                    className={`h-7 cursor-pointer rounded-md text-[11px] font-medium ${
                      mediaCategory === cat.key
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto">
                {filteredMedia.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#6366F1]/30 bg-[#070815]/60 p-6 text-center">
                    <Film className="mb-2.5 h-7 w-7 text-[#64748B]" />
                    <p className="text-xs leading-relaxed text-[#94A3B8]">{t.importEmptyHint}</p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-3.5 h-8 cursor-pointer rounded-lg border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-3 text-xs font-medium text-[#38BDF8] hover:bg-[#0EA5E9]/25"
                    >
                      + {t.importMedia}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {filteredMedia.map((asset) => (
                      <div
                        key={asset.id}
                        onClick={() => {
                          setActiveMediaId(asset.id);
                          setPlayheadMs(0);
                          setIsPlaying(false);
                        }}
                        onDoubleClick={() => handleAddMediaToTimeline(asset)}
                        className={`group cursor-pointer overflow-hidden rounded-lg border bg-[#141833] transition-colors ${
                          activeMedia?.id === asset.id
                            ? 'border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                            : 'border-[#6366F1]/25 hover:border-[#8B5CF6]'
                        }`}
                      >
                        <div className="relative flex h-20 items-center justify-center bg-[#070815]">
                          {asset.thumbnailUrl ? (
                            <img
                              src={asset.thumbnailUrl}
                              alt={asset.name}
                              className="h-full w-full object-cover"
                            />
                          ) : asset.category === 'audio' ? (
                            <Music className="h-6 w-6 text-[#10B981]" />
                          ) : (
                            <ImageIcon className="h-6 w-6 text-[#38BDF8]" />
                          )}
                          <span className="absolute end-1.5 bottom-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[10px] text-white">
                            {formatShortDuration(asset.durationMs)}
                          </span>
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleAddMediaToTimeline(asset);
                            }}
                            title={t.addToTimeline}
                            className="absolute start-1.5 top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#7C3AED] text-white opacity-90 hover:bg-[#8B5CF6]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleRemoveMediaAsset(asset.id);
                            }}
                            title={isFa ? 'حذف از کتابخانه' : 'Remove from Media Library'}
                            className="absolute end-1.5 top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded bg-black/70 text-[#94A3B8] opacity-0 transition-opacity hover:text-[#F87171] group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="p-2">
                          <div className="truncate text-[11px] font-medium text-white">
                            {asset.name}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10px] text-[#64748B]">
                            {asset.width > 0 ? `${asset.width}×${asset.height}` : 'Audio'} ·{' '}
                            {asset.codecLabel} · {formatBytes(asset.sizeBytes)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* REAL TRANSITIONS + CUSTOM TRANSITION EDITOR */}
          {leftTab === 'transitions' && (
            <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">{t.transitions} (11)</h3>
                <button
                  type="button"
                  onClick={() => setShowCustomTransitionEditor(true)}
                  className="mova-gradient-btn flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-white whitespace-nowrap"
                >
                  <Spline className="h-3.5 w-3.5" />
                  <span>{isFa ? 'ویرایشگر اختصاصی' : 'Custom Editor'}</span>
                </button>
              </div>

              {/* Real Transition Parameters */}
              <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{isFa ? 'مدت‌زمان' : 'Duration'}</span>
                    <span className="font-mono text-[#38BDF8]">{(transDurationMs / 1000).toFixed(2)}s</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={3000}
                    step={50}
                    value={transDurationMs}
                    onChange={(e) => setTransDurationMs(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={transDirection}
                    onChange={(e) => setTransDirection(e.target.value as TransitionDirection)}
                    className="h-7 rounded-md border border-[#6366F1]/25 bg-[#141833] px-1.5 text-[11px] text-white outline-none"
                  >
                    <option value="left">{isFa ? 'جهت: چپ' : 'Dir: Left'}</option>
                    <option value="right">{isFa ? 'جهت: راست' : 'Dir: Right'}</option>
                    <option value="up">{isFa ? 'جهت: بالا' : 'Dir: Up'}</option>
                    <option value="down">{isFa ? 'جهت: پایین' : 'Dir: Down'}</option>
                  </select>
                  <select
                    value={transEasing}
                    onChange={(e) => setTransEasing(e.target.value as EasingCurve)}
                    className="h-7 rounded-md border border-[#6366F1]/25 bg-[#141833] px-1.5 text-[11px] text-white outline-none"
                  >
                    <option value="easeInOut">Ease In-Out</option>
                    <option value="easeIn">Ease In</option>
                    <option value="easeOut">Ease Out</option>
                    <option value="linear">Linear</option>
                    <option value="cubicBezier">Bezier</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{isFa ? 'شدت ترانزیشن' : 'Intensity'}</span>
                    <span className="font-mono text-white">{transIntensity}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={transIntensity}
                    onChange={(e) => setTransIntensity(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Saved Custom Transitions */}
              {customTransitions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#E879F9]">
                    {isFa ? 'ترانزیشن‌های اختصاصی ذخیره‌شده' : 'Saved Custom Transitions'}
                  </div>
                  <div className="space-y-1">
                    {customTransitions.map((ct) => (
                      <div
                        key={ct.id}
                        className="flex items-center justify-between rounded-lg border border-[#E879F9]/35 bg-[#141833] px-2.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyTransition(ct.id, ct.durationMs, ct.easing)}
                          className="cursor-pointer truncate text-start text-xs font-semibold text-white hover:text-[#38BDF8]"
                        >
                          {ct.name} ({(ct.durationMs / 1000).toFixed(1)}s)
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomTransition(ct.id)}
                          className="cursor-pointer text-[#64748B] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* All 11 Built-In Real Transitions */}
              <div className="grid grid-cols-2 gap-2">
                {BUILT_IN_TRANSITIONS.map((tr) => {
                  const isActive = selectedClip?.transitionIn?.transitionId === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => handleApplyTransition(tr.id)}
                      className={`cursor-pointer overflow-hidden rounded-xl border text-start transition-all ${
                        isActive
                          ? 'border-[#38BDF8] bg-[#1C2247] shadow-[0_0_14px_rgba(56,189,248,0.28)]'
                          : 'border-[#6366F1]/25 bg-[#141833] hover:border-[#8B5CF6]'
                      }`}
                    >
                      <div className={`h-11 w-full bg-gradient-to-br ${tr.previewGradient}`} />
                      <div className="p-2">
                        <div className="truncate text-[11px] font-semibold text-white">
                          {isFa ? tr.nameFa : tr.name}
                        </div>
                        <div className="truncate text-[9px] text-[#94A3B8]">{tr.name}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* EFFECTS */}
          {leftTab === 'effects' && (
            <div className="flex h-full flex-col gap-3 p-3">
              <h3 className="text-xs font-semibold text-white">{t.effects}</h3>
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={effectSearch}
                  onChange={(e) => setEffectSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] ps-8 pe-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#6366F1]/20 bg-[#070815] p-1">
                {(
                  [
                    { key: 'all', label: t.all },
                    { key: 'filters', label: t.filters },
                    { key: 'color', label: t.color },
                    { key: 'blur', label: t.blur },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setEffectCategory(cat.key)}
                    className={`h-7 cursor-pointer rounded-md text-[11px] font-medium ${
                      effectCategory === cat.key
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid flex-1 grid-cols-2 content-start gap-2 overflow-y-auto">
                {filteredEffects.map((fx) => {
                  const isActive = selectedClip?.effectId === fx.id;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => {
                        if (!selectedClipId) {
                          showToast(t.noClipSelected);
                          return;
                        }
                        updateSelectedClip((c) => ({ ...c, effectId: fx.id }), true);
                      }}
                      className={`cursor-pointer overflow-hidden rounded-xl border text-start transition-all ${
                        isActive
                          ? 'border-[#38BDF8] bg-[#1C2247]'
                          : 'border-[#6366F1]/25 bg-[#141833] hover:border-[#8B5CF6]'
                      }`}
                    >
                      <div className={`h-12 w-full bg-gradient-to-br ${fx.previewGradient}`} />
                      <div className="p-2">
                        <div className="truncate text-xs font-semibold text-white">{fx.name}</div>
                        <div className="truncate text-[10px] text-[#94A3B8]">{fx.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PRO VIDEO TOOLS */}
          {leftTab === 'tools' && (
            <VideoToolsPanel
              language={language}
              hasVideoClip={Boolean(selectedClip && selectedClip.trackType === 'video')}
              video={selectedClip?.video ?? DEFAULT_VIDEO_TRANSFORM}
              onChange={handleUpdateVideoTransform}
              onCaptureFreezeFrame={handleCaptureFreezeFrame}
              onAddTrackPoint={() => {
                if (!selectedClip) return;
                const relMs = Math.max(0, playheadMs - selectedClip.startMs);
                handleUpdateVideoTransform(
                  {
                    ...selectedClip.video,
                    motionTrackPoints: [
                      ...selectedClip.video.motionTrackPoints,
                      { timeMs: relMs, x: selectedClip.video.posX, y: selectedClip.video.posY },
                    ],
                  },
                  true
                );
                showToast(isFa ? 'نقطه Motion Track ثبت شد.' : 'Motion track point recorded.');
              }}
            />
          )}

          {/* COLOR GRADING */}
          {leftTab === 'color' && (
            <ColorGradingPanel
              language={language}
              hasClip={Boolean(selectedClip && selectedClip.trackType === 'video')}
              color={selectedClip?.color ?? DEFAULT_COLOR_GRADE}
              onChange={handleUpdateColorGrade}
            />
          )}

          {/* STRICTLY ISOLATED TEXT & SRT SUBTITLES */}
          {leftTab === 'text' && (
            <SubtitlesTextPanel
              language={language}
              textStyle={
                selectedClip?.trackType === 'text' && selectedClip.text
                  ? selectedClip.text
                  : draftTextStyle
              }
              onChangeTextStyle={handleUpdateTextStyle}
              onAddTextClipToTimeline={handleAddTextToTimeline}
              subtitles={project.subtitles ?? []}
              playheadMs={playheadMs}
              onUpdateSubtitles={(nextSubs: SubtitleCue[]) =>
                onUpdateProject((prev) => ({ ...prev, subtitles: nextSubs }), true)
              }
            />
          )}

          {/* AUDIO STUDIO WITH REAL WEB AUDIO DSP */}
          {leftTab === 'audio' && (
            <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">
                  {isFa ? 'استودیو صدای حرفه‌ای' : 'Pro Audio Studio'}
                </h3>
                <button
                  type="button"
                  onClick={() => handleUpdateAudioState(DEFAULT_AUDIO_CLIP, true)}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2 text-[11px] text-[#CBD5E1]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{t.reset}</span>
                </button>
              </div>

              <WaveformCanvas
                peaks={activeMedia?.waveformPeaks}
                emptyMessage={t.waveformEmpty}
                volume={masterVolume}
              />

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleExtractAudio}
                  className="flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#10B981]/35 bg-[#10B981]/15 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/25"
                >
                  <AudioWaveform className="h-3.5 w-3.5" />
                  <span>{isFa ? 'استخراج صدا' : 'Extract Audio'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedClip || selectedClip.trackType !== 'audio') {
                      showToast(
                        isFa
                          ? 'ابتدا یک کلیپ صوتی را برای همگام‌سازی انتخاب کنید.'
                          : 'Select an audio clip first to sync with video start.'
                      );
                      return;
                    }
                    const firstVid = project.clips.find((c) => c.trackType === 'video');
                    if (!firstVid) {
                      showToast(
                        isFa
                          ? 'کلیپ ویدیویی برای همگام‌سازی یافت نشد.'
                          : 'No video clip found on the timeline.'
                      );
                      return;
                    }
                    handleMoveClip(selectedClip.id, firstVid.startMs);
                    handleUpdateAudioState({ syncOffsetMs: 0 }, true);
                    showToast(isFa ? 'صدا با کلیپ ویدیو همگام‌سازی شد.' : 'Audio synced to video start.');
                  }}
                  className="flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#0EA5E9]/15 text-[11px] font-semibold text-[#38BDF8] hover:bg-[#0EA5E9]/25"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{isFa ? 'همگام‌سازی صدا' : 'Sync Audio'}</span>
                </button>
              </div>

              <div className="space-y-2.5 rounded-xl border border-[#6366F1]/20 bg-[#070815] p-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{t.masterVolume}</span>
                    <span className="font-mono text-[#34D399]">{Math.round(masterVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={masterVolume}
                    onChange={(e) => setMasterVolume(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{isFa ? 'ولوم کلیپ' : 'Clip Volume'}</span>
                    <span className="font-mono text-white">{activeClipAudio.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={activeClipAudio.volume}
                    onChange={(e) => handleUpdateAudioState({ volume: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-[#94A3B8]">Fade In</span>
                      <span className="font-mono text-white">{activeClipAudio.fadeInSec.toFixed(1)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.2}
                      value={activeClipAudio.fadeInSec}
                      onChange={(e) => handleUpdateAudioState({ fadeInSec: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-[#94A3B8]">Fade Out</span>
                      <span className="font-mono text-white">{activeClipAudio.fadeOutSec.toFixed(1)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.2}
                      value={activeClipAudio.fadeOutSec}
                      onChange={(e) => handleUpdateAudioState({ fadeOutSec: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{isFa ? 'کاهش نویز (HPF)' : 'Noise Reduction'}</span>
                    <span className="font-mono text-[#38BDF8]">{activeClipAudio.noiseReduction}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeClipAudio.noiseReduction}
                    onChange={(e) => handleUpdateAudioState({ noiseReduction: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{t.audioGain}</span>
                    <span className="font-mono text-white">
                      {activeClipAudio.gainDb > 0 ? `+${activeClipAudio.gainDb}` : activeClipAudio.gainDb} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-24}
                    max={12}
                    step={0.5}
                    value={activeClipAudio.gainDb}
                    onChange={(e) => handleUpdateAudioState({ gainDb: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">{t.stereoPan}</span>
                    <span className="font-mono text-white">{activeClipAudio.pan.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={activeClipAudio.pan}
                    onChange={(e) => handleUpdateAudioState({ pan: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {/* 3-Band Live Equalizer */}
                <div className="space-y-1.5 border-t border-[#6366F1]/20 pt-2">
                  <div className="text-[11px] font-semibold text-white">
                    {isFa ? 'اکولایزر ۳ بانده (Live EQ)' : '3-Band Live Equalizer'}
                  </div>
                  {(
                    [
                      ['eqLow', 'Low (220Hz)'],
                      ['eqMid', 'Mid (1.2kHz)'],
                      ['eqHigh', 'High (4.5kHz)'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <div key={k} className="space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-[#94A3B8]">{lbl}</span>
                        <span className="font-mono text-white">{activeClipAudio[k]} dB</span>
                      </div>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={activeClipAudio[k]}
                        onChange={(e) => handleUpdateAudioState({ [k]: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* MODULAR LOCAL AI TOOLS */}
          {leftTab === 'ai' && (
            <LocalAIPanel
              language={language}
              selectedClip={selectedClip}
              activeAsset={activeMedia}
              playheadMs={playheadMs}
              onAddMarker={(timeMs, label, color) => {
                onUpdateProject(
                  (prev) => ({
                    ...prev,
                    markers: [
                      ...(prev.markers ?? []),
                      { id: `mk_${Date.now()}_${Math.random()}`, timeMs, label, color },
                    ],
                  }),
                  false
                );
              }}
              onSplitAtTime={handleSplitAtTime}
              onApplySmartReframe={(ar, patch) => {
                setAspectRatio(ar);
                if (selectedClip && selectedClip.trackType === 'video') {
                  handleUpdateVideoTransform({ ...selectedClip.video, ...patch }, true);
                }
              }}
              onApplyVoiceEnhance={(audioPatch) => {
                if (selectedClip) handleUpdateAudioState(audioPatch, true);
              }}
              onEnableBgRemoval={(videoPatch) => {
                if (selectedClip && selectedClip.trackType === 'video') {
                  handleUpdateVideoTransform({ ...selectedClip.video, ...videoPatch }, true);
                }
              }}
              onAddSubtitleCue={(cue) => {
                onUpdateProject(
                  (prev) => ({ ...prev, subtitles: [...(prev.subtitles ?? []), cue] }),
                  true
                );
              }}
              onSeek={handleSeek}
            />
          )}
        </aside>

        {/* Draggable Left Splitter */}
        <div
          onMouseDown={(e) => {
            resizeDragRef.current = {
              axis: 'left',
              startCoord: e.clientX,
              startSize: leftPanelWidth,
            };
          }}
          className="w-1 shrink-0 cursor-col-resize bg-[#6366F1]/25 transition-colors hover:bg-[#38BDF8]"
        />

        {/* Center Preview Monitor */}
        <PreviewMonitor
          t={t}
          language={language}
          project={project}
          mediaAssets={mediaAssets}
          customTransitions={customTransitions}
          activeMedia={activeMedia}
          selectedClip={selectedClip}
          draftTextStyle={draftTextStyle}
          showDraftText={showDraftText}
          isPlaying={isPlaying}
          playheadMs={playheadMs}
          previewDurationMs={previewDurationMs}
          monitorMode={effectiveMonitorMode}
          timelineDurationMs={timelineDurationMs}
          sourceDurationMs={sourceDurationMs}
          playbackSpeed={playbackSpeed}
          loopEnabled={loopEnabled}
          previewQuality={previewQuality}
          aspectRatio={aspectRatio}
          muted={muted}
          masterVolume={masterVolume}
          videoRef={videoRef}
          audioRef={audioRef}
          onMonitorModeChange={(m) => {
            pauseAllMediaElements();
            setIsPlaying(false);
            setMonitorMode(m);
            handleSeek(0);
          }}
          onPlaybackSpeedChange={setPlaybackSpeed}
          onToggleLoop={() => setLoopEnabled((l) => !l)}
          onPreviewQualityChange={(q) => {
            setPreviewQuality(q);
            onUpdateProject((prev) => ({ ...prev, previewQuality: q }), false);
          }}
          onAspectRatioChange={setAspectRatio}
          onTogglePlay={handleTogglePlay}
          onStop={handleStop}
          onStepFrame={handleStepFrame}
          onSeek={handleSeek}
          onToggleMute={() => setMuted((m) => !m)}
          onVideoTimeUpdate={(ms) => {
            if (!isPlaying || effectiveMonitorMode !== 'source') return;
            if (Math.abs(ms - playheadRef.current) > 250) {
              const clamped = Math.max(0, Math.min(previewDurationMs, ms));
              playheadRef.current = clamped;
              setPlayheadMs(clamped);
            }
          }}
          onVideoEnded={() => {
            if (effectiveMonitorMode === 'source') {
              if (loopEnabled) {
                handleSeek(0);
              } else {
                pauseAllMediaElements();
                setIsPlaying(false);
                setPlayheadMs(previewDurationMs);
              }
            }
          }}
        />

        {/* Draggable Right Splitter */}
        <div
          onMouseDown={(e) => {
            resizeDragRef.current = {
              axis: 'right',
              startCoord: e.clientX,
              startSize: rightPanelWidth,
            };
          }}
          className="w-1 shrink-0 cursor-col-resize bg-[#6366F1]/25 transition-colors hover:bg-[#38BDF8]"
        />

        {/* Right Inspector Panel (STRICTLY ISOLATED VIDEO vs TEXT TRANSFORM!) */}
        <aside
          style={{ width: `${rightPanelWidth}px` }}
          className="hidden lg:flex shrink-0 flex-col bg-[#0D1024]"
        >
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#6366F1]/20 px-3.5">
            <h3 className="text-xs font-semibold text-white">{t.inspector}</h3>
            {selectedClip && (
              <span className="rounded bg-[#141833] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#38BDF8]">
                {selectedClip.trackType}
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5">
            {!selectedClip ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs leading-relaxed text-[#64748B]">
                {t.noClipSelected}
              </div>
            ) : selectedClip.trackType === 'text' && selectedClip.text ? (
              /* STRICTLY ISOLATED TEXT INSPECTOR */
              <div className="space-y-3.5">
                <div className="rounded-lg border border-[#38BDF8]/30 bg-[#070815] p-2.5">
                  <div className="truncate text-xs font-semibold text-white">{selectedClip.name}</div>
                  <div className="mt-0.5 text-[10px] text-[#34D399]">
                    {isFa
                      ? 'لایه‌ی متن مستقل (بدون اثر بر مقیاس ویدیو)'
                      : 'Isolated Text Layer (Zero Video Coupling)'}
                  </div>
                </div>

                {(
                  [
                    ['fontSizePx', isFa ? 'اندازه فونت (px)' : 'Font Size (px)', 12, 140, 1],
                    ['textPosX', isFa ? 'موقعیت متن X (%)' : 'Text Pos X (%)', 0, 100, 1],
                    ['textPosY', isFa ? 'موقعیت متن Y (%)' : 'Text Pos Y (%)', 0, 100, 1],
                    ['textScale', isFa ? 'مقیاس متن (%)' : 'Text Scale (%)', 25, 250, 1],
                    ['textRotation', isFa ? 'چرخش متن (°)' : 'Text Rotation (°)', -180, 180, 1],
                    ['textOpacity', isFa ? 'شفافیت متن (%)' : 'Text Opacity (%)', 0, 100, 1],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#94A3B8]">{label}</span>
                      <span className="font-mono text-white">{selectedClip.text![key]}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={selectedClip.text![key]}
                      onChange={(e) =>
                        handleUpdateTextStyle({
                          ...selectedClip.text!,
                          [key]: Number(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleDeleteSelectedClip}
                  className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 text-xs font-medium text-[#F87171] hover:bg-[#EF4444]/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.deleteClip}</span>
                </button>
              </div>
            ) : (
              /* STRICTLY ISOLATED VIDEO / CLIP TRANSFORM INSPECTOR */
              <div className="space-y-4">
                <div className="space-y-2 rounded-lg border border-[#6366F1]/25 bg-[#070815] p-2.5">
                  <div className="truncate text-xs font-semibold text-white">{selectedClip.name}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-[#94A3B8]">
                        {isFa ? 'شروع (ثانیه)' : 'Start (s)'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={Number((selectedClip.startMs / 1000).toFixed(2))}
                        onChange={(e) => {
                          const ms = Math.max(0, Math.round(Number(e.target.value) * 1000));
                          handleMoveClip(selectedClip.id, ms);
                        }}
                        className="h-7 w-full rounded border border-[#6366F1]/30 bg-[#0D1024] px-1.5 font-mono text-[11px] text-[#38BDF8] outline-none"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-[#94A3B8]">
                        {isFa ? 'پایان (ثانیه)' : 'End (s)'}
                      </span>
                      <input
                        type="number"
                        min={0.3}
                        step={0.1}
                        value={Number(((selectedClip.startMs + selectedClip.durationMs) / 1000).toFixed(2))}
                        onChange={(e) => {
                          const endMs = Math.round(Number(e.target.value) * 1000);
                          const durMs = Math.max(250, endMs - selectedClip.startMs);
                          handleTrimClip(
                            selectedClip.id,
                            selectedClip.startMs,
                            selectedClip.inPointMs ?? 0,
                            durMs
                          );
                        }}
                        className="h-7 w-full rounded border border-[#6366F1]/30 bg-[#0D1024] px-1.5 font-mono text-[11px] text-[#38BDF8] outline-none"
                      />
                    </label>
                  </div>
                </div>

                {/* Video Transform Sliders */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-white">
                      {isFa ? 'تبدیل ویدیو (مستقل از فونت)' : 'Video Transform'}
                    </span>
                    <button
                      type="button"
                      onClick={handleAddKeyframe}
                      className="flex cursor-pointer items-center gap-1 rounded bg-[#7C3AED]/20 px-1.5 py-0.5 text-[10px] text-[#E879F9] hover:bg-[#7C3AED]/35"
                    >
                      <Diamond className="h-2.5 w-2.5" />
                      <span>+ KF</span>
                    </button>
                  </div>

                  {(
                    [
                      ['posX', t.positionX, -400, 400, 'px'],
                      ['posY', t.positionY, -400, 400, 'px'],
                      ['scale', isFa ? 'مقیاس ویدیو' : 'Video Scale', 10, 300, '%'],
                      ['rotation', isFa ? 'چرخش ویدیو' : 'Video Rotation', -180, 180, '°'],
                      ['opacity', t.opacity, 0, 100, '%'],
                    ] as const
                  ).map(([key, label, min, max, unit]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#94A3B8]">{label}</span>
                        <span className="font-mono text-white">
                          {selectedClip.video[key]}
                          {unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={selectedClip.video[key]}
                        onChange={(e) =>
                          handleUpdateVideoTransform({
                            ...selectedClip.video,
                            [key]: Number(e.target.value),
                          })
                        }
                        className="w-full"
                      />
                    </div>
                  ))}
                </div>

                {/* Keyframes Summary (Position, Scale, Rotation, Opacity, Volume) */}
                {selectedClip.keyframes.length > 0 && (
                  <div className="space-y-1.5 border-t border-[#6366F1]/20 pt-2.5">
                    <div className="text-[11px] font-semibold text-[#E879F9]">
                      Keyframes ({selectedClip.keyframes.length})
                    </div>
                    {selectedClip.keyframes.map((kf) => (
                      <div
                        key={kf.id}
                        className="flex items-center justify-between rounded bg-[#070815] px-2 py-1 font-mono text-[10px] text-[#CBD5E1]"
                      >
                        <button
                          type="button"
                          onClick={() => handleSeek(selectedClip.startMs + kf.timeOffsetMs)}
                          className="cursor-pointer truncate hover:text-[#38BDF8]"
                        >
                          {formatShortDuration(kf.timeOffsetMs)} · {kf.scale}% · Vol {kf.volume ?? 100}%
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedClip(
                              (c) => ({ ...c, keyframes: c.keyframes.filter((k) => k.id !== kf.id) }),
                              true
                            )
                          }
                          className="cursor-pointer text-[#64748B] hover:text-[#F87171]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 border-t border-[#6366F1]/20 pt-3">
                  <button
                    type="button"
                    onClick={() => handleUpdateVideoTransform({ ...DEFAULT_VIDEO_TRANSFORM }, true)}
                    className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#141833] text-xs font-medium text-[#CBD5E1] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t.reset}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedClip}
                    className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 text-xs font-medium text-[#F87171] hover:bg-[#EF4444]/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.deleteClip}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Draggable Vertical Splitter for Timeline */}
      <div
        onMouseDown={(e) => {
          resizeDragRef.current = {
            axis: 'timeline',
            startCoord: e.clientY,
            startSize: timelineHeight,
          };
        }}
        className="h-1 shrink-0 cursor-row-resize bg-[#6366F1]/25 transition-colors hover:bg-[#38BDF8]"
      />

      {/* Bottom Pro Multi-Track Timeline */}
      <TimelinePanel
        t={t}
        language={language}
        frameRate={project.frameRate}
        heightPx={timelineHeight}
        tracks={project.tracks}
        clips={project.clips}
        mediaAssets={mediaAssets}
        customTransitions={customTransitions}
        markers={project.markers ?? []}
        selectedClipIds={selectedClipIds}
        activeTool={activeTool}
        playheadMs={playheadMs}
        zoom={timelineZoom}
        snapEnabled={snapEnabled}
        hasClipboard={clipboardClip !== null}
        onToolChange={setActiveTool}
        onZoomChange={setTimelineZoom}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onSelectClip={handleSelectClip}
        onPlayheadChange={handleSeek}
        onMoveClip={handleMoveClip}
        onTrimClip={handleTrimClip}
        onSplitClipAt={handleSplitClipById}
        onSplitClip={() => handleSplitAtTime(playheadMs)}
        onRippleDelete={handleRippleDelete}
        onDuplicateClip={handleDuplicateClip}
        onCopyClip={handleCopyClip}
        onPasteClip={handlePasteClip}
        onToggleGroup={handleToggleGroup}
        onPackTrack={handlePackTrack}
        onAddKeyframe={handleAddKeyframe}
        onRemoveTransition={(clipId) =>
          onUpdateProject(
            (prev) => ({
              ...prev,
              clips: prev.clips.map((c) => (c.id === clipId ? { ...c, transitionIn: undefined } : c)),
            }),
            true
          )
        }
        onAddTrack={handleAddTrack}
        onRemoveTrack={handleRemoveTrack}
        onRenameTrack={(trackIdx, name) =>
          onUpdateProject(
            (prev) => ({
              ...prev,
              tracks: prev.tracks.map((tr) => (tr.index === trackIdx ? { ...tr, name } : tr)),
            }),
            true
          )
        }
        onToggleTrackMute={(trackIdx) =>
          onUpdateProject(
            (prev) => ({
              ...prev,
              tracks: prev.tracks.map((tr) =>
                tr.index === trackIdx ? { ...tr, muted: !tr.muted } : tr
              ),
            }),
            true
          )
        }
        onToggleTrackLock={(trackIdx) =>
          onUpdateProject(
            (prev) => ({
              ...prev,
              tracks: prev.tracks.map((tr) =>
                tr.index === trackIdx ? { ...tr, locked: !tr.locked } : tr
              ),
            }),
            true
          )
        }
        onToggleTrackHidden={(trackIdx) =>
          onUpdateProject(
            (prev) => ({
              ...prev,
              tracks: prev.tracks.map((tr) =>
                tr.index === trackIdx ? { ...tr, hidden: !tr.hidden } : tr
              ),
            }),
            true
          )
        }
      />

      {/* Custom Transition Editor Modal */}
      {showCustomTransitionEditor && (
        <CustomTransitionEditor
          language={language}
          savedTransitions={customTransitions}
          onSave={(def) => {
            onSaveCustomTransition(def);
            showToast(isFa ? `ترانزیشن «${def.name}» ذخیره شد.` : `Saved "${def.name}".`);
          }}
          onDeleteSaved={onDeleteCustomTransition}
          onApplyToClip={(def) => {
            onSaveCustomTransition(def);
            setShowCustomTransitionEditor(false);
            handleApplyTransition(def.id, def.durationMs, def.easing);
          }}
          onClose={() => setShowCustomTransitionEditor(false)}
        />
      )}

      {/* Real Export Modal */}
      {showExportModal && (
        <ExportModal
          language={language}
          project={project}
          mediaAssets={mediaAssets}
          customTransitions={customTransitions}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* Save As Dialog */}
      {showSaveAsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#6366F1]/40 bg-[#0D1024] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {isFa ? 'ذخیره پروژه با نام جدید' : 'Save Project As'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSaveAsModal(false)}
                className="cursor-pointer rounded p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={saveAsName}
              onChange={(e) => setSaveAsName(e.target.value)}
              className="mb-4 h-9 w-full rounded-lg border border-[#6366F1]/30 bg-[#070815] px-3 text-xs text-white outline-none focus:border-[#38BDF8]"
              placeholder={isFa ? 'نام جدید پروژه...' : 'New project name...'}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveAsModal(false)}
                className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/25 bg-[#141833] px-3 text-xs text-[#CBD5E1]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveProjectAs(saveAsName);
                  setShowSaveAsModal(false);
                  showToast(isFa ? 'نسخه جدید پروژه ذخیره شد.' : 'Saved project copy.');
                }}
                className="mova-gradient-btn h-8 cursor-pointer rounded-lg px-4 text-xs font-semibold text-white"
              >
                {t.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help / Keyboard Shortcuts & About Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#6366F1]/40 bg-[#0D1024] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[#6366F1]/20 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">MOVA — Professional Video Editor</h3>
                <p className="text-[11px] text-[#38BDF8]">Created by EDRIS YOUSOFI · 100% Free & Offline-Capable</p>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="cursor-pointer rounded p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['Space', isFa ? 'پخش / توقف' : 'Play / Pause'],
                ['Ctrl+S', isFa ? 'ذخیره پروژه' : 'Save Project'],
                ['Ctrl+Z / Ctrl+Y', isFa ? 'واگرد / ازنو' : 'Undo / Redo'],
                ['Ctrl+C / Ctrl+V', isFa ? 'کپی / چسباندن' : 'Copy / Paste Clip'],
                ['Ctrl+D', isFa ? 'تکثیر کلیپ' : 'Duplicate Clip'],
                ['S / B', isFa ? 'برش / ابزار تیغ' : 'Split / Blade Tool'],
                ['V / T / M / H / Z', isFa ? 'ابزارهای خط زمان' : 'Timeline Tools'],
                ['← / →', isFa ? 'فریم قبلی / بعدی' : 'Step Prev / Next Frame'],
                ['Delete', isFa ? 'حذف کلیپ انتخاب‌شده' : 'Delete Selected'],
              ].map(([key, label]) => (
                <div key={key} className="flex items-center justify-between rounded-lg bg-[#070815] px-2.5 py-2">
                  <span className="text-[#CBD5E1]">{label}</span>
                  <kbd className="rounded bg-[#141833] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">{key}</kbd>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="mova-gradient-btn h-8 cursor-pointer rounded-lg px-4 text-xs font-semibold text-white"
              >
                {isFa ? 'بستن' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transient Toast Feedback */}
      {toastMsg && (
        <div className="pointer-events-none fixed bottom-6 end-6 z-50 rounded-xl border border-[#38BDF8]/40 bg-[#0D1024]/95 px-4 py-2 text-xs font-semibold text-[#38BDF8] shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
