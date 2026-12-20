#pragma once

#include <QObject>
#include <QString>
#include <QUrl>

namespace mova {

class PreviewController : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool playing READ isPlaying NOTIFY playbackStateChanged)
    Q_PROPERTY(bool loopEnabled READ isLoopEnabled WRITE setLoopEnabled NOTIFY loopChanged)
    Q_PROPERTY(double playbackSpeed READ playbackSpeed WRITE setPlaybackSpeed NOTIFY speedChanged)
    Q_PROPERTY(QString monitorMode READ monitorMode WRITE setMonitorMode NOTIFY modeChanged)
    Q_PROPERTY(qint64 positionMs READ positionMs WRITE setPositionMs NOTIFY positionChanged)
    Q_PROPERTY(qint64 durationMs READ durationMs WRITE setDurationMs NOTIFY durationChanged)
    Q_PROPERTY(qint64 sourceDurationMs READ sourceDurationMs WRITE setSourceDurationMs NOTIFY durationChanged)
    Q_PROPERTY(qint64 timelineDurationMs READ timelineDurationMs WRITE setTimelineDurationMs NOTIFY durationChanged)
    Q_PROPERTY(double volume READ volume WRITE setVolume NOTIFY volumeChanged)
    Q_PROPERTY(bool muted READ isMuted WRITE setMuted NOTIFY volumeChanged)
    Q_PROPERTY(QString previewQuality READ previewQuality WRITE setPreviewQuality NOTIFY previewQualityChanged)
    Q_PROPERTY(double previewScaleFactor READ previewScaleFactor NOTIFY previewQualityChanged)
    Q_PROPERTY(double frameRate READ frameRate WRITE setFrameRate NOTIFY frameRateChanged)
    Q_PROPERTY(QUrl activeSource READ activeSource WRITE setActiveSource NOTIFY sourceChanged)
    Q_PROPERTY(QString activeCategory READ activeCategory WRITE setActiveCategory NOTIFY sourceChanged)
    Q_PROPERTY(QString formattedPosition READ formattedPosition NOTIFY positionChanged)
    Q_PROPERTY(QString formattedDuration READ formattedDuration NOTIFY durationChanged)

public:
    explicit PreviewController(QObject *parent = nullptr);

    bool isPlaying() const { return m_playing; }
    bool isLoopEnabled() const { return m_loopEnabled; }
    double playbackSpeed() const { return m_playbackSpeed; }
    QString monitorMode() const { return m_monitorMode; }
    qint64 positionMs() const { return m_positionMs; }
    qint64 durationMs() const;
    qint64 sourceDurationMs() const { return m_sourceDurationMs; }
    qint64 timelineDurationMs() const { return m_timelineDurationMs; }
    double volume() const { return m_volume; }
    bool isMuted() const { return m_muted; }
    QString previewQuality() const { return m_previewQuality; }
    double previewScaleFactor() const;
    double frameRate() const { return m_frameRate; }
    QUrl activeSource() const { return m_activeSource; }
    QString activeCategory() const { return m_activeCategory; }
    QString formattedPosition() const;
    QString formattedDuration() const;

    void setLoopEnabled(bool enabled);
    void setPlaybackSpeed(double speed);
    void setMonitorMode(const QString &mode);
    void setPositionMs(qint64 ms);
    void setDurationMs(qint64 ms);
    void setSourceDurationMs(qint64 ms);
    void setTimelineDurationMs(qint64 ms);
    void setVolume(double v);
    void setMuted(bool m);
    void setPreviewQuality(const QString &quality);
    void setFrameRate(double fps);
    void setActiveSource(const QUrl &url);
    void setActiveCategory(const QString &cat);

    Q_INVOKABLE void play();
    Q_INVOKABLE void pause();
    Q_INVOKABLE void togglePlayPause();
    Q_INVOKABLE void stop();
    Q_INVOKABLE void handleMediaEnded();
    Q_INVOKABLE void stepNextFrame();
    Q_INVOKABLE void stepPreviousFrame();
    Q_INVOKABLE void loadMedia(const QUrl &url, const QString &category, qint64 durationMs);

signals:
    void playbackStateChanged();
    void loopChanged();
    void speedChanged();
    void modeChanged();
    void positionChanged();
    void durationChanged();
    void volumeChanged();
    void previewQualityChanged();
    void frameRateChanged();
    void sourceChanged();
    void seekRequested(qint64 positionMs);

private:
    static QString formatTimecode(qint64 ms, double fps = 30.0);

    bool m_playing = false;
    bool m_loopEnabled = false;
    double m_playbackSpeed = 1.0;
    QString m_monitorMode = QStringLiteral("source"); // "source" | "timeline"
    qint64 m_positionMs = 0;
    qint64 m_sourceDurationMs = 0;
    qint64 m_timelineDurationMs = 0;
    double m_volume = 0.85;
    bool m_muted = false;
    QString m_previewQuality = QStringLiteral("full");
    double m_frameRate = 30.0;
    QUrl m_activeSource;
    QString m_activeCategory;
};

} // namespace mova
