pragma Singleton
import QtQuick

QtObject {
    // MOVA Neon Midnight Obsidian Studio Palette
    readonly property color bgCanvas: "#070815"
    readonly property color bgSurface: "#0D1024"
    readonly property color bgElevated: "#141833"
    readonly property color bgHover: "#1C2247"
    readonly property color borderSubtle: "#282E59"
    readonly property color borderGlow: "#6366F1"
    readonly property color borderFocus: "#A855F7"

    // Neon Violet-Magenta & Electric Cyan Accents
    readonly property color accentPrimary: "#8B5CF6"
    readonly property color accentPrimaryHover: "#7C3AED"
    readonly property color accentMagenta: "#D946EF"
    readonly property color accentSecondary: "#38BDF8"
    readonly property color accentSecondaryDim: "#1D4E68"
    readonly property color waveformGreen: "#10B981"

    // Typography Colors
    readonly property color textPrimary: "#F8FAFC"
    readonly property color textSecondary: "#94A3B8"
    readonly property color textMuted: "#64748B"

    // Semantic Track Colors
    readonly property color trackVideo: "#6D28D9"
    readonly property color trackAudio: "#059669"
    readonly property color trackText: "#0284C7"
    readonly property color playheadCrimson: "#F43F5E"
    readonly property color danger: "#EF4444"
    readonly property color success: "#10B981"

    // Radii & Spacing
    readonly property int radiusSm: 8
    readonly property int radiusMd: 12
    readonly property int radiusLg: 16
    readonly property int spacingSm: 8
    readonly property int spacingMd: 12
    readonly property int spacingLg: 20

    // Typography
    readonly property string fontUi: "Segoe UI"
    readonly property string fontMono: "Consolas"
}
