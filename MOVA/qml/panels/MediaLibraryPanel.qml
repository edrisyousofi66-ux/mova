import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Rectangle {
    id: panel
    color: Theme.bgSurface

    FileDialog {
        id: importDialog
        title: L10n.strings.importMedia
        fileMode: FileDialog.OpenFiles
        nameFilters: [
            "All Media (*.mp4 *.mov *.mkv *.webm *.avi *.png *.jpg *.jpeg *.webp *.mp3 *.wav *.flac *.aac *.ogg)",
            "Video (*.mp4 *.mov *.mkv *.webm *.avi)",
            "Images (*.png *.jpg *.jpeg *.webp)",
            "Audio (*.mp3 *.wav *.flac *.aac *.ogg)"
        ]
        onAccepted: MediaLibrary.importFiles(selectedFiles)
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 10

        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            MovaButton {
                Layout.fillWidth: true
                primary: true
                text: "+ " + L10n.strings.importMedia
                onClicked: importDialog.open()
            }
        }

        // Search box
        TextField {
            id: searchField
            Layout.fillWidth: true
            placeholderText: L10n.strings.search
            placeholderTextColor: Theme.textMuted
            color: Theme.textPrimary
            padding: 8
            onTextChanged: MediaLibrary.searchQuery = text
            background: Rectangle {
                color: Theme.bgCanvas
                radius: Theme.radiusSm
                border.width: 1
                border.color: searchField.activeFocus ? Theme.accentPrimary : Theme.borderSubtle
            }
        }

        // Category filters
        RowLayout {
            Layout.fillWidth: true
            spacing: 4
            Repeater {
                model: [
                    { key: "all", label: L10n.strings.all },
                    { key: "video", label: L10n.strings.video },
                    { key: "image", label: L10n.strings.image },
                    { key: "audio", label: L10n.strings.audio }
                ]
                delegate: MovaButton {
                    Layout.fillWidth: true
                    implicitHeight: 28
                    font.pixelSize: 11
                    primary: MediaLibrary.categoryFilter === modelData.key
                    subtle: MediaLibrary.categoryFilter !== modelData.key
                    text: modelData.label
                    onClicked: MediaLibrary.categoryFilter = modelData.key
                }
            }
        }

        // Media Grid
        GridView {
            id: mediaGrid
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            cellWidth: Math.max(145, width / 2)
            cellHeight: 126
            model: MediaLibrary

            delegate: Item {
                width: mediaGrid.cellWidth
                height: mediaGrid.cellHeight

                Rectangle {
                    anchors.fill: parent
                    anchors.margins: 4
                    radius: Theme.radiusSm
                    color: cardMouse.containsMouse ? Theme.bgHover : Theme.bgElevated
                    border.width: 1
                    border.color: cardMouse.containsMouse ? Theme.accentSecondary : Theme.borderSubtle

                    ColumnLayout {
                        anchors.fill: parent
                        anchors.margins: 6
                        spacing: 4

                        Rectangle {
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            radius: 4
                            color: Theme.bgCanvas
                            clip: true

                            Image {
                                anchors.fill: parent
                                source: model.thumbnailUrl
                                fillMode: Image.PreserveAspectCrop
                                visible: model.thumbnailUrl.toString().length > 0
                            }

                            Text {
                                anchors.centerIn: parent
                                visible: model.thumbnailUrl.toString().length === 0
                                text: model.category.toUpperCase()
                                color: Theme.accentSecondary
                                font.family: Theme.fontMono
                                font.pixelSize: 11
                            }

                            Text {
                                anchors.right: parent.right
                                anchors.bottom: parent.bottom
                                anchors.margins: 4
                                text: model.durationText
                                color: "#FFFFFF"
                                font.family: Theme.fontMono
                                font.pixelSize: 10
                            }
                        }

                        Text {
                            Layout.fillWidth: true
                            text: model.name
                            color: Theme.textPrimary
                            font.pixelSize: 11
                            elide: Text.ElideRight
                        }

                        RowLayout {
                            Layout.fillWidth: true
                            Text {
                                text: model.resolution + " · " + model.codec
                                color: Theme.textMuted
                                font.family: Theme.fontMono
                                font.pixelSize: 10
                                Layout.fillWidth: true
                                elide: Text.ElideRight
                            }
                            MovaIconButton {
                                implicitWidth: 22
                                implicitHeight: 22
                                text: "+"
                                tooltipText: "Add to Timeline"
                                onClicked: AppController.addMediaToTimeline(model.mediaId)
                            }
                        }
                    }

                    MouseArea {
                        id: cardMouse
                        anchors.fill: parent
                        z: -1
                        hoverEnabled: true
                        onClicked: AppController.openMediaInPreview(model.mediaId)
                        onDoubleClicked: AppController.addMediaToTimeline(model.mediaId)
                    }
                }
            }

            Text {
                anchors.centerIn: parent
                visible: mediaGrid.count === 0
                text: "Import video, image, or audio files"
                color: Theme.textMuted
                font.pixelSize: 12
            }
        }
    }
}
