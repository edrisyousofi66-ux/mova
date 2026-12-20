#pragma once

#include "../timeline/TimelineTypes.h"

#include <QObject>
#include <QString>
#include <QVariantList>

namespace mova {

class ColorGradingModel : public QObject {
    Q_OBJECT
    Q_PROPERTY(double exposure READ exposure WRITE setExposure NOTIFY changed)
    Q_PROPERTY(double contrast READ contrast WRITE setContrast NOTIFY changed)
    Q_PROPERTY(double brightness READ brightness WRITE setBrightness NOTIFY changed)
    Q_PROPERTY(double saturation READ saturation WRITE setSaturation NOTIFY changed)
    Q_PROPERTY(double temperature READ temperature WRITE setTemperature NOTIFY changed)
    Q_PROPERTY(double tint READ tint WRITE setTint NOTIFY changed)
    Q_PROPERTY(double highlights READ highlights WRITE setHighlights NOTIFY changed)
    Q_PROPERTY(double shadows READ shadows WRITE setShadows NOTIFY changed)
    Q_PROPERTY(double whites READ whites WRITE setWhites NOTIFY changed)
    Q_PROPERTY(double blacks READ blacks WRITE setBlacks NOTIFY changed)
    Q_PROPERTY(double hslHue READ hslHue WRITE setHslHue NOTIFY changed)
    Q_PROPERTY(double hslSat READ hslSat WRITE setHslSat NOTIFY changed)
    Q_PROPERTY(double hslLight READ hslLight WRITE setHslLight NOTIFY changed)
    Q_PROPERTY(double vignette READ vignette WRITE setVignette NOTIFY changed)
    Q_PROPERTY(QString lutFilePath READ lutFilePath NOTIFY changed)

public:
    explicit ColorGradingModel(QObject *parent = nullptr);

    double exposure() const { return m_params.exposure; }
    double contrast() const { return m_params.contrast; }
    double brightness() const { return m_params.brightness; }
    double saturation() const { return m_params.saturation; }
    double temperature() const { return m_params.temperature; }
    double tint() const { return m_params.tint; }
    double highlights() const { return m_params.highlights; }
    double shadows() const { return m_params.shadows; }
    double whites() const { return m_params.whites; }
    double blacks() const { return m_params.blacks; }
    double hslHue() const { return m_params.hslHue; }
    double hslSat() const { return m_params.hslSat; }
    double hslLight() const { return m_params.hslLight; }
    double vignette() const { return m_params.vignette; }
    QString lutFilePath() const { return m_params.lutFilePath; }

    void setExposure(double v);
    void setContrast(double v);
    void setBrightness(double v);
    void setSaturation(double v);
    void setTemperature(double v);
    void setTint(double v);
    void setHighlights(double v);
    void setShadows(double v);
    void setWhites(double v);
    void setBlacks(double v);
    void setHslHue(double v);
    void setHslSat(double v);
    void setHslLight(double v);
    void setVignette(double v);

    Q_INVOKABLE bool importCubeLut(const QString &filePath);
    Q_INVOKABLE void resetAll();
    Q_INVOKABLE QString buildFfmpegFilterChain() const;

signals:
    void changed();

private:
    ColorGradeParams m_params;
};

} // namespace mova
