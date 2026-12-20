import { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  Play,
  Pause,
  Square,
  Copy,
  Check,
  Film,
  Terminal,
} from 'lucide-react';
import {
  CustomTransitionDefinition,
  LanguageCode,
  MediaAsset,
  MovaProject,
} from '../../types/mova';
import {
  buildFfmpegExportCommand,
  detectBrowserExportSupport,
  estimateExportSizeMb,
  ExportControllerHandle,
  ExportOptions,
  HardwareEncoder,
  renderProjectToVideoBlob,
  validateExportOptions,
} from '../../utils/exportEngine';

interface ExportModalProps {
  language: LanguageCode;
  project: MovaProject;
  mediaAssets: MediaAsset[];
  customTransitions: CustomTransitionDefinition[];
  onClose: () => void;
}

const RESOLUTIONS = [
  { label: '720p HD (1280×720)', w: 1280, h: 720 },
  { label: '1080p Full HD (1920×1080)', w: 1920, h: 1080 },
  { label: '1440p QHD (2560×1440)', w: 2560, h: 1440 },
  { label: '4K Ultra HD (3840×2160)', w: 3840, h: 2160 },
];

export function ExportModal({
  language,
  project,
  mediaAssets,
  customTransitions,
  onClose,
}: ExportModalProps) {
  const isFa = language !== 'en';
  const [container, setContainer] = useState<ExportOptions['container']>('mp4');
  const [codec, setCodec] = useState<ExportOptions['codec']>('h264');
  const [resIdx, setResIdx] = useState(1);
  const [useCustomRes, setUseCustomRes] = useState(false);
  const [customW, setCustomW] = useState(1920);
  const [customH, setCustomH] = useState(1080);
  const [fps, setFps] = useState<number>(project.frameRate || 30);
  const [bitrateKbps, setBitrateKbps] = useState<number>(12000);
  const [audioBitrateKbps, setAudioBitrateKbps] = useState<number>(192);
  const [hardwareEncoder, setHardwareEncoder] = useState<HardwareEncoder>('none');
  const [burnSubtitles, setBurnSubtitles] = useState<boolean>((project.subtitles?.length || 0) > 0);
  const [fileName, setFileName] = useState<string>(project.name || 'MOVA_Export');

  const [status, setStatus] = useState<'idle' | 'rendering' | 'paused' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputExt, setOutputExt] = useState<string>('webm');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const controllerRef = useRef<ExportControllerHandle | null>(null);
  const outputUrlRef = useRef<string | null>(null);
  outputUrlRef.current = outputUrl;

  const options: ExportOptions = {
    container,
    codec,
    width: useCustomRes ? Math.max(320, Math.round(customW / 2) * 2) : RESOLUTIONS[resIdx].w,
    height: useCustomRes ? Math.max(240, Math.round(customH / 2) * 2) : RESOLUTIONS[resIdx].h,
    fps,
    bitrateKbps,
    audioBitrateKbps,
    hardwareEncoder,
    burnSubtitles,
    fileName,
  };

  const totalDurationMs = Math.max(
    3000,
    project.clips.reduce((acc, c) => Math.max(acc, c.startMs + c.durationMs), 0)
  );
  const estimatedSizeMb = estimateExportSizeMb(options, totalDurationMs);
  const validationIssues = validateExportOptions(project, options);
  const hasBlockingError = validationIssues.some((i) => i.level === 'error');
  const browserSupport = detectBrowserExportSupport(container);
  const ffmpegCmd = buildFfmpegExportCommand(project, options);

  // Cancel render & revoke blob URL strictly on unmount (never cancel active render on state changes!)
  useEffect(() => {
    return () => {
      controllerRef.current?.cancel();
      if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current);
    };
  }, []);

  const handleStartExport = () => {
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }
    setErrorMsg(null);
    setProgress(0);
    setStatus('rendering');

    controllerRef.current = renderProjectToVideoBlob(
      project,
      mediaAssets,
      customTransitions,
      options,
      (pct) => setProgress(pct),
      (blob, ext) => {
        const url = URL.createObjectURL(blob);
        setOutputUrl(url);
        setOutputExt(ext);
        setStatus('done');
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName.replace(/\s+/g, '_')}.${ext}`;
        a.click();
      },
      (err) => {
        setErrorMsg(err);
        setStatus('error');
      }
    );
  };

  const handlePauseResume = () => {
    if (!controllerRef.current) return;
    if (status === 'rendering') {
      controllerRef.current.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      controllerRef.current.resume();
      setStatus('rendering');
    }
  };

  const handleCancelRender = () => {
    controllerRef.current?.cancel();
    setStatus('idle');
    setProgress(0);
  };

  const handleCopyCommand = () => {
    navigator.clipboard?.writeText(ffmpegCmd).catch(() => {});
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#6366F1]/40 bg-[#0D1024] shadow-[0_0_50px_rgba(124,58,237,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#6366F1]/25 bg-[#070815] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-sm font-bold text-white">
              {isFa ? 'خروجی و تنظیمات ویدیو — MOVA Export' : 'Export Video & Render Settings'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              controllerRef.current?.cancel();
              onClose();
            }}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#141833] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          {/* Format Container Buttons */}
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#94A3B8]">
                {isFa ? 'نام فایل خروجی' : 'Output File Name'}
              </label>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                disabled={status === 'rendering' || status === 'paused'}
                className="h-9 w-full rounded-lg border border-[#6366F1]/30 bg-[#070815] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[#94A3B8]">
                {isFa ? 'فرمت خروجی (Container)' : 'Container Format'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['mp4', 'mov', 'mkv', 'webm'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={status === 'rendering' || status === 'paused'}
                    onClick={() => setContainer(fmt)}
                    className={`h-9 cursor-pointer rounded-lg border text-xs font-bold uppercase transition-all ${
                      container === fmt
                        ? 'border-[#38BDF8] bg-gradient-to-r from-[#7C3AED] to-[#2563EB] text-white shadow-[0_0_12px_rgba(124,58,237,0.4)]'
                        : 'border-[#6366F1]/25 bg-[#070815] text-[#CBD5E1] hover:border-[#8B5CF6]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[#94A3B8]">
                {isFa ? 'کدک ویدیویی (Codec)' : 'Video Codec'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'h264', label: 'H.264' },
                    { id: 'h265', label: 'H.265' },
                    { id: 'vp9', label: 'VP9' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={status === 'rendering' || status === 'paused'}
                    onClick={() => setCodec(c.id)}
                    className={`h-8 cursor-pointer rounded-lg border text-xs font-semibold ${
                      codec === c.id
                        ? 'border-[#38BDF8] bg-[#1C2247] text-[#38BDF8]'
                        : 'border-[#6366F1]/25 bg-[#070815] text-[#94A3B8]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quality / FPS / Bitrate */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#94A3B8]">
                  {isFa ? 'کیفیت و رزولوشن' : 'Resolution'}
                </label>
                <label className="flex cursor-pointer items-center gap-1 text-[10px] text-[#38BDF8]">
                  <input
                    type="checkbox"
                    checked={useCustomRes}
                    disabled={status === 'rendering' || status === 'paused'}
                    onChange={(e) => setUseCustomRes(e.target.checked)}
                    className="accent-[#7C3AED]"
                  />
                  <span>{isFa ? 'دلخواه' : 'Custom'}</span>
                </label>
              </div>
              {useCustomRes ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={320}
                    max={3840}
                    step={2}
                    value={customW}
                    disabled={status === 'rendering' || status === 'paused'}
                    onChange={(e) => setCustomW(Number(e.target.value))}
                    className="h-9 rounded-lg border border-[#6366F1]/30 bg-[#070815] px-2.5 font-mono text-xs text-white outline-none focus:border-[#8B5CF6]"
                    placeholder="Width"
                  />
                  <input
                    type="number"
                    min={240}
                    max={2160}
                    step={2}
                    value={customH}
                    disabled={status === 'rendering' || status === 'paused'}
                    onChange={(e) => setCustomH(Number(e.target.value))}
                    className="h-9 rounded-lg border border-[#6366F1]/30 bg-[#070815] px-2.5 font-mono text-xs text-white outline-none focus:border-[#8B5CF6]"
                    placeholder="Height"
                  />
                </div>
              ) : (
                <select
                  value={resIdx}
                  disabled={status === 'rendering' || status === 'paused'}
                  onChange={(e) => setResIdx(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-[#6366F1]/30 bg-[#070815] px-2.5 text-xs text-white outline-none focus:border-[#8B5CF6]"
                >
                  {RESOLUTIONS.map((r, i) => (
                    <option key={r.label} value={i}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#94A3B8]">
                {isFa ? 'نرخ فریم (FPS)' : 'Frame Rate (FPS)'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[24, 30, 60].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    disabled={status === 'rendering' || status === 'paused'}
                    onClick={() => setFps(rate)}
                    className={`h-8 cursor-pointer rounded-lg border font-mono text-xs ${
                      fps === rate
                        ? 'border-[#38BDF8] bg-[#1C2247] text-white'
                        : 'border-[#6366F1]/25 bg-[#070815] text-[#94A3B8]'
                    }`}
                  >
                    {rate} FPS
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#94A3B8]">{isFa ? 'بیت‌ریت ویدیو' : 'Video Bitrate'}</span>
                <span className="font-mono text-[#38BDF8]">{(bitrateKbps / 1000).toFixed(1)} Mbps</span>
              </div>
              <input
                type="range"
                min={4000}
                max={35000}
                step={1000}
                disabled={status === 'rendering' || status === 'paused'}
                value={bitrateKbps}
                onChange={(e) => setBitrateKbps(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-[#94A3B8]">
                  {isFa ? 'کیفیت صدا' : 'Audio Bitrate'}
                </label>
                <select
                  value={audioBitrateKbps}
                  disabled={status === 'rendering' || status === 'paused'}
                  onChange={(e) => setAudioBitrateKbps(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-[#6366F1]/30 bg-[#070815] px-2 font-mono text-[11px] text-white outline-none"
                >
                  {[128, 192, 256, 320].map((a) => (
                    <option key={a} value={a}>{a} kbps</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-[#94A3B8]">
                  {isFa ? 'انکودر سخت‌افزاری' : 'HW Encoder'}
                </label>
                <select
                  value={hardwareEncoder}
                  disabled={status === 'rendering' || status === 'paused'}
                  onChange={(e) => setHardwareEncoder(e.target.value as HardwareEncoder)}
                  className="h-8 w-full rounded-lg border border-[#6366F1]/30 bg-[#070815] px-2 text-[11px] text-white outline-none"
                >
                  <option value="none">{isFa ? 'نرم‌افزاری (CPU)' : 'Software (CPU)'}</option>
                  <option value="nvenc">NVIDIA NVENC</option>
                  <option value="amf">AMD AMF</option>
                  <option value="qsv">Intel QSV</option>
                </select>
              </div>
            </div>

            {(project.subtitles?.length || 0) > 0 && (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#6366F1]/20 bg-[#070815] px-2.5 py-1.5 text-[11px] text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={burnSubtitles}
                  onChange={(e) => setBurnSubtitles(e.target.checked)}
                  className="accent-[#7C3AED]"
                />
                <span>{isFa ? 'حک زیرنویس در دستور FFmpeg' : 'Burn subtitles into FFmpeg export'}</span>
              </label>
            )}

            <div className="flex items-center justify-between rounded-lg border border-[#38BDF8]/25 bg-[#070815] px-3 py-2 text-[11px]">
              <span className="text-[#94A3B8]">
                {isFa ? 'حجم تقریبی فایل خروجی' : 'Estimated File Size'}
              </span>
              <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
                ~{estimatedSizeMb.toFixed(1)} MB ({(totalDurationMs / 1000).toFixed(1)}s)
              </span>
            </div>

            {validationIssues.map((issue) => (
              <div
                key={issue.code}
                className={`rounded-lg border p-2 text-[10px] leading-relaxed ${
                  issue.level === 'error'
                    ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
                    : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FDE68A]'
                }`}
              >
                {isFa ? issue.messageFa : issue.messageEn}
              </div>
            ))}

            {browserSupport.isFallback && (
              <div className="rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2 text-[10px] leading-relaxed text-[#FDE68A]">
                {isFa
                  ? `مرورگر فعلی فرمت .${container.toUpperCase()} را به‌صورت مستقیم ضبط نمی‌کند؛ خروجی مرورگر به‌صورت .${browserSupport.actualExt.toUpperCase()} ذخیره می‌شود. برای .${container.toUpperCase()} / H.265 واقعی از دستور FFmpeg زیر در دسکتاپ استفاده کنید.`
                  : `This browser records natively to .${browserSupport.actualExt.toUpperCase()} instead of .${container.toUpperCase()}. For exact .${container.toUpperCase()} / ${codec.toUpperCase()}, run the desktop FFmpeg command below.`}
              </div>
            )}
          </div>
        </div>

        {/* Live Progress Bar & Controls */}
        <div className="space-y-3 border-t border-[#6366F1]/20 bg-[#070815]/70 px-5 py-4">
          {(status === 'rendering' || status === 'paused' || status === 'done') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">
                  {status === 'done'
                    ? isFa
                      ? `خروجی آماده شد (.${outputExt})`
                      : `Render complete (.${outputExt})`
                    : status === 'paused'
                    ? isFa
                      ? 'متوقف موقت...'
                      : 'Paused...'
                    : isFa
                    ? 'در حال رندر فریم‌های خط زمان...'
                    : 'Rendering timeline frames...'}
                </span>
                <span className="font-mono font-bold text-[#38BDF8] tabular-nums">{progress}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#141833]">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-gradient-to-r from-[#7C3AED] via-[#38BDF8] to-[#34D399] transition-all duration-150"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-2 text-xs text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          {/* Native FFmpeg CLI Preview */}
          <div className="rounded-lg border border-[#6366F1]/25 bg-[#070815] p-2.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-[#94A3B8]">
                <Terminal className="h-3 w-3 text-[#38BDF8]" />
                {isFa ? 'دستور FFmpeg دسکتاپ (H.264 / H.265 / MOV / MKV):' : 'Desktop FFmpeg Command (MP4/MOV/MKV/H.265):'}
              </span>
              <button
                type="button"
                onClick={handleCopyCommand}
                className="flex cursor-pointer items-center gap-1 rounded bg-[#141833] px-2 py-0.5 text-[10px] text-[#38BDF8] hover:bg-[#1C2247]"
              >
                {copiedCmd ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedCmd ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی' : 'Copy'}</span>
              </button>
            </div>
            <code dir="ltr" className="block overflow-x-auto whitespace-nowrap font-mono text-[10px] text-[#CBD5E1]">
              {ffmpegCmd}
            </code>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {status === 'rendering' || status === 'paused' ? (
              <>
                <button
                  type="button"
                  onClick={handlePauseResume}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-4 text-xs font-semibold text-[#38BDF8]"
                >
                  {status === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  <span>{status === 'paused' ? (isFa ? 'ادامه' : 'Resume') : isFa ? 'توقف موقت' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelRender}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-4 text-xs font-semibold text-[#F87171]"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>{isFa ? 'لغو خروجی' : 'Stop / Cancel'}</span>
                </button>
              </>
            ) : (
              <>
                {outputUrl && (
                  <a
                    href={outputUrl}
                    download={`${fileName.replace(/\s+/g, '_')}.${outputExt}`}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 px-4 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/25"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isFa ? `دانلود مجدد (.${outputExt})` : `Download (.${outputExt})`}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 cursor-pointer rounded-lg border border-[#6366F1]/25 bg-[#141833] px-4 text-xs font-medium text-[#CBD5E1]"
                >
                  {isFa ? 'بستن' : 'Close'}
                </button>
                <button
                  type="button"
                  disabled={hasBlockingError}
                  onClick={handleStartExport}
                  className="mova-gradient-btn flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isFa ? 'شروع خروجی واقعی' : 'Start Real Export'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
