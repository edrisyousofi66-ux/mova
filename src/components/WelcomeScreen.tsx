import React, { useRef, useState } from 'react';
import {
  FolderOpen,
  Plus,
  Settings,
  BookOpen,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Film,
  X,
} from 'lucide-react';
import { LanguageCode, MovaProject } from '../types/mova';
import { TranslationStrings } from '../i18n/translations';
import { MovaLogo } from './MovaLogo';

interface WelcomeScreenProps {
  t: TranslationStrings;
  language: LanguageCode;
  isRtl: boolean;
  recentProjects: MovaProject[];
  recoveryDraft?: MovaProject | null;
  importError?: string | null;
  onClearImportError?: () => void;
  onRecoverDraft?: () => void;
  onDiscardRecoveryDraft?: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onNewProject: () => void;
  onOpenProject: (project: MovaProject) => void;
  onImportProjectFile: (file: File) => void;
  onDeleteRecentProject: (projectId: string) => void;
  onOpenSettings: () => void;
}

const GUIDE_ITEMS = [
  {
    step: '01',
    titleEn: 'Project & SQLite Architecture',
    titleFa: 'ساختار پروژه و پایگاه‌داده SQLite',
    descEn: 'Create 4K/HD/Vertical sequences stored locally in SQLite with automatic saving and zero cloud lock-in.',
    descFa: 'پروژه‌ها را با رزولوشن 4K تا عمودی ایجاد کنید؛ تمام اطلاعات به‌صورت محلی در SQLite و کاملاً آفلاین ذخیره می‌شوند.',
  },
  {
    step: '02',
    titleEn: 'Media Library & Live Preview',
    titleFa: 'کتابخانه رسانه و مانیتور پیش‌نمایش',
    descEn: 'Import video, image, and audio files, inspect automatic thumbnails, and play with frame-accurate timecodes.',
    descFa: 'فایل‌های ویدیو، تصویر و صوت را وارد کنید، تصویر بندانگشتی آن‌ها را ببینید و با تایم‌کد دقیق پیش‌نمایش بگیرید.',
  },
  {
    step: '03',
    titleEn: 'Multi-Track Timeline & Inspector',
    titleFa: 'تایم‌لاین چندلایه، افکت و صدا',
    descEn: 'Layer Video, Audio, and Text tracks, apply live Effects & Color adjustments, inspect waveforms, and use Undo/Redo.',
    descFa: 'لایه‌های ویدیو، صدا و متن را بچینید، افکت‌ها و تنظیمات رنگ را اعمال کنید و موج صدای واقعی را ببینید.',
  },
];

export function WelcomeScreen({
  t,
  language,
  isRtl,
  recentProjects,
  recoveryDraft,
  importError,
  onClearImportError,
  onRecoverDraft,
  onDiscardRecoveryDraft,
  onChangeLanguage,
  onNewProject,
  onOpenProject,
  onImportProjectFile,
  onDeleteRecentProject,
  onOpenSettings,
}: WelcomeScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedGuideIdx, setSelectedGuideIdx] = useState<number | null>(null);
  const ChevronIcon = isRtl ? ChevronLeft : ChevronRight;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportProjectFile(file);
      e.target.value = '';
    }
  };

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#070815] text-[#F8FAFC]">
      {/* Subtle atmospheric midnight purple-blue backdrop matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 22% 28%, rgba(124, 58, 237, 0.22) 0%, transparent 45%), radial-gradient(circle at 78% 72%, rgba(14, 165, 233, 0.16) 0%, transparent 46%)',
        }}
      />

      {/* Primary Brand & Action Sidebar */}
      <aside className="relative z-10 flex w-[360px] shrink-0 flex-col justify-between border-e border-[#6366F1]/25 bg-[#0D1024]/92 p-7 backdrop-blur-md">
        <div className="space-y-6">
          {/* Glowing MOVA Brand Header */}
          <div className="flex items-center gap-4">
            <MovaLogo size={56} />
            <div className="min-w-0">
              <h1 className="text-3xl font-bold tracking-tight text-white">MOVA</h1>
              <p className="truncate text-xs font-medium text-[#38BDF8]">
                Professional Video Studio
              </p>
              <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                {language === 'en' ? 'Endless creativity begins here...' : 'آغاز خلاقیت بی‌نهایت...'}
              </p>
            </div>
          </div>

          {/* Core Action Buttons matching reference */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onNewProject}
              className="mova-gradient-btn flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-4 text-sm font-semibold text-white transition-all whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{t.newProject}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#6366F1]/30 bg-[#141833]/90 px-4 text-sm font-medium text-[#F1F5F9] transition-colors hover:border-[#38BDF8] hover:bg-[#1C2247] whitespace-nowrap"
            >
              <FolderOpen className="h-4 w-4 shrink-0 text-[#38BDF8]" />
              <span>{t.openProject}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.movaproj"
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={() => setSelectedGuideIdx(selectedGuideIdx === null ? 0 : null)}
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#6366F1]/20 bg-[#141833]/55 px-4 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#8B5CF6]/60 hover:bg-[#1C2247] hover:text-white whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-[#A855F7]" />
              <span>{t.tutorials}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#6366F1]/20 bg-[#141833]/55 px-4 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#8B5CF6]/60 hover:bg-[#1C2247] hover:text-white whitespace-nowrap"
            >
              <Settings className="h-4 w-4 shrink-0 text-[#94A3B8]" />
              <span>{t.settings}</span>
            </button>
          </div>

          {/* Language Switcher (FA / PRS / EN) */}
          <div className="space-y-2 border-t border-[#6366F1]/20 pt-5">
            <div className="text-xs text-[#64748B]">{t.language}</div>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#6366F1]/25 bg-[#070815] p-1">
              {(
                [
                  { code: 'fa', label: 'فارسی' },
                  { code: 'prs', label: 'دری' },
                  { code: 'en', label: 'English' },
                ] as { code: LanguageCode; label: string }[]
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeLanguage(item.code)}
                  className={`h-8 cursor-pointer rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    language === item.code
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Version & Creator Credit */}
        <div className="flex items-center justify-between border-t border-[#6366F1]/20 pt-4 text-xs">
          <span className="font-mono text-[#64748B]">Version 1.0.0</span>
          <span className="font-semibold text-[#38BDF8]">EDRIS YOUSOFI</span>
        </div>
      </aside>

      {/* Main Welcome Workspace: Recent Projects & Studio Guide */}
      <main className="relative z-10 flex flex-1 flex-col overflow-y-auto p-9">
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-7">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#6366F1]/20 pb-4">
            <div>
              <h2 className="text-xl font-semibold text-white">{t.recentProjects}</h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">{t.freeForeverNote}</p>
            </div>
            <span className="font-mono text-xs text-[#64748B]">{t.versionLabel}</span>
          </div>

          {/* Autosave Recovery & Import Error Banners */}
          {importError && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/12 px-4 py-3 text-xs text-[#FCA5A5]">
              <span>{importError}</span>
              <button
                type="button"
                onClick={onClearImportError}
                className="cursor-pointer rounded p-1 text-[#FCA5A5] hover:bg-[#EF4444]/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {recoveryDraft && onRecoverDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-4 py-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-[#FDE68A]">
                  {language === 'en'
                    ? `Unsaved session recovered: "${recoveryDraft.name}"`
                    : `نسخه بازیابی خودکار پیدا شد: «${recoveryDraft.name}»`}
                </div>
                <div className="font-mono text-[11px] text-[#FCD34D]/80">
                  {recoveryDraft.clips.length} {language === 'en' ? 'clips' : 'کلیپ'} ·{' '}
                  {new Date(recoveryDraft.updatedAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDiscardRecoveryDraft}
                  className="h-8 cursor-pointer rounded-lg border border-[#F59E0B]/30 px-3 text-[11px] text-[#FDE68A] hover:bg-[#F59E0B]/15"
                >
                  {language === 'en' ? 'Discard' : 'صرف‌نظر'}
                </button>
                <button
                  type="button"
                  onClick={onRecoverDraft}
                  className="h-8 cursor-pointer rounded-lg bg-[#F59E0B] px-3 text-[11px] font-bold text-[#070815] hover:bg-[#FBBF24]"
                >
                  {language === 'en' ? 'Recover Project' : 'بازیابی پروژه'}
                </button>
              </div>
            </div>
          )}

          {/* Recent Projects Area */}
          <div className="flex-1 min-h-[250px]">
            {recentProjects.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-[#6366F1]/25 bg-[#0D1024]/70 p-8 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#8B5CF6]/40 bg-[#141833]">
                  <Film className="h-7 w-7 text-[#38BDF8]" />
                </div>
                <p className="max-w-md text-sm text-[#CBD5E1]">{t.noRecentProjects}</p>
                <button
                  type="button"
                  onClick={onNewProject}
                  className="mova-gradient-btn mt-5 flex h-10 cursor-pointer items-center gap-2 rounded-xl px-5 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.newProject}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentProjects.map((project) => (
                  <div
                    key={project.id}
                    className="group flex items-center justify-between gap-4 rounded-xl border border-[#6366F1]/25 bg-[#0D1024]/85 px-5 py-3.5 transition-colors hover:border-[#38BDF8]/70 hover:bg-[#141833]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-4 text-start"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white group-hover:text-[#38BDF8] transition-colors">
                          {project.name}
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-[#64748B]">
                          {project.savePath}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-4 font-mono text-xs text-[#94A3B8]">
                        <span>
                          {project.width}x{project.height} · {project.frameRate} fps
                        </span>
                        <span className="text-[#64748B]">
                          {new Date(project.updatedAt).toLocaleDateString()}
                        </span>
                        <ChevronIcon className="h-4 w-4 text-[#64748B] group-hover:text-white" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteRecentProject(project.id)}
                      aria-label="Remove recent project"
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#EF4444]/15 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Guide Cards */}
          <section className="space-y-3 border-t border-[#6366F1]/20 pt-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-[#38BDF8]" />
              <span>{t.tutorials}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {GUIDE_ITEMS.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setSelectedGuideIdx(selectedGuideIdx === idx ? null : idx)}
                  className={`cursor-pointer rounded-xl border p-4 text-start transition-colors ${
                    selectedGuideIdx === idx
                      ? 'border-[#38BDF8] bg-[#141833]'
                      : 'border-[#6366F1]/25 bg-[#0D1024]/80 hover:border-[#8B5CF6]/70'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#38BDF8]">
                    {item.step}. {language === 'en' ? item.titleEn : item.titleFa}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                    {language === 'en' ? item.descEn : item.descFa}
                  </p>
                </button>
              ))}
            </div>

            {selectedGuideIdx !== null && (
              <div className="flex items-start justify-between gap-4 rounded-xl border border-[#38BDF8]/40 bg-[#141833] p-4 text-xs text-[#CBD5E1]">
                <div className="space-y-1 leading-relaxed">
                  <div className="font-semibold text-white">
                    {GUIDE_ITEMS[selectedGuideIdx].step}.{' '}
                    {language === 'en'
                      ? GUIDE_ITEMS[selectedGuideIdx].titleEn
                      : GUIDE_ITEMS[selectedGuideIdx].titleFa}
                  </div>
                  <p className="text-[#94A3B8]">
                    {language === 'en'
                      ? 'Click "New Project" to launch the MOVA editing studio immediately with multi-track timeline, 11 real transitions, Bezier custom transition editor, color grading, subtitles, and offline-ready FFmpeg export commands.'
                      : 'برای ورود به محیط حرفه‌ای تدوین MOVA روی «پروژه جدید» کلیک کنید و از خط زمان چندلایه، ۱۱ ترانزیشن واقعی، ویرایشگر مسیر Bezier، اصلاح رنگ، زیرنویس و خروجی استاندارد استفاده کنید.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGuideIdx(null)}
                  className="cursor-pointer p-1 text-[#64748B] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
