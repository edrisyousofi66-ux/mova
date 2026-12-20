#pragma once

#include <QObject>
#include <QString>

namespace mova {

class SettingsManager : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString language READ language WRITE setLanguage NOTIFY settingsChanged)
    Q_PROPERTY(QString theme READ theme WRITE setTheme NOTIFY settingsChanged)
    Q_PROPERTY(double uiScale READ uiScale WRITE setUiScale NOTIFY settingsChanged)
    Q_PROPERTY(QString previewQuality READ previewQuality WRITE setPreviewQuality NOTIFY settingsChanged)
    Q_PROPERTY(int memoryLimitMb READ memoryLimitMb WRITE setMemoryLimitMb NOTIFY settingsChanged)
    Q_PROPERTY(int workerThreads READ workerThreads WRITE setWorkerThreads NOTIFY settingsChanged)
    Q_PROPERTY(bool hardwareAcceleration READ hardwareAcceleration WRITE setHardwareAcceleration NOTIFY settingsChanged)
    Q_PROPERTY(QString defaultProjectPath READ defaultProjectPath WRITE setDefaultProjectPath NOTIFY settingsChanged)
    Q_PROPERTY(int autoSaveIntervalSec READ autoSaveIntervalSec WRITE setAutoSaveIntervalSec NOTIFY settingsChanged)

public:
    explicit SettingsManager(QObject *parent = nullptr);

    QString language() const { return m_language; }
    QString theme() const { return m_theme; }
    double uiScale() const { return m_uiScale; }
    QString previewQuality() const { return m_previewQuality; }
    int memoryLimitMb() const { return m_memoryLimitMb; }
    int workerThreads() const { return m_workerThreads; }
    bool hardwareAcceleration() const { return m_hardwareAcceleration; }
    QString defaultProjectPath() const { return m_defaultProjectPath; }
    int autoSaveIntervalSec() const { return m_autoSaveIntervalSec; }

    void setLanguage(const QString &value);
    void setTheme(const QString &value);
    void setUiScale(double value);
    void setPreviewQuality(const QString &value);
    void setMemoryLimitMb(int value);
    void setWorkerThreads(int value);
    void setHardwareAcceleration(bool value);
    void setDefaultProjectPath(const QString &value);
    void setAutoSaveIntervalSec(int value);

    Q_INVOKABLE void load();
    Q_INVOKABLE void save();
    Q_INVOKABLE void resetDefaults();

signals:
    void settingsChanged();
    void languageUpdated(const QString &language);

private:
    QString m_language = QStringLiteral("en");
    QString m_theme = QStringLiteral("obsidian");
    double m_uiScale = 1.0;
    QString m_previewQuality = QStringLiteral("half");
    int m_memoryLimitMb = 4096;
    int m_workerThreads = 4;
    bool m_hardwareAcceleration = true;
    QString m_defaultProjectPath;
    int m_autoSaveIntervalSec = 120;
};

} // namespace mova
