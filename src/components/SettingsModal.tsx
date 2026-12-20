import { X, RotateCcw } from 'lucide-react';
import { DEFAULT_SETTINGS, LanguageCode, MovaSettings } from '../types/mova';
import { TranslationStrings } from '../i18n/translations';

interface SettingsModalProps {
  t: TranslationStrings;
  settings: MovaSettings;
  onUpdate: (next: MovaSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ t, settings, onUpdate, onClose }: SettingsModalProps) {
  const patch = <K extends keyof MovaSettings>(key: K, value: MovaSettings[K]) => {
    onUpdate({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-[#262C3D] bg-[#13161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#262C3D] px-6 py-4">
          <h2 className="text-base font-semibold text-white">{t.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#1A1E2B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] space-y-5 overflow-y-auto p-6">
          {/* Language & Appearance */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">{t.language}</label>
              <select
                value={settings.language}
                onChange={(e) => patch('language', e.target.value as LanguageCode)}
                className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              >
                <option value="en">English (LTR)</option>
                <option value="fa">فارسی (RTL)</option>
                <option value="prs">دری (RTL)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">{t.theme}</label>
              <select
                value={settings.theme}
                onChange={(e) => patch('theme', e.target.value as 'obsidian' | 'carbon')}
                className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              >
                <option value="obsidian">Obsidian Studio (Default)</option>
                <option value="carbon">Midnight Carbon</option>
              </select>
            </div>
          </div>

          {/* UI Scale & Preview Quality */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">{t.uiScale}</span>
                <span className="font-mono text-white">{Math.round(settings.uiScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.9}
                max={1.2}
                step={0.05}
                value={settings.uiScale}
                onChange={(e) => patch('uiScale', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">{t.previewQuality}</label>
              <select
                value={settings.previewQuality}
                onChange={(e) =>
                  patch('previewQuality', e.target.value as 'full' | 'half' | 'quarter')
                }
                className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 text-xs text-white outline-none focus:border-[#8B5CF6]"
              >
                <option value="full">Full (1/1 Native)</option>
                <option value="half">Half (1/2 Balanced)</option>
                <option value="quarter">Quarter (1/4 Fast)</option>
              </select>
            </div>
          </div>

          {/* Memory & Performance */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[#262C3D] pt-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">{t.memoryLimit}</span>
                <span className="font-mono text-white">{settings.memoryLimitMb} MB</span>
              </div>
              <input
                type="range"
                min={1024}
                max={16384}
                step={512}
                value={settings.memoryLimitMb}
                onChange={(e) => patch('memoryLimitMb', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">{t.workerThreads}</span>
                <span className="font-mono text-white">{settings.workerThreads}</span>
              </div>
              <input
                type="range"
                min={2}
                max={24}
                step={1}
                value={settings.workerThreads}
                onChange={(e) => patch('workerThreads', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          {/* Hardware Acceleration & Auto-Save */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3.5 py-2.5 text-xs text-[#E2E8F0]">
              <input
                type="checkbox"
                checked={settings.hardwareAcceleration}
                onChange={(e) => patch('hardwareAcceleration', e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
              <span>{t.hwAccel}</span>
            </label>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">{t.autoSave}</span>
                <span className="font-mono text-white">{settings.autoSaveIntervalSec}s</span>
              </div>
              <input
                type="range"
                min={30}
                max={600}
                step={30}
                value={settings.autoSaveIntervalSec}
                onChange={(e) => patch('autoSaveIntervalSec', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          {/* Default Project Path */}
          <div className="space-y-1.5 border-t border-[#262C3D] pt-4">
            <label className="block text-xs font-medium text-[#94A3B8]">{t.saveLocation}</label>
            <input
              type="text"
              dir="ltr"
              value={settings.defaultProjectPath}
              onChange={(e) => patch('defaultProjectPath', e.target.value)}
              className="h-10 w-full rounded-lg border border-[#262C3D] bg-[#0B0D12] px-3 font-mono text-xs text-[#CBD5E1] outline-none focus:border-[#8B5CF6]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#262C3D] px-6 py-4">
          <button
            type="button"
            onClick={() => onUpdate(DEFAULT_SETTINGS)}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#262C3D] bg-[#1A1E2B] px-3.5 text-xs font-medium text-[#CBD5E1] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.reset}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 cursor-pointer rounded-lg bg-[#8B5CF6] px-5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
