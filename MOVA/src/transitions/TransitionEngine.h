#pragma once

#include <QObject>
#include <QString>
#include <QVariantList>
#include <QVariantMap>
#include <cmath>
#include <string>
#include <vector>

namespace mova {

struct BezierPoint {
    double x = 0.0;    // normalized 0..1
    double y = 0.5;    // normalized 0..1
    double cx1 = 0.0;  // control handle in
    double cy1 = 0.0;
    double cx2 = 0.0;  // control handle out
    double cy2 = 0.0;
};

struct CustomTransitionSpec {
    std::string id;
    std::string name;
    std::string pathMode = "bezier"; // "straight" | "curved" | "bezier"
    int durationMs = 1000;
    double speedMultiplier = 1.0;
    double angleDeg = 0.0;
    double intensity = 100.0;
    std::vector<BezierPoint> points;
};

struct TransitionEvalResult {
    double progress = 0.0;
    double offsetX = 0.0;
    double offsetY = 0.0;
    double opacityA = 1.0;
    double opacityB = 0.0;
    double scaleB = 1.0;
    double blurPx = 0.0;
    double rotationDeg = 0.0;
};

// Pure C++17 deterministic math core (testable standalone without Qt GUI)
namespace TransitionMath {
    double evaluateEasing(double t, const std::string &easing);
    BezierPoint evaluatePath(const std::vector<BezierPoint> &pts, double t, const std::string &mode);
    TransitionEvalResult evaluateTransition(
        const std::string &transitionId,
        double rawT,
        const std::string &direction,
        double intensity,
        const std::string &easing,
        const CustomTransitionSpec *customSpec = nullptr
    );
    std::string ffmpegXfadeName(const std::string &transitionId, const std::string &direction);
}

class TransitionEngine : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantList builtInTransitions READ builtInTransitions CONSTANT)
    Q_PROPERTY(QVariantList customTransitions READ customTransitions NOTIFY customTransitionsChanged)

public:
    explicit TransitionEngine(QObject *parent = nullptr);

    QVariantList builtInTransitions() const;
    QVariantList customTransitions() const;

    Q_INVOKABLE QString saveCustomTransition(
        const QString &name,
        const QString &pathMode,
        int durationMs,
        double speedMultiplier,
        double angleDeg,
        double intensity,
        const QVariantList &points
    );
    Q_INVOKABLE void deleteCustomTransition(const QString &id);
    Q_INVOKABLE QVariantMap evaluateForQml(
        const QString &transitionId,
        double rawT,
        const QString &direction,
        double intensity,
        const QString &easing
    ) const;

signals:
    void customTransitionsChanged();

private:
    std::vector<CustomTransitionSpec> m_customs;
};

} // namespace mova
