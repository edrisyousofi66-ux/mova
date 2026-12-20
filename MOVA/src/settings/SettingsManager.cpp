#include "SettingsManager.h"

#include <QDir>
#include <QSettings>
#include <QStandardPaths>
#include <QThread>
#include <algorithm>

namespace mova {

SettingsManager::SettingsManager(QObject *parent)
    : QObject(parent)
{
    m_workerThreads = std::max(2, QThread::idealThreadCount());
    const QString docs = QStandardPaths::writableLocation(QStandardPaths::DocumentsLocation);
    m_defaultProjectPath = QDir(docs).filePath(QStringLiteral("MOVA Projects"));
    load();
}

void SettingsManager::load()
{
    QSettings s(QStringLiteral("MOVA"), QStringLiteral("MOVA"));
    m_language = s.value(QStringLiteral("ui/language"), m_language).toString();
    m_theme = s.value(QStringLiteral("ui/theme"), m_theme).toString();
    m_uiScale = s.value(QStringLiteral("ui/scale"), m_uiScale).toDouble();
    m_previewQuality = s.value(QStringLiteral("preview/quality"), m_previewQuality).toString();
    m_memoryLimitMb = s.value(QStringLiteral("performance/memoryLimitMb"), m_memoryLimitMb).toInt();
    m_workerThreads = s.value(QStringLiteral("performance/workerThreads"), m_workerThreads).toInt();
    m_hardwareAcceleration = s.value(QStringLiteral("performance/hardwareAcceleration"), m_hardwareAcceleration).toBool();
    m_defaultProjectPath = s.value(QStringLiteral("paths/defaultProjectPath"), m_defaultProjectPath).toString();
    m_autoSaveIntervalSec = s.value(QStringLiteral("project/autoSaveIntervalSec"), m_autoSaveIntervalSec).toInt();

    QDir().mkpath(m_defaultProjectPath);
    emit settingsChanged();
}

void SettingsManager::save()
{
    QSettings s(QStringLiteral("MOVA"), QStringLiteral("MOVA"));
    s.setValue(QStringLiteral("ui/language"), m_language);
    s.setValue(QStringLiteral("ui/theme"), m_theme);
    s.setValue(QStringLiteral("ui/scale"), m_uiScale);
    s.setValue(QStringLiteral("preview/quality"), m_previewQuality);
    s.setValue(QStringLiteral("performance/memoryLimitMb"), m_memoryLimitMb);
    s.setValue(QStringLiteral("performance/workerThreads"), m_workerThreads);
    s.setValue(QStringLiteral("performance/hardwareAcceleration"), m_hardwareAcceleration);
    s.setValue(QStringLiteral("paths/defaultProjectPath"), m_defaultProjectPath);
    s.setValue(QStringLiteral("project/autoSaveIntervalSec"), m_autoSaveIntervalSec);
    s.sync();
}

void SettingsManager::resetDefaults()
{
    m_language = QStringLiteral("en");
    m_theme = QStringLiteral("obsidian");
    m_uiScale = 1.0;
    m_previewQuality = QStringLiteral("half");
    m_memoryLimitMb = 4096;
    m_workerThreads = std::max(2, QThread::idealThreadCount());
    m_hardwareAcceleration = true;
    const QString docs = QStandardPaths::writableLocation(QStandardPaths::DocumentsLocation);
    m_defaultProjectPath = QDir(docs).filePath(QStringLiteral("MOVA Projects"));
    m_autoSaveIntervalSec = 120;
    save();
    emit settingsChanged();
    emit languageUpdated(m_language);
}

void SettingsManager::setLanguage(const QString &value)
{
    if (m_language == value) return;
    m_language = value;
    save();
    emit settingsChanged();
    emit languageUpdated(m_language);
}

void SettingsManager::setTheme(const QString &value)
{
    if (m_theme == value) return;
    m_theme = value;
    save();
    emit settingsChanged();
}

void SettingsManager::setUiScale(double value)
{
    const double clamped = std::clamp(value, 0.85, 1.35);
    if (qFuzzyCompare(m_uiScale, clamped)) return;
    m_uiScale = clamped;
    save();
    emit settingsChanged();
}

void SettingsManager::setPreviewQuality(const QString &value)
{
    if (m_previewQuality == value) return;
    m_previewQuality = value;
    save();
    emit settingsChanged();
}

void SettingsManager::setMemoryLimitMb(int value)
{
    const int clamped = std::clamp(value, 1024, 32768);
    if (m_memoryLimitMb == clamped) return;
    m_memoryLimitMb = clamped;
    save();
    emit settingsChanged();
}

void SettingsManager::setWorkerThreads(int value)
{
    const int clamped = std::clamp(value, 1, 32);
    if (m_workerThreads == clamped) return;
    m_workerThreads = clamped;
    save();
    emit settingsChanged();
}

void SettingsManager::setHardwareAcceleration(bool value)
{
    if (m_hardwareAcceleration == value) return;
    m_hardwareAcceleration = value;
    save();
    emit settingsChanged();
}

void SettingsManager::setDefaultProjectPath(const QString &value)
{
    if (m_defaultProjectPath == value || value.trimmed().isEmpty()) return;
    m_defaultProjectPath = value.trimmed();
    QDir().mkpath(m_defaultProjectPath);
    save();
    emit settingsChanged();
}

void SettingsManager::setAutoSaveIntervalSec(int value)
{
    const int clamped = std::clamp(value, 30, 1800);
    if (m_autoSaveIntervalSec == clamped) return;
    m_autoSaveIntervalSec = clamped;
    save();
    emit settingsChanged();
}

} // namespace mova
