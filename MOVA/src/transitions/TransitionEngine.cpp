#include "TransitionEngine.h"

#include <QUuid>
#include <algorithm>

namespace mova {

namespace TransitionMath {

double evaluateEasing(double t, const std::string &easing)
{
    const double u = std::clamp(t, 0.0, 1.0);
    if (easing == "easeIn") {
        return u * u * u;
    }
    if (easing == "easeOut") {
        const double inv = 1.0 - u;
        return 1.0 - inv * inv * inv;
    }
    if (easing == "easeInOut" || easing == "cubicBezier") {
        return u < 0.5 ? 4.0 * u * u * u : 1.0 - std::pow(-2.0 * u + 2.0, 3.0) / 2.0;
    }
    return u; // linear
}

BezierPoint evaluatePath(const std::vector<BezierPoint> &pts, double t, const std::string &mode)
{
    if (pts.empty()) return {0.5, 0.5, 0, 0, 0, 0};
    if (pts.size() == 1) return pts.front();

    const double clamped = std::clamp(t, 0.0, 1.0);
    const size_t segments = pts.size() - 1;
    const double scaled = clamped * static_cast<double>(segments);
    const size_t segIdx = std::min(segments - 1, static_cast<size_t>(std::floor(scaled)));
    const double localT = scaled - static_cast<double>(segIdx);

    const BezierPoint &p0 = pts[segIdx];
    const BezierPoint &p1 = pts[segIdx + 1];

    if (mode == "straight") {
        return {
            p0.x + (p1.x - p0.x) * localT,
            p0.y + (p1.y - p0.y) * localT,
            0, 0, 0, 0
        };
    }

    // Cubic Bezier evaluation with explicit or auto-smoothed tangent handles
    const double c1x = (p0.cx2 != 0.0 || p0.cy2 != 0.0) ? (p0.x + p0.cx2) : (p0.x + (p1.x - p0.x) * 0.35);
    const double c1y = (p0.cx2 != 0.0 || p0.cy2 != 0.0) ? (p0.y + p0.cy2) : p0.y;
    const double c2x = (p1.cx1 != 0.0 || p1.cy1 != 0.0) ? (p1.x + p1.cx1) : (p1.x - (p1.x - p0.x) * 0.35);
    const double c2y = (p1.cx1 != 0.0 || p1.cy1 != 0.0) ? (p1.y + p1.cy1) : p1.y;

    const double u = 1.0 - localT;
    const double tt = localT * localT;
    const double uu = u * u;
    const double uuu = uu * u;
    const double ttt = tt * localT;

    BezierPoint out;
    out.x = uuu * p0.x + 3.0 * uu * localT * c1x + 3.0 * u * tt * c2x + ttt * p1.x;
    out.y = uuu * p0.y + 3.0 * uu * localT * c1y + 3.0 * u * tt * c2y + ttt * p1.y;
    return out;
}

TransitionEvalResult evaluateTransition(
    const std::string &transitionId,
    double rawT,
    const std::string &direction,
    double intensity,
    const std::string &easing,
    const CustomTransitionSpec *customSpec
)
{
    TransitionEvalResult res;
    const double p = evaluateEasing(rawT, easing);
    const double strength = std::clamp(intensity, 0.0, 100.0) / 100.0;
    res.progress = p;
    res.opacityA = 1.0 - p;
    res.opacityB = p;

    if (customSpec && !customSpec->points.empty()) {
        const double adjustedT = std::clamp(p * customSpec->speedMultiplier, 0.0, 1.0);
        const BezierPoint pt = evaluatePath(customSpec->points, adjustedT, customSpec->pathMode);
        res.offsetX = (pt.x - 0.5) * 200.0 * strength;
        res.offsetY = (pt.y - 0.5) * 200.0 * strength;
        res.rotationDeg = customSpec->angleDeg * (1.0 - p) * strength;
        res.opacityA = 1.0 - p;
        res.opacityB = p;
        return res;
    }

    if (transitionId == "dip_black" || transitionId == "dip_white") {
        if (p < 0.5) {
            res.opacityA = 1.0 - (p * 2.0);
            res.opacityB = 0.0;
        } else {
            res.opacityA = 0.0;
            res.opacityB = (p - 0.5) * 2.0;
        }
    } else if (transitionId == "slide" || transitionId == "push") {
        const double sign = (direction == "right" || direction == "down") ? -1.0 : 1.0;
        const bool vertical = (direction == "up" || direction == "down");
        if (vertical) res.offsetY = sign * (1.0 - p) * 100.0 * strength;
        else res.offsetX = sign * (1.0 - p) * 100.0 * strength;
        res.opacityA = 1.0;
        res.opacityB = 1.0;
    } else if (transitionId == "zoom") {
        res.scaleB = 1.0 + (1.0 - p) * 0.65 * strength;
        res.opacityA = 1.0 - p;
        res.opacityB = p;
    } else if (transitionId == "blur_transition") {
        const double bell = std::sin(p * 3.14159265358979323846);
        res.blurPx = bell * 22.0 * strength;
    } else if (transitionId == "smooth_reveal") {
        res.scaleB = 0.92 + 0.08 * p;
        res.blurPx = (1.0 - p) * 8.0 * strength;
    }

    return res;
}

std::string ffmpegXfadeName(const std::string &transitionId, const std::string &direction)
{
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

} // namespace TransitionMath

TransitionEngine::TransitionEngine(QObject *parent)
    : QObject(parent)
{
}

QVariantList TransitionEngine::builtInTransitions() const
{
    struct Entry { const char *id; const char *name; const char *desc; };
    static const Entry kEntries[] = {
        {"cross_dissolve", "Cross Dissolve", "Smooth weighted opacity cross-blend"},
        {"fade", "Fade", "Clean linear opacity dissolve"},
        {"dip_black", "Dip to Black", "Fade out through obsidian black into next clip"},
        {"dip_white", "Dip to White", "Bright flash dip through white into next clip"},
        {"slide", "Slide", "Incoming clip slides smoothly over outgoing clip"},
        {"push", "Push", "Incoming clip pushes outgoing clip out of frame"},
        {"zoom", "Zoom", "Dynamic optical scale-in transition"},
        {"blur_transition", "Blur Transition", "Optical defocus peak across cut boundary"},
        {"wipe", "Wipe", "Clean geometric curtain reveal"},
        {"directional_wipe", "Directional Wipe", "Configurable directional sweep wipe"},
        {"smooth_reveal", "Smooth Reveal", "Soft feathered reveal with subtle scale settling"}
    };

    QVariantList list;
    for (const auto &e : kEntries) {
        list.append(QVariantMap{
            {QStringLiteral("id"), QString::fromLatin1(e.id)},
            {QStringLiteral("name"), QString::fromLatin1(e.name)},
            {QStringLiteral("description"), QString::fromLatin1(e.desc)}
        });
    }
    return list;
}

QVariantList TransitionEngine::customTransitions() const
{
    QVariantList out;
    for (const auto &c : m_customs) {
        QVariantList pts;
        for (const auto &p : c.points) {
            pts.append(QVariantMap{
                {QStringLiteral("x"), p.x}, {QStringLiteral("y"), p.y},
                {QStringLiteral("cx1"), p.cx1}, {QStringLiteral("cy1"), p.cy1},
                {QStringLiteral("cx2"), p.cx2}, {QStringLiteral("cy2"), p.cy2}
            });
        }
        out.append(QVariantMap{
            {QStringLiteral("id"), QString::fromStdString(c.id)},
            {QStringLiteral("name"), QString::fromStdString(c.name)},
            {QStringLiteral("pathMode"), QString::fromStdString(c.pathMode)},
            {QStringLiteral("durationMs"), c.durationMs},
            {QStringLiteral("speedMultiplier"), c.speedMultiplier},
            {QStringLiteral("angleDeg"), c.angleDeg},
            {QStringLiteral("intensity"), c.intensity},
            {QStringLiteral("points"), pts}
        });
    }
    return out;
}

QString TransitionEngine::saveCustomTransition(
    const QString &name,
    const QString &pathMode,
    int durationMs,
    double speedMultiplier,
    double angleDeg,
    double intensity,
    const QVariantList &points
)
{
    CustomTransitionSpec spec;
    spec.id = "custom_" + QUuid::createUuid().toString(QUuid::WithoutBraces).toStdString();
    spec.name = name.trimmed().isEmpty() ? "Custom Path Transition" : name.trimmed().toStdString();
    spec.pathMode = pathMode.toStdString();
    spec.durationMs = std::clamp(durationMs, 150, 8000);
    spec.speedMultiplier = std::clamp(speedMultiplier, 0.25, 3.0);
    spec.angleDeg = std::clamp(angleDeg, -360.0, 360.0);
    spec.intensity = std::clamp(intensity, 0.0, 100.0);

    for (const auto &v : points) {
        const QVariantMap m = v.toMap();
        spec.points.push_back({
            m.value(QStringLiteral("x"), 0.5).toDouble(),
            m.value(QStringLiteral("y"), 0.5).toDouble(),
            m.value(QStringLiteral("cx1"), 0.0).toDouble(),
            m.value(QStringLiteral("cy1"), 0.0).toDouble(),
            m.value(QStringLiteral("cx2"), 0.0).toDouble(),
            m.value(QStringLiteral("cy2"), 0.0).toDouble()
        });
    }

    m_customs.push_back(spec);
    emit customTransitionsChanged();
    return QString::fromStdString(spec.id);
}

void TransitionEngine::deleteCustomTransition(const QString &id)
{
    const std::string target = id.toStdString();
    auto it = std::remove_if(m_customs.begin(), m_customs.end(),
        [&](const CustomTransitionSpec &c) { return c.id == target; });
    if (it != m_customs.end()) {
        m_customs.erase(it, m_customs.end());
        emit customTransitionsChanged();
    }
}

QVariantMap TransitionEngine::evaluateForQml(
    const QString &transitionId,
    double rawT,
    const QString &direction,
    double intensity,
    const QString &easing
) const
{
    const CustomTransitionSpec *custom = nullptr;
    const std::string idStr = transitionId.toStdString();
    for (const auto &c : m_customs) {
        if (c.id == idStr) {
            custom = &c;
            break;
        }
    }

    const auto r = TransitionMath::evaluateTransition(
        idStr, rawT, direction.toStdString(), intensity, easing.toStdString(), custom
    );
    return {
        {QStringLiteral("progress"), r.progress},
        {QStringLiteral("offsetX"), r.offsetX},
        {QStringLiteral("offsetY"), r.offsetY},
        {QStringLiteral("opacityA"), r.opacityA},
        {QStringLiteral("opacityB"), r.opacityB},
        {QStringLiteral("scaleB"), r.scaleB},
        {QStringLiteral("blurPx"), r.blurPx},
        {QStringLiteral("rotationDeg"), r.rotationDeg}
    };
}

} // namespace mova
