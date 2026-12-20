#include "AudioController.h"

#include <QByteArray>
#include <QFileInfo>
#include <QProcess>
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace mova {

AudioController::AudioController(QObject *parent)
    : QObject(parent)
{
}

void AudioController::setMasterVolume(double value)
{
    const double clamped = std::clamp(value, 0.0, 1.0);
    if (qFuzzyCompare(m_masterVolume, clamped)) return;
    m_masterVolume = clamped;
    emit audioChanged();
}

void AudioController::setGainDb(double db)
{
    const double clamped = std::clamp(db, -24.0, 12.0);
    if (qFuzzyCompare(m_gainDb, clamped)) return;
    m_gainDb = clamped;
    emit audioChanged();
}

void AudioController::setPan(double value)
{
    const double clamped = std::clamp(value, -1.0, 1.0);
    if (qFuzzyCompare(m_pan, clamped)) return;
    m_pan = clamped;
    emit audioChanged();
}

void AudioController::setMuted(bool muted)
{
    if (m_muted == muted) return;
    m_muted = muted;
    emit audioChanged();
}

void AudioController::extractWaveform(const QUrl &mediaUrl)
{
    m_waveformPeaks.clear();
    const QString localPath = mediaUrl.isLocalFile() ? mediaUrl.toLocalFile() : mediaUrl.toString();
    if (!QFileInfo::exists(localPath)) {
        emit waveformChanged();
        return;
    }

    // Decode mono 8kHz signed 16-bit PCM peaks via FFmpeg CLI for genuine audio waveform display
    QProcess proc;
    proc.start(QStringLiteral("ffmpeg"), {
        QStringLiteral("-v"), QStringLiteral("quiet"),
        QStringLiteral("-i"), localPath,
        QStringLiteral("-ac"), QStringLiteral("1"),
        QStringLiteral("-ar"), QStringLiteral("8000"),
        QStringLiteral("-f"), QStringLiteral("s16le"),
        QStringLiteral("pipe:1")
    });

    if (proc.waitForFinished(5000) && proc.exitCode() == 0) {
        const QByteArray raw = proc.readAllStandardOutput();
        const int totalSamples = raw.size() / static_cast<int>(sizeof(int16_t));
        if (totalSamples > 0) {
            constexpr int kBars = 96;
            const int samplesPerBar = std::max(1, totalSamples / kBars);
            const auto *samples = reinterpret_cast<const int16_t *>(raw.constData());

            for (int b = 0; b < kBars; ++b) {
                const int start = b * samplesPerBar;
                const int end = std::min(totalSamples, start + samplesPerBar);
                double peak = 0.0;
                for (int i = start; i < end; ++i) {
                    peak = std::max(peak, std::abs(static_cast<double>(samples[i])) / 32768.0);
                }
                m_waveformPeaks.append(peak);
            }
        }
    }

    emit waveformChanged();
}

void AudioController::resetAudio()
{
    m_masterVolume = 0.85;
    m_gainDb = 0.0;
    m_pan = 0.0;
    m_muted = false;
    emit audioChanged();
}

} // namespace mova
