import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Rectangle {
    color: Theme.bgSurface

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 10

        TextField {
            id: fxSearch
            Layout.fillWidth: true
            placeholderText: L10n.strings.search
            placeholderTextColor: Theme.textMuted
            color: Theme.textPrimary
            padding: 8
            onTextChanged: EffectsModel.searchQuery = text
            background: Rectangle {
                color: Theme.bgCanvas
                radius: Theme.radiusSm
                border.width: 1
                border.color: fxSearch.activeFocus ? Theme.accentPrimary : Theme.borderSubtle
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 4
            Repeater {
                model: [
                    { key: "all", label: "All" },
                    { key: "transitions", label: "Transitions" },
                    { key: "filters", label: "Filters" },
                    { key: "color", label: "Color" }
                ]
                delegate: MovaButton {
                    Layout.fillWidth: true
                    implicitHeight: 28
                    font.pixelSize: 11
                    primary: EffectsModel.categoryFilter === modelData.key
                    subtle: EffectsModel.categoryFilter !== modelData.key
                    text: modelData.label
                    onClicked: EffectsModel.categoryFilter = modelData.key
                }
            }
        }

        ListView {
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            spacing: 6
            model: EffectsModel

            delegate: Rectangle {
                width: ListView.view.width
                height: 60
                radius: Theme.radiusSm
                color: EffectsModel.activeEffectId === model.effectId ? Theme.bgHover : Theme.bgElevated
                border.width: 1
                border.color: EffectsModel.activeEffectId === model.effectId ? Theme.accentPrimary : Theme.borderSubtle

                ColumnLayout {
                    anchors.fill: parent
                    anchors.margins: 10
                    spacing: 2
                    Text {
                        text: model.name
                        color: Theme.textPrimary
                        font.pixelSize: 12
                        font.weight: Font.Medium
                    }
                    Text {
                        text: model.description
                        color: Theme.textMuted
                        font.pixelSize: 11
                        elide: Text.ElideRight
                        Layout.fillWidth: true
                    }
                }

                MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: EffectsModel.activeEffectId = model.effectId
                    onDoubleClicked: {
                        EffectsModel.activeEffectId = model.effectId
                        TimelineModel.attachEffectToSelected(model.effectId)
                    }
                }
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 6
            MovaButton {
                Layout.fillWidth: true
                primary: true
                enabled: TimelineModel.selectedClipId.length > 0 && EffectsModel.activeEffectId.length > 0
                text: "Apply to Clip"
                font.pixelSize: 11
                onClicked: TimelineModel.attachEffectToSelected(EffectsModel.activeEffectId)
            }
            MovaButton {
                subtle: true
                enabled: TimelineModel.selectedClipId.length > 0
                text: "Clear"
                font.pixelSize: 11
                onClicked: TimelineModel.attachEffectToSelected("none")
            }
        }
    }
}
