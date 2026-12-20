#include "LocalizationManager.h"

namespace mova {

LocalizationManager::LocalizationManager(QObject *parent)
    : QObject(parent)
{
    rebuildDictionary();
}

void LocalizationManager::setLanguage(const QString &langCode)
{
    QString normalized = langCode.trimmed().toLower();
    if (normalized != QStringLiteral("en") &&
        normalized != QStringLiteral("fa") &&
        normalized != QStringLiteral("prs")) {
        normalized = QStringLiteral("en");
    }

    if (m_language == normalized) {
        return;
    }

    m_language = normalized;
    rebuildDictionary();
    emit languageChanged();
}

QString LocalizationManager::trKey(const QString &key) const
{
    return m_strings.value(key, key).toString();
}

void LocalizationManager::rebuildDictionary()
{
    QVariantMap dict;

    if (m_language == QStringLiteral("fa")) {
        dict[QStringLiteral("appSubtitle")] = QStringLiteral("نرم‌افزار حرفه‌ای تدوین ویدیو");
        dict[QStringLiteral("newProject")] = QStringLiteral("پروژه جدید");
        dict[QStringLiteral("openProject")] = QStringLiteral("بازکردن پروژه");
        dict[QStringLiteral("recentProjects")] = QStringLiteral("پروژه‌های اخیر");
        dict[QStringLiteral("tutorials")] = QStringLiteral("آموزش و راهنما");
        dict[QStringLiteral("settings")] = QStringLiteral("تنظیمات");
        dict[QStringLiteral("createdBy")] = QStringLiteral("ساخته‌شده توسط EDRIS YOUSOFI");
        dict[QStringLiteral("version")] = QStringLiteral("نسخه");
        dict[QStringLiteral("menuFile")] = QStringLiteral("فایل");
        dict[QStringLiteral("menuEdit")] = QStringLiteral("ویرایش");
        dict[QStringLiteral("menuView")] = QStringLiteral("نما");
        dict[QStringLiteral("menuPlayback")] = QStringLiteral("پخش");
        dict[QStringLiteral("menuExport")] = QStringLiteral("خروجی");
        dict[QStringLiteral("save")] = QStringLiteral("ذخیره");
        dict[QStringLiteral("undo")] = QStringLiteral("واگرد");
        dict[QStringLiteral("redo")] = QStringLiteral("ازنو");
        dict[QStringLiteral("mediaLibrary")] = QStringLiteral("کتابخانه رسانه");
        dict[QStringLiteral("effects")] = QStringLiteral("افکت‌ها");
        dict[QStringLiteral("audio")] = QStringLiteral("صدا");
        dict[QStringLiteral("text")] = QStringLiteral("متن");
        dict[QStringLiteral("inspector")] = QStringLiteral("بازرس ویژگی‌ها");
        dict[QStringLiteral("timeline")] = QStringLiteral("خط زمان");
        dict[QStringLiteral("importMedia")] = QStringLiteral("واردکردن رسانه");
        dict[QStringLiteral("search")] = QStringLiteral("جست‌وجو...");
        dict[QStringLiteral("all")] = QStringLiteral("همه");
        dict[QStringLiteral("video")] = QStringLiteral("ویدیو");
        dict[QStringLiteral("image")] = QStringLiteral("تصویر");
        dict[QStringLiteral("position")] = QStringLiteral("موقعیت");
        dict[QStringLiteral("scale")] = QStringLiteral("اندازه");
        dict[QStringLiteral("rotation")] = QStringLiteral("چرخش");
        dict[QStringLiteral("opacity")] = QStringLiteral("شفافیت");
        dict[QStringLiteral("reset")] = QStringLiteral("بازنشانی");
        dict[QStringLiteral("addText")] = QStringLiteral("افزودن متن");
        dict[QStringLiteral("create")] = QStringLiteral("ایجاد پروژه");
        dict[QStringLiteral("cancel")] = QStringLiteral("انصراف");
        dict[QStringLiteral("projectName")] = QStringLiteral("نام پروژه");
        dict[QStringLiteral("saveLocation")] = QStringLiteral("محل ذخیره");
        dict[QStringLiteral("resolution")] = QStringLiteral("رزولوشن");
        dict[QStringLiteral("frameRate")] = QStringLiteral("نرخ فریم (FPS)");
        dict[QStringLiteral("language")] = QStringLiteral("زبان");
        dict[QStringLiteral("theme")] = QStringLiteral("تم ظاهری");
        dict[QStringLiteral("previewQuality")] = QStringLiteral("کیفیت پیش‌نمایش");
        dict[QStringLiteral("memoryLimit")] = QStringLiteral("محدودیت حافظه رم");
        dict[QStringLiteral("performance")] = QStringLiteral("تنظیمات عملکرد");
        dict[QStringLiteral("noClipSelected")] = QStringLiteral("کلیپی انتخاب نشده است");
        dict[QStringLiteral("welcome")] = QStringLiteral("صفحه شروع");
        dict[QStringLiteral("exportNote")] = QStringLiteral("موتور خروجی نهایی در مراحل بعدی فعال می‌شود.");
    } else if (m_language == QStringLiteral("prs")) {
        dict[QStringLiteral("appSubtitle")] = QStringLiteral("نرم‌افزار مسلکی تدوین ویدیو");
        dict[QStringLiteral("newProject")] = QStringLiteral("پروژه نو");
        dict[QStringLiteral("openProject")] = QStringLiteral("گشودن پروژه");
        dict[QStringLiteral("recentProjects")] = QStringLiteral("پروژه‌های اخیر");
        dict[QStringLiteral("tutorials")] = QStringLiteral("آموزش و رهنما");
        dict[QStringLiteral("settings")] = QStringLiteral("تنظیمات");
        dict[QStringLiteral("createdBy")] = QStringLiteral("ساخته شده توسط EDRIS YOUSOFI");
        dict[QStringLiteral("version")] = QStringLiteral("نسخه");
        dict[QStringLiteral("menuFile")] = QStringLiteral("دوسیه");
        dict[QStringLiteral("menuEdit")] = QStringLiteral("ویرایش");
        dict[QStringLiteral("menuView")] = QStringLiteral("نما");
        dict[QStringLiteral("menuPlayback")] = QStringLiteral("پخش");
        dict[QStringLiteral("menuExport")] = QStringLiteral("خروجی");
        dict[QStringLiteral("save")] = QStringLiteral("ثبت");
        dict[QStringLiteral("undo")] = QStringLiteral("برگشت");
        dict[QStringLiteral("redo")] = QStringLiteral("تکرار");
        dict[QStringLiteral("mediaLibrary")] = QStringLiteral("کتابخانه رسانه");
        dict[QStringLiteral("effects")] = QStringLiteral("افکت‌ها");
        dict[QStringLiteral("audio")] = QStringLiteral("صوت");
        dict[QStringLiteral("text")] = QStringLiteral("متن");
        dict[QStringLiteral("inspector")] = QStringLiteral("مشخصات کلیپ");
        dict[QStringLiteral("timeline")] = QStringLiteral("خط زمان");
        dict[QStringLiteral("importMedia")] = QStringLiteral("افزودن رسانه");
        dict[QStringLiteral("search")] = QStringLiteral("جستجو...");
        dict[QStringLiteral("all")] = QStringLiteral("همه");
        dict[QStringLiteral("video")] = QStringLiteral("ویدیو");
        dict[QStringLiteral("image")] = QStringLiteral("عکس");
        dict[QStringLiteral("position")] = QStringLiteral("موقعیت");
        dict[QStringLiteral("scale")] = QStringLiteral("مقیاس");
        dict[QStringLiteral("rotation")] = QStringLiteral("دوران");
        dict[QStringLiteral("opacity")] = QStringLiteral("شفافیت");
        dict[QStringLiteral("reset")] = QStringLiteral("حالت اول");
        dict[QStringLiteral("addText")] = QStringLiteral("افزودن متن");
        dict[QStringLiteral("create")] = QStringLiteral("ساخت پروژه");
        dict[QStringLiteral("cancel")] = QStringLiteral("لغو");
        dict[QStringLiteral("projectName")] = QStringLiteral("نام پروژه");
        dict[QStringLiteral("saveLocation")] = QStringLiteral("مسیر ثبت");
        dict[QStringLiteral("resolution")] = QStringLiteral("کیفیت تصویر");
        dict[QStringLiteral("frameRate")] = QStringLiteral("نرخ فریم");
        dict[QStringLiteral("language")] = QStringLiteral("زبان");
        dict[QStringLiteral("theme")] = QStringLiteral("ظاهر");
        dict[QStringLiteral("previewQuality")] = QStringLiteral("کیفیت پیش‌نمایش");
        dict[QStringLiteral("memoryLimit")] = QStringLiteral("حافظه رم");
        dict[QStringLiteral("performance")] = QStringLiteral("کارایی");
        dict[QStringLiteral("noClipSelected")] = QStringLiteral("هیچ کلیپی انتخاب نشده است");
        dict[QStringLiteral("welcome")] = QStringLiteral("صفحه آغاز");
        dict[QStringLiteral("exportNote")] = QStringLiteral("موتور خروجی کامل در مراحل بعدی آماده می‌شود.");
    } else {
        dict[QStringLiteral("appSubtitle")] = QStringLiteral("Professional Desktop Video Editor");
        dict[QStringLiteral("newProject")] = QStringLiteral("New Project");
        dict[QStringLiteral("openProject")] = QStringLiteral("Open Project");
        dict[QStringLiteral("recentProjects")] = QStringLiteral("Recent Projects");
        dict[QStringLiteral("tutorials")] = QStringLiteral("Tutorials & Guide");
        dict[QStringLiteral("settings")] = QStringLiteral("Settings");
        dict[QStringLiteral("createdBy")] = QStringLiteral("Created by EDRIS YOUSOFI");
        dict[QStringLiteral("version")] = QStringLiteral("Version");
        dict[QStringLiteral("menuFile")] = QStringLiteral("File");
        dict[QStringLiteral("menuEdit")] = QStringLiteral("Edit");
        dict[QStringLiteral("menuView")] = QStringLiteral("View");
        dict[QStringLiteral("menuPlayback")] = QStringLiteral("Playback");
        dict[QStringLiteral("menuExport")] = QStringLiteral("Export");
        dict[QStringLiteral("save")] = QStringLiteral("Save");
        dict[QStringLiteral("undo")] = QStringLiteral("Undo");
        dict[QStringLiteral("redo")] = QStringLiteral("Redo");
        dict[QStringLiteral("mediaLibrary")] = QStringLiteral("Media Library");
        dict[QStringLiteral("effects")] = QStringLiteral("Effects");
        dict[QStringLiteral("audio")] = QStringLiteral("Audio");
        dict[QStringLiteral("text")] = QStringLiteral("Text");
        dict[QStringLiteral("inspector")] = QStringLiteral("Inspector");
        dict[QStringLiteral("timeline")] = QStringLiteral("Timeline");
        dict[QStringLiteral("importMedia")] = QStringLiteral("Import Media");
        dict[QStringLiteral("search")] = QStringLiteral("Search...");
        dict[QStringLiteral("all")] = QStringLiteral("All");
        dict[QStringLiteral("video")] = QStringLiteral("Video");
        dict[QStringLiteral("image")] = QStringLiteral("Image");
        dict[QStringLiteral("position")] = QStringLiteral("Position");
        dict[QStringLiteral("scale")] = QStringLiteral("Scale");
        dict[QStringLiteral("rotation")] = QStringLiteral("Rotation");
        dict[QStringLiteral("opacity")] = QStringLiteral("Opacity");
        dict[QStringLiteral("reset")] = QStringLiteral("Reset");
        dict[QStringLiteral("addText")] = QStringLiteral("Add Text");
        dict[QStringLiteral("create")] = QStringLiteral("Create Project");
        dict[QStringLiteral("cancel")] = QStringLiteral("Cancel");
        dict[QStringLiteral("projectName")] = QStringLiteral("Project Name");
        dict[QStringLiteral("saveLocation")] = QStringLiteral("Save Location");
        dict[QStringLiteral("resolution")] = QStringLiteral("Resolution");
        dict[QStringLiteral("frameRate")] = QStringLiteral("Frame Rate");
        dict[QStringLiteral("language")] = QStringLiteral("Language");
        dict[QStringLiteral("theme")] = QStringLiteral("Theme");
        dict[QStringLiteral("previewQuality")] = QStringLiteral("Preview Quality");
        dict[QStringLiteral("memoryLimit")] = QStringLiteral("Memory Cache Limit");
        dict[QStringLiteral("performance")] = QStringLiteral("Performance");
        dict[QStringLiteral("noClipSelected")] = QStringLiteral("No clip selected");
        dict[QStringLiteral("welcome")] = QStringLiteral("Welcome");
        dict[QStringLiteral("exportNote")] = QStringLiteral("Full FFmpeg export pipeline arrives in Phase 5.");
    }

    m_strings = dict;
}

} // namespace mova
