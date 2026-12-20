import React, { useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  Scissors,
  Trash2,
  Copy,
  ClipboardPaste,
  CopyPlus,
  Magnet,
  Link2,
  Unlink2,
  Diamond,
  Plus,
  Sparkles,
  MousePointer2,
  Move,
  Hand,
  Search,
  StretchHorizontal,
  SplitSquareHorizontal,
  AlignHorizontalJustifyStart,
} from 'lucide-react';
import {
  BUILT_IN_TRANSITIONS,
  CustomTransitionDefinition,
  LanguageCode,
  MediaAsset,
  TimelineClip,
  TimelineTool,
  TimelineTrack,
  TrackType,
} from '../../types/mova';
import { TranslationStrings } from '../../i18n/translations';
import { formatShortDuration, formatTimecode } from '../../utils/mediaUtils';
import { snapTimeMs } from '../../utils/transitionEngine';

interface TimelinePanelProps {
  t: TranslationStrings;
  language: LanguageCode;
  frameRate: number;
  heightPx: number;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  mediaAssets: MediaAsset[];
  customTransitions: CustomTransitionDefinition[];
  markers: Array<{ id: string; timeMs: number; label: string; color: string }>;
  selectedClipIds: string[];
  activeTool: TimelineTool;
  playheadMs: number;
  zoom: number;
  snapEnabled: boolean;
  hasClipboard: boolean;
  onToolChange: (tool: TimelineTool) => void;
  onZoomChange: (zoom: number) => void;
  onToggleSnap: () => void;
  onSelectClip: (clipId: string | null, multi?: boolean) => void;
  onPlayheadChange: (ms: number) => void;
  onMoveClip: (clipId: string, newStartMs: number) => void;
  onTrimClip: (clipId: string, newStartMs: number, newInPointMs: number, newDurationMs: number) => void;
  onSplitClipAt: (clipId: string, splitMs: number) => void;
  onSplitClip: () => void;
  onRippleDelete: () => void;
  onDuplicateClip: () => void;
  onCopyClip: () => void;
  onPasteClip: () => void;
  onToggleGroup: () => void;
  onPackTrack: (trackIndex: number) => void;
  onAddKeyframe: () => void;
  onRemoveTransition: (clipId: string) => void;
  onAddTrack: (type: TrackType) => void;
  onRemoveTrack: (trackIndex: number) => void;
  onRenameTrack: (trackIndex: number, name: string) => void;
  onToggleTrackMute: (trackIndex: number) => void;
  onToggleTrackLock: (trackIndex: number) => void;
  onToggleTrackHidden: (trackIndex: number) => void;
}

type DragMode =
  | { kind: 'move'; clipId: string; initialMouseX: number; initialStartMs: number }
  | { kind: 'pan'; initialMouseX: number; initialScrollLeft: number }
  | {
      kind: 'trim-left';
      clipId: string;
      initialMouseX: number;
      initialStartMs: number;
      initialInMs: number;
      initialDurationMs: number;
    }
  | {
      kind: 'trim-right';
      clipId: string;
      initialMouseX: number;
      initialStartMs: number;
      initialInMs: number;
      initialDurationMs: number;
    };

export function TimelinePanel({
  t,
  language,
  frameRate,
  heightPx,
  tracks,
  clips,
  mediaAssets,
  customTransitions,
  markers,
  selectedClipIds,
  activeTool,
  playheadMs,
  zoom,
  snapEnabled,
  hasClipboard,
  onToolChange,
  onZoomChange,
  onToggleSnap,
  onSelectClip,
  onPlayheadChange,
  onMoveClip,
  onTrimClip,
  onSplitClipAt,
  onSplitClip,
  onRippleDelete,
  onDuplicateClip,
  onCopyClip,
  onPasteClip,
  onToggleGroup,
  onPackTrack,
  onAddKeyframe,
  onRemoveTransition,
  onAddTrack,
  onRemoveTrack,
  onRenameTrack,
  onToggleTrackMute,
  onToggleTrackLock,
  onToggleTrackHidden,
}: TimelinePanelProps) {
  const isFa = language !== 'en';
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragMode | null>(null);
  const [editingTrackIdx, setEditingTrackIdx] = useState<number | null>(null);
  const [trackNameDraft, setTrackNameDraft] = useState('');

  const primarySelectedId = selectedClipIds[selectedClipIds.length - 1] ?? null;
  const selectedClip = clips.find((c) => c.id === primarySelectedId) ?? null;

  const pixelsPerSecond = 44 * zoom;
  const maxClipEndMs = clips.reduce((acc, c) => Math.max(acc, c.startMs + c.durationMs), 30000);
  const totalDurationMs = Math.max(30000, maxClipEndMs + 10000);
  const timelineWidthPx = Math.max(880, (totalDurationMs / 1000) * pixelsPerSecond);
  const tickStepSec = zoom >= 1.5 ? 2 : zoom >= 0.7 ? 5 : 10;
  const tickCount = Math.ceil(totalDurationMs / 1000 / tickStepSec) + 1;

  const handleRulerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    const ms = Math.round((x / pixelsPerSecond) * 1000);
    onPlayheadChange(ms);
  };

  const handleLaneBackgroundMouseDown = (e: React.MouseEvent) => {
    if (activeTool === 'hand' && scrollRef.current) {
      e.preventDefault();
      setDrag({
        kind: 'pan',
        initialMouseX: e.clientX,
        initialScrollLeft: scrollRef.current.scrollLeft,
      });
      return;
    }
    if (activeTool === 'zoom') {
      e.preventDefault();
      const delta = e.altKey || e.shiftKey ? -0.35 : 0.35;
      onZoomChange(Math.max(0.25, Math.min(3.5, Number((zoom + delta).toFixed(2)))));
    }
  };

  const handleClipMouseDown = (e: React.MouseEvent, clip: TimelineClip) => {
    e.stopPropagation();

    // Hand Tool pans the timeline even when clicking on a clip
    if (activeTool === 'hand' && scrollRef.current) {
      setDrag({
        kind: 'pan',
        initialMouseX: e.clientX,
        initialScrollLeft: scrollRef.current.scrollLeft,
      });
      return;
    }

    // Zoom Tool zooms in/out cleanly
    if (activeTool === 'zoom') {
      const delta = e.altKey || e.shiftKey ? -0.35 : 0.35;
      onZoomChange(Math.max(0.25, Math.min(3.5, Number((zoom + delta).toFixed(2)))));
      return;
    }

    const track = tracks.find((tr) => tr.index === clip.trackIndex);

    // Blade Tool: immediate razor cut at exact clicked timestamp
    if (activeTool === 'blade') {
      if (track?.locked) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const clickOffsetPx = Math.max(0, e.clientX - rect.left);
      const cutMs = clip.startMs + Math.round((clickOffsetPx / pixelsPerSecond) * 1000);
      onPlayheadChange(cutMs);
      onSplitClipAt(clip.id, cutMs);
      return;
    }

    // Split Tool: selects clip and splits at current playhead (or click point if playhead outside)
    if (activeTool === 'split') {
      onSelectClip(clip.id, false);
      if (track?.locked) return;
      if (playheadMs > clip.startMs + 100 && playheadMs < clip.startMs + clip.durationMs - 100) {
        onSplitClipAt(clip.id, playheadMs);
      } else {
        const rect = e.currentTarget.getBoundingClientRect();
        const clickOffsetPx = Math.max(0, e.clientX - rect.left);
        const cutMs = clip.startMs + Math.round((clickOffsetPx / pixelsPerSecond) * 1000);
        onSplitClipAt(clip.id, cutMs);
      }
      return;
    }

    // Trim Tool: dragging near left half trims left edge, right half trims right edge
    if (activeTool === 'trim') {
      onSelectClip(clip.id, false);
      if (track?.locked) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
      setDrag({
        kind: rel < 0.5 ? 'trim-left' : 'trim-right',
        clipId: clip.id,
        initialMouseX: e.clientX,
        initialStartMs: clip.startMs,
        initialInMs: clip.inPointMs ?? 0,
        initialDurationMs: clip.durationMs,
      });
      return;
    }

    // Selection Tool & Move Tool (support Ctrl/Shift multi-clip selection!)
    const multi = e.ctrlKey || e.metaKey || e.shiftKey;
    onSelectClip(clip.id, multi);
    if (track?.locked) return;
    setDrag({
      kind: 'move',
      clipId: clip.id,
      initialMouseX: e.clientX,
      initialStartMs: clip.startMs,
    });
  };

  const handleTrimMouseDown = (
    e: React.MouseEvent,
    clip: TimelineClip,
    side: 'trim-left' | 'trim-right'
  ) => {
    e.stopPropagation();
    onSelectClip(clip.id, false);
    const track = tracks.find((tr) => tr.index === clip.trackIndex);
    if (track?.locked) return;
    setDrag({
      kind: side,
      clipId: clip.id,
      initialMouseX: e.clientX,
      initialStartMs: clip.startMs,
      initialInMs: clip.inPointMs ?? 0,
      initialDurationMs: clip.durationMs,
    });
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!drag) return;

    if (drag.kind === 'pan' && scrollRef.current) {
      const dx = e.clientX - drag.initialMouseX;
      scrollRef.current.scrollLeft = Math.max(0, drag.initialScrollLeft - dx);
      return;
    }

    const deltaPx = e.clientX - drag.initialMouseX;
    const deltaMs = Math.round((deltaPx / pixelsPerSecond) * 1000);

    if (drag.kind === 'move') {
      const rawStart = Math.max(0, drag.initialStartMs + deltaMs);
      const nextStart = snapEnabled
        ? snapTimeMs(rawStart, playheadMs, clips, drag.clipId)
        : rawStart;
      onMoveClip(drag.clipId, nextStart);
    } else if (drag.kind === 'trim-left') {
      const maxShift = drag.initialDurationMs - 250;
      const clampedDelta = Math.max(-drag.initialStartMs, Math.min(maxShift, deltaMs));
      const nextStart = drag.initialStartMs + clampedDelta;
      const nextIn = Math.max(0, drag.initialInMs + clampedDelta);
      const nextDur = drag.initialDurationMs - clampedDelta;
      onTrimClip(drag.clipId, nextStart, nextIn, nextDur);
    } else if (drag.kind === 'trim-right') {
      const rawEnd = drag.initialStartMs + Math.max(250, drag.initialDurationMs + deltaMs);
      const snappedEnd = snapEnabled
        ? snapTimeMs(rawEnd, playheadMs, clips, drag.clipId)
        : rawEnd;
      const nextDur = Math.max(250, snappedEnd - drag.initialStartMs);
      onTrimClip(drag.clipId, drag.initialStartMs, drag.initialInMs, nextDur);
    }
  };

  const handlePointerUp = () => {
    if (drag) setDrag(null);
  };

  const clipColorClass = (type: TimelineClip['trackType']) => {
    if (type === 'audio')
      return 'bg-gradient-to-r from-[#059669]/90 to-[#0EA5E9]/80 border-[#34D399]/60';
    if (type === 'text')
      return 'bg-gradient-to-r from-[#0284C7]/90 to-[#6366F1]/85 border-[#38BDF8]/60';
    return 'bg-gradient-to-r from-[#7C3AED]/90 to-[#4F46E5]/85 border-[#A78BFA]/60';
  };

  const getTransitionLabel = (transitionId: string) => {
    const builtIn = BUILT_IN_TRANSITIONS.find((b) => b.id === transitionId);
    if (builtIn) return isFa ? builtIn.nameFa : builtIn.name;
    const custom = customTransitions.find((c) => c.id === transitionId);
    return custom ? custom.name : transitionId;
  };

  const toolCursorClass =
    activeTool === 'blade'
      ? 'cursor-crosshair'
      : activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'zoom'
      ? 'cursor-zoom-in'
      : activeTool === 'trim'
      ? 'cursor-ew-resize'
      : '';

  const toolItems: Array<{
    id: TimelineTool;
    hotkey: string;
    title: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'select', hotkey: 'V', title: isFa ? 'ابزار انتخاب (V)' : 'Selection Tool (V)', icon: MousePointer2 },
    { id: 'blade', hotkey: 'B', title: isFa ? 'ابزار تیغ / برش مستقیم (B)' : 'Blade Tool — Click clip to cut (B)', icon: Scissors },
    { id: 'trim', hotkey: 'T', title: isFa ? 'ابزار کوتاه‌کردن لبه (T)' : 'Trim Tool (T)', icon: StretchHorizontal },
    { id: 'split', hotkey: 'S', title: isFa ? 'ابزار تقسیم در Playhead (S)' : 'Split Tool (S)', icon: SplitSquareHorizontal },
    { id: 'move', hotkey: 'M', title: isFa ? 'ابزار جابه‌جایی (M)' : 'Move Tool (M)', icon: Move },
    { id: 'hand', hotkey: 'H', title: isFa ? 'ابزار دست / پیمایش خط زمان (H)' : 'Hand Tool — Drag to Pan (H)', icon: Hand },
    { id: 'zoom', hotkey: 'Z', title: isFa ? 'ابزار زوم (Z · Shift+Click کوچک‌نمایی)' : 'Zoom Tool — Click Zoom In / Shift Zoom Out (Z)', icon: Search },
  ];

  return (
    <section
      dir="ltr"
      style={{ height: `${heightPx}px` }}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerUp}
      className="flex shrink-0 flex-col border-t border-[#6366F1]/25 bg-[#0D1024] select-none"
    >
      {/* Pro Timeline Toolbar with 7 Editing Tools + Actions */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-[#6366F1]/25 bg-[#070815] px-3">
        <div className="flex items-center gap-1 shrink-0">
          {/* Exact Playhead Timecode */}
          <span className="me-1 rounded bg-[#141833] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8] tabular-nums">
            {formatTimecode(playheadMs, frameRate)}
          </span>

          {/* 7 Dedicated Editing Tools */}
          <div className="flex items-center gap-0.5 rounded-lg border border-[#6366F1]/30 bg-[#0D1024] p-0.5">
            {toolItems.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onToolChange(tool.id)}
                  title={tool.title}
                  className={`flex h-6 w-7 cursor-pointer items-center justify-center rounded transition-all ${
                    active
                      ? 'bg-[#7C3AED] text-white shadow-[0_0_10px_rgba(124,58,237,0.5)]'
                      : 'text-[#94A3B8] hover:bg-[#141833] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <div className="mx-1 h-4 w-px bg-[#6366F1]/25" />

          {/* Direct Timeline Operations */}
          <button
            type="button"
            disabled={clips.length === 0}
            onClick={onSplitClip}
            title={isFa ? 'برش در محل Playhead (S)' : 'Split at Playhead (S)'}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2 text-[11px] text-[#E2E8F0] hover:border-[#8B5CF6] hover:text-white disabled:opacity-35"
          >
            <Scissors className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span className="hidden lg:inline">{isFa ? 'برش' : 'Split'}</span>
          </button>

          <button
            type="button"
            disabled={selectedClipIds.length === 0}
            onClick={onRippleDelete}
            title={isFa ? 'حذف موجی (Ripple Delete)' : 'Ripple Delete Selected'}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2 text-[11px] text-[#FCA5A5] hover:border-[#EF4444]/60 disabled:opacity-35"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{isFa ? 'حذف موجی' : 'Ripple'}</span>
          </button>

          <button
            type="button"
            disabled={!primarySelectedId}
            onClick={onDuplicateClip}
            title={isFa ? 'تکثیر کلیپ (Ctrl+D)' : 'Duplicate Clip (Ctrl+D)'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1] hover:border-[#8B5CF6] hover:text-white disabled:opacity-35"
          >
            <CopyPlus className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!primarySelectedId}
            onClick={onCopyClip}
            title={isFa ? 'کپی (Ctrl+C)' : 'Copy Clip (Ctrl+C)'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1] hover:border-[#8B5CF6] hover:text-white disabled:opacity-35"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!hasClipboard}
            onClick={onPasteClip}
            title={isFa ? 'چسباندن (Ctrl+V)' : 'Paste Clip at Playhead (Ctrl+V)'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1] hover:border-[#8B5CF6] hover:text-white disabled:opacity-35"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={selectedClipIds.length === 0}
            onClick={onToggleGroup}
            title={isFa ? 'گروه‌بندی / لغو گروه کلیپ‌های انتخاب‌شده' : 'Group / Ungroup Selected Clips'}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border disabled:opacity-35 ${
              selectedClip?.groupId
                ? 'border-[#38BDF8] bg-[#0EA5E9]/20 text-[#38BDF8]'
                : 'border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1] hover:text-white'
            }`}
          >
            {selectedClip?.groupId ? <Unlink2 className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            disabled={!selectedClip}
            onClick={() => selectedClip && onPackTrack(selectedClip.trackIndex)}
            title={isFa ? 'اتصال و بستن فاصله‌های ترک (Close Gaps)' : 'Pack & Align Track Clips (Close Gaps)'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white disabled:opacity-35"
          >
            <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!primarySelectedId}
            onClick={onAddKeyframe}
            title={isFa ? 'افزودن Keyframe (موقعیت، مقیاس، چرخش، شفافیت، صدا)' : 'Add Keyframe (Pos/Scale/Rot/Opacity/Volume)'}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2 text-[11px] text-[#E879F9] hover:border-[#E879F9]/60 disabled:opacity-35"
          >
            <Diamond className="h-3 w-3" />
            <span className="hidden xl:inline">KF</span>
          </button>

          <button
            type="button"
            onClick={onToggleSnap}
            title={isFa ? 'چسبندگی مغناطیسی (Snap)' : 'Magnetic Snap Toggle'}
            className={`flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] ${
              snapEnabled
                ? 'border-[#38BDF8] bg-[#0EA5E9]/20 text-[#38BDF8]'
                : 'border-[#6366F1]/25 bg-[#141833] text-[#64748B]'
            }`}
          >
            <Magnet className="h-3.5 w-3.5" />
          </button>

          <div className="mx-0.5 h-4 w-px bg-[#6366F1]/25" />

          {/* Add Tracks */}
          <button
            type="button"
            onClick={() => onAddTrack('video')}
            title="Add Video Track"
            className="flex h-7 cursor-pointer items-center gap-0.5 rounded-md border border-[#7C3AED]/40 bg-[#7C3AED]/15 px-1.5 font-mono text-[10px] text-[#C4B5FD] hover:bg-[#7C3AED]/25"
          >
            <Plus className="h-3 w-3" />V
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('audio')}
            title="Add Audio Track"
            className="flex h-7 cursor-pointer items-center gap-0.5 rounded-md border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 font-mono text-[10px] text-[#6EE7B7] hover:bg-[#10B981]/25"
          >
            <Plus className="h-3 w-3" />A
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('text')}
            title="Add Text Track"
            className="flex h-7 cursor-pointer items-center gap-0.5 rounded-md border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-1.5 font-mono text-[10px] text-[#7DD3FC] hover:bg-[#0EA5E9]/25"
          >
            <Plus className="h-3 w-3" />T
          </button>

          {selectedClipIds.length > 1 && (
            <span className="ms-1 rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
              {selectedClipIds.length} {isFa ? 'انتخاب' : 'sel'}
            </span>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(0.25, Number((zoom - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#94A3B8] hover:bg-[#141833] hover:text-white"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={0.25}
            max={3.5}
            step={0.05}
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="w-18"
          />
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(3.5, Number((zoom + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#94A3B8] hover:bg-[#141833] hover:text-white"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <span className="w-9 text-right font-mono text-[10px] text-[#38BDF8] tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
        </div>
      </div>

      {/* Multi-Track Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Track Headers */}
        <div className="w-48 shrink-0 overflow-y-auto border-r border-[#6366F1]/25 bg-[#070815]">
          <div className="flex h-7 items-center justify-between border-b border-[#6366F1]/20 px-2.5 font-mono text-[10px] text-[#64748B]">
            <span>TRACKS ({tracks.length})</span>
            <span className="text-[9px] text-[#475569]">Ctrl+Click multi</span>
          </div>
          {tracks.map((track) => (
            <div
              key={track.id}
              className="flex h-10 items-center justify-between gap-1 border-b border-[#6366F1]/18 px-2"
            >
              {editingTrackIdx === track.index ? (
                <input
                  autoFocus
                  value={trackNameDraft}
                  onChange={(e) => setTrackNameDraft(e.target.value)}
                  onBlur={() => {
                    if (trackNameDraft.trim()) onRenameTrack(track.index, trackNameDraft.trim());
                    setEditingTrackIdx(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (trackNameDraft.trim()) onRenameTrack(track.index, trackNameDraft.trim());
                      setEditingTrackIdx(null);
                    }
                  }}
                  className="h-6 w-20 rounded border border-[#38BDF8] bg-[#0D1024] px-1 font-mono text-[10px] text-white outline-none"
                />
              ) : (
                <span
                  onDoubleClick={() => {
                    setEditingTrackIdx(track.index);
                    setTrackNameDraft(track.name);
                  }}
                  title="Double-click to rename track"
                  className={`truncate font-mono text-[11px] cursor-text ${
                    track.hidden ? 'text-[#475569] line-through' : 'text-[#CBD5E1]'
                  }`}
                >
                  {track.name}
                </span>
              )}

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleTrackHidden(track.index)}
                  title="Hide/Show Track"
                  className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded ${
                    track.hidden
                      ? 'bg-[#6366F1]/25 text-[#94A3B8]'
                      : 'text-[#64748B] hover:bg-[#141833] hover:text-white'
                  }`}
                >
                  {track.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleTrackMute(track.index)}
                  title={`Mute ${track.name}`}
                  className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded ${
                    track.muted
                      ? 'bg-[#EF4444]/20 text-[#EF4444]'
                      : 'text-[#64748B] hover:bg-[#141833] hover:text-white'
                  }`}
                >
                  {track.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleTrackLock(track.index)}
                  title={`Lock ${track.name}`}
                  className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded ${
                    track.locked
                      ? 'bg-[#F59E0B]/20 text-[#F59E0B]'
                      : 'text-[#64748B] hover:bg-[#141833] hover:text-white'
                  }`}
                >
                  {track.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                </button>
                {tracks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(track.index)}
                    title="Remove Track"
                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[#475569] hover:bg-[#EF4444]/15 hover:text-[#F87171]"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Scrollable Lanes + Ruler */}
        <div
          ref={scrollRef}
          onMouseDown={handleLaneBackgroundMouseDown}
          className={`relative flex-1 overflow-x-auto overflow-y-auto bg-[#090B1A] ${toolCursorClass}`}
        >
          <div style={{ width: `${timelineWidthPx}px` }} className="relative min-h-full">
            {/* Time Ruler + Markers */}
            <div
              onMouseDown={handleRulerMouseDown}
              className="relative h-7 cursor-pointer border-b border-[#6366F1]/25 bg-[#0D1024]"
            >
              {Array.from({ length: tickCount }).map((_, idx) => {
                const sec = idx * tickStepSec;
                const leftPx = sec * pixelsPerSecond;
                return (
                  <div
                    key={sec}
                    style={{ left: `${leftPx}px` }}
                    className="pointer-events-none absolute top-0 bottom-0 border-l border-[#6366F1]/25"
                  >
                    <span className="pl-1 font-mono text-[10px] text-[#64748B] tabular-nums">
                      {formatShortDuration(sec * 1000)}
                    </span>
                  </div>
                );
              })}

              {markers.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  title={`${mk.label} (${formatShortDuration(mk.timeMs)})`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onPlayheadChange(mk.timeMs);
                  }}
                  style={{
                    left: `${(mk.timeMs / 1000) * pixelsPerSecond}px`,
                    backgroundColor: mk.color,
                  }}
                  className="absolute bottom-0.5 z-10 h-2.5 w-2.5 -translate-x-1/2 rotate-45 cursor-pointer rounded-[1px]"
                />
              ))}
            </div>

            {/* Track Lanes */}
            {tracks.map((track) => {
              const laneClips = clips.filter((c) => c.trackIndex === track.index);
              return (
                <div
                  key={track.id}
                  onClick={() => {
                    if (activeTool === 'select' || activeTool === 'move') onSelectClip(null, false);
                  }}
                  className={`relative h-10 border-b border-[#6366F1]/18 ${
                    track.index % 2 === 0 ? 'bg-[#0B0E20]' : 'bg-[#080A18]'
                  } ${track.hidden ? 'opacity-40' : ''}`}
                >
                  {laneClips.map((clip) => {
                    const left = (clip.startMs / 1000) * pixelsPerSecond;
                    const width = Math.max(46, (clip.durationMs / 1000) * pixelsPerSecond);
                    const isSelected = selectedClipIds.includes(clip.id);
                    const asset = clip.mediaId
                      ? mediaAssets.find((m) => m.id === clip.mediaId)
                      : undefined;
                    const transWidthPx = clip.transitionIn
                      ? Math.min(
                          width * 0.65,
                          Math.max(24, (clip.transitionIn.durationMs / 1000) * pixelsPerSecond)
                        )
                      : 0;

                    return (
                      <div
                        key={clip.id}
                        onMouseDown={(e) => handleClipMouseDown(e, clip)}
                        style={{ left: `${left}px`, width: `${width}px` }}
                        className={`group absolute top-1 bottom-1 flex items-center justify-between overflow-hidden rounded-md border px-2 text-[11px] font-medium text-white ${
                          activeTool === 'blade'
                            ? 'cursor-crosshair'
                            : activeTool === 'trim'
                            ? 'cursor-ew-resize'
                            : activeTool === 'hand'
                            ? 'cursor-grab'
                            : activeTool === 'zoom'
                            ? 'cursor-zoom-in'
                            : 'cursor-grab active:cursor-grabbing'
                        } ${clipColorClass(clip.trackType)} ${
                          isSelected
                            ? 'ring-2 ring-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                            : ''
                        }`}
                      >
                        {/* Inline Audio Waveform SVG */}
                        {clip.trackType === 'audio' &&
                          asset?.waveformPeaks &&
                          asset.waveformPeaks.length > 0 && (
                            <svg
                              viewBox={`0 0 ${asset.waveformPeaks.length} 24`}
                              preserveAspectRatio="none"
                              className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
                            >
                              {asset.waveformPeaks.map((pk, idx) => {
                                const h = Math.max(2, pk * 22);
                                return (
                                  <rect
                                    key={idx}
                                    x={idx}
                                    y={12 - h / 2}
                                    width={0.75}
                                    height={h}
                                    fill="#A7F3D0"
                                  />
                                );
                              })}
                            </svg>
                          )}

                        {/* Active Transition Junction Overlay */}
                        {clip.transitionIn && (
                          <div
                            style={{ width: `${transWidthPx}px` }}
                            title={`${getTransitionLabel(clip.transitionIn.transitionId)} (${clip.transitionIn.durationMs}ms)`}
                            className="absolute start-0 top-0 bottom-0 z-10 flex items-center gap-1 bg-gradient-to-r from-[#E879F9]/85 to-[#38BDF8]/65 px-1 text-[9px] font-bold text-[#070815]"
                          >
                            <Sparkles className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">
                              {getTransitionLabel(clip.transitionIn.transitionId)}
                            </span>
                            <button
                              type="button"
                              onMouseDown={(ev) => ev.stopPropagation()}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onRemoveTransition(clip.id);
                              }}
                              className="ms-auto cursor-pointer rounded bg-black/25 px-1 text-[9px] text-white hover:bg-black/50"
                            >
                              ×
                            </button>
                          </div>
                        )}

                        {/* Left Trim Handle */}
                        <div
                          onMouseDown={(e) => handleTrimMouseDown(e, clip, 'trim-left')}
                          title="Trim Start"
                          className={`absolute start-0 top-0 bottom-0 z-20 w-2 cursor-ew-resize ${
                            activeTool === 'trim' ? 'bg-[#38BDF8]/65' : 'bg-white/0 hover:bg-[#38BDF8]/80'
                          }`}
                        />

                        {/* Clip Label */}
                        <div className="relative z-0 flex min-w-0 items-center gap-1">
                          {clip.groupId && <Link2 className="h-2.5 w-2.5 shrink-0 text-[#FDE047]" />}
                          <span className="truncate">{clip.name}</span>
                        </div>

                        <span className="relative z-0 ml-2 shrink-0 font-mono text-[10px] text-white/80 tabular-nums">
                          {formatShortDuration(clip.durationMs)}
                        </span>

                        {/* Keyframe Diamond Indicators */}
                        {(clip.keyframes ?? []).map((kf) => {
                          const kfLeftPct = Math.min(
                            96,
                            Math.max(4, (kf.timeOffsetMs / Math.max(1, clip.durationMs)) * 100)
                          );
                          return (
                            <span
                              key={kf.id}
                              title={`Keyframe @ ${formatShortDuration(kf.timeOffsetMs)}`}
                              style={{ left: `${kfLeftPct}%` }}
                              className="pointer-events-none absolute bottom-0.5 z-10 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#F472B6] ring-1 ring-black/60"
                            />
                          );
                        })}

                        {/* Right Trim Handle */}
                        <div
                          onMouseDown={(e) => handleTrimMouseDown(e, clip, 'trim-right')}
                          title="Trim End"
                          className={`absolute end-0 top-0 bottom-0 z-20 w-2 cursor-ew-resize ${
                            activeTool === 'trim' ? 'bg-[#38BDF8]/65' : 'bg-white/0 hover:bg-[#38BDF8]/80'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Crimson Playhead Needle */}
            <div
              style={{ left: `${(playheadMs / 1000) * pixelsPerSecond}px` }}
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-[#F43F5E] shadow-[0_0_8px_rgba(244,63,94,0.8)]"
            >
              <div className="absolute -left-[5px] top-0 h-3 w-3 rounded-xs bg-[#F43F5E]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
