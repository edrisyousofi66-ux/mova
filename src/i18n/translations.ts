import { LanguageCode } from '../types/mova';

export interface TranslationStrings {
  appSubtitle: string;
  welcomeTagline: string;
  newProject: string;
  openProject: string;
  recentProjects: string;
  noRecentProjects: string;
  tutorials: string;
  settings: string;
  downloadDesktopZip: string;
  browseCppSource: string;
  versionLabel: string;
  createdBy: string;
  freeForeverNote: string;
  menuFile: string;
  menuEdit: string;
  menuView: string;
  menuPlayback: string;
  menuExport: string;
  save: string;
  saved: string;
  undo: string;
  redo: string;
  mediaLibrary: string;
  effects: string;
  audio: string;
  text: string;
  inspector: string;
  timeline: string;
  importMedia: string;
  searchPlaceholder: string;
  all: string;
  video: string;
  image: string;
  transitions: string;
  filters: string;
  color: string;
  blur: string;
  positionX: string;
  positionY: string;
  scale: string;
  rotation: string;
  opacity: string;
  reset: string;
  deleteClip: string;
  addTextLayer: string;
  textContent: string;
  fontFamily: string;
  fontSize: string;
  textColor: string;
  masterVolume: string;
  audioGain: string;
  stereoPan: string;
  waveformEmpty: string;
  createProject: string;
  cancel: string;
  done: string;
  projectName: string;
  saveLocation: string;
  resolution: string;
  frameRate: string;
  language: string;
  theme: string;
  uiScale: string;
  previewQuality: string;
  memoryLimit: string;
  performance: string;
  hwAccel: string;
  workerThreads: string;
  autoSave: string;
  noClipSelected: string;
  importEmptyHint: string;
  previewEmptyHint: string;
  timelinePhaseNote: string;
  exportPhaseNote: string;
  welcomeHome: string;
  addToTimeline: string;
  exportProjectJson: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: {
    appSubtitle: 'Professional Desktop Video Editor',
    welcomeTagline: 'Native C++17 & Qt 6 Windows workstation. 100% free, offline-ready, zero watermarks.',
    newProject: 'New Project',
    openProject: 'Open Project',
    recentProjects: 'Recent Projects',
    noRecentProjects: 'No recent projects yet. Create a new sequence or open a .movaproj file to begin.',
    tutorials: 'Tutorials & Quick Guide',
    settings: 'Settings',
    downloadDesktopZip: 'Download C++/Qt6 ZIP',
    browseCppSource: 'C++/Qt6 Source Code',
    versionLabel: 'Version 1.0.0 · Phase 1',
    createdBy: 'Created by EDRIS YOUSOFI',
    freeForeverNote: 'Windows 10/11 64-bit · Free Forever · No Subscriptions · Offline Ready',
    menuFile: 'File',
    menuEdit: 'Edit',
    menuView: 'View',
    menuPlayback: 'Playback',
    menuExport: 'Export',
    save: 'Save',
    saved: 'Saved',
    undo: 'Undo',
    redo: 'Redo',
    mediaLibrary: 'Media',
    effects: 'Effects',
    audio: 'Audio',
    text: 'Text',
    inspector: 'Inspector',
    timeline: 'Timeline',
    importMedia: 'Import Media',
    searchPlaceholder: 'Search...',
    all: 'All',
    video: 'Video',
    image: 'Image',
    transitions: 'Transitions',
    filters: 'Filters',
    color: 'Color',
    blur: 'Blur',
    positionX: 'Position X',
    positionY: 'Position Y',
    scale: 'Scale',
    rotation: 'Rotation',
    opacity: 'Opacity',
    reset: 'Reset',
    deleteClip: 'Remove Clip',
    addTextLayer: 'Add Text to Timeline',
    textContent: 'Text Content',
    fontFamily: 'Font Family',
    fontSize: 'Font Size',
    textColor: 'Text Color',
    masterVolume: 'Master Volume',
    audioGain: 'Gain (dB)',
    stereoPan: 'Stereo Pan',
    waveformEmpty: 'Import or select an audio/video clip to inspect its real audio waveform.',
    createProject: 'Create Project',
    cancel: 'Cancel',
    done: 'Done',
    projectName: 'Project Name',
    saveLocation: 'Save Location',
    resolution: 'Resolution',
    frameRate: 'Frame Rate',
    language: 'Language',
    theme: 'Theme',
    uiScale: 'Interface Scale',
    previewQuality: 'Preview Quality',
    memoryLimit: 'RAM Cache Limit',
    performance: 'Performance',
    hwAccel: 'Hardware GPU Acceleration',
    workerThreads: 'Worker Threads',
    autoSave: 'Auto-Save Interval',
    noClipSelected: 'Select a clip on the timeline to inspect and transform its properties.',
    importEmptyHint: 'Import local video, image, or audio files to build your sequence.',
    previewEmptyHint: 'Import media or add a text layer to preview live playback.',
    timelinePhaseNote: 'Phase 1 multi-track architecture (full cutting engine in Phase 2)',
    exportPhaseNote: 'Full FFmpeg hardware-accelerated export pipeline is scheduled for Phase 5. You can save your MOVA project file now.',
    welcomeHome: 'Welcome Screen',
    addToTimeline: 'Add to Timeline',
    exportProjectJson: 'Export Project File (.movaproj.json)',
  },
  fa: {
    appSubtitle: 'نرم‌افزار حرفه‌ای تدوین ویدیو',
    welcomeTagline: 'ایستگاه کاری تدوین دسکتاپ با C++17 و Qt 6 برای ویندوز ۶۴ بیتی. کاملاً رایگان، بدون واترمارک و قابل استفاده آفلاین.',
    newProject: 'پروژه جدید',
    openProject: 'بازکردن پروژه',
    recentProjects: 'پروژه‌های اخیر',
    noRecentProjects: 'هنوز پروژه‌ای ثبت نشده است. برای شروع یک پروژه جدید بسازید یا فایل پروژه را باز کنید.',
    tutorials: 'آموزش و راهنمای سریع',
    settings: 'تنظیمات',
    downloadDesktopZip: 'دانلود فایل ZIP دسکتاپ',
    browseCppSource: 'کد منبع C++/Qt6',
    versionLabel: 'نسخه ۱.۰.۰ · مرحله اول',
    createdBy: 'ساخته‌شده توسط EDRIS YOUSOFI',
    freeForeverNote: 'ویندوز ۱۰ و ۱۱ (۶۴ بیتی) · کاملاً رایگان · بدون اشتراک · آفلاین',
    menuFile: 'فایل',
    menuEdit: 'ویرایش',
    menuView: 'نما',
    menuPlayback: 'پخش',
    menuExport: 'خروجی',
    save: 'ذخیره',
    saved: 'ذخیره شد',
    undo: 'واگرد',
    redo: 'ازنو',
    mediaLibrary: 'رسانه',
    effects: 'افکت‌ها',
    audio: 'صدا',
    text: 'متن',
    inspector: 'بازرس ویژگی‌ها',
    timeline: 'خط زمان (Timeline)',
    importMedia: 'واردکردن رسانه',
    searchPlaceholder: 'جست‌وجو...',
    all: 'همه',
    video: 'ویدیو',
    image: 'تصویر',
    transitions: 'ترنزیشن‌ها',
    filters: 'فیلترها',
    color: 'رنگ',
    blur: 'محوشدگی',
    positionX: 'موقعیت X',
    positionY: 'موقعیت Y',
    scale: 'اندازه',
    rotation: 'چرخش',
    opacity: 'شفافیت',
    reset: 'بازنشانی',
    deleteClip: 'حذف کلیپ',
    addTextLayer: 'افزودن متن به خط زمان',
    textContent: 'محتوای متن',
    fontFamily: 'نوع فونت',
    fontSize: 'اندازه فونت',
    textColor: 'رنگ متن',
    masterVolume: 'صدای اصلی',
    audioGain: 'تقویت صدا (dB)',
    stereoPan: 'بالانس استریو',
    waveformEmpty: 'برای نمایش موج صدا (Waveform)، یک فایل صوتی یا ویدیویی وارد و انتخاب کنید.',
    createProject: 'ایجاد پروژه',
    cancel: 'انصراف',
    done: 'تأیید',
    projectName: 'نام پروژه',
    saveLocation: 'محل ذخیره',
    resolution: 'رزولوشن',
    frameRate: 'نرخ فریم (FPS)',
    language: 'زبان',
    theme: 'تم ظاهری',
    uiScale: 'مقیاس رابط کاربری',
    previewQuality: 'کیفیت پیش‌نمایش',
    memoryLimit: 'محدودیت حافظه رم',
    performance: 'تنظیمات عملکرد',
    hwAccel: 'شتاب‌دهی سخت‌افزاری GPU',
    workerThreads: 'تعداد رشته‌های پردازشی',
    autoSave: 'فاصله ذخیره خودکار',
    noClipSelected: 'یک کلیپ را از خط زمان انتخاب کنید تا تنظیمات آن نمایش داده شود.',
    importEmptyHint: 'فایل‌های ویدیو، تصویر یا صدای خود را برای شروع تدوین وارد کنید.',
    previewEmptyHint: 'برای مشاهده پیش‌نمایش، یک فایل رسانه وارد کنید یا لایه متن بیفزایید.',
    timelinePhaseNote: 'زیرساخت چندلایه مرحله اول (موتور برش واقعی در مرحله دوم)',
    exportPhaseNote: 'موتور خروجی نهایی با FFmpeg در مرحله پنجم اضافه خواهد شد. اکنون می‌توانید فایل پروژه MOVA را ذخیره کنید.',
    welcomeHome: 'صفحه شروع',
    addToTimeline: 'افزودن به خط زمان',
    exportProjectJson: 'ذخیره فایل پروژه (.movaproj.json)',
  },
  prs: {
    appSubtitle: 'نرم‌افزار مسلکی تدوین ویدیو',
    welcomeTagline: 'محیط تدوین دسکتاپ با C++17 و Qt 6 برای ویندوز ۶۴ بیتی. کاملاً رایگان، بدون واترمارک و قابل استفاده بدون انترنت.',
    newProject: 'پروژه نو',
    openProject: 'گشودن پروژه',
    recentProjects: 'پروژه‌های اخیر',
    noRecentProjects: 'هنوز هیچ پروژه‌ای وجود ندارد. پروژه نو بسازید یا دوسیه پروژه را بگشایید.',
    tutorials: 'آموزش و رهنمای سریع',
    settings: 'تنظیمات',
    downloadDesktopZip: 'دانلود فایل ZIP دسکتاپ',
    browseCppSource: 'کد منبع C++/Qt6',
    versionLabel: 'نسخه ۱.۰.۰ · مرحله اول',
    createdBy: 'ساخته شده توسط EDRIS YOUSOFI',
    freeForeverNote: 'ویندوز ۱۰ و ۱۱ (۶۴ بیتی) · رایگان دایمی · بدون اشتراک · آفلاین',
    menuFile: 'دوسیه',
    menuEdit: 'ویرایش',
    menuView: 'نما',
    menuPlayback: 'پخش',
    menuExport: 'خروجی',
    save: 'ثبت',
    saved: 'ثبت شد',
    undo: 'برگشت',
    redo: 'تکرار',
    mediaLibrary: 'رسانه',
    effects: 'افکت‌ها',
    audio: 'صوت',
    text: 'متن',
    inspector: 'مشخصات کلیپ',
    timeline: 'خط زمان',
    importMedia: 'افزودن رسانه',
    searchPlaceholder: 'جستجو...',
    all: 'همه',
    video: 'ویدیو',
    image: 'عکس',
    transitions: 'انتقال‌ها',
    filters: 'فیلترها',
    color: 'رنگ',
    blur: 'تاری',
    positionX: 'موقعیت X',
    positionY: 'موقعیت Y',
    scale: 'مقیاس',
    rotation: 'دوران',
    opacity: 'شفافیت',
    reset: 'حالت اول',
    deleteClip: 'حذف کلیپ',
    addTextLayer: 'افزودن متن به خط زمان',
    textContent: 'نوشته متن',
    fontFamily: 'قلم (فونت)',
    fontSize: 'اندازه قلم',
    textColor: 'رنگ متن',
    masterVolume: 'صدای عمومی',
    audioGain: 'تقویت صوت (dB)',
    stereoPan: 'توازن استریو',
    waveformEmpty: 'برای نمایش موج صوتی، یک فایل صوتی یا ویدیویی وارد و انتخاب نمایید.',
    createProject: 'ساخت پروژه',
    cancel: 'لغو',
    done: 'تایید',
    projectName: 'نام پروژه',
    saveLocation: 'مسیر ثبت',
    resolution: 'کیفیت تصویر',
    frameRate: 'نرخ فریم',
    language: 'زبان',
    theme: 'ظاهر',
    uiScale: 'اندازه رابط کاربری',
    previewQuality: 'کیفیت پیش‌نمایش',
    memoryLimit: 'حافظه کش رم',
    performance: 'کارایی سیستم',
    hwAccel: 'شتاب‌دهی سخت‌افزاری GPU',
    workerThreads: 'تعداد پردازشگرها',
    autoSave: 'زمان ثبت خودکار',
    noClipSelected: 'یک کلیپ را از خط زمان انتخاب نمایید تا مشخصات آن نمایش داده شود.',
    importEmptyHint: 'فایل‌های ویدیو، عکس یا صوت خود را وارد نمایید.',
    previewEmptyHint: 'برای دیدن پیش‌نمایش، رسانه وارد کنید یا متن اضافه نمایید.',
    timelinePhaseNote: 'زیرساخت چندلایه مرحله اول (موتور تدوین در مرحله دوم)',
    exportPhaseNote: 'موتور خروجی کامل با FFmpeg در مرحله پنجم فعال می‌گردد. اکنون می‌توانید دوسیه پروژه را ثبت کنید.',
    welcomeHome: 'صفحه آغاز',
    addToTimeline: 'افزودن به خط زمان',
    exportProjectJson: 'ثبت دوسیه پروژه (.movaproj.json)',
  },
};

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === 'fa' || lang === 'prs';
}
