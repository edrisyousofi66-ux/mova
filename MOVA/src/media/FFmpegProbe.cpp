#include "FFmpegProbe.h"

#include <QDir>
#include <QFileInfo>
#include <QImageReader>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QProcess>
#include <QStandardPaths>
#include <QUuid>
#include <algorithm>
#include <cmath>

#ifdef MOVA_HAS_FFMPEG
extern "C" {
#include <libavformat/avformat.h>
#include <libavcodec/avcodec.h>
}
#endif

namespace mova {

namespace {

double parseRationalFps(const QString &rat)
{
    const QStringList parts = rat.split(QLatin1Char('/'));
    if (parts.size() == 2) {
        const double num = parts[0].toDouble();
        const double den = parts[1].toDouble();
        if (den > 0.0 && num > 0.0 && std::isfinite(num / den)) {
            const double val = num / den;
            if (val >= 1.0 && val <= 240.0) return val;
        }
    }
    const double direct = rat.toDouble();
    return (std::isfinite(direct) && direct >= 1.0 && direct <= 240.0) ? direct : 0.0;
}

bool isValidDurationSec(double sec)
{
    return std::isfinite(sec) && sec > 0.0 && sec <= (48.0 * 3600.0);
}

} // namespace

QString FFmpegProbe::detectCategory(const QString &filePath)
{
    const QString ext = QFileInfo(filePath).suffix().toLower();
    static const QStringList videoExts = {QStringLiteral("mp4"), QStringLiteral("mov"), QStringLiteral("mkv"), QStringLiteral("avi"), QStringLiteral("webm"), QStringLiteral("m4v")};
    static const QStringList audioExts = {QStringLiteral("mp3"), QStringLiteral("wav"), QStringLiteral("flac"), QStringLiteral("aac"), QStringLiteral("ogg"), QStringLiteral("m4a")};
    static const QStringList imageExts = {QStringLiteral("png"), QStringLiteral("jpg"), QStringLiteral("jpeg"), QStringLiteral("webp"), QStringLiteral("bmp"), QStringLiteral("tiff")};

    if (videoExts.contains(ext)) return QStringLiteral("video");
    if (audioExts.contains(ext)) return QStringLiteral("audio");
    if (imageExts.contains(ext)) return QStringLiteral("image");
    return QStringLiteral("video");
}

MediaItem FFmpegProbe::inspectFile(const QString &filePath)
{
    QFileInfo fi(filePath);
    MediaItem item;
    item.id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    item.name = fi.fileName();
    item.filePath = fi.absoluteFilePath();
    item.category = detectCategory(filePath);

    if (item.category == QStringLiteral("image")) {
        QImageReader reader(filePath);
        const QSize sz = reader.size();
        item.width = sz.isValid() ? sz.width() : 1920;
        item.height = sz.isValid() ? sz.height() : 1080;
        item.durationMs = 5000;
        item.codec = fi.suffix().toUpper();
        item.thumbnailPath = item.filePath;
        return item;
    }

    double bestDurSec = 0.0;

#ifdef MOVA_HAS_FFMPEG
    AVFormatContext *fmtCtx = nullptr;
    const QByteArray utf8Path = filePath.toUtf8();
    if (avformat_open_input(&fmtCtx, utf8Path.constData(), nullptr, nullptr) == 0) {
        if (avformat_find_stream_info(fmtCtx, nullptr) >= 0) {
            if (fmtCtx->duration != AV_NOPTS_VALUE && fmtCtx->duration > 0) {
                const double fmtSec = static_cast<double>(fmtCtx->duration) / static_cast<double>(AV_TIME_BASE);
                if (isValidDurationSec(fmtSec)) bestDurSec = fmtSec;
            }
            if (fmtCtx->start_time != AV_NOPTS_VALUE && fmtCtx->start_time > 0) {
                item.startTimeMs = (fmtCtx->start_time * 1000) / AV_TIME_BASE;
            }
            for (unsigned int i = 0; i < fmtCtx->nb_streams; ++i) {
                const AVStream *st = fmtCtx->streams[i];
                const AVCodecParameters *par = st->codecpar;
                if (st->duration != AV_NOPTS_VALUE && st->duration > 0 && st->time_base.den > 0) {
                    const double stSec = static_cast<double>(st->duration) * av_q2d(st->time_base);
                    if (isValidDurationSec(stSec)) bestDurSec = std::max(bestDurSec, stSec);
                }
                if (par->codec_type == AVMEDIA_TYPE_VIDEO && item.width == 0) {
                    item.width = par->width;
                    item.height = par->height;
                    if (st->r_frame_rate.den > 0 && st->r_frame_rate.num > 0) {
                        item.frameRate = av_q2d(st->r_frame_rate);
                    }
                    if (st->avg_frame_rate.den > 0 && st->avg_frame_rate.num > 0) {
                        item.avgFrameRate = av_q2d(st->avg_frame_rate);
                    }
                    item.isVfr = std::abs(item.frameRate - item.avgFrameRate) > 0.5;
                    item.frameCount = st->nb_frames > 0 ? st->nb_frames : 0;
                    item.timeBase = QStringLiteral("%1/%2").arg(st->time_base.num).arg(st->time_base.den);
                    const AVCodecDescriptor *desc = avcodec_descriptor_get(par->codec_id);
                    if (desc && desc->name) item.codec = QString::fromUtf8(desc->name).toUpper();
                } else if (par->codec_type == AVMEDIA_TYPE_AUDIO) {
                    item.hasAudio = true;
                    item.audioSampleRate = par->sample_rate;
                    item.audioChannels = par->ch_layout.nb_channels;
                    if (item.codec.isEmpty()) {
                        const AVCodecDescriptor *desc = avcodec_descriptor_get(par->codec_id);
                        if (desc && desc->name) item.codec = QString::fromUtf8(desc->name).toUpper();
                    }
                }
            }
        }
        avformat_close_input(&fmtCtx);
    }
#else
    QProcess proc;
    proc.start(QStringLiteral("ffprobe"), {
        QStringLiteral("-v"), QStringLiteral("quiet"),
        QStringLiteral("-print_format"), QStringLiteral("json"),
        QStringLiteral("-show_format"), QStringLiteral("-show_streams"),
        filePath
    });
    if (proc.waitForFinished(4500) && proc.exitCode() == 0) {
        const QJsonDocument doc = QJsonDocument::fromJson(proc.readAllStandardOutput());
        const QJsonObject root = doc.object();
        const QJsonObject fmt = root.value(QStringLiteral("format")).toObject();
        const double fmtSec = fmt.value(QStringLiteral("duration")).toString().toDouble();
        if (isValidDurationSec(fmtSec)) bestDurSec = fmtSec;
        const double fmtStart = fmt.value(QStringLiteral("start_time")).toString().toDouble();
        if (std::isfinite(fmtStart) && fmtStart > 0.0) {
            item.startTimeMs = static_cast<int64_t>(std::llround(fmtStart * 1000.0));
        }

        const QJsonArray streams = root.value(QStringLiteral("streams")).toArray();
        for (const auto &v : streams) {
            const QJsonObject s = v.toObject();
            const double stSec = s.value(QStringLiteral("duration")).toString().toDouble();
            if (isValidDurationSec(stSec)) bestDurSec = std::max(bestDurSec, stSec);

            const QString type = s.value(QStringLiteral("codec_type")).toString();
            if (type == QStringLiteral("video") && item.width == 0) {
                item.width = s.value(QStringLiteral("width")).toInt();
                item.height = s.value(QStringLiteral("height")).toInt();
                item.codec = s.value(QStringLiteral("codec_name")).toString().toUpper();
                const double rFps = parseRationalFps(s.value(QStringLiteral("r_frame_rate")).toString());
                const double aFps = parseRationalFps(s.value(QStringLiteral("avg_frame_rate")).toString());
                if (rFps > 0.0) item.frameRate = rFps;
                if (aFps > 0.0) item.avgFrameRate = aFps;
                item.isVfr = (rFps > 0.0 && aFps > 0.0 && std::abs(rFps - aFps) > 0.5);
                item.frameCount = s.value(QStringLiteral("nb_frames")).toString().toLongLong();
                item.timeBase = s.value(QStringLiteral("time_base")).toString();
            } else if (type == QStringLiteral("audio")) {
                item.hasAudio = true;
                item.audioSampleRate = s.value(QStringLiteral("sample_rate")).toString().toInt();
                item.audioChannels = s.value(QStringLiteral("channels")).toInt();
                if (item.codec.isEmpty()) {
                    item.codec = s.value(QStringLiteral("codec_name")).toString().toUpper();
                }
            }
        }
    }
#endif

    if (isValidDurationSec(bestDurSec)) {
        item.durationMs = static_cast<int64_t>(std::llround(bestDurSec * 1000.0));
        item.isLive = false;
    } else if (item.frameCount > 0 && item.frameRate > 0.0) {
        item.durationMs = static_cast<int64_t>(std::llround((static_cast<double>(item.frameCount) / item.frameRate) * 1000.0));
        item.isLive = false;
    } else {
        // Do NOT pretend unknown/unbounded stream has a known finite duration
        item.durationMs = 0;
        item.isLive = filePath.startsWith(QStringLiteral("rtmp://")) ||
                      filePath.startsWith(QStringLiteral("rtsp://")) ||
                      filePath.startsWith(QStringLiteral("http://")) ||
                      filePath.startsWith(QStringLiteral("https://"));
    }

    if (item.codec.isEmpty()) {
        item.codec = fi.suffix().toUpper();
    }

    item.thumbnailPath = generateThumbnail(filePath, item.category, item.id);
    return item;
}

QString FFmpegProbe::generateThumbnail(const QString &filePath, const QString &category, const QString &id)
{
    if (category != QStringLiteral("video")) {
        return category == QStringLiteral("image") ? filePath : QString();
    }

    const QString cacheDir = QDir(QStandardPaths::writableLocation(QStandardPaths::CacheLocation))
                                 .filePath(QStringLiteral("thumbnails"));
    QDir().mkpath(cacheDir);
    const QString outPath = QDir(cacheDir).filePath(id + QStringLiteral(".jpg"));

    // Seek to 0.2s (safe even for sub-second clips!) with fallback to 0.0s
    for (const QString &ss : {QStringLiteral("0.2"), QStringLiteral("0.0")}) {
        QProcess proc;
        proc.start(QStringLiteral("ffmpeg"), {
            QStringLiteral("-y"),
            QStringLiteral("-ss"), ss,
            QStringLiteral("-i"), filePath,
            QStringLiteral("-frames:v"), QStringLiteral("1"),
            QStringLiteral("-vf"), QStringLiteral("scale=320:-1"),
            outPath
        });
        if (proc.waitForFinished(4000) && proc.exitCode() == 0 && QFileInfo::exists(outPath)) {
            return outPath;
        }
    }
    return QString();
}

} // namespace mova
