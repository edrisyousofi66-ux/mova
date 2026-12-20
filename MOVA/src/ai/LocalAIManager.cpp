#include "LocalAIManager.h"

#include <QFileInfo>
#include <QRegularExpression>
#include <QStandardPaths>

namespace mova {

LocalAIManager::LocalAIManager(QObject *parent)
    : QObject(parent)
{
}

bool LocalAIManager::whisperAvailable() const
{
    return !QStandardPaths::findExecutable(QStringLiteral("whisper-cli")).isEmpty() ||
           !QStandardPaths::findExecutable(QStringLiteral("main")).isEmpty();
}

QVariantList LocalAIManager::detectSilences(const QString &mediaPath, double noiseDb, double minDurationSec)
{
    QVariantList intervals;
    if (!QFileInfo::exists(mediaPath)) return intervals;

    m_busy = true;
    m_statusMessage = QStringLiteral("Analyzing audio silence segments via FFmpeg silencedetect...");
    emit stateChanged();

    QProcess proc;
    proc.start(QStringLiteral("ffmpeg"), {
        QStringLiteral("-i"), mediaPath,
        QStringLiteral("-af"), QStringLiteral("silencedetect=noise=%1dB:d=%2").arg(noiseDb).arg(minDurationSec),
        QStringLiteral("-f"), QStringLiteral("null"), QStringLiteral("-")
    });

    if (proc.waitForFinished(15000)) {
        const QString errOut = QString::fromUtf8(proc.readAllStandardError());
        QRegularExpression rxStart(QStringLiteral("silence_start:\\s*([0-9.]+)"));
        QRegularExpression rxEnd(QStringLiteral("silence_end:\\s*([0-9.]+)"));

        double currentStart = -1.0;
        for (const QString &line : errOut.split(QLatin1Char('\n'))) {
            auto ms = rxStart.match(line);
            if (ms.hasMatch()) currentStart = ms.captured(1).toDouble();
            auto me = rxEnd.match(line);
            if (me.hasMatch() && currentStart >= 0.0) {
                const double endSec = me.captured(1).toDouble();
                intervals.append(QVariantMap{
                    {QStringLiteral("startMs"), static_cast<qint64>(currentStart * 1000.0)},
                    {QStringLiteral("endMs"), static_cast<qint64>(endSec * 1000.0)}
                });
                currentStart = -1.0;
            }
        }
    }

    m_busy = false;
    m_statusMessage = QStringLiteral("Detected %1 silent segment(s).").arg(intervals.size());
    emit stateChanged();
    return intervals;
}

QVariantList LocalAIManager::detectScenes(const QString &mediaPath, double threshold)
{
    QVariantList cuts;
    if (!QFileInfo::exists(mediaPath)) return cuts;

    m_busy = true;
    m_statusMessage = QStringLiteral("Analyzing video scene boundaries via FFmpeg...");
    emit stateChanged();

    QProcess proc;
    proc.start(QStringLiteral("ffmpeg"), {
        QStringLiteral("-i"), mediaPath,
        QStringLiteral("-vf"), QStringLiteral("select='gt(scene,%1)',showinfo").arg(threshold),
        QStringLiteral("-f"), QStringLiteral("null"), QStringLiteral("-")
    });

    if (proc.waitForFinished(25000)) {
        const QString errOut = QString::fromUtf8(proc.readAllStandardError());
        QRegularExpression rxPts(QStringLiteral("pts_time:([0-9.]+)"));
        for (const QString &line : errOut.split(QLatin1Char('\n'))) {
            auto m = rxPts.match(line);
            if (m.hasMatch()) {
                cuts.append(static_cast<qint64>(m.captured(1).toDouble() * 1000.0));
            }
        }
    }

    m_busy = false;
    m_statusMessage = QStringLiteral("Detected %1 scene cut(s).").arg(cuts.size());
    emit stateChanged();
    return cuts;
}

QVariantMap LocalAIManager::computeSmartReframe(int srcWidth, int srcHeight, const QString &targetAspect)
{
    double targetRatio = 16.0 / 9.0;
    if (targetAspect == QStringLiteral("9:16")) targetRatio = 9.0 / 16.0;
    else if (targetAspect == QStringLiteral("1:1")) targetRatio = 1.0;
    else if (targetAspect == QStringLiteral("4:5")) targetRatio = 4.0 / 5.0;

    const double srcRatio = (srcHeight > 0) ? (static_cast<double>(srcWidth) / srcHeight) : (16.0 / 9.0);
    double scale = 100.0;
    if (srcRatio > targetRatio) {
        scale = (srcRatio / targetRatio) * 100.0;
    } else {
        scale = (targetRatio / srcRatio) * 100.0;
    }
    return {
        {QStringLiteral("scale"), std::min(220.0, scale)},
        {QStringLiteral("posX"), 0.0},
        {QStringLiteral("posY"), 0.0}
    };
}

QString LocalAIManager::buildVoiceEnhancementFilter() const
{
    return QStringLiteral("highpass=f=85,afftdn=nf=-25,equalizer=f=2800:t=q:w=1.2:g=3.5,acompressor=threshold=-18dB:ratio=3:attack=10:release=120");
}

bool LocalAIManager::runLocalWhisperSubtitles(const QString &mediaPath, const QString &modelBinPath, const QString &outputSrtPath)
{
    const QString exe = QStandardPaths::findExecutable(QStringLiteral("whisper-cli"));
    if (exe.isEmpty() || !QFileInfo::exists(modelBinPath)) {
        m_statusMessage = QStringLiteral("Optional local module whisper.cpp (whisper-cli + ggml model) not installed.");
        emit stateChanged();
        return false;
    }

    QProcess proc;
    proc.start(exe, {QStringLiteral("-m"), modelBinPath, QStringLiteral("-f"), mediaPath, QStringLiteral("-osrt"), QStringLiteral("-of"), outputSrtPath});
    const bool ok = proc.waitForFinished(120000) && proc.exitCode() == 0;
    m_statusMessage = ok ? QStringLiteral("Local Whisper subtitles generated.") : QStringLiteral("Local Whisper execution failed.");
    emit stateChanged();
    return ok;
}

} // namespace mova
