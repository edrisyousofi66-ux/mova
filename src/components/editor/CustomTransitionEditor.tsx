import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Plus, Trash2, Save, X, Sparkles } from 'lucide-react';
import { BezierNode, CustomTransitionDefinition, EasingCurve } from '../../types/mova';
import { evaluateBezierPath, evaluateEasing } from '../../utils/transitionEngine';

interface CustomTransitionEditorProps {
  language: 'en' | 'fa' | 'prs';
  savedTransitions: CustomTransitionDefinition[];
  onSave: (def: CustomTransitionDefinition) => void;
  onDeleteSaved: (id: string) => void;
  onApplyToClip: (def: CustomTransitionDefinition) => void;
  onClose: () => void;
}

const DEFAULT_NODES: BezierNode[] = [
  { id: 'start', x: 0.1, y: 0.65, cx1: 0, cy1: 0, cx2: 0.22, cy2: -0.35 },
  { id: 'mid_1', x: 0.5, y: 0.35, cx1: -0.15, cy1: 0, cx2: 0.15, cy2: 0 },
  { id: 'end', x: 0.9, y: 0.5, cx1: -0.2, cy1: 0.28, cx2: 0, cy2: 0 },
];

export function CustomTransitionEditor({
  language,
  savedTransitions,
  onSave,
  onDeleteSaved,
  onApplyToClip,
  onClose,
}: CustomTransitionEditorProps) {
  const isFa = language !== 'en';
  const [name, setName] = useState(isFa ? 'ترانزیشن منحنی اختصاصی' : 'Custom Bezier Sweep');
  const [pathMode, setPathMode] = useState<'straight' | 'curved' | 'bezier'>('bezier');
  const [durationMs, setDurationMs] = useState(1100);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [angleDeg, setAngleDeg] = useState(12);
  const [intensity, setIntensity] = useState(100);
  const [easing, setEasing] = useState<EasingCurve>('easeInOut');
  const [points, setPoints] = useState<BezierNode[]>(DEFAULT_NODES);
  const [selectedIdx, setSelectedIdx] = useState<number>(1);
  const [dragTarget, setDragTarget] = useState<{ idx: number; kind: 'node' | 'c1' | 'c2' } | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [previewT, setPreviewT] = useState(0);

  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!previewPlaying) return;
    let raf = 0;
    let start = performance.now();
    const loop = (now: number) => {
      const elapsed = (now - start) % Math.max(300, durationMs);
      setPreviewT(elapsed / Math.max(300, durationMs));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [previewPlaying, durationMs]);

  const toNormalized = (e: React.MouseEvent): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleSvgMouseMove = (e: React.MouseEvent) => {
    if (!dragTarget) return;
    const pos = toNormalized(e);
    if (!pos) return;
    setPoints((prev) =>
      prev.map((pt, idx) => {
        if (idx !== dragTarget.idx) return pt;
        if (dragTarget.kind === 'node') {
          return { ...pt, x: pos.x, y: pos.y };
        }
        if (dragTarget.kind === 'c1') {
          return { ...pt, cx1: pos.x - pt.x, cy1: pos.y - pt.y };
        }
        return { ...pt, cx2: pos.x - pt.x, cy2: pos.y - pt.y };
      })
    );
  };

  const handleAddMidPoint = () => {
    const insertAt = Math.max(1, points.length - 1);
    const prev = points[insertAt - 1];
    const next = points[insertAt];
    const newNode: BezierNode = {
      id: `pt_${Date.now()}`,
      x: (prev.x + next.x) / 2,
      y: Math.max(0.15, Math.min(0.85, (prev.y + next.y) / 2 - 0.12)),
      cx1: -0.1,
      cy1: 0,
      cx2: 0.1,
      cy2: 0,
    };
    const copy = [...points];
    copy.splice(insertAt, 0, newNode);
    setPoints(copy);
    setSelectedIdx(insertAt);
  };

  const handleDeleteSelected = () => {
    if (points.length <= 2) return;
    if (selectedIdx === 0 || selectedIdx === points.length - 1) return;
    setPoints((prev) => prev.filter((_, idx) => idx !== selectedIdx));
    setSelectedIdx(0);
  };

  const buildSvgPath = () => {
    if (points.length < 2) return '';
    const W = 520;
    const H = 260;
    let d = `M ${points[0].x * W} ${points[0].y * H}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      if (pathMode === 'straight') {
        d += ` L ${p1.x * W} ${p1.y * H}`;
      } else {
        const c1x = pathMode === 'bezier' ? (p0.x + p0.cx2) * W : (p0.x + (p1.x - p0.x) * 0.35) * W;
        const c1y = pathMode === 'bezier' ? (p0.y + p0.cy2) * H : p0.y * H;
        const c2x = pathMode === 'bezier' ? (p1.x + p1.cx1) * W : (p1.x - (p1.x - p0.x) * 0.35) * W;
        const c2y = pathMode === 'bezier' ? (p1.y + p1.cy1) * H : p1.y * H;
        d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p1.x * W} ${p1.y * H}`;
      }
    }
    return d;
  };

  const easedT = evaluateEasing(previewT, easing);
  const livePos = evaluateBezierPath(points, Math.min(1, easedT * speedMultiplier), pathMode);

  const buildCurrentDef = (): CustomTransitionDefinition => ({
    id: `custom_${Date.now()}`,
    name: name.trim() || 'Custom Transition',
    pathMode,
    durationMs,
    speedMultiplier,
    angleDeg,
    intensity,
    easing,
    points,
  });

  const handleSave = () => {
    const def = buildCurrentDef();
    onSave(def);
  };

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#6366F1]/40 bg-[#0D1024] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#6366F1]/25 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold text-white">
              {isFa ? 'ویرایشگر ترانزیشن اختصاصی (Custom Transition Editor)' : 'Custom Transition Editor (Bezier & Keyframes)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#141833] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Interactive Vector Path Canvas + Live Motion Preview */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-[#6366F1]/25 bg-[#070815] p-1">
                {(['straight', 'curved', 'bezier'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPathMode(m)}
                    className={`h-7 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors ${
                      pathMode === m ? 'bg-[#7C3AED] text-white' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {m === 'straight' ? (isFa ? 'مسیر مستقیم' : 'Straight') : m === 'curved' ? (isFa ? 'مسیر منحنی' : 'Curved') : 'Bezier Curve'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddMidPoint}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#0EA5E9]/12 px-2.5 text-xs font-medium text-[#38BDF8] hover:bg-[#0EA5E9]/22"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isFa ? 'افزودن نقطه میانی' : 'Add Midpoint'}</span>
                </button>
                <button
                  type="button"
                  disabled={points.length <= 2 || selectedIdx === 0 || selectedIdx === points.length - 1}
                  onClick={handleDeleteSelected}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-2.5 text-xs font-medium text-[#F87171] disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isFa ? 'حذف نقطه' : 'Delete Point'}</span>
                </button>
              </div>
            </div>

            {/* Interactive SVG Path Editor */}
            <div
              dir="ltr"
              className="relative overflow-hidden rounded-xl border border-[#6366F1]/30 bg-[#070815]"
            >
              <svg
                ref={svgRef}
                viewBox="0 0 520 260"
                onMouseMove={handleSvgMouseMove}
                onMouseUp={() => setDragTarget(null)}
                onMouseLeave={() => setDragTarget(null)}
                onDoubleClick={(e) => {
                  const pos = toNormalized(e);
                  if (!pos) return;
                  const insertAt = Math.max(1, points.length - 1);
                  const copy = [...points];
                  copy.splice(insertAt, 0, {
                    id: `pt_${Date.now()}`,
                    x: pos.x,
                    y: pos.y,
                    cx1: -0.1,
                    cy1: 0,
                    cx2: 0.1,
                    cy2: 0,
                  });
                  setPoints(copy);
                  setSelectedIdx(insertAt);
                }}
                className="h-[250px] w-full select-none"
              >
                {/* Grid */}
                {[0.25, 0.5, 0.75].map((g) => (
                  <g key={g}>
                    <line x1={g * 520} y1={0} x2={g * 520} y2={260} stroke="#1E2448" strokeDasharray="3 4" />
                    <line x1={0} y1={g * 260} x2={520} y2={g * 260} stroke="#1E2448" strokeDasharray="3 4" />
                  </g>
                ))}

                {/* Path Curve */}
                <path d={buildSvgPath()} fill="none" stroke="#38BDF8" strokeWidth="3" />

                {/* Bezier Tangent Handles */}
                {pathMode === 'bezier' &&
                  points.map((pt, idx) => (
                    <g key={`h_${pt.id}`}>
                      {idx > 0 && (
                        <>
                          <line
                            x1={pt.x * 520}
                            y1={pt.y * 260}
                            x2={(pt.x + pt.cx1) * 520}
                            y2={(pt.y + pt.cy1) * 260}
                            stroke="#A855F7"
                            strokeOpacity="0.7"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx={(pt.x + pt.cx1) * 520}
                            cy={(pt.y + pt.cy1) * 260}
                            r="5"
                            fill="#E879F9"
                            className="cursor-grab"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedIdx(idx);
                              setDragTarget({ idx, kind: 'c1' });
                            }}
                          />
                        </>
                      )}
                      {idx < points.length - 1 && (
                        <>
                          <line
                            x1={pt.x * 520}
                            y1={pt.y * 260}
                            x2={(pt.x + pt.cx2) * 520}
                            y2={(pt.y + pt.cy2) * 260}
                            stroke="#A855F7"
                            strokeOpacity="0.7"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx={(pt.x + pt.cx2) * 520}
                            cy={(pt.y + pt.cy2) * 260}
                            r="5"
                            fill="#E879F9"
                            className="cursor-grab"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedIdx(idx);
                              setDragTarget({ idx, kind: 'c2' });
                            }}
                          />
                        </>
                      )}
                    </g>
                  ))}

                {/* Anchor Points */}
                {points.map((pt, idx) => (
                  <g key={pt.id}>
                    <circle
                      cx={pt.x * 520}
                      cy={pt.y * 260}
                      r={selectedIdx === idx ? 9 : 7}
                      fill={idx === 0 ? '#10B981' : idx === points.length - 1 ? '#F43F5E' : '#8B5CF6'}
                      stroke="#FFFFFF"
                      strokeWidth={selectedIdx === idx ? 2.5 : 1.5}
                      className="cursor-grab"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setSelectedIdx(idx);
                        setDragTarget({ idx, kind: 'node' });
                      }}
                    />
                  </g>
                ))}

                {/* Live Animated Preview Dot */}
                <circle
                  cx={livePos.x * 520}
                  cy={livePos.y * 260}
                  r="6"
                  fill="#FACC15"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </svg>
              <div className="border-t border-[#6366F1]/20 bg-[#0D1024] px-3 py-1.5 text-[11px] text-[#94A3B8]">
                {isFa
                  ? 'نقاط سبز (شروع)، بنفش (میانی)، قرمز (پایان) و دستگیره‌های صورتی Bezier را با ماوس بکشید. دبل‌کلیک = افزودن نقطه.'
                  : 'Drag green (Start), purple (Mid), red (End), and pink Bezier handles with mouse. Double-click canvas to add a point.'}
              </div>
            </div>

            {/* Live Clip Motion Preview Box */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#CBD5E1]">
                  {isFa ? 'پیش‌نمایش زنده حرکت کلیپ' : 'Live Clip Motion Preview'}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewPlaying((p) => !p)}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#141833] px-2.5 text-[11px] text-white"
                >
                  {previewPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{previewPlaying ? (isFa ? 'توقف' : 'Pause') : (isFa ? 'پخش' : 'Play')}</span>
                </button>
              </div>
              <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-xl border border-[#6366F1]/25 bg-[#04050B]">
                <div
                  style={{ opacity: 1 - easedT }}
                  className="absolute inset-4 flex items-center justify-center rounded-lg bg-gradient-to-br from-[#312E81] to-[#1E1B4B] text-xs font-semibold text-white/80"
                >
                  CLIP A
                </div>
                <div
                  style={{
                    transform: `translate(${(livePos.x - points[points.length - 1].x) * 140}px, ${(livePos.y - points[points.length - 1].y) * 90}px) rotate(${angleDeg * (1 - easedT) * (intensity / 100)}deg) scale(${0.86 + 0.14 * easedT})`,
                    opacity: Math.min(1, easedT * 1.4),
                  }}
                  className="absolute inset-4 flex items-center justify-center rounded-lg border border-[#38BDF8]/60 bg-gradient-to-br from-[#7C3AED]/85 to-[#0EA5E9]/85 text-xs font-bold text-white shadow-xl"
                >
                  CLIP B
                </div>
              </div>
            </div>
          </div>

          {/* Right: Parameters & Saved Custom Transitions */}
          <div className="flex flex-col gap-3.5 lg:col-span-5">
            <div className="space-y-1">
              <label className="text-xs text-[#94A3B8]">{isFa ? 'نام ترانزیشن' : 'Transition Name'}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#94A3B8]">{isFa ? 'مدت‌زمان' : 'Duration'}</span>
                  <span className="font-mono text-white">{(durationMs / 1000).toFixed(2)}s</span>
                </div>
                <input type="range" min={200} max={4000} step={50} value={durationMs} onChange={(e) => setDurationMs(Number(e.target.value))} className="w-full" />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#94A3B8]">{isFa ? 'سرعت حرکت' : 'Speed'}</span>
                  <span className="font-mono text-white">{speedMultiplier.toFixed(2)}x</span>
                </div>
                <input type="range" min={0.4} max={2.5} step={0.05} value={speedMultiplier} onChange={(e) => setSpeedMultiplier(Number(e.target.value))} className="w-full" />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#94A3B8]">{isFa ? 'زاویه و جهت' : 'Angle'}</span>
                  <span className="font-mono text-white">{angleDeg}°</span>
                </div>
                <input type="range" min={-90} max={90} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} className="w-full" />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#94A3B8]">{isFa ? 'شدت' : 'Intensity'}</span>
                  <span className="font-mono text-white">{intensity}%</span>
                </div>
                <input type="range" min={10} max={100} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#94A3B8]">{isFa ? 'منحنی سرعت (Easing)' : 'Speed Curve'}</label>
              <select
                value={easing}
                onChange={(e) => setEasing(e.target.value as EasingCurve)}
                className="h-9 w-full rounded-lg border border-[#6366F1]/25 bg-[#070815] px-2.5 text-xs text-white"
              >
                <option value="linear">Linear</option>
                <option value="easeIn">Ease In</option>
                <option value="easeOut">Ease Out</option>
                <option value="easeInOut">Ease In-Out</option>
                <option value="cubicBezier">Cubic Bezier Smooth</option>
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="mova-gradient-btn flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{isFa ? 'ذخیره ترانزیشن شخصی' : 'Save Transition'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const def = buildCurrentDef();
                  onApplyToClip(def);
                  onClose();
                }}
                className="h-9 cursor-pointer rounded-lg border border-[#38BDF8]/45 bg-[#0EA5E9]/15 px-3 text-xs font-semibold text-[#38BDF8] hover:bg-[#0EA5E9]/25"
              >
                {isFa ? 'اعمال روی کلیپ' : 'Apply Now'}
              </button>
            </div>

            {/* Saved Custom Transitions Library */}
            <div className="flex-1 space-y-2 border-t border-[#6366F1]/20 pt-3">
              <div className="text-xs font-semibold text-[#CBD5E1]">
                {isFa ? `ترانزیشن‌های ذخیره‌شده (${savedTransitions.length})` : `Saved Custom Transitions (${savedTransitions.length})`}
              </div>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {savedTransitions.length === 0 ? (
                  <p className="text-[11px] text-[#64748B]">
                    {isFa ? 'هنوز ترانزیشن شخصی ذخیره نشده است.' : 'No saved custom transitions yet.'}
                  </p>
                ) : (
                  savedTransitions.map((ct) => (
                    <div
                      key={ct.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#6366F1]/25 bg-[#070815] px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setName(ct.name);
                          setPathMode(ct.pathMode);
                          setDurationMs(ct.durationMs);
                          setSpeedMultiplier(ct.speedMultiplier);
                          setAngleDeg(ct.angleDeg);
                          setIntensity(ct.intensity);
                          setEasing(ct.easing);
                          setPoints(ct.points);
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-start"
                      >
                        <div className="truncate text-xs font-medium text-white">{ct.name}</div>
                        <div className="font-mono text-[10px] text-[#64748B]">
                          {ct.pathMode} · {(ct.durationMs / 1000).toFixed(1)}s · {ct.points.length} pts
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyToClip(ct);
                          onClose();
                        }}
                        className="h-7 cursor-pointer rounded bg-[#7C3AED] px-2 text-[10px] font-semibold text-white"
                      >
                        {isFa ? 'استفاده' : 'Use'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSaved(ct.id)}
                        className="cursor-pointer p-1 text-[#64748B] hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
