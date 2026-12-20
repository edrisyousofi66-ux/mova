import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Rectangle {
    id: timelineRoot
    color: Theme.bgSurface

    readonly property double pixelsPerSecond: 36.0 * TimelineModel.zoom
    readonly property int trackHeaderWidth: 196
    readonly property int trackHeight: 42

    Rectangle {
        anchors.top: parent.top
        anchors.left: parent.left
        anchors.right: parent.right
        height: 1
        color: Theme.borderSubtle
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: 0

        // Pro Timeline Toolbar wired directly to TimelineModel C++ engine
        Rectangle {
            Layout.fillWidth: true
            height: 40
            color: Theme.bgCanvas
            RowLayout {
                anchors.fill: parent
                anchors.leftMargin: 10
                anchors.rightMargin: 10
                spacing: 6

                Text {
                    text: PreviewController.formattedPosition
                    color: Theme.accentSecondary
                    font.family: Theme.fontMono
                    font.pixelSize: 11
                }

                MovaButton {
                    implicitHeight: 28; font.pixelSize: 11; text: "Split"
                    enabled: TimelineModel.selectedClipId.length > 0
                    onClicked: TimelineModel.splitSelectedClipAtPlayhead()
                }
                MovaButton {
                    implicitHeight: 28; font.pixelSize: 11; text: "Ripple Del"
                    enabled: TimelineModel.selectedClipId.length > 0
                    onClicked: TimelineModel.rippleDeleteSelectedClip()
                }
                MovaButton {
                    implicitHeight: 28; font.pixelSize: 11; text: "Duplicate"
                    enabled: TimelineModel.selectedClipId.length > 0
                    onClicked: TimelineModel.duplicateSelectedClip()
                }
                MovaButton {
                    implicitHeight: 28; font.pixelSize: 11; text: "Keyframe"
                    enabled: TimelineModel.selectedClipId.length > 0
                    onClicked: TimelineModel.addKeyframeAtPlayhead()
                }
                MovaButton {
                    implicitHeight: 28; font.pixelSize: 11; text: "Pack"
                    enabled: TimelineModel.selectedClip && TimelineModel.selectedClip.trackIndex !== undefined
                    onClicked: TimelineModel.packTrackClips(TimelineModel.selectedClip.trackIndex)
                }
                MovaButton {
                    implicitHeight: 28; font.pixelSize: 11
                    primary: TimelineModel.snapEnabled
                    text: "Snap"
                    onClicked: TimelineModel.snapEnabled = !TimelineModel.snapEnabled
                }
                MovaButton { implicitHeight: 28; font.pixelSize: 10; text: "+V"; onClicked: TimelineModel.addTrack("video") }
                MovaButton { implicitHeight: 28; font.pixelSize: 10; text: "+A"; onClicked: TimelineModel.addTrack("audio") }
                MovaButton { implicitHeight: 28; font.pixelSize: 10; text: "+T"; onClicked: TimelineModel.addTrack("text") }

                Item { Layout.fillWidth: true }

                Text {
                    text: Math.round(TimelineModel.zoom * 100) + "%"
                    color: Theme.textSecondary
                    font.family: Theme.fontMono
                    font.pixelSize: 11
                }
                Slider {
                    Layout.preferredWidth: 110
                    from: 0.25
                    to: 3.5
                    value: TimelineModel.zoom
                    onMoved: TimelineModel.zoom = value
                }
            }
        }

        // Tracks + Clips Area
        Flickable {
            id: timelineScroll
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            contentWidth: trackHeaderWidth + (TimelineModel.totalDurationMs / 1000.0) * pixelsPerSecond + 200
            contentHeight: TimelineModel.tracks.length * trackHeight + 28

            // Time Ruler
            Rectangle {
                x: trackHeaderWidth
                y: 0
                width: timelineScroll.contentWidth - trackHeaderWidth
                height: 26
                color: Theme.bgElevated

                Repeater {
                    model: Math.ceil(TimelineModel.totalDurationMs / 5000) + 2
                    delegate: Item {
                        x: index * 5 * pixelsPerSecond
                        height: 26
                        Rectangle { width: 1; height: 10; anchors.bottom: parent.bottom; color: Theme.borderSubtle }
                        Text {
                            x: 4
                            y: 4
                            text: (index * 5) + "s"
                            color: Theme.textMuted
                            font.family: Theme.fontMono
                            font.pixelSize: 10
                        }
                    }
                }

                MouseArea {
                    anchors.fill: parent
                    onClicked: (mouse) => {
                        TimelineModel.playheadMs = Math.max(0, Math.round((mouse.x / pixelsPerSecond) * 1000))
                        PreviewController.positionMs = TimelineModel.playheadMs
                    }
                }
            }

            // Track Rows with Mute / Lock / Hide Controls
            Repeater {
                model: TimelineModel.tracks
                delegate: Row {
                    y: 26 + index * trackHeight
                    height: trackHeight
                    width: timelineScroll.contentWidth

                    Rectangle {
                        width: trackHeaderWidth
                        height: trackHeight
                        color: Theme.bgCanvas
                        border.width: 1
                        border.color: Theme.borderSubtle

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 8
                            anchors.rightMargin: 6
                            spacing: 3

                            Text {
                                Layout.fillWidth: true
                                text: modelData.name
                                color: modelData.hidden ? Theme.textMuted : Theme.textSecondary
                                font.family: Theme.fontMono
                                font.pixelSize: 11
                                elide: Text.ElideRight
                            }
                            MovaIconButton {
                                implicitWidth: 22; implicitHeight: 22
                                text: modelData.hidden ? "◌" : "◉"
                                tooltipText: "Hide / Show Track"
                                onClicked: TimelineModel.toggleTrackHidden(modelData.index)
                            }
                            MovaIconButton {
                                implicitWidth: 22; implicitHeight: 22
                                text: modelData.muted ? "✕" : "♪"
                                tooltipText: "Mute / Unmute Track"
                                onClicked: TimelineModel.toggleTrackMute(modelData.index)
                            }
                            MovaIconButton {
                                implicitWidth: 22; implicitHeight: 22
                                text: modelData.locked ? "🔒" : "🔓"
                                tooltipText: "Lock / Unlock Track"
                                onClicked: TimelineModel.toggleTrackLock(modelData.index)
                            }
                        }
                    }

                    Rectangle {
                        width: timelineScroll.contentWidth - trackHeaderWidth
                        height: trackHeight
                        color: index % 2 === 0 ? Theme.bgSurface : Theme.bgCanvas
                        opacity: modelData.hidden ? 0.45 : 1.0
                        border.width: 1
                        border.color: Theme.borderSubtle
                    }
                }
            }

            // Clips Overlay with Click Selection, Multi-Select, and Drag-to-Move
            Repeater {
                model: TimelineModel
                delegate: Rectangle {
                    id: clipRect
                    x: trackHeaderWidth + (model.startMs / 1000.0) * pixelsPerSecond
                    y: 28 + model.trackIndex * trackHeight
                    width: Math.max(48, (model.durationMs / 1000.0) * pixelsPerSecond)
                    height: trackHeight - 4
                    radius: 5
                    color: model.trackType === "audio"
                           ? Theme.trackAudio
                           : (model.trackType === "text" ? Theme.trackText : Theme.trackVideo)
                    border.width: TimelineModel.selectedClipIds.indexOf(model.clipId) >= 0 ? 2 : 1
                    border.color: TimelineModel.selectedClipIds.indexOf(model.clipId) >= 0 ? Theme.accentSecondary : Theme.borderSubtle

                    Text {
                        anchors.verticalCenter: parent.verticalCenter
                        anchors.left: parent.left
                        anchors.right: parent.right
                        anchors.margins: 8
                        text: model.transitionId && model.transitionId.length > 0
                              ? ("✦ " + model.name)
                              : model.name
                        color: "#FFFFFF"
                        font.pixelSize: 11
                        font.weight: Font.Medium
                        elide: Text.ElideRight
                    }

                    MouseArea {
                        id: clipDragArea
                        anchors.fill: parent
                        cursorShape: Qt.PointingHandCursor
                        property real startMouseX: 0
                        property real initialStartMs: 0
                        onPressed: (mouse) => {
                            TimelineModel.toggleSelectClip(model.clipId, (mouse.modifiers & Qt.ControlModifier) || (mouse.modifiers & Qt.ShiftModifier))
                            startMouseX = mouse.x + clipRect.x
                            initialStartMs = model.startMs
                        }
                        onPositionChanged: (mouse) => {
                            if (pressed) {
                                var curX = mouse.x + clipRect.x
                                var deltaMs = Math.round(((curX - startMouseX) / pixelsPerSecond) * 1000)
                                TimelineModel.moveClip(model.clipId, Math.max(0, initialStartMs + deltaMs))
                            }
                        }
                    }
                }
            }

            // Playhead Line
            Rectangle {
                x: trackHeaderWidth + (TimelineModel.playheadMs / 1000.0) * pixelsPerSecond
                y: 0
                width: 2
                height: timelineScroll.contentHeight
                color: Theme.accentSecondary
                z: 10
            }
        }
    }
}
