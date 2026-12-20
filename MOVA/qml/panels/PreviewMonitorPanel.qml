import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtMultimedia
import MOVA

Rectangle {
    id: monitor
    color: Theme.bgCanvas

    MediaPlayer {
        id: mediaPlayer
        source: PreviewController.activeSource
        playbackRate: PreviewController.playbackSpeed
        videoOutput: videoSurface
        audioOutput: AudioOutput {
            volume: PreviewController.muted ? 0.0 : PreviewController.volume
        }
        onPositionChanged: {
            if (PreviewController.playing && PreviewController.monitorMode === "source") {
                PreviewController.positionMs = position
            }
        }
        onDurationChanged: {
            if (duration > 0 && duration < 172800000) {
                PreviewController.sourceDurationMs = duration
            }
        }
        onMediaStatusChanged: {
            if (mediaStatus === MediaPlayer.EndOfMedia) {
                PreviewController.handleMediaEnded()
            }
        }
    }

    Connections {
        target: PreviewController
        function onPlaybackStateChanged() {
            if (PreviewController.playing) mediaPlayer.play()
            else mediaPlayer.pause()
        }
        function onSeekRequested(pos) {
            mediaPlayer.position = pos
        }
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 10

        // Viewport Canvas
        Rectangle {
            Layout.fillWidth: true
            Layout.fillHeight: true
            radius: Theme.radiusMd
            color: "#050608"
            border.width: 1
            border.color: Theme.borderSubtle
            clip: true

            // STRICTLY ISOLATED VIDEO TRANSFORM LAYER
            // Font size / TextOverlayModel has ZERO bindings to this container.
            Item {
                id: videoTransformContainer
                anchors.centerIn: parent
                width: parent.width
                height: parent.height
                property var clipData: TimelineModel.selectedClip
                property bool isVideoOrImage: clipData && clipData.trackType !== "text"
                x: isVideoOrImage && clipData.posX !== undefined ? clipData.posX : 0
                y: isVideoOrImage && clipData.posY !== undefined ? clipData.posY : 0
                scale: isVideoOrImage && clipData.scale !== undefined ? (clipData.scale / 100.0) : 1.0
                rotation: isVideoOrImage && clipData.rotation !== undefined ? clipData.rotation : 0
                opacity: isVideoOrImage && clipData.opacity !== undefined ? (clipData.opacity / 100.0) : 1.0

                VideoOutput {
                    id: videoSurface
                    anchors.fill: parent
                    visible: PreviewController.activeCategory === "video"
                }

                Image {
                    anchors.fill: parent
                    fillMode: Image.PreserveAspectFit
                    source: PreviewController.activeCategory === "image" ? PreviewController.activeSource : ""
                    visible: PreviewController.activeCategory === "image"
                }
            }

            // STRICTLY ISOLATED TEXT LAYER (sibling to videoTransformContainer)
            Rectangle {
                id: textOverlayContainer
                visible: TextOverlayModel.visible
                color: TextOverlayModel.backgroundColor
                opacity: (TextOverlayModel.textOpacity / 100.0)
                radius: 6
                width: overlayText.implicitWidth + (TextOverlayModel.backgroundOpacity > 0 ? 24 : 0)
                height: overlayText.implicitHeight + (TextOverlayModel.backgroundOpacity > 0 ? 12 : 0)
                x: (parent.width * (TextOverlayModel.posX / 100.0)) - (width / 2)
                y: (parent.height * (TextOverlayModel.posY / 100.0)) - (height / 2)
                rotation: TextOverlayModel.textRotation
                scale: TextOverlayModel.textScale / 100.0

                Text {
                    id: overlayText
                    anchors.centerIn: parent
                    text: TextOverlayModel.text
                    font.family: TextOverlayModel.fontFamily
                    font.pixelSize: TextOverlayModel.fontSize
                    font.weight: TextOverlayModel.fontWeight
                    color: TextOverlayModel.color
                    style: TextOverlayModel.strokeWidth > 0 ? Text.Outline : (TextOverlayModel.shadowEnabled ? Text.Raised : Text.Normal)
                    styleColor: TextOverlayModel.strokeColor
                }
            }

            Text {
                anchors.centerIn: parent
                visible: PreviewController.activeSource.toString().length === 0 && !TextOverlayModel.visible
                text: "MOVA Preview Monitor · " + ProjectManager.width + "x" + ProjectManager.height
                color: Theme.textMuted
                font.family: Theme.fontMono
                font.pixelSize: 13
            }
        }

        // Scrub Bar
        Slider {
            Layout.fillWidth: true
            from: 0
            to: Math.max(1, PreviewController.durationMs)
            value: PreviewController.positionMs
            onMoved: {
                PreviewController.positionMs = value
                mediaPlayer.position = value
            }
        }

        // Transport Controls Row
        RowLayout {
            Layout.fillWidth: true
            spacing: 10

            Text {
                text: PreviewController.formattedPosition + " / " + PreviewController.formattedDuration
                color: Theme.accentSecondary
                font.family: Theme.fontMono
                font.pixelSize: 12
            }

            Item { Layout.fillWidth: true }

            MovaIconButton {
                text: "⏮"
                tooltipText: "Previous Frame (Left)"
                onClicked: PreviewController.stepPreviousFrame()
            }
            MovaIconButton {
                text: PreviewController.playing ? "⏸" : "▶"
                active: PreviewController.playing
                tooltipText: "Play / Pause (Space)"
                onClicked: PreviewController.togglePlayPause()
            }
            MovaIconButton {
                text: "⏭"
                tooltipText: "Next Frame (Right)"
                onClicked: PreviewController.stepNextFrame()
            }
            MovaIconButton {
                text: "■"
                tooltipText: "Stop"
                onClicked: PreviewController.stop()
            }

            Item { Layout.fillWidth: true }

            ComboBox {
                Layout.preferredWidth: 74
                implicitHeight: 28
                model: [0.25, 0.5, 1.0, 1.5, 2.0]
                currentIndex: 2
                displayText: PreviewController.playbackSpeed.toFixed(2).replace(/\.00$/, "") + "x"
                onActivated: (idx) => PreviewController.playbackSpeed = model[idx]
            }
            MovaIconButton {
                text: "L"
                active: PreviewController.loopEnabled
                tooltipText: "Loop Playback"
                onClicked: PreviewController.loopEnabled = !PreviewController.loopEnabled
            }
            MovaIconButton {
                text: PreviewController.muted ? "M" : "V"
                tooltipText: PreviewController.muted ? "Unmute" : "Mute"
                onClicked: AudioController.muted = !AudioController.muted
            }
            Slider {
                Layout.preferredWidth: 100
                from: 0.0
                to: 1.0
                value: AudioController.masterVolume
                onMoved: AudioController.masterVolume = value
            }
        }
    }
}
