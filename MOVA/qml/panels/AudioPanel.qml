import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Rectangle {
    color: Theme.bgSurface

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 14

        // Real PCM Waveform Canvas
        Rectangle {
            Layout.fillWidth: true
            height: 92
            radius: Theme.radiusSm
            color: Theme.bgCanvas
            border.width: 1
            border.color: Theme.borderSubtle

            Canvas {
                id: waveCanvas
                anchors.fill: parent
                anchors.margins: 8
                onPaint: {
                    var ctx = getContext("2d")
                    ctx.clearRect(0, 0, width, height)
                    var peaks = AudioController.waveformPeaks
                    if (!peaks || peaks.length === 0) return
                    var barW = width / peaks.length
                    ctx.fillStyle = "#38BDF8"
                    for (var i = 0; i < peaks.length; ++i) {
                        var h = Math.max(2, peaks[i] * height)
                        ctx.fillRect(i * barW, (height - h) / 2, Math.max(1, barW - 1), h)
                    }
                }
            }

            Connections {
                target: AudioController
                function onWaveformChanged() { waveCanvas.requestPaint() }
            }

            Text {
                anchors.centerIn: parent
                visible: AudioController.waveformPeaks.length === 0
                text: "Select an audio or video clip to display waveform"
                color: Theme.textMuted
                font.pixelSize: 11
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            RowLayout {
                Layout.fillWidth: true
                Text { text: "Master Volume"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                Text { text: Math.round(AudioController.masterVolume * 100) + "%"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
            }
            Slider {
                Layout.fillWidth: true
                from: 0; to: 1
                value: AudioController.masterVolume
                onMoved: AudioController.masterVolume = value
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            RowLayout {
                Layout.fillWidth: true
                Text { text: "Gain (dB)"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                Text { text: AudioController.gainDb.toFixed(1) + " dB"; color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
            }
            Slider {
                Layout.fillWidth: true
                from: -24; to: 12
                value: AudioController.gainDb
                onMoved: AudioController.gainDb = value
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            RowLayout {
                Layout.fillWidth: true
                Text { text: "Stereo Pan"; color: Theme.textSecondary; font.pixelSize: 12; Layout.fillWidth: true }
                Text { text: AudioController.pan.toFixed(2); color: Theme.textPrimary; font.family: Theme.fontMono; font.pixelSize: 11 }
            }
            Slider {
                Layout.fillWidth: true
                from: -1; to: 1
                value: AudioController.pan
                onMoved: AudioController.pan = value
            }
        }

        MovaButton {
            Layout.fillWidth: true
            text: L10n.strings.reset
            onClicked: AudioController.resetAudio()
        }

        Item { Layout.fillHeight: true }
    }
}
