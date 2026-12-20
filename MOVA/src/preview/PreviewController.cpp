#include "PreviewController.h"

#include <algorithm>
#include <cmath>

namespace mova {

PreviewController::PreviewController(QObject *parent)
    : QObject(parent)
{
}

qint64 PreviewController::durationMs() const
{
    if (m_monitorMode == QStringLiteral("timeline")) {
        return m_timelineDurationMs;
    }
    return m_sourceDurationMs;
}

QString PreviewController::formattedPosition() const
{
    return formatTimecode(m_positionMs, m_frameRate);
}

QString PreviewController::formattedDuration() const
{
    return formatTimecode(durationMs(), m_frameRate);
}

double PreviewController::previewScaleFactor() const
{
    if (m_previewQuality == QStringLiteral("quarter")) return 0.25;
    if (m_previewQuality == QStringLiteral("half")) return 0.5;
    return 1.0;
}

void PreviewController::setLoopEnabled(bool enabled)
{
    if (m_loopEnabled == enabled) return;
    m_loopEnabled = enabled;
    emit loopChanged();
}

void PreviewController::setPlaybackSpeed(double speed)
{
    const double clamped = std::clamp(speed, 0.25, 2.0);
    if (qFuzzyCompare(m_playbackSpeed, clamped)) return;
    m_playbackSpeed = clamped;
    emit speedChanged();
}

void PreviewController::setMonitorMode(const QString &mode)
{
    const QString norm = (mode == QStringLiteral("timeline")) ? QStringLiteral("timeline") : QStringLiteral("source");
    if (m_monitorMode == norm) return;
    m_monitorMode = norm;
    m_playing = false;
    m_positionMs = 0;
    emit playbackStateChanged();
    emit modeChanged();
    emit durationChanged();
    emit positionChanged();
    emit seekRequested(0);
}

void PreviewController::setPositionMs(qint64 ms)
{
    const qint64 maxDur = durationMs();
    qint64 clamped = std::max<qint64>(0, ms);
    if (maxDur > 0) {
        clamped = std::min(clamped, maxDur);
    }
    if (m_positionMs == clamped) return;
    m_positionMs = clamped;
    emit positionChanged();
}

void PreviewController::setDurationMs(qint64 ms)
{
    if (m_monitorMode == QStringLiteral("timeline")) {
        setTimelineDurationMs(ms);
    } else {
        setSourceDurationMs(ms);
    }
}

void PreviewController::setSourceDurationMs(qint64 ms)
{
    const qint64 clamped = std::max<qint64>(0, ms);
    if (m_sourceDurationMs == clamped) return;
    m_sourceDurationMs = clamped;
    emit durationChanged();
}

void PreviewController::setTimelineDurationMs(qint64 ms)
{
    const qint64 clamped = std::max<qint64>(0, ms);
    if (m_timelineDurationMs == clamped) return;
    m_timelineDurationMs = clamped;
    emit durationChanged();
}

void PreviewController::setVolume(double v)
{
    const double clamped = std::clamp(v, 0.0, 1.0);
    if (qFuzzyCompare(m_volume, clamped)) return;
    m_volume = clamped;
    emit volumeChanged();
}

void PreviewController::setMuted(bool m)
{
    if (m_muted == m) return;
    m_muted = m;
    emit volumeChanged();
}

void PreviewController::setPreviewQuality(const QString &quality)
{
    QString normalized = QStringLiteral("full");
    if (quality == QStringLiteral("half") || quality == QStringLiteral("quarter")) {
        normalized = quality;
    }
    if (m_previewQuality == normalized) return;
    m_previewQuality = normalized;
    emit previewQualityChanged();
}

void PreviewController::setFrameRate(double fps)
{
    const double clamped = std::clamp(fps, 1.0, 240.0);
    if (qFuzzyCompare(m_frameRate, clamped)) return;
    m_frameRate = clamped;
    emit frameRateChanged();
    emit positionChanged();
    emit durationChanged();
}

void PreviewController::setActiveSource(const QUrl &url)
{
    if (m_activeSource == url) return;
    m_activeSource = url;
    emit sourceChanged();
}

void PreviewController::setActiveCategory(const QString &cat)
{
    if (m_activeCategory == cat) return;
    m_activeCategory = cat;
    emit sourceChanged();
}

void PreviewController::play()
{
    const qint64 maxDur = durationMs();
    if (maxDur > 0 && m_positionMs >= maxDur - 20) {
        m_positionMs = 0;
        emit positionChanged();
        emit seekRequested(0);
    }
    if (m_playing) return;
    m_playing = true;
    emit playbackStateChanged();
}

void PreviewController::pause()
{
    if (!m_playing) return;
    m_playing = false;
    emit playbackStateChanged();
}

void PreviewController::togglePlayPause()
{
    if (m_playing) pause();
    else play();
}

void PreviewController::stop()
{
    m_playing = false;
    m_positionMs = 0;
    emit playbackStateChanged();
    emit positionChanged();
    emit seekRequested(0);
}

void PreviewController::handleMediaEnded()
{
    if (m_loopEnabled) {
        m_positionMs = 0;
        emit positionChanged();
        emit seekRequested(0);
        if (!m_playing) {
            m_playing = true;
            emit playbackStateChanged();
        }
    } else {
        m_playing = false;
        const qint64 maxDur = durationMs();
        if (maxDur > 0) {
            m_positionMs = maxDur;
            emit positionChanged();
        }
        emit playbackStateChanged();
    }
}

void PreviewController::stepNextFrame()
{
    pause();
    const double fps = std::max(1.0, m_frameRate);
    const qint64 currentFrame = static_cast<qint64>(std::llround((static_cast<double>(m_positionMs) / 1000.0) * fps));
    qint64 nextPos = static_cast<qint64>(std::llround((static_cast<double>(currentFrame + 1) / fps) * 1000.0));
    const qint64 maxPos = durationMs();
    if (maxPos > 0) nextPos = std::min(maxPos, nextPos);
    if (nextPos != m_positionMs) {
        m_positionMs = nextPos;
        emit positionChanged();
        emit seekRequested(m_positionMs);
    }
}

void PreviewController::stepPreviousFrame()
{
    pause();
    const double fps = std::max(1.0, m_frameRate);
    const qint64 currentFrame = static_cast<qint64>(std::llround((static_cast<double>(m_positionMs) / 1000.0) * fps));
    const qint64 prevPos = std::max<qint64>(0, static_cast<qint64>(std::llround((static_cast<double>(std::max<qint64>(0, currentFrame - 1)) / fps) * 1000.0)));
    if (prevPos != m_positionMs) {
        m_positionMs = prevPos;
        emit positionChanged();
        emit seekRequested(m_positionMs);
    }
}

void PreviewController::loadMedia(const QUrl &url, const QString &category, qint64 durationMs)
{
    m_playing = false;
    m_positionMs = 0;
    m_activeSource = url;
    m_activeCategory = category;
    m_sourceDurationMs = std::max<qint64>(0, durationMs);
    m_monitorMode = QStringLiteral("source");
    emit playbackStateChanged();
    emit modeChanged();
    emit sourceChanged();
    emit durationChanged();
    emit positionChanged();
    emit seekRequested(0);
}

QString PreviewController::formatTimecode(qint64 ms, double fps)
{
    const qint64 safe = std::max<qint64>(0, ms);
    const double safeFps = std::max(1.0, fps);
    const int hours = static_cast<int>(safe / 3600000);
    const int mins = static_cast<int>((safe % 3600000) / 60000);
    const int secs = static_cast<int>((safe % 60000) / 1000);
    const int frames = static_cast<int>(std::floor((static_cast<double>(safe % 1000) / 1000.0) * safeFps));
    return QStringLiteral("%1:%2:%3:%4")
        .arg(hours, 2, 10, QLatin1Char('0'))
        .arg(mins, 2, 10, QLatin1Char('0'))
        .arg(secs, 2, 10, QLatin1Char('0'))
        .arg(frames, 2, 10, QLatin1Char('0'));
}

} // namespace mova
