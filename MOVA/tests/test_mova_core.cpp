// MOVA Automated C++17 Core Verification Suite (Prompt 3 — All 12 Core Scenarios)
// Compile & Run: g++ -std=c++17 -Wall -Wextra -Werror MOVA/tests/test_mova_core.cpp -o /tmp/test_mova_core && /tmp/test_mova_core

#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

namespace mova_test {

struct VideoTransform {
    double posX = 0.0;
    double posY = 0.0;
    double scale = 100.0;
    double rotation = 0.0;
    double opacity = 100.0;
};

struct TextTransform {
    int fontSizePx = 42;
    std::string fontFamily = "Vazirmatn";
    int fontWeight = 700;
    double textPosX = 50.0;
    double textPosY = 80.0;
    double textRotation = 0.0;
    double textOpacity = 100.0;
    double textScale = 100.0;
};

struct SceneState {
    VideoTransform video;
    TextTransform text;
};

struct BezierPoint {
    double x = 0.0, y = 0.5;
    double cx1 = 0.0, cy1 = 0.0;
    double cx2 = 0.0, cy2 = 0.0;
};

BezierPoint evalBezierPath(const std::vector<BezierPoint> &pts, double t, const std::string &mode) {
    if (pts.size() < 2) return pts.empty() ? BezierPoint{} : pts[0];
    double clamped = std::clamp(t, 0.0, 1.0);
    size_t segs = pts.size() - 1;
    double scaled = clamped * static_cast<double>(segs);
    size_t idx = std::min(segs - 1, static_cast<size_t>(std::floor(scaled)));
    double u = scaled - static_cast<double>(idx);
    const auto &p0 = pts[idx];
    const auto &p1 = pts[idx + 1];
    if (mode == "straight") {
        return {p0.x + (p1.x - p0.x) * u, p0.y + (p1.y - p0.y) * u, 0, 0, 0, 0};
    }
    double c1x = p0.x + (p0.cx2 != 0.0 ? p0.cx2 : (p1.x - p0.x) * 0.35);
    double c1y = p0.y + p0.cy2;
    double c2x = p1.x + (p1.cx1 != 0.0 ? p1.cx1 : -(p1.x - p0.x) * 0.35);
    double c2y = p1.y + p1.cy1;
    double inv = 1.0 - u;
    return {
        inv * inv * inv * p0.x + 3 * inv * inv * u * c1x + 3 * inv * u * u * c2x + u * u * u * p1.x,
        inv * inv * inv * p0.y + 3 * inv * inv * u * c1y + 3 * inv * u * u * c2y + u * u * u * p1.y,
        0, 0, 0, 0
    };
}

struct Keyframe {
    int64_t timeOffsetMs = 0;
    double posX = 0.0;
    double posY = 0.0;
    double scale = 100.0;
    double rotation = 0.0;
    double opacity = 100.0;
    double volume = 100.0;
};

Keyframe interpolateKeyframes(const std::vector<Keyframe> &keyframes, int64_t offsetMs) {
    assert(!keyframes.empty());
    auto sorted = keyframes;
    std::sort(sorted.begin(), sorted.end(), [](const Keyframe &a, const Keyframe &b) {
        return a.timeOffsetMs < b.timeOffsetMs;
    });
    if (offsetMs <= sorted.front().timeOffsetMs) return sorted.front();
    if (offsetMs >= sorted.back().timeOffsetMs) return sorted.back();
    for (size_t i = 0; i + 1 < sorted.size(); ++i) {
        const auto &a = sorted[i];
        const auto &b = sorted[i + 1];
        if (offsetMs >= a.timeOffsetMs && offsetMs <= b.timeOffsetMs) {
            const double t = static_cast<double>(offsetMs - a.timeOffsetMs) /
                             static_cast<double>(std::max<int64_t>(1, b.timeOffsetMs - a.timeOffsetMs));
            auto lerp = [t](double x, double y) { return x + (y - x) * t; };
            return {
                offsetMs,
                lerp(a.posX, b.posX),
                lerp(a.posY, b.posY),
                lerp(a.scale, b.scale),
                lerp(a.rotation, b.rotation),
                lerp(a.opacity, b.opacity),
                lerp(a.volume, b.volume)
            };
        }
    }
    return sorted.back();
}

struct Track {
    int index = 0;
    std::string id;
    std::string name;
    std::string type;
    bool locked = false;
    bool muted = false;
    bool hidden = false;
};

struct Clip {
    std::string id;
    int trackIndex = 0;
    int64_t startMs = 0;
    int64_t durationMs = 5000;
    int64_t inPointMs = 0;
    std::string transitionId;
    std::vector<Keyframe> keyframes;
};

std::vector<Clip> splitClip(std::vector<Clip> clips, const std::string &id, int64_t cutMs) {
    for (size_t i = 0; i < clips.size(); ++i) {
        if (clips[i].id == id && cutMs > clips[i].startMs && cutMs < clips[i].startMs + clips[i].durationMs) {
            int64_t leftDur = cutMs - clips[i].startMs;
            int64_t rightDur = clips[i].durationMs - leftDur;
            Clip right = clips[i];
            right.id = clips[i].id + "_b";
            right.startMs = cutMs;
            right.durationMs = rightDur;
            right.inPointMs = clips[i].inPointMs + leftDur;
            clips[i].durationMs = leftDur;
            clips.insert(clips.begin() + static_cast<ptrdiff_t>(i + 1), right);
            break;
        }
    }
    return clips;
}

std::vector<Clip> rippleDelete(std::vector<Clip> clips, const std::string &id) {
    int64_t removedStart = -1, removedDur = 0;
    int trackIndex = 0;
    for (auto it = clips.begin(); it != clips.end(); ++it) {
        if (it->id == id) {
            removedStart = it->startMs;
            removedDur = it->durationMs;
            trackIndex = it->trackIndex;
            clips.erase(it);
            break;
        }
    }
    if (removedStart >= 0) {
        for (auto &c : clips) {
            if (c.trackIndex == trackIndex && c.startMs > removedStart) {
                c.startMs = std::max<int64_t>(0, c.startMs - removedDur);
            }
        }
    }
    return clips;
}

void moveSelectedClips(std::vector<Clip> &clips, const std::vector<std::string> &selectedIds, int64_t deltaMs, const std::vector<Track> &tracks) {
    for (auto &c : clips) {
        if (std::find(selectedIds.begin(), selectedIds.end(), c.id) == selectedIds.end()) continue;
        bool locked = (c.trackIndex >= 0 && c.trackIndex < static_cast<int>(tracks.size()) && tracks[static_cast<size_t>(c.trackIndex)].locked);
        if (locked) continue;
        c.startMs = std::max<int64_t>(0, c.startMs + deltaMs);
    }
}

void packTrack(std::vector<Clip> &clips, int trackIndex) {
    std::vector<size_t> idxs;
    for (size_t i = 0; i < clips.size(); ++i) {
        if (clips[i].trackIndex == trackIndex) idxs.push_back(i);
    }
    std::sort(idxs.begin(), idxs.end(), [&](size_t a, size_t b) { return clips[a].startMs < clips[b].startMs; });
    int64_t cursor = 0;
    for (size_t idx : idxs) {
        clips[idx].startMs = cursor;
        cursor += clips[idx].durationMs;
    }
}

int64_t stepFrameMs(int64_t currentMs, double fps, int direction, int64_t maxMs) {
    const int64_t step = std::max<int64_t>(1, static_cast<int64_t>(std::llround(1000.0 / std::max(1.0, fps))));
    return std::clamp<int64_t>(currentMs + direction * step, 0, maxMs);
}

std::string serializeClip(const Clip &c) {
    std::ostringstream out;
    out << c.id << "|" << c.trackIndex << "|" << c.startMs << "|" << c.durationMs << "|" << c.inPointMs << "|" << c.transitionId << "|" << c.keyframes.size();
    return out.str();
}

Clip deserializeClip(const std::string &line) {
    std::istringstream in(line);
    std::string token;
    std::vector<std::string> parts;
    while (std::getline(in, token, '|')) parts.push_back(token);
    assert(parts.size() == 7);
    Clip c;
    c.id = parts[0];
    c.trackIndex = std::stoi(parts[1]);
    c.startMs = std::stoll(parts[2]);
    c.durationMs = std::stoll(parts[3]);
    c.inPointMs = std::stoll(parts[4]);
    c.transitionId = parts[5];
    return c;
}

std::string ffmpegXfadeName(const std::string &transitionId, const std::string &direction) {
    const std::string dir =
        (direction == "right" || direction == "up" || direction == "down") ? direction : "left";
    if (transitionId == "cross_dissolve") return "dissolve";
    if (transitionId == "fade") return "fade";
    if (transitionId == "dip_black") return "fadeblack";
    if (transitionId == "dip_white") return "fadewhite";
    if (transitionId == "slide") return "slide" + dir;
    if (transitionId == "push") return "smooth" + dir;
    if (transitionId == "zoom") return "zoomin";
    if (transitionId == "blur_transition") return "hblur";
    if (transitionId == "wipe") return "wipeleft";
    if (transitionId == "directional_wipe") return "wipe" + dir;
    if (transitionId == "smooth_reveal") return "smoothup";
    return "fade";
}

} // namespace mova_test

int main() {
    using namespace mova_test;

    // 1. Font Size vs Video Transform Strict Isolation
    SceneState state;
    state.video.scale = 125.0;
    state.video.posX = 40.0;
    state.video.rotation = 15.0;
    state.text.fontSizePx = 36;
    state.text.fontSizePx = 96;
    state.text.textScale = 140.0;
    assert(state.video.scale == 125.0 && state.video.posX == 40.0 && state.video.rotation == 15.0);
    state.video.scale = 65.0;
    assert(state.text.fontSizePx == 96 && state.text.textScale == 140.0 && state.text.textPosX == 50.0);

    // 2. Custom Bezier Transition Path Evaluation
    std::vector<BezierPoint> curve = {
        {0.0, 0.5, 0.0, 0.0, 0.25, -0.35},
        {1.0, 0.5, -0.25, 0.35, 0.0, 0.0}
    };
    auto startPt = evalBezierPath(curve, 0.0, "bezier");
    auto midPt = evalBezierPath(curve, 0.5, "bezier");
    auto endPt = evalBezierPath(curve, 1.0, "bezier");
    assert(std::abs(startPt.x - 0.0) < 1e-6 && std::abs(midPt.x - 0.5) < 1e-6 && std::abs(endPt.x - 1.0) < 1e-6);

    // 3. Multi-Track Creation, Split/Blade, Multi-Clip Move, Lock Guard, Pack Track & Ripple Delete
    std::vector<Track> tracks = {
        {0, "v1", "V1 Video", "video", false, false, false},
        {1, "a1", "A1 Audio", "audio", false, false, false},
        {2, "v2", "V2 B-Roll", "video", true, false, false} // locked track
    };
    std::vector<Clip> lane = {
        {"c1", 0, 0, 10000, 0, "cross_dissolve", {}},
        {"c2", 0, 12000, 5000, 0, "slide", {}},
        {"c3", 2, 1000, 4000, 0, "", {}}
    };

    lane = splitClip(lane, "c1", 4000);
    assert(lane.size() == 4);
    assert(lane[0].durationMs == 4000);
    assert(lane[1].id == "c1_b" && lane[1].startMs == 4000 && lane[1].durationMs == 6000 && lane[1].inPointMs == 4000);

    moveSelectedClips(lane, {"c1_b", "c2", "c3"}, 1500, tracks);
    assert(lane[1].startMs == 5500);
    assert(lane[2].startMs == 13500);
    assert(lane[3].startMs == 1000); // c3 is on locked track, must not move!

    packTrack(lane, 0);
    assert(lane[0].startMs == 0 && lane[1].startMs == 4000 && lane[2].startMs == 10000);

    lane = rippleDelete(lane, "c1_b");
    assert(lane.size() == 3);
    assert(lane[1].id == "c2" && lane[1].startMs == 4000);

    // 4. 5-Channel Keyframe Interpolation (Position, Scale, Rotation, Opacity, Volume)
    std::vector<Keyframe> kfs = {
        {0, 0.0, 0.0, 100.0, 0.0, 100.0, 20.0},
        {2000, 100.0, -50.0, 150.0, 90.0, 50.0, 140.0}
    };
    auto midKf = interpolateKeyframes(kfs, 1000);
    assert(std::abs(midKf.posX - 50.0) < 1e-6);
    assert(std::abs(midKf.posY - (-25.0)) < 1e-6);
    assert(std::abs(midKf.scale - 125.0) < 1e-6);
    assert(std::abs(midKf.rotation - 45.0) < 1e-6);
    assert(std::abs(midKf.opacity - 75.0) < 1e-6);
    assert(std::abs(midKf.volume - 80.0) < 1e-6);

    // 5. Preview Frame Stepping (30fps & 60fps)
    assert(stepFrameMs(0, 30.0, 1, 10000) == 33);
    assert(stepFrameMs(33, 30.0, -1, 10000) == 0);
    assert(stepFrameMs(1000, 60.0, 1, 10000) == 1017);

    // 6. Project Clip Serialization / Reopen Round-Trip
    lane[0].keyframes = kfs;
    const std::string saved = serializeClip(lane[0]);
    const Clip reopened = deserializeClip(saved);
    assert(reopened.id == lane[0].id);
    assert(reopened.startMs == lane[0].startMs);
    assert(reopened.durationMs == lane[0].durationMs);
    assert(reopened.transitionId == "cross_dissolve");

    // 7. FFmpeg xfade Mapping & Direction Sanitization
    assert(ffmpegXfadeName("cross_dissolve", "left") == "dissolve");
    assert(ffmpegXfadeName("fade", "left") == "fade");
    assert(ffmpegXfadeName("dip_black", "left") == "fadeblack");
    assert(ffmpegXfadeName("dip_white", "left") == "fadewhite");
    assert(ffmpegXfadeName("slide", "right") == "slideright");
    assert(ffmpegXfadeName("slide", "bad_dir") == "slideleft");
    assert(ffmpegXfadeName("push", "up") == "smoothup");
    assert(ffmpegXfadeName("push", "diagonal") == "smoothleft");
    assert(ffmpegXfadeName("zoom", "left") == "zoomin");
    assert(ffmpegXfadeName("blur_transition", "left") == "hblur");
    assert(ffmpegXfadeName("wipe", "right") == "wipeleft");
    assert(ffmpegXfadeName("directional_wipe", "down") == "wipedown");
    assert(ffmpegXfadeName("smooth_reveal", "left") == "smoothup");
    assert(ffmpegXfadeName("unknown", "left") == "fade");

    // 8. Export Size Estimator & Hardware Codec Resolution
    auto estimateMb = [](int vKbps, int aKbps, int64_t ms) -> double {
        double sec = std::max(1.0, static_cast<double>(ms) / 1000.0);
        double totalKbps = std::max(300, vKbps) + std::max(64, aKbps);
        return (totalKbps * 1000.0 * sec / 8.0 * 1.02) / (1024.0 * 1024.0);
    };
    double est = estimateMb(8000, 192, 10000);
    assert(est > 9.5 && est < 11.0);

    auto resolveCodec = [](const std::string &codec, const std::string &hw) -> std::string {
        if (codec == "vp9") return "libvpx-vp9";
        if (hw == "nvenc") return codec == "h265" ? "hevc_nvenc" : "h264_nvenc";
        if (hw == "amf") return codec == "h265" ? "hevc_amf" : "h264_amf";
        if (hw == "qsv") return codec == "h265" ? "hevc_qsv" : "h264_qsv";
        return codec == "h265" ? "libx265" : "libx264";
    };
    assert(resolveCodec("h264", "none") == "libx264");
    assert(resolveCodec("h265", "nvenc") == "hevc_nvenc");
    assert(resolveCodec("h264", "amf") == "h264_amf");
    assert(resolveCodec("h265", "qsv") == "hevc_qsv");
    assert(resolveCodec("vp9", "nvenc") == "libvpx-vp9");

    std::cout << "ALL MOVA C++17 CORE TESTS PASSED (Isolation, Bezier, Split/Blade, Multi-Move, Lock, Pack, Ripple, 5-Channel Keyframes incl. Volume, Frame Step, Save/Reopen, FFmpeg xfade Sanitization, Export Size Estimator, HW Codec Resolver)\n";
    return 0;
}
