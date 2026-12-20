#pragma once

#include <QObject>
#include <QString>

namespace mova {

// Strictly decoupled Text Layer Controller: NEVER mutates video scale, position, or rotation.
class TextOverlayModel : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool visible READ isVisible WRITE setVisible NOTIFY changed)
    Q_PROPERTY(QString text READ text WRITE setText NOTIFY changed)
    Q_PROPERTY(QString fontFamily READ fontFamily WRITE setFontFamily NOTIFY changed)
    Q_PROPERTY(int fontSize READ fontSize WRITE setFontSize NOTIFY changed)
    Q_PROPERTY(int fontWeight READ fontWeight WRITE setFontWeight NOTIFY changed)
    Q_PROPERTY(QString color READ color WRITE setColor NOTIFY changed)
    Q_PROPERTY(bool shadowEnabled READ shadowEnabled WRITE setShadowEnabled NOTIFY changed)
    Q_PROPERTY(double strokeWidth READ strokeWidth WRITE setStrokeWidth NOTIFY changed)
    Q_PROPERTY(QString strokeColor READ strokeColor WRITE setStrokeColor NOTIFY changed)
    Q_PROPERTY(QString backgroundColor READ backgroundColor WRITE setBackgroundColor NOTIFY changed)
    Q_PROPERTY(double backgroundOpacity READ backgroundOpacity WRITE setBackgroundOpacity NOTIFY changed)
    Q_PROPERTY(double posX READ posX WRITE setPosX NOTIFY changed)
    Q_PROPERTY(double posY READ posY WRITE setPosY NOTIFY changed)
    Q_PROPERTY(double textRotation READ textRotation WRITE setTextRotation NOTIFY changed)
    Q_PROPERTY(double textOpacity READ textOpacity WRITE setTextOpacity NOTIFY changed)
    Q_PROPERTY(double textScale READ textScale WRITE setTextScale NOTIFY changed)
    Q_PROPERTY(QString animation READ animation WRITE setAnimation NOTIFY changed)

public:
    explicit TextOverlayModel(QObject *parent = nullptr);

    bool isVisible() const { return m_visible; }
    QString text() const { return m_text; }
    QString fontFamily() const { return m_fontFamily; }
    int fontSize() const { return m_fontSize; }
    int fontWeight() const { return m_fontWeight; }
    QString color() const { return m_color; }
    bool shadowEnabled() const { return m_shadowEnabled; }
    double strokeWidth() const { return m_strokeWidth; }
    QString strokeColor() const { return m_strokeColor; }
    QString backgroundColor() const { return m_backgroundColor; }
    double backgroundOpacity() const { return m_backgroundOpacity; }
    double posX() const { return m_posX; }
    double posY() const { return m_posY; }
    double textRotation() const { return m_textRotation; }
    double textOpacity() const { return m_textOpacity; }
    double textScale() const { return m_textScale; }
    QString animation() const { return m_animation; }

    void setVisible(bool v);
    void setText(const QString &t);
    void setFontFamily(const QString &f);
    void setFontSize(int s);
    void setFontWeight(int w);
    void setColor(const QString &c);
    void setShadowEnabled(bool enabled);
    void setStrokeWidth(double px);
    void setStrokeColor(const QString &c);
    void setBackgroundColor(const QString &c);
    void setBackgroundOpacity(double op);
    void setPosX(double x);
    void setPosY(double y);
    void setTextRotation(double deg);
    void setTextOpacity(double op);
    void setTextScale(double sc);
    void setAnimation(const QString &anim);

    Q_INVOKABLE void reset();

signals:
    void changed();

private:
    bool m_visible = false;
    QString m_text = QStringLiteral("MOVA Studio Title");
    QString m_fontFamily = QStringLiteral("Segoe UI");
    int m_fontSize = 42;
    int m_fontWeight = 700;
    QString m_color = QStringLiteral("#FFFFFF");
    bool m_shadowEnabled = true;
    double m_strokeWidth = 0.0;
    QString m_strokeColor = QStringLiteral("#000000");
    QString m_backgroundColor = QStringLiteral("#000000");
    double m_backgroundOpacity = 0.0;
    double m_posX = 50.0;
    double m_posY = 82.0;
    double m_textRotation = 0.0;
    double m_textOpacity = 100.0;
    double m_textScale = 100.0;
    QString m_animation = QStringLiteral("none");
};

} // namespace mova
