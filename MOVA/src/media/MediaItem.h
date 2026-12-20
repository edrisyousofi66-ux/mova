#pragma once

#include <QString>
#include <cstdint>

namespace mova {

struct MediaItem {
    QString id;
    QString name;
    QString filePath;
    QString category; // "video" | "image" | "audio"
    int64_t durationMs = 0;
    int64_t startTimeMs = 0;
    int64_t frameCount = 0;
    double frameRate = 30.0;
    double avgFrameRate = 30.0;
    int width = 0;
    int height = 0;
    int audioSampleRate = 0;
    int audioChannels = 0;
    bool hasAudio = false;
    bool isLive = false;
    bool isVfr = false;
    QString timeBase;
    QString codec;
    QString thumbnailPath;
};

} // namespace mova
