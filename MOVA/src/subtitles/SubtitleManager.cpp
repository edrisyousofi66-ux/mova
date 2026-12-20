#include "SubtitleManager.h"

#include <QFile>
#include <QFontDatabase>
#include <QUrl>
#include <algorithm>
#include <cstdio>
#include <sstream>

namespace mova {

namespace SrtCodec {

static int64_t parseTimestamp(const std::string &ts)
{
    int h = 0, m = 0, s = 0, ms = 0;
    if (std::sscanf(ts.c_str(), "%d:%d:%d,%d", &h, &m, &s, &ms) == 4 ||
        std::sscanf(ts.c_str(), "%d:%d:%d.%d", &h, &m, &s, &ms) == 4) {
        return static_cast<int64_t>(h) * 3600000 +
               static_cast<int64_t>(m) * 60000 +
               static_cast<int64_t>(s) * 1000 + ms;
    }
    return 0;
}

std::string formatSrtTimestamp(int64_t ms)
{
    const int64_t safe = std::max<int64_t>(0, ms);
    const int h = static_cast<int>(safe / 3600000);
    const int m = static_cast<int>((safe % 3600000) / 60000);
    const int s = static_cast<int>((safe % 60000) / 1000);
    const int rem = static_cast<int>(safe % 1000);
    char buf[32];
    std::snprintf(buf, sizeof(buf), "%02d:%02d:%02d,%03d", h, m, s, rem);
    return std::string(buf);
}

std::vector<SubtitleCue> parseSrt(const std::string &content)
{
    std::vector<SubtitleCue> result;
    std::istringstream stream(content);
    std::string line;
    SubtitleCue current;
    int state = 0; // 0=expect index/time, 1=expect time, 2=collect text

    auto flush = [&]() {
        if (!current.text.empty()) {
            current.index = static_cast<int>(result.size()) + 1;
            result.push_back(current);
        }
        current = {};
        state = 0;
    };

    while (std::getline(stream, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (line.empty()) {
            if (state == 2) flush();
            continue;
        }
        if (line.find("-->") != std::string::npos) {
            const size_t arrow = line.find("-->");
            current.startMs = parseTimestamp(line.substr(0, arrow));
            current.endMs = parseTimestamp(line.substr(arrow + 3));
            state = 2;
        } else if (state == 2) {
            if (!current.text.empty()) current.text += "\n";
            current.text += line;
        } else {
            state = 1;
        }
    }
    if (state == 2) flush();
    return result;
}

std::string serializeSrt(const std::vector<SubtitleCue> &cues)
{
    std::ostringstream out;
    for (size_t i = 0; i < cues.size(); ++i) {
        out << (i + 1) << "\n"
            << formatSrtTimestamp(cues[i].startMs) << " --> " << formatSrtTimestamp(cues[i].endMs) << "\n"
            << cues[i].text << "\n\n";
    }
    return out.str();
}

} // namespace SrtCodec

SubtitleManager::SubtitleManager(QObject *parent)
    : QObject(parent)
{
}

QVariantList SubtitleManager::cuesVariant() const
{
    QVariantList list;
    for (const auto &c : m_cues) {
        list.append(QVariantMap{
            {QStringLiteral("index"), c.index},
            {QStringLiteral("startMs"), static_cast<qint64>(c.startMs)},
            {QStringLiteral("endMs"), static_cast<qint64>(c.endMs)},
            {QStringLiteral("text"), QString::fromStdString(c.text)}
        });
    }
    return list;
}

QStringList SubtitleManager::systemFonts() const
{
    // Returns all fonts installed on Windows 10/11 (Segoe UI, B Nazanin, Vazirmatn, etc.)
    return QFontDatabase::families();
}

bool SubtitleManager::importSrtFile(const QString &filePath)
{
    QString local = filePath.startsWith(QStringLiteral("file:///")) ? QUrl(filePath).toLocalFile() : filePath;
    QFile f(local);
    if (!f.open(QIODevice::ReadOnly | QIODevice::Text)) return false;
    const QByteArray bytes = f.readAll();
    m_cues = SrtCodec::parseSrt(std::string(bytes.constData(), static_cast<size_t>(bytes.size())));
    emit cuesChanged();
    return true;
}

bool SubtitleManager::exportSrtFile(const QString &filePath) const
{
    QString local = filePath.startsWith(QStringLiteral("file:///")) ? QUrl(filePath).toLocalFile() : filePath;
    QFile f(local);
    if (!f.open(QIODevice::WriteOnly | QIODevice::Text)) return false;
    const std::string data = SrtCodec::serializeSrt(m_cues);
    f.write(data.data(), static_cast<qint64>(data.size()));
    return true;
}

void SubtitleManager::addCue(qint64 startMs, qint64 endMs, const QString &text)
{
    SubtitleCue cue;
    cue.index = static_cast<int>(m_cues.size()) + 1;
    cue.startMs = std::max<qint64>(0, startMs);
    cue.endMs = std::max<qint64>(cue.startMs + 500, endMs);
    cue.text = text.toStdString();
    m_cues.push_back(std::move(cue));
    emit cuesChanged();
}

void SubtitleManager::removeCue(int index)
{
    if (index < 0 || index >= static_cast<int>(m_cues.size())) return;
    m_cues.erase(m_cues.begin() + index);
    emit cuesChanged();
}

QString SubtitleManager::activeSubtitleAt(qint64 positionMs) const
{
    for (const auto &c : m_cues) {
        if (positionMs >= c.startMs && positionMs <= c.endMs) {
            return QString::fromStdString(c.text);
        }
    }
    return {};
}

} // namespace mova
