import { useRef, useState } from 'react';
import {
  Scissors,
  Sparkles,
  Mic,
  MicOff,
  ScanFace,
  Wand2,
  Crop,
  Film,
  Plus,
  Info,
} from 'lucide-react';
import {
  AudioClipState,
  LanguageCode,
  MediaAsset,
  SubtitleCue,
  TimelineClip,
  VideoTransform,
} from '../../types/mova';
import { formatShortDuration } from '../../utils/mediaUtils';

interface LocalAIPanelProps {
  language: LanguageCode;
  selectedClip: TimelineClip | null;
  activeAsset: MediaAsset | null;
  playheadMs: number;
  onAddMarker: (timeMs: number, label: string, color: string) => void;
  onSplitAtTime: (timeMs: number) => void;
  onApplySmartReframe: (aspect: '16:9' | '9:16' | '1:1', videoPatch: Partial<VideoTransform>) => void;
  onApplyVoiceEnhance: (audioPatch: Partial<AudioClipState>) => void;
  onEnableBgRemoval: (videoPatch: Partial<VideoTransform>) => void;
  onAddSubtitleCue: (cue: SubtitleCue) => void;
  onSeek: (ms: number) => void;
}

interface DetectedSegment {
  id: string;
  startMs: number;
  endMs: number;
  label: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function LocalAIPanel({
  language,
  selectedClip,
  activeAsset,
  playheadMs,
  onAddMarker,
  onSplitAtTime,
  onApplySmartReframe,
  onApplyVoiceEnhance,
  onEnableBgRemoval,
  onAddSubtitleCue,
  onSeek,
}: LocalAIPanelProps) {
  const isFa = language !== 'en';
  const [silenceThreshold, setSilenceThreshold] = useState(0.08);
  const [silences, setSilences] = useState<DetectedSegment[]>([]);
  const [sceneCuts, setSceneCuts] = useState<DetectedSegment[]>([]);
  const [scanningScenes, setScanningScenes] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechStartMsRef = useRef<number>(0);

  const runSilenceDetection = () => {
    if (!activeAsset || !activeAsset.waveformPeaks || activeAsset.waveformPeaks.length === 0) {
      setStatusMessage(
        isFa
          ? 'ابتدا یک فایل صوتی یا ویدیویی دارای صدا وارد و انتخاب کنید.'
          : 'Import and select an audio/video clip with audio peaks first.'
      );
      return;
    }

    const peaks = activeAsset.waveformPeaks;
    const msPerPeak = activeAsset.durationMs / peaks.length;
    const found: DetectedSegment[] = [];
    let inSilent = false;
    let startIdx = 0;

    for (let i = 0; i < peaks.length; i++) {
      const silent = peaks[i] < silenceThreshold;
      if (silent && !inSilent) {
        inSilent = true;
        startIdx = i;
      } else if (!silent && inSilent) {
        inSilent = false;
        const startMs = Math.round(startIdx * msPerPeak);
        const endMs = Math.round(i * msPerPeak);
        if (endMs - startMs >= 350) {
          found.push({
            id: `sil_${startMs}_${endMs}`,
            startMs,
            endMs,
            label: isFa ? 'سکوت شناسایی‌شده' : 'Detected Silence',
          });
        }
      }
    }
    if (inSilent) {
      const startMs = Math.round(startIdx * msPerPeak);
      const endMs = Math.round(activeAsset.durationMs);
      if (endMs - startMs >= 350) {
        found.push({
          id: `sil_${startMs}_${endMs}`,
          startMs,
          endMs,
          label: isFa ? 'سکوت پایانی' : 'Trailing Silence',
        });
      }
    }

    setSilences(found);
    found.forEach((s, idx) =>
      onAddMarker(
        (selectedClip?.startMs ?? 0) + s.startMs,
        `${isFa ? 'سکوت' : 'Silence'} #${idx + 1}`,
        '#F59E0B'
      )
    );
    setStatusMessage(
      found.length > 0
        ? isFa
          ? `${found.length} بخش سکوت به‌صورت محلی شناسایی شد و روی خط زمان نشانه‌گذاری گردید.`
          : `Detected ${found.length} silent sections locally and added timeline markers.`
        : isFa
        ? 'در این آستانه سکوت طولانی یافت نشد. آستانه را کمی افزایش دهید.'
        : 'No long silence detected at this threshold. Try raising the threshold.'
    );
  };

  const runSceneDetection = async () => {
    if (!activeAsset || activeAsset.category !== 'video' || !activeAsset.objectUrl) {
      setStatusMessage(
        isFa ? 'برای تشخیص صحنه یک کلیپ ویدیویی دارای فایل فعال انتخاب کنید.' : 'Select a loaded video clip to run local scene detection.'
      );
      return;
    }

    setScanningScenes(true);
    setStatusMessage(isFa ? 'در حال تحلیل محلی فریم‌های ویدیو...' : 'Analyzing video frames locally...');

    try {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.src = activeAsset.objectUrl;
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('video metadata timeout')), 6000);
        video.onloadedmetadata = () => {
          window.clearTimeout(timer);
          resolve();
        };
        video.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error('video load failed'));
        };
      });

      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 27;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas context unavailable');

      const durationSec = Math.min(video.duration || 10, 60);
      const sampleCount = Math.min(24, Math.max(6, Math.floor(durationSec * 1.5)));
      let prevData: Uint8ClampedArray | null = null;
      const cuts: DetectedSegment[] = [];

      for (let i = 0; i < sampleCount; i++) {
        const sec = (i / sampleCount) * durationSec;
        video.currentTime = sec;
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          };
          video.addEventListener('seeked', onSeeked);
          setTimeout(resolve, 260);
        });

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        if (prevData) {
          let diffSum = 0;
          for (let p = 0; p < frame.length; p += 4) {
            diffSum +=
              Math.abs(frame[p] - prevData[p]) +
              Math.abs(frame[p + 1] - prevData[p + 1]) +
              Math.abs(frame[p + 2] - prevData[p + 2]);
          }
          const avgDiff = diffSum / (canvas.width * canvas.height * 3 * 255);
          if (avgDiff > 0.14) {
            const cutMs = Math.round(sec * 1000);
            cuts.push({
              id: `cut_${cutMs}`,
              startMs: cutMs,
              endMs: cutMs + 500,
              label: `${isFa ? 'تغییر صحنه' : 'Scene Cut'} (${Math.round(avgDiff * 100)}%)`,
            });
          }
        }
        prevData = new Uint8ClampedArray(frame);
      }

      setSceneCuts(cuts);
      cuts.forEach((c, idx) =>
        onAddMarker(
          (selectedClip?.startMs ?? 0) + c.startMs,
          `${isFa ? 'صحنه' : 'Scene'} #${idx + 1}`,
          '#38BDF8'
        )
      );
      setStatusMessage(
        cuts.length > 0
          ? isFa
            ? `${cuts.length} تغییر صحنه و پیشنهاد برش هوشمند ثبت شد.`
            : `Detected ${cuts.length} scene cuts & smart cut suggestions.`
          : isFa
          ? 'تغییر صحنه شدید شناسایی نشد (ویدیو یکنواخت است).'
          : 'No abrupt scene changes detected in sampled frames.'
      );
    } catch {
      setStatusMessage(
        isFa ? 'تحلیل فریم این فایل ممکن نشد.' : 'Could not sample frames from this media file.'
      );
    } finally {
      setScanningScenes(false);
    }
  };

  const toggleLiveSpeechSubtitles = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setStatusMessage(
        isFa
          ? 'مرورگر فعلی SpeechRecognition را پشتیبانی نمی‌کند. در نسخه دسکتاپ ویندوز می‌توانید مدل آفلاین رایگان whisper.cpp را متصل کنید.'
          : 'Browser SpeechRecognition is unavailable here. In the Windows desktop build, attach free local whisper.cpp for offline transcription.'
      );
      return;
    }

    const rec = new Ctor();
    rec.lang = language === 'en' ? 'en-US' : 'fa-IR';
    rec.continuous = true;
    rec.interimResults = false;
    speechStartMsRef.current = playheadMs;

    rec.onresult = (ev) => {
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) {
          const text = res[0].transcript.trim();
          if (text) {
            const start = speechStartMsRef.current;
            const end = start + Math.max(2200, text.length * 75);
            speechStartMsRef.current = end + 150;
            onAddSubtitleCue({
              id: `stt_${Date.now()}_${i}`,
              startMs: start,
              endMs: end,
              text,
            });
            setStatusMessage(
              isFa ? `زیرنویس ثبت شد: «${text}»` : `Captured subtitle: "${text}"`
            );
          }
        }
      }
    };
    rec.onerror = () => {
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
    setStatusMessage(
      isFa
        ? 'در حال شنیدن میکروفون برای تبدیل گفتار به زیرنویس (رایگان)...'
        : 'Listening via local browser Speech-to-Text...'
    );
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-[#38BDF8]" />
          <h3 className="text-xs font-semibold text-white">
            {isFa ? 'ابزارهای هوشمند محلی MOVA AI' : 'MOVA Local AI Tools'}
          </h3>
        </div>
        <span className="font-mono text-[10px] text-[#34D399]">
          {isFa ? 'رایگان · بدون API پولی' : 'FREE · NO PAID API'}
        </span>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-[#38BDF8]/30 bg-[#0EA5E9]/10 p-2 text-[11px] leading-relaxed text-[#E0F2FE]">
          {statusMessage}
        </div>
      )}

      {/* 1. Silence Detection */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Scissors className="h-3.5 w-3.5 text-[#F59E0B]" />
            {isFa ? 'تشخیص و حذف سکوت‌ها' : 'Silence Detection'}
          </span>
          <span className="font-mono text-[10px] text-[#94A3B8]">
            {Math.round(silenceThreshold * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0.02}
          max={0.25}
          step={0.01}
          value={silenceThreshold}
          onChange={(e) => setSilenceThreshold(Number(e.target.value))}
          className="w-full"
        />
        <button
          type="button"
          onClick={runSilenceDetection}
          className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] text-xs font-semibold text-white hover:bg-[#8B5CF6]"
        >
          <Scissors className="h-3.5 w-3.5" />
          <span>{isFa ? 'تحلیل سکوت در موج صدا' : 'Analyze Audio Silence'}</span>
        </button>

        {silences.length > 0 && (
          <div className="max-h-28 space-y-1 overflow-y-auto pt-1">
            {silences.map((seg) => (
              <div
                key={seg.id}
                className="flex items-center justify-between rounded-md border border-[#F59E0B]/25 bg-[#141833] px-2 py-1 text-[10px]"
              >
                <button
                  type="button"
                  onClick={() => onSeek((selectedClip?.startMs ?? 0) + seg.startMs)}
                  className="cursor-pointer font-mono text-[#FDE68A] hover:underline"
                >
                  {formatShortDuration(seg.startMs)} - {formatShortDuration(seg.endMs)}
                </button>
                <button
                  type="button"
                  onClick={() => onSplitAtTime((selectedClip?.startMs ?? 0) + seg.startMs)}
                  className="cursor-pointer rounded bg-[#F59E0B]/20 px-1.5 py-0.5 text-[#FBBF24] hover:bg-[#F59E0B]/30"
                >
                  {isFa ? 'برش' : 'Split'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Scene Detection & Smart Cut Suggestions */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Film className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>{isFa ? 'تشخیص صحنه و پیشنهاد برش هوشمند' : 'Scene Detection & Smart Cuts'}</span>
        </div>
        <button
          type="button"
          disabled={scanningScenes}
          onClick={runSceneDetection}
          className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#0EA5E9]/15 text-xs font-semibold text-[#38BDF8] hover:bg-[#0EA5E9]/25 disabled:opacity-50"
        >
          <span>
            {scanningScenes
              ? isFa
                ? 'در حال تحلیل فریم‌ها...'
                : 'Scanning Frames...'
              : isFa
              ? 'اسکن صحنه‌های ویدیو'
              : 'Detect Scene Cuts'}
          </span>
        </button>

        {sceneCuts.length > 0 && (
          <div className="max-h-28 space-y-1 overflow-y-auto pt-1">
            {sceneCuts.map((cut) => (
              <div
                key={cut.id}
                className="flex items-center justify-between rounded-md border border-[#38BDF8]/25 bg-[#141833] px-2 py-1 text-[10px]"
              >
                <button
                  type="button"
                  onClick={() => onSeek((selectedClip?.startMs ?? 0) + cut.startMs)}
                  className="cursor-pointer font-mono text-[#BAE6FD] hover:underline"
                >
                  {formatShortDuration(cut.startMs)} · {cut.label}
                </button>
                <button
                  type="button"
                  onClick={() => onSplitAtTime((selectedClip?.startMs ?? 0) + cut.startMs)}
                  className="cursor-pointer rounded bg-[#0EA5E9]/20 px-1.5 py-0.5 text-[#38BDF8] hover:bg-[#0EA5E9]/35"
                >
                  {isFa ? 'برش هوشمند' : 'Cut'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Smart Reframe */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Crop className="h-3.5 w-3.5 text-[#A78BFA]" />
          <span>{isFa ? 'کادربندی هوشمند (Smart Reframe)' : 'Smart Reframe'}</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onApplySmartReframe('9:16', { scale: 135, posX: 0, posY: 0 });
              setStatusMessage(isFa ? 'کادر ۹:۱۶ (ریلز و شورتس) اعمال شد.' : 'Applied 9:16 vertical Smart Reframe.');
            }}
            className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/30 bg-[#141833] text-[11px] font-medium text-white hover:border-[#8B5CF6]"
          >
            9:16 Reels
          </button>
          <button
            type="button"
            onClick={() => {
              onApplySmartReframe('1:1', { scale: 118, posX: 0, posY: 0 });
              setStatusMessage(isFa ? 'کادر ۱:۱ مربعی اعمال شد.' : 'Applied 1:1 square Smart Reframe.');
            }}
            className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/30 bg-[#141833] text-[11px] font-medium text-white hover:border-[#8B5CF6]"
          >
            1:1 Square
          </button>
          <button
            type="button"
            onClick={() => {
              onApplySmartReframe('16:9', { scale: 100, posX: 0, posY: 0 });
              setStatusMessage(isFa ? 'کادر استاندارد ۱۶:۹ بازگردانی شد.' : 'Restored 16:9 widescreen.');
            }}
            className="h-8 cursor-pointer rounded-lg border border-[#6366F1]/30 bg-[#141833] text-[11px] font-medium text-white hover:border-[#8B5CF6]"
          >
            16:9 Wide
          </button>
        </div>
      </div>

      {/* 4. Voice Enhancement & Background Removal */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            onApplyVoiceEnhance({
              noiseReduction: 68,
              eqLow: -4,
              eqMid: 4,
              eqHigh: 3,
              gainDb: 2,
            });
            setStatusMessage(
              isFa
                ? 'بهبود صدای گوینده (حذف نویز + اکولایزر وکال) اعمال شد.'
                : 'Applied Voice Enhancement DSP preset (Noise Gate + Vocal EQ).'
            );
          }}
          className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#070815] p-2.5 text-center hover:border-[#34D399]"
        >
          <Wand2 className="h-4 w-4 text-[#34D399]" />
          <span className="text-[11px] font-semibold text-white">
            {isFa ? 'بهبود صدا' : 'Voice Enhance'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onEnableBgRemoval({
              chromaKeyEnabled: true,
              chromaKeyColor: '#00FF00',
              chromaKeyTolerance: 0.36,
            });
            setStatusMessage(
              isFa
                ? 'حذف پس‌زمینه (پرده سبز لحظه‌ای) فعال شد. برای حذف بدون پرده سبز از ماژول اختیاری ONNX در دسکتاپ استفاده کنید.'
                : 'Live Chroma Key matte enabled. For green-screen-free portrait matting, attach optional local ONNX U2Net in Desktop.'
            );
          }}
          className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-[#8B5CF6]/35 bg-[#070815] p-2.5 text-center hover:border-[#A78BFA]"
        >
          <ScanFace className="h-4 w-4 text-[#A78BFA]" />
          <span className="text-[11px] font-semibold text-white">
            {isFa ? 'حذف پس‌زمینه' : 'BG Removal'}
          </span>
        </button>
      </div>

      {/* 5. Automatic Subtitles / Speech-to-Text */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
            {listening ? (
              <MicOff className="h-3.5 w-3.5 text-[#F43F5E]" />
            ) : (
              <Mic className="h-3.5 w-3.5 text-[#38BDF8]" />
            )}
            {isFa ? 'زیرنویس خودکار (گفتار به متن)' : 'Auto Subtitles (Speech-to-Text)'}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleLiveSpeechSubtitles}
          className={`flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white ${
            listening ? 'bg-[#F43F5E] hover:bg-[#E11D48]' : 'mova-gradient-btn'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>
            {listening
              ? isFa
                ? 'توقف ضبط زیرنویس'
                : 'Stop Dictation'
              : isFa
              ? 'شروع تولید زیرنویس خودکار'
              : 'Start Live Speech-to-SRT'}
          </span>
        </button>

        <div className="flex items-start gap-1.5 rounded-lg bg-[#141833] p-2 text-[10px] leading-relaxed text-[#94A3B8]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
          <span>
            {isFa
              ? 'نسخه دسکتاپ MOVA در C++ از اجرای آفلاین و رایگان whisper.cpp برای استخراج خودکار زیرنویس از فایل ویدیویی بدون اینترنت پشتیبانی می‌کند.'
              : 'Desktop C++ MOVA supports optional free offline whisper.cpp CLI for automatic SRT generation directly from video files without internet.'}
          </span>
        </div>
      </div>
    </div>
  );
}
