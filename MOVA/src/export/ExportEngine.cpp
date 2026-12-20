#include "ExportEngine.h"
#include "../transitions/TransitionEngine.h"

#include <QFileInfo>
#include <QRegularExpression>
#include <algorithm>
#include <cmath>

namespace mova {

namespace {

QString escapeFfmpegDrawtext(const QString &raw)
{
    QString out = raw;
    out.replace(QLatin1Char('\\'), QStringLiteral("\\\\"));
    out.replace(QLatin1Char(':'), QStringLiteral("\\:"));
    out.replace(QLatin1Char('\''), QStringLiteral("\\'"));
    out.replace(QLatin1Char('%'), QStringLiteral("\\%"));
    out.replace(QLatin1Char('\n'), QStringLiteral(" "));
    out.replace(QLatin1Char('\r'), QString());
    return out;
}

} // namespace

ExportEngine::ExportEngine(QObject *parent)
    : QObject(parent)
{
    connect(&m_process, &QProcess::readyReadStandardOutput, this, [this]() {
        const QString out = QString::fromUtf8(m_process.readAllStandardOutput());
        QRegularExpression rx(QStringLiteral("out_time_us=(\\d+)"));
        auto it = rx.globalMatch(out);
        while (it.hasNext()) {
            const qint64 us = it.next().captured(1).toLongLong();
            const double pct = std::clamp(
                (static_cast<double>(us) / 1000.0) / std::max<qint64>(1, m_totalDurationMs),
                0.0,
                1.0
            );
            m_progress = pct;
            emit progressChanged();
        }
    });

    connect(&m_process, &QProcess::readyReadStandardError, this, [this]() {
        const QString err = QString::fromUtf8(m_process.readAllStandardError()).trimmed();
        if (!err.isEmpty()) {
            m_lastError = err.right(400);
        }
    });

    connect(&m_process, QOverload<int, QProcess::ExitStatus>::of(&QProcess::finished),
            this, [this](int code, QProcess::ExitStatus status) {
        m_exporting = false;
        m_paused = false;
        const bool ok = (status == QProcess::NormalExit && code == 0);
        m_progress = ok ? 1.0 : m_progress;
        m_statusText = ok
            ? QStringLiteral("Export complete.")
            : QStringLiteral("Export stopped or failed.");
        emit progressChanged();
        emit stateChanged();
        emit exportFinished(ok, ok ? m_statusText : (m_lastError.isEmpty() ? m_statusText : m_lastError));
    });
}

ExportEngine::~ExportEngine()
{
    cancelExport();
}

double ExportEngine::estimateFileSizeMb(int videoBitrateKbps, int audioBitrateKbps, qint64 durationMs)
{
    const double durationSec = std::max(1.0, static_cast<double>(durationMs) / 1000.0);
    const double totalKbps = std::max(300, videoBitrateKbps) + std::max(64, audioBitrateKbps);
    const double bytes = (totalKbps * 1000.0 * durationSec) / 8.0 * 1.02;
    return std::round((bytes / (1024.0 * 1024.0)) * 100.0) / 100.0;
}

QString ExportEngine::resolveCodecName(const QString &videoCodec, const QString &hardwareEncoder)
{
    const QString c = videoCodec.toLower();
    const QString hw = hardwareEncoder.toLower();
    if (c == QStringLiteral("vp9")) return QStringLiteral("libvpx-vp9");
    if (hw == QStringLiteral("nvenc")) {
        return (c == QStringLiteral("h265")) ? QStringLiteral("hevc_nvenc") : QStringLiteral("h264_nvenc");
    }
    if (hw == QStringLiteral("amf")) {
        return (c == QStringLiteral("h265")) ? QStringLiteral("hevc_amf") : QStringLiteral("h264_amf");
    }
    if (hw == QStringLiteral("qsv")) {
        return (c == QStringLiteral("h265")) ? QStringLiteral("hevc_qsv") : QStringLiteral("h264_qsv");
    }
    return (c == QStringLiteral("h265")) ? QStringLiteral("libx265") : QStringLiteral("libx264");
}

QString ExportEngine::buildMultiClipFilterGraph(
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
)
{
    const int safeW = std::max(320, (width / 2) * 2);
    const int safeH = std::max(240, (height / 2) * 2);
    const int safeFps = std::max(1, static_cast<int>(std::llround(fps)));
    const QString scaleExpr = QStringLiteral(
        "scale=%1:%2:force_original_aspect_ratio=decrease,pad=%1:%2:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=%3,format=yuv420p"
    ).arg(safeW).arg(safeH).arg(safeFps);

    QStringList parts;
    const QString colorSuffix = colorFilterChain.trimmed().isEmpty()
        ? QString()
        : (QStringLiteral(",") + colorFilterChain.trimmed());

    for (int i = 0; i < videoClips.size(); ++i) {
        parts << QStringLiteral("[%1:v]%2%3[v%1]").arg(i).arg(scaleExpr, colorSuffix);
    }

    QString currentLabel = QStringLiteral("[v0]");
    double cumulativeSec = videoClips.isEmpty()
        ? 1.0
        : std::max(0.5, videoClips.first().toMap().value(QStringLiteral("durationMs"), 3000).toDouble() / 1000.0);

    for (int i = 1; i < videoClips.size(); ++i) {
        const QVariantMap cm = videoClips[i].toMap();
        const double clipDurSec = std::max(0.5, cm.value(QStringLiteral("durationMs"), 3000).toDouble() / 1000.0);
        const QString transId = cm.value(QStringLiteral("transitionId")).toString();
        const QString nextLabel = QStringLiteral("[vout%1]").arg(i);

        if (!transId.isEmpty() && transId != QStringLiteral("none")) {
            const QString dir = cm.value(QStringLiteral("direction"), QStringLiteral("left")).toString();
            const std::string xfadeName = TransitionMath::ffmpegXfadeName(transId.toStdString(), dir.toStdString());
            const double rawDur = cm.value(QStringLiteral("transitionDurationMs"), 600).toDouble() / 1000.0;
            const double durSec = std::clamp(rawDur, 0.1, std::min(cumulativeSec * 0.8, clipDurSec * 0.8));
            const double offsetSec = std::max(0.0, cumulativeSec - durSec);
            parts << QStringLiteral("%1[v%2]xfade=transition=%3:duration=%4:offset=%5%6")
                         .arg(currentLabel)
                         .arg(i)
                         .arg(QString::fromStdString(xfadeName))
                         .arg(durSec, 0, 'f', 2)
                         .arg(offsetSec, 0, 'f', 2)
                         .arg(nextLabel);
            cumulativeSec = offsetSec + clipDurSec;
        } else {
            parts << QStringLiteral("%1[v%2]concat=n=2:v=1:a=0%3").arg(currentLabel).arg(i).arg(nextLabel);
            cumulativeSec += clipDurSec;
        }
        currentLabel = nextLabel;
    }

    QStringList overlayFilters;
    for (const auto &v : textClips) {
        const QVariantMap tm = v.toMap();
        const QString txt = tm.value(QStringLiteral("content")).toString().trimmed();
        if (txt.isEmpty()) continue;
        const int fontSize = std::max(10, tm.value(QStringLiteral("fontSizePx"), 42).toInt());
        QString color = tm.value(QStringLiteral("color"), QStringLiteral("#FFFFFF")).toString();
        color.replace(QLatin1Char('#'), QStringLiteral("0x"));
        const double px = std::clamp(tm.value(QStringLiteral("posX"), 50.0).toDouble(), 0.0, 100.0);
        const double py = std::clamp(tm.value(QStringLiteral("posY"), 80.0).toDouble(), 0.0, 100.0);
        const double startSec = std::max(0.0, tm.value(QStringLiteral("startMs"), 0).toDouble() / 1000.0);
        const double endSec = std::max(startSec + 0.1,
            (tm.value(QStringLiteral("startMs"), 0).toDouble() + tm.value(QStringLiteral("durationMs"), 3000).toDouble()) / 1000.0);
        overlayFilters << QStringLiteral("drawtext=text='%1':fontcolor=%2:fontsize=%3:x=(w*%4/100)-text_w/2:y=(h*%5/100)-text_h/2:enable='between(t,%6,%7)'")
                              .arg(escapeFfmpegDrawtext(txt))
                              .arg(color)
                              .arg(fontSize)
                              .arg(px, 0, 'f', 1)
                              .arg(py, 0, 'f', 1)
                              .arg(startSec, 0, 'f', 2)
                              .arg(endSec, 0, 'f', 2);
    }

    if (!subtitlePath.trimmed().isEmpty() && QFileInfo::exists(subtitlePath)) {
        QString safeSub = subtitlePath;
        safeSub.replace(QLatin1Char('\\'), QLatin1Char('/'));
        safeSub.replace(QLatin1Char(':'), QStringLiteral("\\:"));
        safeSub.replace(QLatin1Char('\''), QStringLiteral("\\'"));
        overlayFilters << QStringLiteral("subtitles='%1'").arg(safeSub);
    }

    if (!overlayFilters.isEmpty()) {
        parts << QStringLiteral("%1%2[vfinal]").arg(currentLabel, overlayFilters.join(QLatin1Char(',')));
        currentLabel = QStringLiteral("[vfinal]");
    }
    outVideoLabel = currentLabel;

    const QString exactDurSec = QString::number(std::max(0.5, cumulativeSec), 'f', 2);
    outAudioLabel.clear();
    if (!audioClips.isEmpty()) {
        const int baseIdx = videoClips.size();
        const QString audioNorm = QStringLiteral("aresample=44100:async=1,aformat=sample_fmts=fltp:channel_layouts=stereo");
        QStringList aLabels;
        for (int i = 0; i < audioClips.size(); ++i) {
            const QVariantMap am = audioClips[i].toMap();
            QStringList chain = {audioNorm};
            const double vol = std::clamp(am.value(QStringLiteral("volume"), 100.0).toDouble() / 100.0, 0.0, 2.0);
            if (std::abs(vol - 1.0) > 0.02) {
                chain << QStringLiteral("volume=%1").arg(vol, 0, 'f', 2);
            }
            const qint64 startMs = std::max<qint64>(0, am.value(QStringLiteral("startMs"), 0).toLongLong());
            if (startMs > 10) {
                chain << QStringLiteral("adelay=%1|%1").arg(startMs);
            }
            const QString lbl = QStringLiteral("[a%1]").arg(i);
            parts << QStringLiteral("[%1:a]%2%3").arg(baseIdx + i).arg(chain.join(QLatin1Char(',')), lbl);
            aLabels << lbl;
        }
        if (audioClips.size() == 1) {
            parts << QStringLiteral("%1apad=whole_dur=%2,atrim=0:%2,asetpts=PTS-STARTPTS[aout]")
                         .arg(aLabels.first(), exactDurSec);
        } else {
            parts << QStringLiteral("%1amix=inputs=%2:duration=longest:dropout_transition=2:normalize=0,apad=whole_dur=%3,atrim=0:%3,asetpts=PTS-STARTPTS[aout]")
                         .arg(aLabels.join(QString()))
                         .arg(audioClips.size())
                         .arg(exactDurSec);
        }
        outAudioLabel = QStringLiteral("[aout]");
    }

    return parts.join(QLatin1Char(';'));
}

bool ExportEngine::startExport(
    const QString &inputMediaPath,
    const QString &outputPath,
    const QString &container,
    const QString &videoCodec,
    int width,
    int height,
    double fps,
    int bitrateKbps,
    const QString &videoFilterChain,
    const QString &audioFilterChain,
    qint64 totalDurationMs
)
{
    if (m_exporting) return false;
    m_lastError.clear();
    m_totalDurationMs = std::max<qint64>(1000, totalDurationMs);
    m_progress = 0.0;
    m_exporting = true;
    m_paused = false;
    m_statusText = QStringLiteral("Encoding %1 (%2)...").arg(container.toUpper(), videoCodec.toUpper());
    emit progressChanged();
    emit stateChanged();

    const QString codecLib = resolveCodecName(videoCodec, QStringLiteral("none"));
    const int safeW = std::max(320, (width / 2) * 2);
    const int safeH = std::max(240, (height / 2) * 2);

    QString vf = QStringLiteral("scale=%1:%2:force_original_aspect_ratio=decrease,pad=%1:%2:(ow-iw)/2:(oh-ih)/2,setsar=1")
                     .arg(safeW).arg(safeH);
    if (!videoFilterChain.trimmed().isEmpty()) {
        vf += QStringLiteral(",") + videoFilterChain.trimmed();
    }

    QStringList args = {
        QStringLiteral("-y"),
        QStringLiteral("-i"), inputMediaPath,
        QStringLiteral("-vf"), vf,
        QStringLiteral("-r"), QString::number(fps),
        QStringLiteral("-c:v"), codecLib,
        QStringLiteral("-b:v"), QStringLiteral("%1k").arg(std::max(500, bitrateKbps)),
        QStringLiteral("-pix_fmt"), QStringLiteral("yuv420p"),
        QStringLiteral("-c:a"), QStringLiteral("aac"),
        QStringLiteral("-b:a"), QStringLiteral("192k"),
        QStringLiteral("-progress"), QStringLiteral("pipe:1"),
        QStringLiteral("-nostats")
    };

    if (!audioFilterChain.trimmed().isEmpty()) {
        args << QStringLiteral("-af") << audioFilterChain.trimmed();
    }
    const QString lowerContainer = container.toLower();
    if (lowerContainer == QStringLiteral("mp4") || lowerContainer == QStringLiteral("mov")) {
        args << QStringLiteral("-movflags") << QStringLiteral("+faststart");
    }
    args << outputPath;

    m_process.start(QStringLiteral("ffmpeg"), args);
    return m_process.waitForStarted(3000);
}

bool ExportEngine::startProjectExport(
    const QVariantList &videoClips,
    const QVariantList &audioClips,
    const QVariantList &textClips,
    const QString &outputPath,
    const QString &container,
    const QString &videoCodec,
    const QString &hardwareEncoder,
    int width,
    int height,
    double fps,
    int videoBitrateKbps,
    int audioBitrateKbps,
    const QString &colorFilterChain,
    const QString &subtitlePath,
    qint64 totalDurationMs
)
{
    if (m_exporting || videoClips.isEmpty()) return false;

    m_lastError.clear();
    m_totalDurationMs = std::max<qint64>(1000, totalDurationMs);
    m_progress = 0.0;
    m_exporting = true;
    m_paused = false;
    m_statusText = QStringLiteral("Exporting %1 (%2 / %3)...")
                       .arg(container.toUpper(), videoCodec.toUpper(), hardwareEncoder.toUpper());
    emit progressChanged();
    emit stateChanged();

    QString outVideoLabel;
    QString outAudioLabel;
    const QString graph = buildMultiClipFilterGraph(
        videoClips, audioClips, textClips, width, height, fps,
        colorFilterChain, subtitlePath, outVideoLabel, outAudioLabel
    );

    QStringList args = {QStringLiteral("-y")};
    for (const auto &vc : videoClips) {
        args << QStringLiteral("-i") << vc.toMap().value(QStringLiteral("path")).toString();
    }
    for (const auto &ac : audioClips) {
        args << QStringLiteral("-i") << ac.toMap().value(QStringLiteral("path")).toString();
    }

    args << QStringLiteral("-filter_complex") << graph;
    args << QStringLiteral("-map") << outVideoLabel;
    if (!outAudioLabel.isEmpty()) {
        args << QStringLiteral("-map") << outAudioLabel;
    } else {
        args << QStringLiteral("-map") << QStringLiteral("0:a?");
    }

    const QString codecLib = resolveCodecName(videoCodec, hardwareEncoder);
    const int safeAudioKbps = std::clamp(audioBitrateKbps, 64, 320);
    const QString exactDurSec = QString::number(std::max(0.5, static_cast<double>(m_totalDurationMs) / 1000.0), 'f', 2);

    args << QStringLiteral("-t") << exactDurSec
         << QStringLiteral("-r") << QString::number(fps)
         << QStringLiteral("-c:v") << codecLib
         << QStringLiteral("-b:v") << QStringLiteral("%1k").arg(std::max(500, videoBitrateKbps))
         << QStringLiteral("-pix_fmt") << QStringLiteral("yuv420p")
         << QStringLiteral("-c:a") << QStringLiteral("aac")
         << QStringLiteral("-ar") << QStringLiteral("44100")
         << QStringLiteral("-ac") << QStringLiteral("2")
         << QStringLiteral("-b:a") << QStringLiteral("%1k").arg(safeAudioKbps)
         << QStringLiteral("-progress") << QStringLiteral("pipe:1")
         << QStringLiteral("-nostats");

    const QString lowerContainer = container.toLower();
    if (lowerContainer == QStringLiteral("mp4") || lowerContainer == QStringLiteral("mov")) {
        args << QStringLiteral("-movflags") << QStringLiteral("+faststart");
    }
    args << outputPath;

    m_process.start(QStringLiteral("ffmpeg"), args);
    return m_process.waitForStarted(3000);
}

void ExportEngine::cancelExport()
{
    if (m_process.state() != QProcess::NotRunning) {
        m_process.kill();
        m_process.waitForFinished(2000);
    }
    m_exporting = false;
    m_paused = false;
    m_statusText = QStringLiteral("Export cancelled.");
    emit stateChanged();
}

} // namespace mova
