import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Rectangle {
    color: Theme.bgSurface

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 12

        MovaButton {
            Layout.fillWidth: true
            primary: true
            text: "+ " + L10n.strings.addText
            onClicked: AppController.addTextOverlayToTimeline()
        }

        TextArea {
            Layout.fillWidth: true
            implicitHeight: 72
            text: TextOverlayModel.text
            color: Theme.textPrimary
            wrapMode: TextArea.Wrap
            onTextChanged: TextOverlayModel.text = text
            background: Rectangle {
                color: Theme.bgCanvas
                radius: Theme.radiusSm
                border.width: 1
                border.color: Theme.borderSubtle
            }
        }

        ComboBox {
            Layout.fillWidth: true
            model: SubtitleManager.systemFonts.length > 0
                   ? SubtitleManager.systemFonts
                   : ["Segoe UI", "Arial", "Georgia", "Consolas", "Tahoma"]
            onActivated: (idx) => TextOverlayModel.fontFamily = model[idx]
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            RowLayout {
                Layout.fillWidth: true
                Text { text: "Font Size"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                Text { text: TextOverlayModel.fontSize + " px"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
            }
            Slider {
                Layout.fillWidth: true
                from: 14; to: 120; stepSize: 1
                value: TextOverlayModel.fontSize
                onMoved: TextOverlayModel.fontSize = value
            }
        }

        // Color swatches
        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            Repeater {
                model: ["#FFFFFF", "#38BDF8", "#8B5CF6", "#FACC15", "#F87171", "#10B981"]
                delegate: Rectangle {
                    width: 24; height: 24; radius: 6
                    color: modelData
                    border.width: TextOverlayModel.color === modelData ? 2 : 1
                    border.color: TextOverlayModel.color === modelData ? "#FFFFFF" : Theme.borderSubtle
                    MouseArea {
                        anchors.fill: parent
                        cursorShape: Qt.PointingHandCursor
                        onClicked: TextOverlayModel.color = modelData
                    }
                }
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            Text { text: "Position X (" + Math.round(TextOverlayModel.posX) + "%)"; color: Theme.textSecondary; font.pixelSize: 12 }
            Slider {
                Layout.fillWidth: true
                from: 5; to: 95
                value: TextOverlayModel.posX
                onMoved: TextOverlayModel.posX = value
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            Text { text: "Position Y (" + Math.round(TextOverlayModel.posY) + "%)"; color: Theme.textSecondary; font.pixelSize: 12 }
            Slider {
                Layout.fillWidth: true
                from: 5; to: 95
                value: TextOverlayModel.posY
                onMoved: TextOverlayModel.posY = value
            }
        }

        Item { Layout.fillHeight: true }
    }
}
