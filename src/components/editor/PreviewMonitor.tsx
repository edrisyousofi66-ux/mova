import React, { useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Film,
  Sparkles,
  Repeat,
  Maximize2,
} from 'lucide-react';
import {
  CustomTransitionDefinition,
  LanguageCode,
  MediaAsset,
  MovaProject,
  TextLayerStyle,
  TimelineClip,
} from '../../types/mova';
import { TranslationStrings } from '../../i18n/translations';
import { formatTimecode } from '../../utils/mediaUtils';
import {
  buildClipCssFilter,
  buildVideoClipPath,
  evaluateTransition,
  interpolateClipVideoTransform,
} from '../../utils/transitionEngine';

interface PreviewMonitorProps {
  t: TranslationStrings;
  language: LanguageCode;
  project: MovaProject;
  mediaAssets: MediaAsset[];
  customTransitions: CustomTransitionDefinition[];
  activeMedia: MediaAsset | null;
  selectedClip: TimelineClip | null;
  draftTextStyle: TextLayerStyle;
  showDraftText: boolean;
  isPlaying: boolean;
  playheadMs: number;
  previewDurationMs: number;
  monitorMode: 'timeline' | 'source';
  timelineDurationMs: number;
  sourceDurationMs: number;
  playbackSpeed: number;
  loopEnabled: boolean;
  previewQuality: 'full' | 'half' | 'quarter';
  aspectRatio: '16:9' | '9:16' | '1:1';
  muted: boolean;
  masterVolume: number;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  onMonitorModeChange: (mode: 'timeline' | 'source') => void;
  onPlaybackSpeedChange: (speed: number) => void;
  onToggleLoop: () => void;
  onPreviewQualityChange: (q: 'full' | 'half' | 'quarter') => void;
  onAspectRatioChange: (ar: '16:9' | '9:16' | '1:1') => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onStepFrame: (dir: -1 | 1) => void;
  onSeek: (ms: number) => void;
  onToggleMute: () => void;
  onVideoTimeUpdate: (ms: number) => void;
  onVideoEnded: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Live Chroma Key / Green Screen canvas renderer honoring Preview Quality scale
function ChromaKeyCanvas({
  sourceUrl,
  isVideo,
  videoElement,
  keyColor,
  tolerance,
  maxWidthPx,
  className,
  style,
}: {
  sourceUrl: string;
  isVideo: boolean;
  videoElement: HTMLVideoElement | null;
  keyColor: string;
  tolerance: number;
  maxWidthPx: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const [kr, kg, kb] = hexToRgb(keyColor);
    const maxDist = Math.max(20, tolerance * 441);
    let raf = 0;
    let active = true;

    const processFrame = (src: HTMLImageElement | HTMLVideoElement, w: number, h: number) => {
      if (!active || w === 0 || h === 0) return;
      const cw = Math.min(maxWidthPx, w);
      const ch = Math.max(1, Math.round((cw / w) * h));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      ctx.drawImage(src, 0, 0, cw, ch);
      const imgData = ctx.getImageData(0, 0, cw, ch);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const dr = data[i] - kr;
        const dg = data[i + 1] - kg;
        const db = data[i + 2] - kb;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < maxDist) {
          data[i + 3] = 0;
        } else if (dist < maxDist + 35) {
          data[i + 3] = Math.round(((dist - maxDist) / 35) * 255);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    };

    if (isVideo) {
      const loop = () => {
        if (!active) return;
        if (videoElement && videoElement.readyState >= 2) {
          processFrame(videoElement, videoElement.videoWidth, videoElement.videoHeight);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    } else {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => processFrame(img, img.naturalWidth, img.naturalHeight);
      img.src = sourceUrl;
    }

    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [sourceUrl, isVideo, videoElement, keyColor, tolerance, maxWidthPx]);

  return <canvas ref={canvasRef} className={className} style={style} />;
}

export function PreviewMonitor({
  t,
  language,
  project,
  mediaAssets,
  customTransitions,
  activeMedia,
  selectedClip,
  draftTextStyle,
  showDraftText,
  isPlaying,
  playheadMs,
  previewDurationMs,
  monitorMode,
  timelineDurationMs,
  sourceDurationMs,
  playbackSpeed,
  loopEnabled,
  previewQuality,
  aspectRatio,
  muted,
  videoRef,
  audioRef,
  onMonitorModeChange,
  onPlaybackSpeedChange,
  onToggleLoop,
  onPreviewQualityChange,
  onAspectRatioChange,
  onTogglePlay,
  onStop,
  onStepFrame,
  onSeek,
  onToggleMute,
  onVideoTimeUpdate,
  onVideoEnded,
}: PreviewMonitorProps) {
  const isFa = language !== 'en';
  const viewportRef = useRef<HTMLDivElement>(null);
  const safeDurationMs = Number.isFinite(previewDurationMs) && previewDurationMs > 0 ? previewDurationMs : 0;
  const atEnd = safeDurationMs > 0 && playheadMs >= safeDurationMs - 20 && !isPlaying;

  // Bounded LRU Preview Frame Cache (caches scrubbed video frames up to 60 entries to keep scrubbing smooth)
  const frameCacheRef = useRef<Map<string, string>>(new Map());
  const cacheCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const visibleTrackIndices = new Set(
    project.tracks.filter((tr) => !tr.hidden).map((tr) => tr.index)
  );

  // Active video clips at current playhead sorted bottom-to-top
  const activeVideoClips = project.clips
    .filter(
      (c) =>
        c.trackType === 'video' &&
        visibleTrackIndices.has(c.trackIndex) &&
        playheadMs >= c.startMs &&
        playheadMs <= c.startMs + c.durationMs
    )
    .sort((a, b) => b.trackIndex - a.trackIndex);

  const primaryVideoClip = activeVideoClips[activeVideoClips.length - 1] ?? null;

  // Populate bounded preview frame cache non-blockingly when paused & video frame is ready
  useEffect(() => {
    if (isPlaying || !primaryVideoClip || !videoRef.current) return;
    const vid = videoRef.current;
    if (vid.readyState < 2 || vid.videoWidth === 0) return;

    const bucketMs = Math.round(playheadMs / 200) * 200;
    const key = `${primaryVideoClip.id}_${bucketMs}_${previewQuality}`;
    if (frameCacheRef.current.has(key)) return;

    const scale = previewQuality === 'quarter' ? 0.25 : previewQuality === 'half' ? 0.5 : 1;
    const w = Math.max(160, Math.min(960, Math.round(vid.videoWidth * scale)));
    const h = Math.max(90, Math.round((w / vid.videoWidth) * vid.videoHeight));

    if (!cacheCanvasRef.current) cacheCanvasRef.current = document.createElement('canvas');
    const c = cacheCanvasRef.current;
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    try {
      ctx.drawImage(vid, 0, 0, w, h);
      const dataUrl = c.toDataURL('image/jpeg', 0.72);
      if (frameCacheRef.current.size >= 60) {
        const oldest = frameCacheRef.current.keys().next().value;
        if (oldest) frameCacheRef.current.delete(oldest);
      }
      frameCacheRef.current.set(key, dataUrl);
    } catch {
      // Ignore cross-origin taint if any
    }
  }, [isPlaying, primaryVideoClip, playheadMs, previewQuality, videoRef]);

  const activeTextClips = project.clips.filter(
    (c) =>
      c.trackType === 'text' &&
      visibleTrackIndices.has(c.trackIndex) &&
      c.text &&
      playheadMs >= c.startMs &&
      playheadMs <= c.startMs + c.durationMs
  );

  const activeSubtitle = (project.subtitles ?? []).find(
    (s) => playheadMs >= s.startMs && playheadMs <= s.endMs
  );

  const aspectClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] h-full max-h-full'
      : aspectRatio === '1:1'
      ? 'aspect-square h-full max-h-full'
      : 'aspect-video w-full max-w-full max-h-full';

  const chromaMaxWidth =
    previewQuality === 'quarter' ? 240 : previewQuality === 'half' ? 420 : 720;

  useEffect(() => {
    if (videoRef.current) {
      const clipSpd =
        monitorMode === 'timeline' && primaryVideoClip ? primaryVideoClip.video.speed || 1 : 1;
      const spd = Math.max(0.25, Math.min(4, clipSpd * playbackSpeed));
      if (Math.abs(videoRef.current.playbackRate - spd) > 0.01) {
        videoRef.current.playbackRate = spd;
      }
    }
  }, [primaryVideoClip, videoRef, playbackSpeed, monitorMode]);

  const renderVideoLayer = (
    clip: TimelineClip,
    isPrimaryVideoElement: boolean,
    transOverride?: {
      opacity: number;
      translateXPct: number;
      translateYPct: number;
      scale: number;
      rotationDeg: number;
      blurPx: number;
      clipPath?: string;
    }
  ) => {
    const asset = clip.mediaId ? mediaAssets.find((a) => a.id === clip.mediaId) : undefined;
    if (!asset) return null;

    const vt = interpolateClipVideoTransform(clip, playheadMs);
    const baseFilter = buildClipCssFilter(clip);
    const fullFilter =
      transOverride && transOverride.blurPx > 0.2
        ? `${baseFilter === 'none' ? '' : baseFilter} blur(${transOverride.blurPx.toFixed(1)}px)`.trim()
        : baseFilter;

    const flipX = vt.flipH ? -1 : 1;
    const flipY = vt.flipV ? -1 : 1;
    const tx = vt.posX;
    const ty = vt.posY;
    const dxPct = transOverride?.translateXPct ?? 0;
    const dyPct = transOverride?.translateYPct ?? 0;
    const totalScale = (vt.scale / 100) * (transOverride?.scale ?? 1);
    const totalRot = vt.rotation + (transOverride?.rotationDeg ?? 0);
    const totalOpacity = Math.max(
      0,
      Math.min(1, (vt.opacity / 100) * (transOverride?.opacity ?? 1))
    );
    const clipPath = transOverride?.clipPath || buildVideoClipPath(vt);

    const layerStyle: React.CSSProperties = {
      transform: `translate(calc(${tx}px + ${dxPct}%), calc(${ty}px + ${dyPct}%)) scale(${
        totalScale * flipX
      }, ${totalScale * flipY}) rotate(${totalRot}deg)`,
      opacity: totalOpacity,
      filter: fullFilter,
      clipPath,
      imageRendering: previewQuality === 'quarter' ? 'pixelated' : 'auto',
    };

    const vignetteAmt = clip.color.vignette ?? 0;

    return (
      <div
        key={`${clip.id}_${isPrimaryVideoElement ? 'main' : 'aux'}`}
        className="absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        {asset.category === 'video' ? (
          <>
            <video
              ref={isPrimaryVideoElement ? videoRef : undefined}
              src={asset.objectUrl}
              playsInline
              muted={muted || !isPrimaryVideoElement}
              onTimeUpdate={
                isPrimaryVideoElement
                  ? (e) => {
                      const localMs = Math.round(e.currentTarget.currentTime * 1000);
                      onVideoTimeUpdate(clip.startMs + Math.max(0, localMs - (clip.inPointMs ?? 0)));
                    }
                  : undefined
              }
              onEnded={isPrimaryVideoElement ? onVideoEnded : undefined}
              style={layerStyle}
              className={`h-full w-full object-contain ${
                vt.chromaKeyEnabled ? 'opacity-0 pointer-events-none absolute' : ''
              }`}
            />
            {vt.chromaKeyEnabled && (
              <ChromaKeyCanvas
                sourceUrl={asset.objectUrl}
                isVideo={true}
                videoElement={isPrimaryVideoElement ? videoRef.current : null}
                keyColor={vt.chromaKeyColor}
                tolerance={vt.chromaKeyTolerance}
                maxWidthPx={chromaMaxWidth}
                style={layerStyle}
                className="h-full w-full object-contain"
              />
            )}
          </>
        ) : vt.chromaKeyEnabled ? (
          <ChromaKeyCanvas
            sourceUrl={asset.objectUrl}
            isVideo={false}
            videoElement={null}
            keyColor={vt.chromaKeyColor}
            tolerance={vt.chromaKeyTolerance}
            maxWidthPx={chromaMaxWidth}
            style={layerStyle}
            className="h-full w-full object-contain"
          />
        ) : (
          <img
            src={asset.objectUrl}
            alt={asset.name}
            style={layerStyle}
            className="h-full w-full object-contain"
          />
        )}

        {vignetteAmt > 1 && (
          <div
            style={{
              background: `radial-gradient(circle, transparent ${Math.max(
                20,
                75 - vignetteAmt * 0.45
              )}%, rgba(0,0,0,${(vignetteAmt / 100) * 0.88}) 100%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />
        )}
      </div>
    );
  };

  const renderTextOverlay = (key: string, ts: TextLayerStyle, clipStartMs?: number) => {
    const elapsedMs = clipStartMs !== undefined ? Math.max(0, playheadMs - clipStartMs) : 1000;
    let animOpacity = 1;
    let animDy = 0;
    let animScale = 1;
    let displayedContent = ts.content;

    if (ts.animation === 'fade') {
      animOpacity = Math.min(1, elapsedMs / 700);
    } else if (ts.animation === 'slideUp') {
      const p = Math.min(1, elapsedMs / 650);
      animOpacity = p;
      animDy = (1 - p) * 28;
    } else if (ts.animation === 'pop') {
      const p = Math.min(1, elapsedMs / 450);
      animScale = 0.72 + p * 0.28;
      animOpacity = p;
    } else if (ts.animation === 'typewriter') {
      const chars = Math.max(1, Math.floor((elapsedMs / 1000) * 16));
      displayedContent = ts.content.slice(0, chars);
    }

    const bgHex = ts.bgColor || '#070815';
    const [br, bg, bb] = hexToRgb(bgHex);
    const bgAlpha = Math.max(0, Math.min(1, (ts.bgOpacity ?? 0) / 100));

    return (
      <div
        key={key}
        data-text-layer="isolated"
        style={{
          left: `${ts.textPosX}%`,
          top: `${ts.textPosY}%`,
          transform: `translate(-50%, calc(-50% + ${animDy}px)) rotate(${ts.textRotation}deg) scale(${
            (ts.textScale / 100) * animScale
          })`,
          fontFamily: `${ts.fontFamily}, sans-serif`,
          fontSize: `${ts.fontSizePx}px`,
          fontWeight: ts.fontWeight,
          color: ts.color,
          opacity: (ts.textOpacity / 100) * animOpacity,
          backgroundColor: bgAlpha > 0.01 ? `rgba(${br},${bg},${bb},${bgAlpha})` : 'transparent',
          padding: bgAlpha > 0.01 ? '6px 16px' : undefined,
          borderRadius: bgAlpha > 0.01 ? '10px' : undefined,
          textShadow: ts.shadowEnabled ? '0 4px 18px rgba(0,0,0,0.88)' : 'none',
          WebkitTextStroke:
            ts.strokeWidth > 0 ? `${ts.strokeWidth}px ${ts.strokeColor}` : undefined,
        }}
        className="pointer-events-none absolute max-w-[90%] text-center leading-tight whitespace-pre-wrap"
      >
        {displayedContent}
      </div>
    );
  };

  let activeTransitionBadge: string | null = null;

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#070815]">
      {/* Monitor Canvas Area */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <div
          ref={viewportRef}
          className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-[#6366F1]/35 bg-black shadow-[0_0_40px_rgba(99,102,241,0.16)] ${aspectClass}`}
        >
          {/* LAYER 1: STRICTLY ISOLATED VIDEO COMPOSITOR */}
          <div data-layer="video-compositor" className="absolute inset-0 overflow-hidden">
            {activeVideoClips.length > 0 ? (
              activeVideoClips.map((clip, idx) => {
                const isTopVideo = idx === activeVideoClips.length - 1;

                if (
                  clip.transitionIn &&
                  playheadMs - clip.startMs <= clip.transitionIn.durationMs
                ) {
                  const rawT =
                    (playheadMs - clip.startMs) / Math.max(1, clip.transitionIn.durationMs);
                  const custom = customTransitions.find(
                    (ct) => ct.id === clip.transitionIn?.transitionId
                  );
                  const ev = evaluateTransition(
                    clip.transitionIn.transitionId,
                    rawT,
                    clip.transitionIn.direction,
                    clip.transitionIn.intensity,
                    clip.transitionIn.easing,
                    custom
                  );
                  activeTransitionBadge = custom?.name ?? clip.transitionIn.transitionId;

                  const prevClip = project.clips.find(
                    (p) =>
                      p.trackIndex === clip.trackIndex &&
                      p.id !== clip.id &&
                      Math.abs(p.startMs + p.durationMs - clip.startMs) <= 650
                  );

                  return (
                    <React.Fragment key={`trans_${clip.id}`}>
                      {prevClip && renderVideoLayer(prevClip, false, ev.clipA)}
                      {renderVideoLayer(clip, isTopVideo, ev.clipB)}
                      {ev.dipOverlayColor && ev.dipOverlayOpacity > 0.01 && (
                        <div
                          style={{
                            backgroundColor: ev.dipOverlayColor,
                            opacity: ev.dipOverlayOpacity,
                          }}
                          className="pointer-events-none absolute inset-0 z-10"
                        />
                      )}
                    </React.Fragment>
                  );
                }

                return renderVideoLayer(clip, isTopVideo);
              })
            ) : activeMedia ? (
              activeMedia.category === 'video' ? (
                <video
                  ref={videoRef}
                  src={activeMedia.objectUrl}
                  playsInline
                  muted={muted}
                  onTimeUpdate={(e) => onVideoTimeUpdate(Math.round(e.currentTarget.currentTime * 1000))}
                  onEnded={onVideoEnded}
                  className="h-full w-full object-contain"
                />
              ) : activeMedia.category === 'image' ? (
                <img
                  src={activeMedia.objectUrl}
                  alt={activeMedia.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#10B981]/35 bg-[#10B981]/15">
                    <Volume2 className="h-8 w-8 text-[#34D399]" />
                  </div>
                  <div className="text-sm font-semibold text-white">{activeMedia.name}</div>
                  <audio
                    ref={audioRef}
                    src={activeMedia.objectUrl}
                    onTimeUpdate={(e) =>
                      onVideoTimeUpdate(Math.round(e.currentTarget.currentTime * 1000))
                    }
                    onEnded={onVideoEnded}
                  />
                </div>
              )
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#6366F1]/30 bg-[#0D1024]">
                  <Film className="h-7 w-7 text-[#64748B]" />
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-[#64748B]">
                  {t.previewEmptyHint}
                </p>
              </div>
            )}
          </div>

          {/* LAYER 2: STRICTLY ISOLATED TEXT & SUBTITLE OVERLAYS */}
          <div data-layer="text-overlay" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {activeTextClips.map((tc) => renderTextOverlay(tc.id, tc.text!, tc.startMs))}

            {showDraftText && activeTextClips.length === 0 && draftTextStyle.content.trim() && (
              renderTextOverlay('draft_text_preview', draftTextStyle)
            )}

            {activeSubtitle && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center px-6">
                <div className="rounded-lg bg-[#070815]/82 px-4 py-1.5 text-center text-sm font-semibold text-white shadow-lg backdrop-blur-xs">
                  {activeSubtitle.text}
                </div>
              </div>
            )}
          </div>

          {activeTransitionBadge && (
            <div className="pointer-events-none absolute start-3 top-3 z-30 flex items-center gap-1.5 rounded-md border border-[#E879F9]/50 bg-[#070815]/85 px-2.5 py-1 text-[10px] font-semibold text-[#F0ABFC]">
              <Sparkles className="h-3 w-3" />
              <span>{isFa ? `ترانزیشن فعال: ${activeTransitionBadge}` : `Transition: ${activeTransitionBadge}`}</span>
            </div>
          )}

          {selectedClip?.video.freezeFrame && (
            <div className="pointer-events-none absolute end-3 top-3 z-30 rounded-md border border-[#38BDF8]/40 bg-[#070815]/85 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
              FREEZE
            </div>
          )}
        </div>
      </div>

      {/* Transport Scrubber & Playback Controls */}
      <div className="shrink-0 border-t border-[#6366F1]/20 bg-[#0D1024] px-4 py-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#070815] p-0.5">
            <button
              type="button"
              onClick={() => onMonitorModeChange('timeline')}
              className={`cursor-pointer rounded px-2 py-0.5 font-mono font-semibold ${
                monitorMode === 'timeline'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              TIMELINE ({formatTimecode(timelineDurationMs, project.frameRate)})
            </button>
            <button
              type="button"
              disabled={!activeMedia}
              onClick={() => onMonitorModeChange('source')}
              className={`cursor-pointer rounded px-2 py-0.5 font-mono font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                monitorMode === 'source'
                  ? 'bg-[#0EA5E9] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              SOURCE ({formatTimecode(sourceDurationMs, project.frameRate)})
            </button>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
            {isPlaying ? (
              <span className="text-[#34D399]">{isFa ? 'در حال پخش' : 'PLAYING'} · {playbackSpeed}x</span>
            ) : atEnd ? (
              <span className="text-[#F59E0B]">{isFa ? 'پایان ویدیو' : 'ENDED'}</span>
            ) : (
              <span>{isFa ? 'متوقف' : 'PAUSED'}</span>
            )}
          </span>
        </div>

        <div className="mb-2 flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={Math.max(1, safeDurationMs)}
            disabled={safeDurationMs <= 0}
            value={Math.min(playheadMs, safeDurationMs)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="w-full"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Current Timecode / Exact Total Duration */}
          <div className="font-mono text-xs text-[#CBD5E1] tabular-nums">
            <span className="text-[#38BDF8]">{formatTimecode(playheadMs, project.frameRate)}</span>
            <span className="mx-1.5 text-[#475569]">/</span>
            <span className="text-[#94A3B8]">
              {formatTimecode(safeDurationMs, project.frameRate)}
            </span>
          </div>

          {/* Transport + Frame Step Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSeek(Math.max(0, playheadMs - 1000))}
              title="-1s"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onStepFrame(-1)}
              title={isFa ? 'فریم قبلی (Arrow Left)' : 'Previous Frame (Arrow Left)'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-[#38BDF8]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              title="Play / Pause (Space)"
              className="mova-gradient-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onStop}
              title="Stop"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onStepFrame(1)}
              title={isFa ? 'فریم بعدی (Arrow Right)' : 'Next Frame (Arrow Right)'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-[#38BDF8]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(previewDurationMs, playheadMs + 1000))}
              title="+1s"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Speed + Loop + Quality + Aspect + Fullscreen + Mute */}
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Playback Speed"
              value={playbackSpeed}
              onChange={(e) => onPlaybackSpeedChange(Number(e.target.value))}
              title={isFa ? 'سرعت پخش' : 'Playback Speed'}
              className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/25 bg-[#070815] px-1.5 font-mono text-[11px] text-[#E879F9] outline-none"
            >
              {[0.25, 0.5, 1, 1.5, 2].map((s) => (
                <option key={s} value={s}>{s}x</option>
              ))}
            </select>
            <button
              type="button"
              onClick={onToggleLoop}
              title={isFa ? 'پخش تکرار (Loop)' : 'Loop Playback'}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border ${
                loopEnabled
                  ? 'border-[#38BDF8] bg-[#0EA5E9]/20 text-[#38BDF8]'
                  : 'border-transparent text-[#CBD5E1] hover:bg-[#141833] hover:text-white'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute' : 'Mute'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#EF4444]" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <select
              aria-label="Preview Quality"
              value={previewQuality}
              onChange={(e) => onPreviewQualityChange(e.target.value as 'full' | 'half' | 'quarter')}
              title={isFa ? 'کیفیت پیش‌نمایش' : 'Preview Quality'}
              className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2 font-mono text-[11px] text-[#38BDF8] outline-none"
            >
              <option value="full">{isFa ? 'کامل (Full)' : 'Full'}</option>
              <option value="half">{isFa ? 'نصف (1/2)' : '1/2 Half'}</option>
              <option value="quarter">{isFa ? 'سریع (1/4)' : '1/4 Fast'}</option>
            </select>
            <select
              aria-label="Aspect Ratio"
              value={aspectRatio}
              onChange={(e) => onAspectRatioChange(e.target.value as '16:9' | '9:16' | '1:1')}
              className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2 font-mono text-xs text-[#CBD5E1] outline-none"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) {
                  document.exitFullscreen().catch(() => {});
                } else {
                  viewportRef.current?.requestFullscreen?.().catch(() => {});
                }
              }}
              title={isFa ? 'پیش‌نمایش تمام‌صفحه' : 'Fullscreen Preview'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#141833] hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
