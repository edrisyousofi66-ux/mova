import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Item {
    id: workspace

    signal requestNewProject()
    signal requestSettings()
    signal requestWelcome()

    property int activeLeftTab: 0 // 0=Media, 1=Effects, 2=Audio, 3=Text, 4=Color, 5=Subtitles, 6=AI

    ColumnLayout {
        anchors.fill: parent
        spacing: 0

        TopToolbar {
            Layout.fillWidth: true
            onRequestNewProject: workspace.requestNewProject()
            onRequestSettings: workspace.requestSettings()
            onRequestWelcome: workspace.requestWelcome()
            onRequestOpenTransitionsEditor: customTransDialog.open()
            onRequestLeftTab: (idx) => workspace.activeLeftTab = idx
        }

        // Upper Studio Area: Left Panels | Preview Monitor | Right Inspector
        SplitView {
            Layout.fillWidth: true
            Layout.fillHeight: true
            orientation: Qt.Vertical

            SplitView {
                SplitView.fillHeight: true
                SplitView.minimumHeight: 360
                orientation: Qt.Horizontal

                // Left Docked Toolbox (Media / Effects / Audio / Text)
                Rectangle {
                    SplitView.preferredWidth: 340
                    SplitView.minimumWidth: 280
                    color: Theme.bgSurface

                    ColumnLayout {
                        anchors.fill: parent
                        spacing: 0

                        // Panel Switcher Tabs (7 Real Studio Modules)
                        Rectangle {
                            Layout.fillWidth: true
                            height: 40
                            color: Theme.bgCanvas
                            Flickable {
                                anchors.fill: parent
                                anchors.leftMargin: 6
                                anchors.rightMargin: 6
                                contentWidth: tabRow.implicitWidth
                                clip: true
                                RowLayout {
                                    id: tabRow
                                    height: parent.height
                                    spacing: 4

                                    Repeater {
                                        model: [
                                            L10n.strings.mediaLibrary,
                                            L10n.strings.effects,
                                            L10n.strings.audio,
                                            L10n.strings.text,
                                            "Color",
                                            "SRT",
                                            "AI"
                                        ]
                                        delegate: MovaButton {
                                            implicitHeight: 28
                                            leftPadding: 10
                                            rightPadding: 10
                                            primary: workspace.activeLeftTab === index
                                            subtle: workspace.activeLeftTab !== index
                                            text: modelData
                                            font.pixelSize: 10
                                            onClicked: workspace.activeLeftTab = index
                                        }
                                    }
                                }
                            }
                        }

                        StackLayout {
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            currentIndex: workspace.activeLeftTab

                            MediaLibraryPanel {}
                            EffectsPanel {}
                            AudioPanel {}
                            TextPanel {}
                            ColorStudioPanel {}
                            SubtitlesPanel {}
                            LocalAIPanel {}
                        }
                    }
                }

                // Center Preview Monitor
                PreviewMonitorPanel {
                    SplitView.fillWidth: true
                    SplitView.minimumWidth: 420
                }

                // Right Inspector Panel
                InspectorPanel {
                    SplitView.preferredWidth: 310
                    SplitView.minimumWidth: 260
                }
            }

            // Bottom Multi-Track Timeline Foundation
            TimelinePanel {
                SplitView.preferredHeight: 270
                SplitView.minimumHeight: 190
            }
        }
    }

    CustomTransitionEditor {
        id: customTransDialog
    }
}
