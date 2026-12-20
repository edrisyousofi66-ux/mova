export type LanguageCode = 'en' | 'fa' | 'prs';
export type MediaCategory = 'video' | 'image' | 'audio';
export type TrackType = 'video' | 'audio' | 'text';
export type TransitionDirection = 'left' | 'right' | 'up' | 'down';
export type EasingCurve = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'cubicBezier';
export type MaskType = 'none' | 'rect' | 'circle' | 'ellipse' | 'rounded';
export type TextAnimationType = 'none' | 'fade' | 'slideUp' | 'typewriter' | 'pop';

export interface MediaAsset {
  id: string;
  name: string;
  category: MediaCategory;
  objectUrl: string;
  thumbnailUrl?: string;
  durationMs: number;
  width: number;
  height: number;
  sizeBytes: number;
  codecLabel: string;
  waveformPeaks?: number[];
}

// STRICTLY ISOLATED VIDEO TRANSFORM — Never affected by font size or text properties
export interface VideoTransform {
  posX: number;
  posY: number;
  scale: number;
  rotation: number;
  opacity: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  flipH: boolean;
  flipV: boolean;
  speed: number;
  reverse: boolean;
  freezeFrame: boolean;
  maskType: MaskType;
  maskFeather: number;
  chromaKeyEnabled: boolean;
  chromaKeyColor: string;
  chromaKeyTolerance: number;
  blurAmount: number;
  sharpenAmount: number;
  denoiseAmount: number;
  stabilizeEnabled: boolean;
  motionTrackPoints: Array<{ timeMs: number; x: number; y: number }>;
}

// STRICTLY ISOLATED TEXT LAYER STYLE — Never affects video scale or transform
export interface TextLayerStyle {
  content: string;
  fontFamily: string;
  fontSizePx: number;
  fontWeight: number;
  color: string;
  shadowEnabled: boolean;
  strokeWidth: number;
  strokeColor: string;
  bgColor: string;
  bgOpacity: number;
  textPosX: number;
  textPosY: number;
  textRotation: number;
  textOpacity: number;
  textScale: number;
  animation: TextAnimationType;
}

export interface ColorGradeState {
  exposure: number;    // -2 .. +2
  contrast: number;    // -100 .. +100
  brightness: number;  // -100 .. +100
  saturation: number;  // -100 .. +100
  temperature: number; // -100 .. +100
  tint: number;        // -100 .. +100
  highlights: number;  // -100 .. +100
  shadows: number;     // -100 .. +100
  whites: number;      // -100 .. +100
  blacks: number;      // -100 .. +100
  hslHue: number;      // -180 .. +180
  hslSat: number;      // -100 .. +100
  hslLight: number;    // -100 .. +100
  vignette: number;    // 0 .. 100
  curvePoints: {
    master: Array<{ x: number; y: number }>;
    r: Array<{ x: number; y: number }>;
    g: Array<{ x: number; y: number }>;
    b: Array<{ x: number; y: number }>;
  };
  lutName?: string;
  lutCssFilter?: string;
}

export interface AudioClipState {
  volume: number;         // 0..200 (%)
  gainDb: number;         // -24..+12
  pan: number;            // -1..+1
  fadeInSec: number;      // 0..10
  fadeOutSec: number;     // 0..10
  noiseReduction: number; // 0..100
  eqLow: number;          // -12..+12 dB
  eqMid: number;          // -12..+12 dB
  eqHigh: number;         // -12..+12 dB
  syncOffsetMs: number;
}

export type TimelineTool = 'select' | 'blade' | 'trim' | 'split' | 'move' | 'hand' | 'zoom';

export interface SavedMediaRecord {
  id: string;
  name: string;
  category: MediaCategory;
  durationMs: number;
  width: number;
  height: number;
  sizeBytes: number;
  codecLabel: string;
  thumbnailUrl?: string;
  waveformPeaks?: number[];
}

export interface ClipKeyframe {
  id: string;
  timeOffsetMs: number;
  posX: number;
  posY: number;
  scale: number;
  rotation: number;
  opacity: number;
  volume?: number; // 0..200 (%)
}

export interface TransitionAttachment {
  transitionId: string;
  durationMs: number;
  direction: TransitionDirection;
  intensity: number;
  easing: EasingCurve;
}

export interface BezierNode {
  id: string;
  x: number;   // 0..1
  y: number;   // 0..1
  cx1: number; // relative handle in
  cy1: number;
  cx2: number; // relative handle out
  cy2: number;
}

export interface CustomTransitionDefinition {
  id: string;
  name: string;
  pathMode: 'straight' | 'curved' | 'bezier';
  durationMs: number;
  speedMultiplier: number;
  angleDeg: number;
  intensity: number;
  easing: EasingCurve;
  points: BezierNode[];
}

export interface SubtitleCue {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
}

export interface TimelineTrack {
  index: number;
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  locked: boolean;
  hidden?: boolean;
}

export interface TimelineClip {
  id: string;
  mediaId?: string;
  groupId?: string;
  name: string;
  trackIndex: number;
  trackType: TrackType;
  startMs: number;
  inPointMs?: number;
  durationMs: number;

  // Strictly isolated Video Transform
  video: VideoTransform;
  // Strictly isolated Text Style (only used for trackType === 'text')
  text?: TextLayerStyle;
  // Color grading per clip
  color: ColorGradeState;
  // Audio processing per clip
  audio: AudioClipState;
  // Real transition placed at clip entrance (between previous clip and this clip)
  transitionIn?: TransitionAttachment;
  // Visual effect preset ID
  effectId?: string;
  // Transform + Volume keyframes along clip duration
  keyframes: ClipKeyframe[];
}

export interface MovaProject {
  id: string;
  name: string;
  savePath: string;
  width: number;
  height: number;
  frameRate: number;
  previewQuality?: 'full' | 'half' | 'quarter';
  createdAt: string;
  updatedAt: string;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  subtitles: SubtitleCue[];
  mediaCatalog?: SavedMediaRecord[];
  markers?: Array<{ id: string; timeMs: number; label: string; color: string }>;
}

export interface MovaSettings {
  language: LanguageCode;
  theme: 'obsidian' | 'carbon';
  uiScale: number;
  previewQuality: 'full' | 'half' | 'quarter';
  memoryLimitMb: number;
  workerThreads: number;
  hardwareAcceleration: boolean;
  defaultProjectPath: string;
  autoSaveIntervalSec: number;
}

export interface EffectItem {
  id: string;
  name: string;
  category: 'filters' | 'color' | 'blur';
  description: string;
  cssFilter: string;
  previewGradient: string;
}

export interface BuiltInTransitionDef {
  id: string;
  name: string;
  nameFa: string;
  description: string;
  previewGradient: string;
}

export const DEFAULT_VIDEO_TRANSFORM: VideoTransform = {
  posX: 0,
  posY: 0,
  scale: 100,
  rotation: 0,
  opacity: 100,
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
  flipH: false,
  flipV: false,
  speed: 1,
  reverse: false,
  freezeFrame: false,
  maskType: 'none',
  maskFeather: 0,
  chromaKeyEnabled: false,
  chromaKeyColor: '#00FF00',
  chromaKeyTolerance: 0.35,
  blurAmount: 0,
  sharpenAmount: 0,
  denoiseAmount: 0,
  stabilizeEnabled: false,
  motionTrackPoints: [],
};

export const DEFAULT_TEXT_STYLE: TextLayerStyle = {
  content: 'رویای زیبا — MOVA',
  fontFamily: 'Vazirmatn',
  fontSizePx: 44,
  fontWeight: 700,
  color: '#FACC15',
  shadowEnabled: true,
  strokeWidth: 1.5,
  strokeColor: '#000000',
  bgColor: '#070815',
  bgOpacity: 0,
  textPosX: 50,
  textPosY: 78,
  textRotation: 0,
  textOpacity: 100,
  textScale: 100,
  animation: 'none',
};

export const DEFAULT_COLOR_GRADE: ColorGradeState = {
  exposure: 0,
  contrast: 0,
  brightness: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  hslHue: 0,
  hslSat: 0,
  hslLight: 0,
  vignette: 0,
  curvePoints: {
    master: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
    r: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
    g: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
    b: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  },
};

export const DEFAULT_AUDIO_CLIP: AudioClipState = {
  volume: 100,
  gainDb: 0,
  pan: 0,
  fadeInSec: 0,
  fadeOutSec: 0,
  noiseReduction: 0,
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  syncOffsetMs: 0,
};

export const DEFAULT_SETTINGS: MovaSettings = {
  language: 'fa',
  theme: 'obsidian',
  uiScale: 1.0,
  previewQuality: 'half',
  memoryLimitMb: 4096,
  workerThreads: 8,
  hardwareAcceleration: true,
  defaultProjectPath: 'C:\\Users\\Studio\\Documents\\MOVA Projects',
  autoSaveIntervalSec: 120,
};

export const DEFAULT_TRACKS: TimelineTrack[] = [
  { index: 0, id: 't1', name: 'T1 Text', type: 'text', muted: false, locked: false, hidden: false },
  { index: 1, id: 'v2', name: 'V2 Video (PiP)', type: 'video', muted: false, locked: false, hidden: false },
  { index: 2, id: 'v1', name: 'V1 Video', type: 'video', muted: false, locked: false, hidden: false },
  { index: 3, id: 'a1', name: 'A1 Audio', type: 'audio', muted: false, locked: false, hidden: false },
  { index: 4, id: 'a2', name: 'A2 Audio', type: 'audio', muted: false, locked: false, hidden: false },
];

export const BUILT_IN_TRANSITIONS: BuiltInTransitionDef[] = [
  { id: 'cross_dissolve', name: 'Cross Dissolve', nameFa: 'محو متقاطع', description: 'Smooth weighted blend between Clip A and Clip B', previewGradient: 'from-[#8B5CF6]/70 via-[#6366F1]/60 to-[#38BDF8]/70' },
  { id: 'fade', name: 'Fade', nameFa: 'فید نرم', description: 'Clean linear opacity dissolve', previewGradient: 'from-[#64748B]/70 via-[#334155]/65 to-[#0F172A]' },
  { id: 'dip_black', name: 'Dip to Black', nameFa: 'محو به مشکی', description: 'Fade out cleanly through obsidian black', previewGradient: 'from-[#4C1D95]/75 via-[#020617] to-[#1E3A8A]/75' },
  { id: 'dip_white', name: 'Dip to White', nameFa: 'محو به سفید', description: 'Flash transition dipping through bright white', previewGradient: 'from-[#38BDF8]/65 via-[#F8FAFC]/85 to-[#8B5CF6]/65' },
  { id: 'slide', name: 'Slide', nameFa: 'اسلاید', description: 'Incoming clip slides smoothly over outgoing clip', previewGradient: 'from-[#0EA5E9]/70 via-[#2563EB]/65 to-[#1E1B4B]' },
  { id: 'push', name: 'Push', nameFa: 'پوش (هل دادن)', description: 'Incoming clip physically pushes outgoing clip out', previewGradient: 'from-[#A855F7]/70 via-[#6366F1]/65 to-[#06B6D4]/70' },
  { id: 'zoom', name: 'Zoom', nameFa: 'زوم سینمایی', description: 'Optical zoom-in momentum across the cut', previewGradient: 'from-[#EC4899]/70 via-[#7C3AED]/70 to-[#0F172A]' },
  { id: 'blur_transition', name: 'Blur Transition', nameFa: 'ترانزیشن محو', description: 'Optical defocus peak across boundary', previewGradient: 'from-[#22D3EE]/60 via-[#818CF8]/60 to-[#312E81]' },
  { id: 'wipe', name: 'Wipe', nameFa: 'پرده (Wipe)', description: 'Clean geometric wipe edge reveal', previewGradient: 'from-[#10B981]/65 via-[#0284C7]/65 to-[#0F172A]' },
  { id: 'directional_wipe', name: 'Directional Wipe', nameFa: 'پرده جهت‌دار', description: 'Directional sweep wipe (Left/Right/Up/Down)', previewGradient: 'from-[#F59E0B]/65 via-[#8B5CF6]/65 to-[#0F172A]' },
  { id: 'smooth_reveal', name: 'Smooth Reveal', nameFa: 'نمایان شدن نرم', description: 'Feathered mask reveal with subtle scale settling', previewGradient: 'from-[#E879F9]/65 via-[#6366F1]/65 to-[#38BDF8]/65' },
];

export const EFFECTS_CATALOG: EffectItem[] = [
  { id: 'none', name: 'Original', category: 'filters', description: 'Unprocessed native source signal', cssFilter: 'none', previewGradient: 'from-[#1E293B] to-[#0F172A]' },
  { id: 'blur_gaussian', name: 'Blur', category: 'blur', description: 'Soft radial optical defocus', cssFilter: 'blur(4px)', previewGradient: 'from-[#38BDF8]/50 via-[#4F46E5]/50 to-[#1E1B4B]' },
  { id: 'filter_glow', name: 'Glow', category: 'filters', description: 'Luminous purple-blue highlight bloom', cssFilter: 'brightness(1.16) contrast(1.12) saturate(1.35)', previewGradient: 'from-[#C026D3]/70 via-[#7C3AED]/60 to-[#0EA5E9]/50' },
  { id: 'filter_vintage', name: 'Vintage', category: 'filters', description: 'Warm nostalgic golden film curve', cssFilter: 'sepia(0.45) contrast(1.08) brightness(0.98)', previewGradient: 'from-[#D97706]/65 via-[#92400E]/60 to-[#1C1917]' },
  { id: 'filter_neon', name: 'Neon', category: 'color', description: 'High-energy magenta and electric cyan push', cssFilter: 'saturate(1.75) contrast(1.22) hue-rotate(-14deg)', previewGradient: 'from-[#EC4899]/75 via-[#8B5CF6]/70 to-[#06B6D4]/75' },
  { id: 'filter_cinema', name: 'Cinema', category: 'filters', description: 'Deep shadows with filmic highlight rolloff', cssFilter: 'contrast(1.24) saturate(1.1) brightness(0.95)', previewGradient: 'from-[#0284C7]/60 via-[#1E3A8A]/65 to-[#090D1F]' },
  { id: 'filter_mono', name: 'Noir B&W', category: 'filters', description: 'High-contrast monochrome studio grade', cssFilter: 'grayscale(1) contrast(1.3)', previewGradient: 'from-[#94A3B8]/60 via-[#334155]/70 to-[#020617]' },
  { id: 'filter_vhs', name: 'VHS', category: 'filters', description: 'Retro analog magnetic tape color shift', cssFilter: 'contrast(1.18) saturate(1.35) sepia(0.18) hue-rotate(8deg)', previewGradient: 'from-[#A855F7]/70 via-[#2563EB]/60 to-[#14B8A6]/55' },
  { id: 'filter_lomo', name: 'Lomo', category: 'color', description: 'Punched midtones and rich cross-processed color', cssFilter: 'contrast(1.3) saturate(1.45) brightness(0.96)', previewGradient: 'from-[#10B981]/60 via-[#0284C7]/65 to-[#4C1D95]/70' },
  { id: 'filter_chromatic', name: 'Chromatic', category: 'color', description: 'Vivid spectral color separation', cssFilter: 'hue-rotate(38deg) saturate(1.6) contrast(1.12)', previewGradient: 'from-[#F43F5E]/70 via-[#8B5CF6]/70 to-[#22D3EE]/70' },
];

// Normalize legacy Phase 1 clips smoothly so existing saved projects never break!
export function normalizeClip(raw: Partial<TimelineClip> & {
  posX?: number; posY?: number; scale?: number; rotation?: number; opacity?: number;
  volume?: number; brightness?: number; contrast?: number; saturation?: number;
  textContent?: string; textFont?: string; textSize?: number; textColor?: string;
}): TimelineClip {
  return {
    id: raw.id || `clip_${Date.now()}`,
    mediaId: raw.mediaId,
    groupId: raw.groupId,
    name: raw.name || 'Clip',
    trackIndex: raw.trackIndex ?? 2,
    trackType: raw.trackType ?? 'video',
    startMs: raw.startMs ?? 0,
    inPointMs: raw.inPointMs ?? 0,
    durationMs: raw.durationMs ?? 5000,
    video: {
      ...DEFAULT_VIDEO_TRANSFORM,
      ...(raw.video ?? {}),
      posX: raw.video?.posX ?? raw.posX ?? 0,
      posY: raw.video?.posY ?? raw.posY ?? 0,
      scale: raw.video?.scale ?? raw.scale ?? 100,
      rotation: raw.video?.rotation ?? raw.rotation ?? 0,
      opacity: raw.video?.opacity ?? raw.opacity ?? 100,
    },
    text: raw.trackType === 'text'
      ? {
          ...DEFAULT_TEXT_STYLE,
          ...(raw.text ?? {}),
          content: raw.text?.content ?? raw.textContent ?? raw.name ?? DEFAULT_TEXT_STYLE.content,
          fontFamily: raw.text?.fontFamily ?? raw.textFont ?? DEFAULT_TEXT_STYLE.fontFamily,
          fontSizePx: raw.text?.fontSizePx ?? raw.textSize ?? DEFAULT_TEXT_STYLE.fontSizePx,
          color: raw.text?.color ?? raw.textColor ?? DEFAULT_TEXT_STYLE.color,
        }
      : raw.text,
    color: {
      ...DEFAULT_COLOR_GRADE,
      ...(raw.color ?? {}),
      curvePoints: raw.color?.curvePoints ?? DEFAULT_COLOR_GRADE.curvePoints,
    },
    audio: {
      ...DEFAULT_AUDIO_CLIP,
      ...(raw.audio ?? {}),
      volume: raw.audio?.volume ?? raw.volume ?? 100,
    },
    transitionIn: raw.transitionIn,
    effectId: raw.effectId ?? 'none',
    keyframes: Array.isArray(raw.keyframes) ? raw.keyframes : [],
  };
}
