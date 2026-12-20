import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Rectangle {
    id: welcomeRoot
    color: Theme.bgCanvas

    signal requestNewProject()
    signal requestSettings()

    FileDialog {
        id: openProjectDialog
        title: L10n.strings.openProject
        nameFilters: ["MOVA Projects (*.movaproj)", "All Files (*)"]
        onAccepted: ProjectManager.openProject(selectedFile.toString())
    }

    RowLayout {
        anchors.fill: parent
        spacing: 0

        // Left Brand & Actions Column
        Rectangle {
            Layout.preferredWidth: 360
            Layout.fillHeight: true
            color: Theme.bgSurface

            Rectangle {
                anchors.right: parent.right
                anchors.top: parent.top
                anchors.bottom: parent.bottom
                width: 1
                color: Theme.borderSubtle
            }

            ColumnLayout {
                anchors.fill: parent
                anchors.margins: 32
                spacing: 24

                // Logo & Identity
                RowLayout {
                    spacing: 14
                    Image {
                        source: "qrc:/mova/icons/mova_logo.svg"
                        sourceSize.width: 52
                        sourceSize.height: 52
                    }
                    ColumnLayout {
                        spacing: 2
                        Text {
                            text: "MOVA"
                            color: Theme.textPrimary
                            font.pixelSize: 28
                            font.weight: Font.Bold
                        }
                        Text {
                            text: L10n.strings.appSubtitle
                            color: Theme.textSecondary
                            font.pixelSize: 12
                        }
                    }
                }

                // Primary Actions
                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 10
                    MovaButton {
                        Layout.fillWidth: true
                        implicitHeight: 44
                        primary: true
                        text: L10n.strings.newProject
                        onClicked: welcomeRoot.requestNewProject()
                    }
                    MovaButton {
                        Layout.fillWidth: true
                        implicitHeight: 42
                        text: L10n.strings.openProject
                        onClicked: openProjectDialog.open()
                    }
                    MovaButton {
                        Layout.fillWidth: true
                        implicitHeight: 40
                        subtle: true
                        text: L10n.strings.settings
                        onClicked: welcomeRoot.requestSettings()
                    }
                }

                // Language Quick Switch
                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 8
                    Text {
                        text: L10n.strings.language
                        color: Theme.textMuted
                        font.pixelSize: 11
                    }
                    RowLayout {
                        Layout.fillWidth: true
                        spacing: 6
                        Repeater {
                            model: [
                                { code: "en", label: "English" },
                                { code: "fa", label: "فارسی" },
                                { code: "prs", label: "دری" }
                            ]
                            delegate: MovaButton {
                                Layout.fillWidth: true
                                implicitHeight: 32
                                primary: SettingsManager.language === modelData.code
                                text: modelData.label
                                onClicked: SettingsManager.language = modelData.code
                            }
                        }
                    }
                }

                Item { Layout.fillHeight: true }

                // Footer Metadata (Version & Creator Credit)
                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 4
                    Rectangle { Layout.fillWidth: true; height: 1; color: Theme.borderSubtle }
                    Text {
                        Layout.topMargin: 8
                        text: L10n.strings.version + " " + AppController.appVersion
                        color: Theme.textMuted
                        font.pixelSize: 12
                        font.family: Theme.fontMono
                    }
                    Text {
                        text: L10n.strings.createdBy
                        color: Theme.accentSecondary
                        font.pixelSize: 12
                        font.weight: Font.Medium
                    }
                }
            }
        }

        // Right Workspace: Recent Projects & Tutorials
        ColumnLayout {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.margins: 36
            spacing: 28

            // Recent Projects Section
            ColumnLayout {
                Layout.fillWidth: true
                Layout.fillHeight: true
                spacing: 14

                Text {
                    text: L10n.strings.recentProjects
                    color: Theme.textPrimary
                    font.pixelSize: 20
                    font.weight: Font.DemiBold
                }

                ListView {
                    id: recentList
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    spacing: 8
                    clip: true
                    model: ProjectManager.recentProjectsModel

                    delegate: Rectangle {
                        width: recentList.width
                        height: 62
                        radius: Theme.radiusMd
                        color: itemMouse.containsMouse ? Theme.bgElevated : Theme.bgSurface
                        border.width: 1
                        border.color: itemMouse.containsMouse ? Theme.accentPrimary : Theme.borderSubtle

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 18
                            anchors.rightMargin: 18
                            ColumnLayout {
                                Layout.fillWidth: true
                                spacing: 2
                                Text {
                                    text: model.name
                                    color: Theme.textPrimary
                                    font.pixelSize: 14
                                    font.weight: Font.Medium
                                }
                                Text {
                                    text: model.filePath
                                    color: Theme.textMuted
                                    font.pixelSize: 11
                                    elide: Text.ElideMiddle
                                    Layout.fillWidth: true
                                }
                            }
                            Text {
                                text: model.resolution + " · " + model.frameRate + " fps"
                                color: Theme.textSecondary
                                font.family: Theme.fontMono
                                font.pixelSize: 12
                            }
                            Text {
                                text: model.updatedAt
                                color: Theme.textMuted
                                font.family: Theme.fontMono
                                font.pixelSize: 11
                            }
                        }

                        MouseArea {
                            id: itemMouse
                            anchors.fill: parent
                            hoverEnabled: true
                            cursorShape: Qt.PointingHandCursor
                            onClicked: ProjectManager.openProject(model.filePath)
                        }
                    }

                    Text {
                        anchors.centerIn: parent
                        visible: recentList.count === 0
                        text: "No recent projects yet. Click New Project to begin."
                        color: Theme.textMuted
                        font.pixelSize: 13
                    }
                }
            }

            // Tutorials & Guide Strip
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 12

                Text {
                    text: L10n.strings.tutorials
                    color: Theme.textPrimary
                    font.pixelSize: 18
                    font.weight: Font.DemiBold
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12
                    Repeater {
                        model: [
                            { title: "01. Project & SQLite Workflow", desc: "Create 4K/HD sequences stored locally with automatic saving and zero cloud dependency." },
                            { title: "02. Media Import & Preview", desc: "Import video, audio, and stills via FFmpeg probing and monitor playback with timecodes." },
                            { title: "03. Multi-Track Timeline & Inspector", desc: "Arrange Video, Audio, and Text tracks, inspect transforms, and manage Undo/Redo history." }
                        ]
                        delegate: Rectangle {
                            Layout.fillWidth: true
                            implicitHeight: 96
                            radius: Theme.radiusMd
                            color: Theme.bgSurface
                            border.width: 1
                            border.color: Theme.borderSubtle

                            ColumnLayout {
                                anchors.fill: parent
                                anchors.margins: 16
                                spacing: 6
                                Text {
                                    text: modelData.title
                                    color: Theme.accentSecondary
                                    font.pixelSize: 13
                                    font.weight: Font.DemiBold
                                }
                                Text {
                                    text: modelData.desc
                                    color: Theme.textSecondary
                                    font.pixelSize: 12
                                    wrapMode: Text.WordWrap
                                    Layout.fillWidth: true
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
