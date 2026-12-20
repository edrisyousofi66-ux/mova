import { useEffect, useRef } from 'react';

interface WaveformCanvasProps {
  peaks?: number[];
  emptyMessage: string;
  volume?: number;
}

export function WaveformCanvas({ peaks, emptyMessage, volume = 0.85 }: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Subtle center baseline
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    if (!peaks || peaks.length === 0) return;

    const barWidth = width / peaks.length;
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#34D399');
    grad.addColorStop(0.5, '#10B981');
    grad.addColorStop(1, '#059669');
    ctx.fillStyle = grad;

    for (let i = 0; i < peaks.length; i++) {
      const amp = Math.max(0.05, Math.min(1, peaks[i] * Math.max(0.15, volume)));
      const h = amp * (height - 12);
      const y = (height - h) / 2;
      ctx.fillRect(i * barWidth + 0.6, y, Math.max(1.6, barWidth - 1.5), h);
    }
  }, [peaks, volume]);

  const vuLevel = peaks && peaks.length > 0 ? Math.min(100, Math.round(volume * 84)) : 0;

  return (
    <div className="flex h-24 w-full gap-2">
      {/* Vertical Stereo VU Meter */}
      <div className="flex w-5 shrink-0 items-end justify-center gap-0.5 rounded-lg border border-[#6366F1]/25 bg-[#070815] p-1">
        {[vuLevel, Math.max(0, vuLevel - 6)].map((lvl, idx) => (
          <div key={idx} className="relative h-full w-1.5 overflow-hidden rounded-xs bg-[#141833]">
            <div
              style={{ height: `${lvl}%` }}
              className="absolute right-0 bottom-0 left-0 rounded-xs bg-gradient-to-t from-[#10B981] via-[#FACC15] to-[#EF4444] transition-all duration-150"
            />
          </div>
        ))}
      </div>

      {/* Emerald PCM Waveform Display */}
      <div className="relative flex-1 overflow-hidden rounded-lg border border-[#6366F1]/25 bg-[#070815]">
        <canvas ref={canvasRef} className="h-full w-full" />
        {(!peaks || peaks.length === 0) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-3 text-center text-[11px] text-[#64748B]">
            {emptyMessage}
          </div>
        )}
      </div>
    </div>
  );
}
