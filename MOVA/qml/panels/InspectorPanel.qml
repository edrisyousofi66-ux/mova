import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Rectangle {
    id: inspector
    color: Theme.bgSurface

    property var clip: TimelineModel.selectedClip
    property bool hasClip: TimelineModel.selectedClipId.length > 0

    Rectangle {
        anchors.left: parent.left
        anchors.top: parent.top
        anchors.bottom: parent.bottom
        width: 1
        color: Theme.borderSubtle
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 14
        spacing: 14

        RowLayout {
            Layout.fillWidth: true
            Text {
                text: L10n.strings.inspector
                color: Theme.textPrimary
                font.pixelSize: 14
                font.weight: Font.DemiBold
                Layout.fillWidth: true
            }
            MovaButton {
                visible: inspector.hasClip
                subtle: true
                implicitHeight: 28
                text: L10n.strings.reset
                onClicked: TimelineModel.resetSelectedClipTransform()
            }
        }

        Text {
            visible: !inspector.hasClip
            Layout.fillWidth: true
            text: L10n.strings.noClipSelected
            color: Theme.textMuted
            font.pixelSize: 12
        }

        ColumnLayout {
            visible: inspector.hasClip
            Layout.fillWidth: true
            spacing: 12

            Text {
                text: inspector.clip && inspector.clip.name ? inspector.clip.name : ""
                color: Theme.accentSecondary
                font.pixelSize: 13
                font.weight: Font.Medium
                elide: Text.ElideRight
                Layout.fillWidth: true
            }

            // Position X
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    Text { text: L10n.strings.position + " X"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                    Text { text: Math.round(posXSlider.value) + " px"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
                }
                Slider {
                    id: posXSlider
                    Layout.fillWidth: true
                    from: -400; to: 400
                    value: inspector.clip && inspector.clip.posX !== undefined ? inspector.clip.posX : 0
                    onMoved: TimelineModel.updateSelectedClipTransform(value, posYSlider.value, scaleSlider.value, rotSlider.value, opacitySlider.value)
                }
            }

            // Position Y
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    Text { text: L10n.strings.position + " Y"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                    Text { text: Math.round(posYSlider.value) + " px"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
                }
                Slider {
                    id: posYSlider
                    Layout.fillWidth: true
                    from: -400; to: 400
                    value: inspector.clip && inspector.clip.posY !== undefined ? inspector.clip.posY : 0
                    onMoved: TimelineModel.updateSelectedClipTransform(posXSlider.value, value, scaleSlider.value, rotSlider.value, opacitySlider.value)
                }
            }

            // Scale
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    Text { text: L10n.strings.scale; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                    Text { text: Math.round(scaleSlider.value) + "%"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
                }
                Slider {
                    id: scaleSlider
                    Layout.fillWidth: true
                    from: 10; to: 300
                    value: inspector.clip && inspector.clip.scale !== undefined ? inspector.clip.scale : 100
                    onMoved: TimelineModel.updateSelectedClipTransform(posXSlider.value, posYSlider.value, value, rotSlider.value, opacitySlider.value)
                }
            }

            // Rotation
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    Text { text: L10n.strings.rotation; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                    Text { text: Math.round(rotSlider.value) + "°"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
                }
                Slider {
                    id: rotSlider
                    Layout.fillWidth: true
                    from: -180; to: 180
                    value: inspector.clip && inspector.clip.rotation !== undefined ? inspector.clip.rotation : 0
                    onMoved: TimelineModel.updateSelectedClipTransform(posXSlider.value, posYSlider.value, scaleSlider.value, value, opacitySlider.value)
                }
            }

            // Opacity
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    Text { text: L10n.strings.opacity; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                    Text { text: Math.round(opacitySlider.value) + "%"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
                }
                Slider {
                    id: opacitySlider
                    Layout.fillWidth: true
                    from: 0; to: 100
                    value: inspector.clip && inspector.clip.opacity !== undefined ? inspector.clip.opacity : 100
                    onMoved: TimelineModel.updateSelectedClipTransform(posXSlider.value, posYSlider.value, scaleSlider.value, rotSlider.value, value)
                }
            }

            // Clip Volume
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    Text { text: "Clip Volume"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                    Text { text: Math.round(volumeSlider.value) + "%"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
                }
                Slider {
                    id: volumeSlider
                    Layout.fillWidth: true
                    from: 0; to: 200
                    value: inspector.clip && inspector.clip.volume !== undefined ? inspector.clip.volume : 100
                    onMoved: TimelineModel.setSelectedClipVolume(value)
                }
            }

            Rectangle { Layout.fillWidth: true; height: 1; color: Theme.borderSubtle }

            // Effect & Transition Badges + Keyframe Action
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 6
                Text {
                    text: "Effect: " + (inspector.clip && inspector.clip.effectId ? inspector.clip.effectId : "none")
                    color: Theme.textSecondary
                    font.family: Theme.fontMono
                    font.pixelSize: 11
                }
                Text {
                    text: "Transition: " + (inspector.clip && inspector.clip.transitionId ? inspector.clip.transitionId : "none")
                    color: Theme.textSecondary
                    font.family: Theme.fontMono
                    font.pixelSize: 11
                }
                MovaButton {
                    Layout.fillWidth: true
                    primary: true
                    implicitHeight: 30
                    text: "+ Keyframe @ Playhead"
                    font.pixelSize: 11
                    onClicked: TimelineModel.addKeyframeAtPlayhead()
                }
            }
        }

        Item { Layout.fillHeight: true }
    }
}
