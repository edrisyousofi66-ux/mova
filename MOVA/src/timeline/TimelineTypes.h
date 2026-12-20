#pragma once

#include <QString>
#include <algorithm>
#include <cstdint>
#include <vector>

namespace mova {

// Strictly isolated Video/Media Transform (NEVER mutated by font controls)
struct VideoTransform {
    double posX = 0.0;
    double posY = 0.0;
    double scale = 100.0;       // percentage
    double rotation = 0.0;      // degrees
    double opacity = 100.0;     // percentage
    double cropTop = 0.0;       // percentage 0..45
    double cropRight = 0.0;
    double cropBottom = 0.0;
    double cropLeft = 0.0;
    bool flipH = false;
    bool flipV = false;
    double speed = 1.0;         // 0.25 .. 4.0
    bool reverse = false;
    bool freezeFrame = false;
    QString maskType = QStringLiteral("none"); // none | rect | circle | ellipse
    double maskFeather = 0.0;
    bool chromaKeyEnabled = false;
    QString chromaKeyColor = QStringLiteral("#00FF00");
    double chromaKeyTolerance = 0.35;
    double blurAmount = 0.0;
    double sharpenAmount = 0.0;
    double denoiseAmount = 0.0;
};

// Strictly isolated Text Layer Properties (NEVER mutates VideoTransform)
struct TextLayerProperties {
    QString content;
    QString fontFamily = QStringLiteral("Segoe UI");
    int fontSizePx = 42;
    int fontWeight = 700;
    QString color = QStringLiteral("#FFFFFF");
    bool shadowEnabled = true;
    double strokeWidth = 0.0;
    QString strokeColor = QStringLiteral("#000000");
    QString bgColor = QStringLiteral("#000000");
    double bgOpacity = 0.0;
    double textPosX = 50.0;     // percentage 0..100
    double textPosY = 80.0;     // percentage 0..100
    double textRotation = 0.0;
    double textOpacity = 100.0;
    double textScale = 100.0;
    QString animation = QStringLiteral("none"); // none | fade | slideUp | typewriter | pop
};

struct ColorGradeParams {
    double exposure = 0.0;      // -2.0 .. +2.0
    double contrast = 0.0;      // -100 .. +100
    double brightness = 0.0;    // -100 .. +100
    double saturation = 0.0;    // -100 .. +100
    double temperature = 0.0;   // -100 .. +100
    double tint = 0.0;          // -100 .. +100
    double highlights = 0.0;    // -100 .. +100
    double shadows = 0.0;       // -100 .. +100
    double whites = 0.0;        // -100 .. +100
    double blacks = 0.0;        // -100 .. +100
    double hslHue = 0.0;        // -180 .. +180
    double hslSat = 0.0;        // -100 .. +100
    double hslLight = 0.0;      // -100 .. +100
    double vignette = 0.0;      // 0 .. 100
    QString lutFilePath;
};

struct AudioClipParams {
    double volume = 100.0;      // 0..200
    double gainDb = 0.0;        // -24..+12
    double pan = 0.0;           // -1..+1
    int fadeInMs = 0;
    int fadeOutMs = 0;
    double noiseReduction = 0.0; // 0..100
    double eqLow = 0.0;         // -12..+12 dB
    double eqMid = 0.0;
    double eqHigh = 0.0;
};

struct ClipKeyframe {
    int64_t timeOffsetMs = 0;
    double posX = 0.0;
    double posY = 0.0;
    double scale = 100.0;
    double rotation = 0.0;
    double opacity = 100.0;
    double volume = 100.0;
};

struct KeyframeSnapshot {
    double posX = 0.0;
    double posY = 0.0;
    double scale = 100.0;
    double rotation = 0.0;
    double opacity = 100.0;
    double volume = 100.0;
};

struct TransitionAttachment {
    QString transitionId;       // e.g. "cross_dissolve", "dip_black", or custom ID
    int durationMs = 800;
    QString direction = QStringLiteral("left"); // left | right | up | down
    double intensity = 100.0;
    QString easing = QStringLiteral("easeInOut");
};

struct TimelineTrack {
    int index = 0;
    QString id;
    QString name;
    QString type; // "video" | "audio" | "text"
    bool muted = false;
    bool locked = false;
    bool hidden = false;
};

struct TimelineClip {
    QString id;
    QString mediaId;
    QString groupId;
    QString name;
    int trackIndex = 0;
    QString trackType = QStringLiteral("video");
    int64_t startMs = 0;
    int64_t inPointMs = 0;
    int64_t durationMs = 5000;
    QString effectId = QStringLiteral("none");

    // Legacy compatibility fields mirrored from videoTransform for SQLite schema stability
    double posX = 0.0;
    double posY = 0.0;
    double scale = 100.0;
    double rotation = 0.0;
    double opacity = 100.0;
    double volume = 100.0;
    QString textContent;

    // Decoupled Advanced Modules
    VideoTransform video;
    TextLayerProperties text;
    ColorGradeParams color;
    AudioClipParams audio;
    TransitionAttachment transitionIn;
    std::vector<ClipKeyframe> keyframes;
};

class KeyframeEvaluator {
public:
    static KeyframeSnapshot interpolate(const TimelineClip &clip, int64_t timeOffsetMs) {
        KeyframeSnapshot base{
            clip.video.posX,
            clip.video.posY,
            clip.video.scale,
            clip.video.rotation,
            clip.video.opacity,
            clip.audio.volume
        };
        if (clip.keyframes.empty()) return base;

        std::vector<ClipKeyframe> sorted = clip.keyframes;
        std::sort(sorted.begin(), sorted.end(), [](const ClipKeyframe &a, const ClipKeyframe &b) {
            return a.timeOffsetMs < b.timeOffsetMs;
        });

        if (timeOffsetMs <= sorted.front().timeOffsetMs) {
            const auto &k = sorted.front();
            return {k.posX, k.posY, k.scale, k.rotation, k.opacity, k.volume};
        }
        if (timeOffsetMs >= sorted.back().timeOffsetMs) {
            const auto &k = sorted.back();
            return {k.posX, k.posY, k.scale, k.rotation, k.opacity, k.volume};
        }

        for (size_t i = 0; i + 1 < sorted.size(); ++i) {
            const auto &a = sorted[i];
            const auto &b = sorted[i + 1];
            if (timeOffsetMs >= a.timeOffsetMs && timeOffsetMs <= b.timeOffsetMs) {
                const int64_t span = std::max<int64_t>(1, b.timeOffsetMs - a.timeOffsetMs);
                const double t = static_cast<double>(timeOffsetMs - a.timeOffsetMs) / static_cast<double>(span);
                auto lerp = [t](double v0, double v1) { return v0 + (v1 - v0) * t; };
                return {
                    lerp(a.posX, b.posX),
                    lerp(a.posY, b.posY),
                    lerp(a.scale, b.scale),
                    lerp(a.rotation, b.rotation),
                    lerp(a.opacity, b.opacity),
                    lerp(a.volume, b.volume)
                };
            }
        }
        return base;
    }
};

} // namespace mova
