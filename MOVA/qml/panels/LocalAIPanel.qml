import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Rectangle {
    id: aiPanel
    color: Theme.bgSurface

    property string targetMediaPath: ""
    property var detectedItems: []
    property string lastActionLabel: "Local & offline engines ready (zero paid APIs)."

    FileDialog {
        id: mediaPickDialog
        title: "Select Local Media for Offline Analysis"
        nameFilters: ["Media Files (*.mp4 *.mov *.mkv *.avi *.wav *.mp3)"]
        onAccepted: aiPanel.targetMediaPath = selectedFile.toString().replace("file:///", "")
    }

    FileDialog {
        id: whisperModelDialog
        title: "Select Local whisper.cpp Model (.bin)"
        nameFilters: ["Whisper GGML Model (*.bin)"]
        onAccepted: {
            if (aiPanel.targetMediaPath.length === 0) {
                aiPanel.lastActionLabel = "Select a media file first."
                return
            }
            var modelPath = selectedFile.toString().replace("file:///", "")
            var outSrt = aiPanel.targetMediaPath + ".srt"
            var ok = LocalAI.runLocalWhisperSubtitles(aiPanel.targetMediaPath, modelPath, outSrt)
            aiPanel.lastActionLabel = ok ? ("Generated SRT: " + outSrt) : "whisper.cpp failed or missing."
        }
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 10

        Text {
            text: "Local AI Tools (Offline / Free)"
            color: Theme.textPrimary
            font.pixelSize: 13
            font.weight: Font.DemiBold
        }

        Rectangle {
            Layout.fillWidth: true
            implicitHeight: 54
            radius: Theme.radiusSm
            color: Theme.bgCanvas
            border.width: 1
            border.color: Theme.borderSubtle

            ColumnLayout {
                anchors.fill: parent
                anchors.margins: 8
                spacing: 4
                Text {
                    text: aiPanel.targetMediaPath.length > 0 ? aiPanel.targetMediaPath : "No local media selected"
                    color: aiPanel.targetMediaPath.length > 0 ? Theme.accentSecondary : Theme.textMuted
                    font.family: Theme.fontMono
                    font.pixelSize: 10
                    elide: Text.ElideMiddle
                    Layout.fillWidth: true
                }
                MovaButton {
                    subtle: true
                    implicitHeight: 24
                    text: "Choose Media File..."
                    font.pixelSize: 11
                    onClicked: mediaPickDialog.open()
                }
            }
        }

        MovaButton {
            Layout.fillWidth: true
            primary: true
            enabled: !LocalAI.busy && aiPanel.targetMediaPath.length > 0
            text: "Detect Silences (FFmpeg)"
            onClicked: {
                aiPanel.detectedItems = LocalAI.detectSilences(aiPanel.targetMediaPath, -35.0, 0.6)
                aiPanel.lastActionLabel = "Detected " + aiPanel.detectedItems.length + " silent ranges."
            }
        }

        MovaButton {
            Layout.fillWidth: true
            enabled: !LocalAI.busy && aiPanel.targetMediaPath.length > 0
            text: "Detect Scene Changes (FFmpeg)"
            onClicked: {
                aiPanel.detectedItems = LocalAI.detectScenes(aiPanel.targetMediaPath, 0.35)
                aiPanel.lastActionLabel = "Detected " + aiPanel.detectedItems.length + " scene cuts."
            }
        }

        MovaButton {
            Layout.fillWidth: true
            enabled: !LocalAI.busy
            text: "Voice Enhance Filter Chain"
            onClicked: {
                aiPanel.lastActionLabel = "Audio filter: " + LocalAI.buildVoiceEnhancementFilter()
            }
        }

        MovaButton {
            Layout.fillWidth: true
            enabled: !LocalAI.busy && LocalAI.whisperAvailable
            text: LocalAI.whisperAvailable ? "Local whisper.cpp Subtitles..." : "whisper.cpp Not Installed (Optional)"
            onClicked: whisperModelDialog.open()
        }

        Text {
            Layout.fillWidth: true
            text: LocalAI.busy ? LocalAI.statusMessage : aiPanel.lastActionLabel
            color: Theme.textSecondary
            font.pixelSize: 10
            wrapMode: Text.WordWrap
        }

        ListView {
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            spacing: 4
            model: aiPanel.detectedItems

            delegate: Rectangle {
                width: ListView.view.width
                height: 30
                radius: Theme.radiusSm
                color: Theme.bgElevated
                border.width: 1
                border.color: Theme.borderSubtle

                Text {
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.left: parent.left
                    anchors.leftMargin: 8
                    color: Theme.textPrimary
                    font.family: Theme.fontMono
                    font.pixelSize: 10
                    text: modelData.startMs !== undefined
                          ? ((modelData.startMs / 1000).toFixed(2) + "s -> " + (modelData.endMs / 1000).toFixed(2) + "s")
                          : ("Cut @ " + ((modelData.timeMs || 0) / 1000).toFixed(2) + "s")
                }
            }
        }
    }
}
