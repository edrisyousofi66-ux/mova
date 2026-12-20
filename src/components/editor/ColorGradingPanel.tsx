import React, { useRef, useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { ColorGradeState, DEFAULT_COLOR_GRADE } from '../../types/mova';
import { parseCubeLut } from '../../utils/transitionEngine';

interface ColorGradingPanelProps {
  language: 'en' | 'fa' | 'prs';
  hasClip: boolean;
  color: ColorGradeState;
  onChange: (next: ColorGradeState, recordUndo?: boolean) => void;
}

type CurveChannel = 'master' | 'r' | 'g' | 'b';

export function ColorGradingPanel({ language, hasClip, color, onChange }: ColorGradingPanelProps) {
  const isFa = language !== 'en';
  const [channel, setChannel] = useState<CurveChannel>('master');
  const lutInputRef = useRef<HTMLInputElement>(null);

  if (!hasClip) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-xs text-[#64748B]">
        {isFa ? 'یک کلیپ ویدیو یا تصویر انتخاب کنید تا اصلاح رنگ حرفه‌ای فعال شود.' : 'Select a video or image clip on the timeline to grade color.'}
      </div>
    );
  }

  const patch = <K extends keyof ColorGradeState>(key: K, value: ColorGradeState[K]) => {
    onChange({ ...color, [key]: value });
  };

  const handleLutUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCubeLut(file.name, text);
    onChange({ ...color, lutName: parsed.lutName, lutCssFilter: parsed.lutCssFilter }, true);
    e.target.value = '';
  };

  const activeCurve = color.curvePoints?.[channel] ?? [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1, y: 1 },
  ];
  const midY = activeCurve[1]?.y ?? 0.5;

  const updateCurveMid = (newMidY: number) => {
    const clamped = Math.max(0.05, Math.min(0.95, newMidY));
    onChange({
      ...color,
      curvePoints: {
        ...color.curvePoints,
        [channel]: [
          { x: 0, y: 0 },
          { x: 0.5, y: clamped },
          { x: 1, y: 1 },
        ],
      },
    });
  };

  const channelStroke =
    channel === 'r' ? '#F43F5E' : channel === 'g' ? '#10B981' : channel === 'b' ? '#38BDF8' : '#E2E8F0';

  const sliders: Array<{ key: keyof ColorGradeState; label: string; min: number; max: number; step: number }> = [
    { key: 'exposure', label: isFa ? 'نوردهی (Exposure)' : 'Exposure', min: -2, max: 2, step: 0.05 },
    { key: 'contrast', label: isFa ? 'کنتراست (Contrast)' : 'Contrast', min: -100, max: 100, step: 1 },
    { key: 'brightness', label: isFa ? 'روشنایی (Brightness)' : 'Brightness', min: -100, max: 100, step: 1 },
    { key: 'saturation', label: isFa ? 'اشباع (Saturation)' : 'Saturation', min: -100, max: 100, step: 1 },
    { key: 'temperature', label: isFa ? 'دمای رنگ (Temperature)' : 'Temperature', min: -100, max: 100, step: 1 },
    { key: 'tint', label: isFa ? 'ته‌رنگ (Tint)' : 'Tint', min: -100, max: 100, step: 1 },
    { key: 'highlights', label: isFa ? 'هایلایت‌ها (Highlights)' : 'Highlights', min: -100, max: 100, step: 1 },
    { key: 'shadows', label: isFa ? 'سایه‌ها (Shadows)' : 'Shadows', min: -100, max: 100, step: 1 },
    { key: 'whites', label: isFa ? 'سفیدی‌ها (Whites)' : 'Whites', min: -100, max: 100, step: 1 },
    { key: 'blacks', label: isFa ? 'سیاهی‌ها (Blacks)' : 'Blacks', min: -100, max: 100, step: 1 },
    { key: 'hslHue', label: 'HSL Hue (°)', min: -180, max: 180, step: 1 },
    { key: 'hslSat', label: 'HSL Saturation', min: -100, max: 100, step: 1 },
    { key: 'hslLight', label: 'HSL Lightness', min: -100, max: 100, step: 1 },
    { key: 'vignette', label: isFa ? 'وینیت (Vignette)' : 'Vignette', min: 0, max: 100, step: 1 },
  ];

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-white">
          {isFa ? 'اصلاح رنگ حرفه‌ای (Color Grading)' : 'Color Grading'}
        </h3>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_COLOR_GRADE, true)}
          className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2 text-[11px] text-[#CBD5E1] hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{isFa ? 'بازنشانی' : 'Reset'}</span>
        </button>
      </div>

      {/* Interactive RGB Curves */}
      <div className="space-y-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#CBD5E1]">RGB Curves</span>
          <div className="flex gap-1">
            {(['master', 'r', 'g', 'b'] as CurveChannel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`h-5 cursor-pointer rounded px-2 font-mono text-[10px] uppercase ${
                  channel === ch ? 'bg-[#7C3AED] text-white' : 'bg-[#141833] text-[#94A3B8]'
                }`}
              >
                {ch === 'master' ? 'RGB' : ch}
              </button>
            ))}
          </div>
        </div>

        <svg
          viewBox="0 0 200 100"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ny = 1 - (e.clientY - rect.top) / rect.height;
            updateCurveMid(ny);
          }}
          className="h-24 w-full cursor-pointer rounded bg-[#0A0D1E]"
        >
          <line x1="0" y1="100" x2="200" y2="0" stroke="#282E59" strokeDasharray="3 3" />
          <path
            d={`M 0 100 Q 100 ${(1 - midY) * 100} 200 0`}
            fill="none"
            stroke={channelStroke}
            strokeWidth="2.5"
          />
          <circle cx="100" cy={(1 - midY) * 100} r="5" fill={channelStroke} stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
        <input
          type="range"
          min={0.1}
          max={0.9}
          step={0.02}
          value={midY}
          onChange={(e) => updateCurveMid(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* .cube LUT Import */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-2.5">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-[#CBD5E1]">LUT (.cube)</div>
          <div className="truncate font-mono text-[10px] text-[#38BDF8]">
            {color.lutName || (isFa ? 'فایلی انتخاب نشده' : 'None loaded')}
          </div>
        </div>
        <button
          type="button"
          onClick={() => lutInputRef.current?.click()}
          className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-2.5 text-[11px] font-medium text-[#38BDF8]"
        >
          <Upload className="h-3 w-3" />
          <span>{isFa ? 'واردکردن LUT' : 'Import'}</span>
        </button>
        <input ref={lutInputRef} type="file" accept=".cube" className="hidden" onChange={handleLutUpload} />
      </div>

      {/* Primary & Tone Sliders */}
      <div className="space-y-2.5">
        {sliders.map((s) => {
          const val = Number(color[s.key] ?? 0);
          return (
            <div key={s.key} className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#94A3B8]">{s.label}</span>
                <span className="font-mono text-[#38BDF8]">{s.step < 1 ? val.toFixed(2) : val}</span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={val}
                onChange={(e) => patch(s.key, Number(e.target.value) as never)}
                className="w-full"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
