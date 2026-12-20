import React, { useState } from 'react';
import { X } from 'lucide-react';
import { TranslationStrings } from '../i18n/translations';

interface NewProjectModalProps {
  t: TranslationStrings;
  defaultPath: string;
  onClose: () => void;
  onCreate: (params: {
    name: string;
    savePath: string;
    width: number;
    height: number;
    frameRate: number;
  }) => void;
}

const RESOLUTIONS = [
  { label: '1920 x 1080 (Full HD)', width: 1920, height: 1080 },
  { label: '3840 x 2160 (4K UHD)', width: 3840, height: 2160 },
  { label: '1280 x 720 (HD)', width: 1280, height: 720 },
  { label: '1080 x 1920 (Vertical 9:16)', width: 1080, height: 1920 },
];

const FRAME_RATES = [
  { label: '24 fps (Cinema)', value: 24 },
  { label: '30 fps (Standard)', value: 30 },
  { label: '60 fps (High Motion)', value: 60 },
];

export function NewProjectModal({ t, defaultPath, onClose, onCreate }: NewProjectModalProps) {
  const [name, setName] = useState('MOVA Sequence 01');
  const [savePath, setSavePath] = useState(defaultPath);
  const [resIdx, setResIdx] = useState(0);
  const [fps, setFps] = useState(30);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = RESOLUTIONS[resIdx] ?? RESOLUTIONS[0];
    onCreate({
      name: name.trim() || 'Untitled MOVA Project',
      savePath: savePath.trim() || defaultPath,
      width: res.width,
      height: res.height,
      frameRate: fps,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#262C3D] bg-[#13161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#262C3D] px-6 py-4">
          <h2 className="text-base font-semibold text-white">{t.newProject}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#1A1E2B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">{t.projectName}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 text-sm text-white outline-none focus:border-[#8B5CF6]"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">{t.saveLocation}</label>
            <input
              type="text"
              value={savePath}
              onChange={(e) => setSavePath(e.target.value)}
              dir="ltr"
              className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 font-mono text-xs text-[#CBD5E1] outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">{t.resolution}</label>
              <select
                value={resIdx}
                onChange={(e) => setResIdx(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              >
                {RESOLUTIONS.map((r, i) => (
                  <option key={r.label} value={i}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">{t.frameRate}</label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              >
                {FRAME_RATES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#262C3D]">
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-lg border border-[#262C3D] bg-[#1A1E2B] px-4 text-xs font-medium text-[#CBD5E1] hover:text-white"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="h-9 cursor-pointer rounded-lg bg-[#8B5CF6] px-5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
            >
              {t.createProject}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
