import React, { useRef, useState } from 'react';
import { Plus, Upload, Download, Trash2 } from 'lucide-react';
import { SubtitleCue, TextAnimationType, TextLayerStyle } from '../../types/mova';
import { formatSrtTime, parseSrtContent, serializeSrtContent } from '../../utils/transitionEngine';

interface SubtitlesTextPanelProps {
  language: 'en' | 'fa' | 'prs';
  textStyle: TextLayerStyle;
  onChangeTextStyle: (next: TextLayerStyle) => void;
  onAddTextClipToTimeline: () => void;
  subtitles: SubtitleCue[];
  playheadMs: number;
  onUpdateSubtitles: (next: SubtitleCue[]) => void;
}

const FONT_OPTIONS = [
  'Vazirmatn',
  'Plus Jakarta Sans',
  'Segoe UI',
  'Tahoma',
  'B Nazanin',
  'Arial',
  'Georgia',
  'JetBrains Mono',
];

export function SubtitlesTextPanel({
  language,
  textStyle,
  onChangeTextStyle,
  onAddTextClipToTimeline,
  subtitles,
  playheadMs,
  onUpdateSubtitles,
}: SubtitlesTextPanelProps) {
  const isFa = language !== 'en';
  const [tab, setTab] = useState<'text' | 'subtitles'>('text');
  const [newSubText, setNewSubText] = useState('');
  const srtInputRef = useRef<HTMLInputElement>(null);

  const patch = <K extends keyof TextLayerStyle>(key: K, val: TextLayerStyle[K]) => {
    // STRICTLY mutates ONLY TextLayerStyle — ZERO coupling to VideoTransform!
    onChangeTextStyle({ ...textStyle, [key]: val });
  };

  const handleImportSrt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseSrtContent(text);
    onUpdateSubtitles(parsed);
    e.target.value = '';
  };

  const handleExportSrt = () => {
    const srt = serializeSrtContent(subtitles);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MOVA_Subtitles.srt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddSub = () => {
    const clean = newSubText.trim();
    if (!clean) return;
    const cue: SubtitleCue = {
      id: `sub_${Date.now()}`,
      startMs: playheadMs,
      endMs: playheadMs + 3000,
      text: clean,
    };
    onUpdateSubtitles([...subtitles, cue].sort((a, b) => a.startMs - b.startMs));
    setNewSubText('');
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
      {/* Sub-tabs: Text Editor vs Subtitles (SRT) */}
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#6366F1]/25 bg-[#070815] p-1">
        <button
          type="button"
          onClick={() => setTab('text')}
          className={`h-7 cursor-pointer rounded-md text-xs font-medium ${
            tab === 'text' ? 'bg-[#7C3AED] text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          {isFa ? 'ویرایشگر متن' : 'Text Editor'}
        </button>
        <button
          type="button"
          onClick={() => setTab('subtitles')}
          className={`h-7 cursor-pointer rounded-md text-xs font-medium ${
            tab === 'subtitles' ? 'bg-[#7C3AED] text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          {isFa ? `زیرنویس SRT (${subtitles.length})` : `Subtitles (${subtitles.length})`}
        </button>
      </div>

      {tab === 'text' ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={onAddTextClipToTimeline}
            className="mova-gradient-btn flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>{isFa ? 'افزودن لایه متن به تایم‌لاین' : 'Add Text Layer to Timeline'}</span>
          </button>

          <textarea
            rows={2}
            value={textStyle.content}
            onChange={(e) => patch('content', e.target.value)}
            className="w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] p-2.5 text-xs text-white outline-none focus:border-[#8B5CF6]"
          />

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-[#94A3B8]">{isFa ? 'فونت' : 'Font Family'}</label>
              <select
                value={textStyle.fontFamily}
                onChange={(e) => patch('fontFamily', e.target.value)}
                className="h-8 w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2 text-xs text-white"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#94A3B8]">{isFa ? 'وزن فونت' : 'Font Weight'}</label>
              <select
                value={textStyle.fontWeight}
                onChange={(e) => patch('fontWeight', Number(e.target.value))}
                className="h-8 w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2 text-xs text-white"
              >
                <option value={400}>Regular (400)</option>
                <option value={600}>SemiBold (600)</option>
                <option value={700}>Bold (700)</option>
                <option value={900}>Black (900)</option>
              </select>
            </div>
          </div>

          {/* STRICTLY INDEPENDENT FONT SIZE & TEXT SCALE */}
          <div className="space-y-2 rounded-xl border border-[#38BDF8]/30 bg-[#070815] p-2.5">
            <div className="text-[10px] font-medium text-[#38BDF8]">
              {isFa ? 'کنترل مستقل متن (بدون اثر روی اندازه ویدیو)' : 'Independent Text Transform (Isolated from Video)'}
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#94A3B8]">Font Size</span>
                <span className="font-mono text-white">{textStyle.fontSizePx} px</span>
              </div>
              <input
                type="range"
                min={12}
                max={140}
                value={textStyle.fontSizePx}
                onChange={(e) => patch('fontSizePx', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#94A3B8]">Text Scale</span>
                <span className="font-mono text-white">{textStyle.textScale}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={250}
                value={textStyle.textScale}
                onChange={(e) => patch('textScale', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#94A3B8]">Text X</span>
                  <span className="font-mono text-white">{textStyle.textPosX}%</span>
                </div>
                <input type="range" min={5} max={95} value={textStyle.textPosX} onChange={(e) => patch('textPosX', Number(e.target.value))} className="w-full" />
              </div>
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#94A3B8]">Text Y</span>
                  <span className="font-mono text-white">{textStyle.textPosY}%</span>
                </div>
                <input type="range" min={5} max={95} value={textStyle.textPosY} onChange={(e) => patch('textPosY', Number(e.target.value))} className="w-full" />
              </div>
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#94A3B8]">Rotation</span>
                  <span className="font-mono text-white">{textStyle.textRotation}°</span>
                </div>
                <input type="range" min={-180} max={180} value={textStyle.textRotation} onChange={(e) => patch('textRotation', Number(e.target.value))} className="w-full" />
              </div>
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#94A3B8]">Opacity</span>
                  <span className="font-mono text-white">{textStyle.textOpacity}%</span>
                </div>
                <input type="range" min={0} max={100} value={textStyle.textOpacity} onChange={(e) => patch('textOpacity', Number(e.target.value))} className="w-full" />
              </div>
            </div>
          </div>

          {/* Color, Stroke, Shadow, Background, Animation */}
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <label className="flex flex-col gap-1 text-[#94A3B8]">
              <span>{isFa ? 'رنگ متن' : 'Color'}</span>
              <input type="color" value={textStyle.color} onChange={(e) => patch('color', e.target.value)} className="h-7 w-full cursor-pointer rounded bg-transparent" />
            </label>
            <label className="flex flex-col gap-1 text-[#94A3B8]">
              <span>{isFa ? 'حاشیه' : 'Stroke'}</span>
              <input type="color" value={textStyle.strokeColor} onChange={(e) => patch('strokeColor', e.target.value)} className="h-7 w-full cursor-pointer rounded bg-transparent" />
            </label>
            <label className="flex flex-col gap-1 text-[#94A3B8]">
              <span>{isFa ? 'پس‌زمینه' : 'Back'}</span>
              <input type="color" value={textStyle.bgColor} onChange={(e) => patch('bgColor', e.target.value)} className="h-7 w-full cursor-pointer rounded bg-transparent" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#94A3B8]">Stroke px</span>
                <span className="font-mono text-white">{textStyle.strokeWidth}</span>
              </div>
              <input type="range" min={0} max={8} step={0.5} value={textStyle.strokeWidth} onChange={(e) => patch('strokeWidth', Number(e.target.value))} className="w-full" />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#94A3B8]">BG Opacity</span>
                <span className="font-mono text-white">{textStyle.bgOpacity}%</span>
              </div>
              <input type="range" min={0} max={100} value={textStyle.bgOpacity} onChange={(e) => patch('bgOpacity', Number(e.target.value))} className="w-full" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
              <input type="checkbox" checked={textStyle.shadowEnabled} onChange={(e) => patch('shadowEnabled', e.target.checked)} className="accent-[#8B5CF6]" />
              <span>{isFa ? 'سایه متن' : 'Shadow'}</span>
            </label>

            <select
              value={textStyle.animation}
              onChange={(e) => patch('animation', e.target.value as TextAnimationType)}
              className="h-8 rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2 text-xs text-white"
            >
              <option value="none">Anim: None</option>
              <option value="fade">Fade In</option>
              <option value="slideUp">Slide Up</option>
              <option value="typewriter">Typewriter</option>
              <option value="pop">Pop Scale</option>
            </select>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => srtInputRef.current?.click()}
              className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#0EA5E9]/15 text-xs font-medium text-[#38BDF8]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>SRT Import</span>
            </button>
            <input ref={srtInputRef} type="file" accept=".srt" className="hidden" onChange={handleImportSrt} />

            <button
              type="button"
              disabled={subtitles.length === 0}
              onClick={handleExportSrt}
              className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#141833] text-xs font-medium text-white disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>SRT Export</span>
            </button>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newSubText}
              onChange={(e) => setNewSubText(e.target.value)}
              placeholder={isFa ? 'متن زیرنویس در زمان فعلی...' : 'Subtitle at playhead...'}
              className="h-8 flex-1 rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2.5 text-xs text-white outline-none focus:border-[#8B5CF6]"
            />
            <button
              type="button"
              onClick={handleAddSub}
              className="h-8 cursor-pointer rounded-lg bg-[#7C3AED] px-3 text-xs font-semibold text-white"
            >
              +
            </button>
          </div>

          <div className="space-y-1.5">
            {subtitles.map((cue) => (
              <div key={cue.id} className="flex items-start justify-between gap-2 rounded-lg border border-[#6366F1]/25 bg-[#070815] p-2">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[10px] text-[#38BDF8]">
                    {formatSrtTime(cue.startMs)} → {formatSrtTime(cue.endMs)}
                  </div>
                  <div className="mt-0.5 text-xs text-white">{cue.text}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSubtitles(subtitles.filter((s) => s.id !== cue.id))}
                  className="cursor-pointer p-1 text-[#64748B] hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
