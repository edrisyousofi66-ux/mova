import QtQuick
import QtQuick.Controls
import MOVA

Button {
    id: control
    property bool active: false
    property string tooltipText: ""

    implicitWidth: 34
    implicitHeight: 34
    font.family: Theme.fontUi
    font.pixelSize: 13

    ToolTip.visible: hovered && tooltipText.length > 0
    ToolTip.text: tooltipText
    ToolTip.delay: 350

    background: Rectangle {
        radius: Theme.radiusSm
        color: control.active
               ? Theme.accentPrimary
               : (control.hovered ? Theme.bgHover : "transparent")
        border.width: control.active ? 0 : 1
        border.color: control.hovered ? Theme.borderSubtle : "transparent"

        Behavior on color { ColorAnimation { duration: 120 } }
    }

    contentItem: Text {
        text: control.text
        font: control.font
        color: !control.enabled ? Theme.textMuted : (control.active ? "#FFFFFF" : Theme.textPrimary)
        horizontalAlignment: Text.AlignHCenter
        verticalAlignment: Text.AlignVCenter
    }
}
