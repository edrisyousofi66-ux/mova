import QtQuick
import QtQuick.Controls
import MOVA

Button {
    id: control
    property bool primary: false
    property bool subtle: false

    implicitHeight: 36
    leftPadding: 16
    rightPadding: 16
    font.family: Theme.fontUi
    font.pixelSize: 13
    font.weight: primary ? Font.DemiBold : Font.Medium

    background: Rectangle {
        radius: Theme.radiusSm
        color: {
            if (!control.enabled) return Theme.bgSurface
            if (control.primary) return control.hovered ? Theme.accentPrimaryHover : Theme.accentPrimary
            if (control.subtle) return control.hovered ? Theme.bgHover : "transparent"
            return control.hovered ? Theme.bgHover : Theme.bgElevated
        }
        border.width: control.primary || control.subtle ? 0 : 1
        border.color: control.hovered ? Theme.accentSecondary : Theme.borderSubtle

        Behavior on color { ColorAnimation { duration: 140 } }
    }

    contentItem: Text {
        text: control.text
        font: control.font
        color: !control.enabled ? Theme.textMuted : (control.primary ? "#FFFFFF" : Theme.textPrimary)
        horizontalAlignment: Text.AlignHCenter
        verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
    }
}
