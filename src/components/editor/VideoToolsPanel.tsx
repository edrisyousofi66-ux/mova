import { FlipHorizontal2, FlipVertical2, Camera, Crosshair, RotateCcw } from 'lucide-react';
import { DEFAULT_VIDEO_TRANSFORM, MaskType, VideoTransform } from '../../types/mova';

interface VideoToolsPanelProps {
  language: 'en' | 'fa' | 'prs';
  hasVideoClip: boolean;
  video: VideoTransform;
  onChange: (next: VideoTransform, recordUndo?: boolean) => void;
  onCaptureFreezeFrame: () => void;
  onAddTrackPoint: () => void;
}

export function VideoToolsPanel({
  language,
  hasVideoClip,
  video,
  onChange,
  onCaptureFreezeFrame,
  onAddTrackPoint,
}: VideoToolsPanelProps) {
  const isFa = language !== 'en';

  if (!hasVideoClip) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-xs text-[#64748B]">
        {isFa ? 'یک کلیپ ویدیو یا تصویر را از خط زمان انتخاب کنید.' : 'Select a video or image clip on the timeline to use Pro Video Tools.'}
      </div>
    );
  }

  const patch = <K extends keyof VideoTransform>(key: K, val: VideoTransform[K], recordUndo = false) => {
    onChange({ ...video, [key]: val }, recordUndo);
  };

  return (
    <div className="flex h-full flex-col gap-3.5 overflow-y-auto p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-white">
          {isFa ? 'ابزارهای حرفه‌ای ویدیو' : 'Pro Video Tools'}
        </h3>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_VIDEO_TRANSFORM, true)}
          className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2 text-[11px] text-[#CBD5E1]"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{isFa ? 'بازنشانی' : 'Reset'}</span>
        </button>
      </div>

      {/* Flip, Speed, Slow-Mo, Reverse, Freeze Frame */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="text-[11px] font-semibold text-[#38BDF8]">
          {isFa ? 'سرعت، چرخش و فریز فریم' : 'Speed, Flip & Freeze Frame'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => patch('flipH', !video.flipH, true)}
            className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-[11px] ${
              video.flipH ? 'border-[#38BDF8] bg-[#0EA5E9]/20 text-white' : 'border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1]'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            <span>Flip H</span>
          </button>
          <button
            type="button"
            onClick={() => patch('flipV', !video.flipV, true)}
            className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-[11px] ${
              video.flipV ? 'border-[#38BDF8] bg-[#0EA5E9]/20 text-white' : 'border-[#6366F1]/25 bg-[#141833] text-[#CBD5E1]'
            }`}
          >
            <FlipVertical2 className="h-3.5 w-3.5" />
            <span>Flip V</span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#94A3B8]">{isFa ? 'سرعت پخش' : 'Playback Speed'}</span>
            <span className="font-mono text-white">{video.speed.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.25}
            max={4}
            step={0.05}
            value={video.speed}
            onChange={(e) => patch('speed', Number(e.target.value))}
            className="w-full"
          />
          <div className="grid grid-cols-3 gap-1">
            <button type="button" onClick={() => patch('speed', 0.5, true)} className="h-6 cursor-pointer rounded bg-[#141833] text-[10px] text-[#38BDF8] hover:bg-[#1C2247]">Slow-Mo 0.5x</button>
            <button type="button" onClick={() => patch('speed', 1.0, true)} className="h-6 cursor-pointer rounded bg-[#141833] text-[10px] text-[#CBD5E1] hover:bg-[#1C2247]">1.0x</button>
            <button type="button" onClick={() => patch('reverse', !video.reverse, true)} className={`h-6 cursor-pointer rounded text-[10px] ${video.reverse ? 'bg-[#7C3AED] text-white' : 'bg-[#141833] text-[#CBD5E1]'}`}>
              {isFa ? 'معکوس' : 'Reverse'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onCaptureFreezeFrame}
          className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#0EA5E9]/15 text-[11px] font-medium text-[#38BDF8] hover:bg-[#0EA5E9]/25"
        >
          <Camera className="h-3.5 w-3.5" />
          <span>{isFa ? 'ثبت فریز فریم (Freeze Frame)' : 'Insert Freeze Frame'}</span>
        </button>
      </div>

      {/* Crop & Masking */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="text-[11px] font-semibold text-[#38BDF8]">
          {isFa ? 'برش کادر (Crop) و ماسک (Masking)' : 'Crop & Masking'}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['cropTop', 'cropBottom', 'cropLeft', 'cropRight'] as const).map((k) => (
            <div key={k} className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#94A3B8]">{k.replace('crop', '')}</span>
                <span className="font-mono text-white">{video[k]}%</span>
              </div>
              <input type="range" min={0} max={45} value={video[k]} onChange={(e) => patch(k, Number(e.target.value))} className="w-full" />
            </div>
          ))}
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#94A3B8]">{isFa ? 'شکل ماسک' : 'Mask Shape'}</label>
          <select
            value={video.maskType}
            onChange={(e) => patch('maskType', e.target.value as MaskType, true)}
            className="h-8 w-full rounded-lg border border-[#6366F1]/25 bg-[#0D1024] px-2 text-xs text-white"
          >
            <option value="none">None</option>
            <option value="rect">Rectangle</option>
            <option value="rounded">Rounded Frame</option>
            <option value="circle">Circle</option>
            <option value="ellipse">Ellipse</option>
          </select>
        </div>
      </div>

      {/* Chroma Key / Green Screen */}
      <div className="space-y-2 rounded-xl border border-[#10B981]/35 bg-[#070815] p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#34D399]">
            {isFa ? 'حذف پرده سبز (Chroma Key)' : 'Chroma Key / Green Screen'}
          </span>
          <input
            type="checkbox"
            checked={video.chromaKeyEnabled}
            onChange={(e) => patch('chromaKeyEnabled', e.target.checked, true)}
            className="h-4 w-4 accent-[#10B981]"
          />
        </div>
        {video.chromaKeyEnabled && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#94A3B8]">{isFa ? 'رنگ کلیدی' : 'Key Color'}</span>
              <input
                type="color"
                value={video.chromaKeyColor}
                onChange={(e) => patch('chromaKeyColor', e.target.value)}
                className="h-6 w-10 cursor-pointer rounded border-0 bg-transparent"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#94A3B8]">{isFa ? 'حساسیت حذف' : 'Tolerance'}</span>
                <span className="font-mono text-[#34D399]">{Math.round(video.chromaKeyTolerance * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.8}
                step={0.02}
                value={video.chromaKeyTolerance}
                onChange={(e) => patch('chromaKeyTolerance', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* Blur, Sharpen, Noise Reduction, Stabilization & Motion Tracking */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="text-[11px] font-semibold text-[#38BDF8]">
          {isFa ? 'شفافیت، تثبیت و ردیابی حرکت' : 'Detail, Stabilization & Tracking'}
        </div>
        {(
          [
            { key: 'blurAmount', label: 'Blur (px)', max: 20 },
            { key: 'sharpenAmount', label: 'Sharpen (%)', max: 100 },
            { key: 'denoiseAmount', label: 'Noise Reduction (%)', max: 100 },
          ] as const
        ).map((item) => (
          <div key={item.key} className="space-y-0.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#94A3B8]">{item.label}</span>
              <span className="font-mono text-white">{video[item.key]}</span>
            </div>
            <input type="range" min={0} max={item.max} value={video[item.key]} onChange={(e) => patch(item.key, Number(e.target.value))} className="w-full" />
          </div>
        ))}

        <label className="flex cursor-pointer items-center justify-between pt-1 text-[11px] text-[#CBD5E1]">
          <span>{isFa ? 'تثبیت لرزش (FFmpeg vidstab)' : 'Stabilization (FFmpeg vidstab)'}</span>
          <input
            type="checkbox"
            checked={video.stabilizeEnabled}
            onChange={(e) => patch('stabilizeEnabled', e.target.checked, true)}
            className="accent-[#8B5CF6]"
          />
        </label>

        <button
          type="button"
          onClick={onAddTrackPoint}
          className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#8B5CF6]/40 bg-[#7C3AED]/15 text-[11px] font-medium text-[#C4B5FD] hover:bg-[#7C3AED]/25"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>
            {isFa
              ? `افزودن نقطه ردیابی حرکت (${video.motionTrackPoints.length})`
              : `Add Motion Track Keyframe (${video.motionTrackPoints.length})`}
          </span>
        </button>
      </div>
    </div>
  );
}
