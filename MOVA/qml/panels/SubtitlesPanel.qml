import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Rectangle {
    id: subPanel
    color: Theme.bgSurface

    FileDialog {
        id: importSrtDialog
        title: "Import SRT Subtitles"
        nameFilters: ["SubRip Subtitle (*.srt)"]
        onAccepted: SubtitleManager.importSrtFile(selectedFile.toString().replace("file:///", ""))
    }

    FileDialog {
        id: exportSrtDialog
        title: "Export SRT Subtitles"
        fileMode: FileDialog.SaveFile
        defaultSuffix: "srt"
        nameFilters: ["SubRip Subtitle (*.srt)"]
        onAccepted: SubtitleManager.exportSrtFile(selectedFile.toString().replace("file:///", ""))
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 10

        RowLayout {
            Layout.fillWidth: true
            spacing: 6
            MovaButton {
                Layout.fillWidth: true
                primary: true
                implicitHeight: 30
                text: "Import SRT"
                font.pixelSize: 11
                onClicked: importSrtDialog.open()
            }
            MovaButton {
                Layout.fillWidth: true
                implicitHeight: 30
                text: "Export SRT"
                font.pixelSize: 11
                onClicked: exportSrtDialog.open()
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 6
            TextField {
                id: cueTextField
                Layout.fillWidth: true
                placeholderText: "Subtitle line..."
                placeholderTextColor: Theme.textMuted
                color: Theme.textPrimary
                padding: 7
                background: Rectangle {
                    color: Theme.bgCanvas
                    radius: Theme.radiusSm
                    border.width: 1
                    border.color: cueTextField.activeFocus ? Theme.accentPrimary : Theme.borderSubtle
                }
            }
            MovaButton {
                implicitHeight: 32
                text: "+ Add"
                onClicked: {
                    if (cueTextField.text.trim().length === 0) return
                    var start = TimelineModel.playheadMs
                    SubtitleManager.addCue(start, start + 3000, cueTextField.text.trim())
                    cueTextField.text = ""
                }
            }
        }

        Text {
            text: "Cues (" + SubtitleManager.cues.length + ")"
            color: Theme.textSecondary
            font.pixelSize: 11
        }

        ListView {
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            spacing: 6
            model: SubtitleManager.cues

            delegate: Rectangle {
                width: ListView.view.width
                implicitHeight: 54
                radius: Theme.radiusSm
                color: Theme.bgElevated
                border.width: 1
                border.color: Theme.borderSubtle

                RowLayout {
                    anchors.fill: parent
                    anchors.margins: 8
                    spacing: 8

                    ColumnLayout {
                        Layout.fillWidth: true
                        spacing: 2
                        Text {
                            text: (modelData.startMs / 1000).toFixed(2) + "s  ->  " + (modelData.endMs / 1000).toFixed(2) + "s"
                            color: Theme.accentSecondary
                            font.family: Theme.fontMono
                            font.pixelSize: 10
                        }
                        Text {
                            text: modelData.text
                            color: Theme.textPrimary
                            font.pixelSize: 11
                            elide: Text.ElideRight
                            Layout.fillWidth: true
                        }
                    }

                    MovaButton {
                        subtle: true
                        implicitHeight: 26
                        implicitWidth: 32
                        text: "X"
                        onClicked: SubtitleManager.removeCue(modelData.index)
                    }
                }
            }
        }
    }
}
