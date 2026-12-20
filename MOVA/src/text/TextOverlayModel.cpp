#include "TextOverlayModel.h"

#include <algorithm>

namespace mova {

TextOverlayModel::TextOverlayModel(QObject *parent)
    : QObject(parent)
{
}

void TextOverlayModel::setVisible(bool v) { if (m_visible == v) return; m_visible = v; emit changed(); }
void TextOverlayModel::setText(const QString &t) { if (m_text == t) return; m_text = t; emit changed(); }
void TextOverlayModel::setFontFamily(const QString &f) { if (m_fontFamily == f) return; m_fontFamily = f; emit changed(); }
void TextOverlayModel::setFontSize(int s) { const int c = std::clamp(s, 10, 180); if (m_fontSize == c) return; m_fontSize = c; emit changed(); }
void TextOverlayModel::setFontWeight(int w) { const int c = std::clamp(w, 100, 900); if (m_fontWeight == c) return; m_fontWeight = c; emit changed(); }
void TextOverlayModel::setColor(const QString &c) { if (m_color == c) return; m_color = c; emit changed(); }
void TextOverlayModel::setShadowEnabled(bool enabled) { if (m_shadowEnabled == enabled) return; m_shadowEnabled = enabled; emit changed(); }
void TextOverlayModel::setStrokeWidth(double px) { const double c = std::clamp(px, 0.0, 12.0); if (qFuzzyCompare(m_strokeWidth, c)) return; m_strokeWidth = c; emit changed(); }
void TextOverlayModel::setStrokeColor(const QString &c) { if (m_strokeColor == c) return; m_strokeColor = c; emit changed(); }
void TextOverlayModel::setBackgroundColor(const QString &c) { if (m_backgroundColor == c) return; m_backgroundColor = c; emit changed(); }
void TextOverlayModel::setBackgroundOpacity(double op) { const double c = std::clamp(op, 0.0, 100.0); if (qFuzzyCompare(m_backgroundOpacity, c)) return; m_backgroundOpacity = c; emit changed(); }
void TextOverlayModel::setPosX(double x) { const double c = std::clamp(x, 0.0, 100.0); if (qFuzzyCompare(m_posX, c)) return; m_posX = c; emit changed(); }
void TextOverlayModel::setPosY(double y) { const double c = std::clamp(y, 0.0, 100.0); if (qFuzzyCompare(m_posY, c)) return; m_posY = c; emit changed(); }
void TextOverlayModel::setTextRotation(double deg) { const double c = std::clamp(deg, -180.0, 180.0); if (qFuzzyCompare(m_textRotation, c)) return; m_textRotation = c; emit changed(); }
void TextOverlayModel::setTextOpacity(double op) { const double c = std::clamp(op, 0.0, 100.0); if (qFuzzyCompare(m_textOpacity, c)) return; m_textOpacity = c; emit changed(); }
void TextOverlayModel::setTextScale(double sc) { const double c = std::clamp(sc, 10.0, 400.0); if (qFuzzyCompare(m_textScale, c)) return; m_textScale = c; emit changed(); }
void TextOverlayModel::setAnimation(const QString &anim) { if (m_animation == anim) return; m_animation = anim; emit changed(); }

void TextOverlayModel::reset()
{
    m_visible = false;
    m_text = QStringLiteral("MOVA Studio Title");
    m_fontFamily = QStringLiteral("Segoe UI");
    m_fontSize = 42;
    m_fontWeight = 700;
    m_color = QStringLiteral("#FFFFFF");
    m_shadowEnabled = true;
    m_strokeWidth = 0.0;
    m_strokeColor = QStringLiteral("#000000");
    m_backgroundColor = QStringLiteral("#000000");
    m_backgroundOpacity = 0.0;
    m_posX = 50.0;
    m_posY = 82.0;
    m_textRotation = 0.0;
    m_textOpacity = 100.0;
    m_textScale = 100.0;
    m_animation = QStringLiteral("none");
    emit changed();
}

} // namespace mova
