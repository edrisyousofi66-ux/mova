#pragma once

#include "../timeline/TimelineTypes.h"

#include <QObject>
#include <QProcess>
#include <QString>
#include <QStringList>
#include <QVariantList>
#include <QVariantMap>
#include <vector>

namespace mova {

class ExportEngine : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool exporting READ isExporting NOTIFY stateChanged)
    Q_PROPERTY(bool paused READ isPaused NOTIFY stateChanged)
    Q_PROPERTY(double progress READ progress NOTIFY progressChanged)
    Q_PROPERTY(QString statusText READ statusText NOTIFY stateChanged)
    Q_PROPERTY(QString lastError READ lastError NOTIFY stateChanged)

public:
    explicit ExportEngine(QObject *parent = nullptr);
    ~ExportEngine() override;

    bool isExporting() const { return m_exporting; }
    bool isPaused() const { return m_paused; }
    double progress() const { return m_progress; }
    QString statusText() const { return m_statusText; }
    QString lastError() const { return m_lastError; }

    Q_INVOKABLE static double estimateFileSizeMb(int videoBitrateKbps, int audioBitrateKbps, qint64 durationMs);
    Q_INVOKABLE static QString resolveCodecName(const QString &videoCodec, const QString &hardwareEncoder);
    Q_INVOKABLE static QString buildMultiClipFilterGraph(
        const QVariantList &videoClips,
        const QVariantList &audioClips,
        const QVariantList &textClips,
        int width,
        int height,
        double fps,
        const QString &colorFilterChain,
        const QString &subtitlePath,
        QString &outVideoLabel,
        QString &outAudioLabel
    );

    // Legacy single-clip API (kept intact for compatibility)
    Q_INVOKABLE bool startExport(
        const QString &inputMediaPath,
        const QString &outputPath,
        const QString &container,       // mp4 | mov | mkv
        const QString &videoCodec,      // h264 | h265
        int width,
        int height,
        double fps,
        int bitrateKbps,
        const QString &videoFilterChain,
        const QString &audioFilterChain,
        qint64 totalDurationMs
    );

    // Advanced multi-clip / transition / text / audio / hardware-accelerated export
    Q_INVOKABLE bool startProjectExport(
        const QVariantList &videoClips, // [{ path, durationMs, transitionId, transitionDurationMs, direction }]
        const QVariantList &audioClips, // [{ path, volume }]
        const QVariantList &textClips,  // [{ content, fontSizePx, color, posX, posY, startMs, durationMs }]
        const QString &outputPath,
        const QString &container,       // mp4 | mov | mkv | webm
        const QString &videoCodec,      // h264 | h265 | vp9
        const QString &hardwareEncoder, // none | nvenc | amf | qsv
        int width,
        int height,
        double fps,
        int videoBitrateKbps,
        int audioBitrateKbps,
        const QString &colorFilterChain,
        const QString &subtitlePath,
        qint64 totalDurationMs
    );

    Q_INVOKABLE void cancelExport();

signals:
    void stateChanged();
    void progressChanged();
    void exportFinished(bool success, const QString &message);

private:
    QProcess m_process;
    bool m_exporting = false;
    bool m_paused = false;
    double m_progress = 0.0;
    qint64 m_totalDurationMs = 1;
    QString m_statusText;
    QString m_lastError;
};

} // namespace mova
