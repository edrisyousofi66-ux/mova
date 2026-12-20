#pragma once

#include <QObject>
#include <QString>
#include <QVariantList>
#include <string>
#include <vector>

namespace mova {

struct SubtitleCue {
    int index = 1;
    int64_t startMs = 0;
    int64_t endMs = 3000;
    std::string text;
};

// Pure C++17 SRT Parser & Serializer (standalone unit-testable)
namespace SrtCodec {
    std::vector<SubtitleCue> parseSrt(const std::string &content);
    std::string serializeSrt(const std::vector<SubtitleCue> &cues);
    std::string formatSrtTimestamp(int64_t ms);
}

class SubtitleManager : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantList cues READ cuesVariant NOTIFY cuesChanged)
    Q_PROPERTY(QStringList systemFonts READ systemFonts CONSTANT)

public:
    explicit SubtitleManager(QObject *parent = nullptr);

    QVariantList cuesVariant() const;
    QStringList systemFonts() const;

    Q_INVOKABLE bool importSrtFile(const QString &filePath);
    Q_INVOKABLE bool exportSrtFile(const QString &filePath) const;
    Q_INVOKABLE void addCue(qint64 startMs, qint64 endMs, const QString &text);
    Q_INVOKABLE void removeCue(int index);
    Q_INVOKABLE QString activeSubtitleAt(qint64 positionMs) const;

signals:
    void cuesChanged();

private:
    std::vector<SubtitleCue> m_cues;
};

} // namespace mova
