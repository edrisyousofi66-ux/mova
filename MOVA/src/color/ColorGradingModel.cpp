#include "ColorGradingModel.h"

#include <QFile>
#include <QFileInfo>
#include <QUrl>
#include <algorithm>

namespace mova {

ColorGradingModel::ColorGradingModel(QObject *parent)
    : QObject(parent)
{
}

void ColorGradingModel::setExposure(double v) { m_params.exposure = std::clamp(v, -2.0, 2.0); emit changed(); }
void ColorGradingModel::setContrast(double v) { m_params.contrast = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setBrightness(double v) { m_params.brightness = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setSaturation(double v) { m_params.saturation = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setTemperature(double v) { m_params.temperature = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setTint(double v) { m_params.tint = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setHighlights(double v) { m_params.highlights = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setShadows(double v) { m_params.shadows = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setWhites(double v) { m_params.whites = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setBlacks(double v) { m_params.blacks = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setHslHue(double v) { m_params.hslHue = std::clamp(v, -180.0, 180.0); emit changed(); }
void ColorGradingModel::setHslSat(double v) { m_params.hslSat = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setHslLight(double v) { m_params.hslLight = std::clamp(v, -100.0, 100.0); emit changed(); }
void ColorGradingModel::setVignette(double v) { m_params.vignette = std::clamp(v, 0.0, 100.0); emit changed(); }

bool ColorGradingModel::importCubeLut(const QString &filePath)
{
    const QString local = filePath.startsWith(QStringLiteral("file:///")) ? QUrl(filePath).toLocalFile() : filePath;
    if (!QFileInfo::exists(local)) return false;
    QFile f(local);
    if (!f.open(QIODevice::ReadOnly | QIODevice::Text)) return false;
    const QString content = QString::fromUtf8(f.read(2048));
    if (!content.contains(QStringLiteral("LUT_3D_SIZE")) && !content.contains(QStringLiteral("LUT_1D_SIZE"))) {
        return false;
    }
    m_params.lutFilePath = local;
    emit changed();
    return true;
}

void ColorGradingModel::resetAll()
{
    m_params = {};
    emit changed();
}

QString ColorGradingModel::buildFfmpegFilterChain() const
{
    QStringList filters;
    const double eqBrightness = std::clamp((m_params.brightness + m_params.exposure * 25.0) / 100.0, -1.0, 1.0);
    const double eqContrast = std::clamp(1.0 + m_params.contrast / 100.0, 0.1, 3.0);
    const double eqSat = std::clamp(1.0 + (m_params.saturation + m_params.hslSat) / 100.0, 0.0, 3.0);
    filters << QStringLiteral("eq=brightness=%1:contrast=%2:saturation=%3")
                   .arg(eqBrightness, 0, 'f', 3)
                   .arg(eqContrast, 0, 'f', 3)
                   .arg(eqSat, 0, 'f', 3);

    if (std::abs(m_params.hslHue) > 0.5) {
        filters << QStringLiteral("hue=h=%1").arg(m_params.hslHue, 0, 'f', 1);
    }
    if (std::abs(m_params.temperature) > 1.0 || std::abs(m_params.tint) > 1.0) {
        const double rs = std::clamp(m_params.temperature / 250.0, -0.4, 0.4);
        const double bs = -rs;
        const double gs = std::clamp(m_params.tint / 250.0, -0.4, 0.4);
        filters << QStringLiteral("colorbalance=rm=%1:gm=%2:bm=%3")
                       .arg(rs, 0, 'f', 3)
                       .arg(gs, 0, 'f', 3)
                       .arg(bs, 0, 'f', 3);
    }
    if (m_params.vignette > 0.5) {
        const double angle = (m_params.vignette / 100.0) * 1.2;
        filters << QStringLiteral("vignette=angle=%1").arg(angle, 0, 'f', 3);
    }
    if (!m_params.lutFilePath.isEmpty()) {
        QString escaped = m_params.lutFilePath;
        escaped.replace(QStringLiteral("\\"), QStringLiteral("/"));
        escaped.replace(QStringLiteral(":"), QStringLiteral("\\:"));
        filters << QStringLiteral("lut3d=file='%1'").arg(escaped);
    }
    return filters.join(QLatin1Char(','));
}

} // namespace mova
