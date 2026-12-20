import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Rectangle {
    id: toolbar
    height: 48
    color: Theme.bgSurface

    signal requestNewProject()
    signal requestSettings()
    signal requestWelcome()
    signal requestOpenTransitionsEditor()
    signal requestLeftTab(int tabIndex)

    FileDialog {
        id: openDialog
        nameFilters: ["MOVA Projects (*.movaproj)"]
        onAccepted: ProjectManager.openProject(selectedFile.toString())
    }

    FileDialog {
        id: exportFileDialog
        fileMode: FileDialog.SaveFile
        title: L10n.strings.menuExport
        nameFilters: ["MP4 Video (*.mp4)", "MOV Video (*.mov)", "MKV Video (*.mkv)"]
        onAccepted: exportOutField.text = selectedFile.toString().replace("file:///", "")
    }

    Dialog {
        id: exportDialog
        modal: true
        anchors.centerIn: Overlay.overlay
        width: 520
        title: L10n.strings.menuExport + " — FFmpeg"

        background: Rectangle {
            color: Theme.bgSurface
            radius: Theme.radiusLg
            border.width: 1
            border.color: Theme.borderGlow
        }

        contentItem: ColumnLayout {
            spacing: 12

            Text {
                text: "MOVA Native Export (FFmpeg — Free, Zero Watermark)"
                color: Theme.textPrimary
                font.pixelSize: 15
                font.weight: Font.DemiBold
            }

            GridLayout {
                Layout.fillWidth: true
                columns: 2
                rowSpacing: 10
                columnSpacing: 12

                Text { text: "Container"; color: Theme.textSecondary; font.pixelSize: 12 }
                ComboBox {
                    id: exportContainerCombo
                    Layout.fillWidth: true
                    model: ["mp4", "mov", "mkv"]
                }

                Text { text: "Codec"; color: Theme.textSecondary; font.pixelSize: 12 }
                ComboBox {
                    id: exportCodecCombo
                    Layout.fillWidth: true
                    model: ["h264", "h265"]
                }

                Text { text: "Resolution"; color: Theme.textSecondary; font.pixelSize: 12 }
                ComboBox {
                    id: exportResCombo
                    Layout.fillWidth: true
                    currentIndex: 1
                    model: ["1280x720", "1920x1080", "2560x1440", "3840x2160"]
                }

                Text { text: "Output File"; color: Theme.textSecondary; font.pixelSize: 12 }
                RowLayout {
                    Layout.fillWidth: true
                    TextField {
                        id: exportOutField
                        Layout.fillWidth: true
                        text: SettingsManager.defaultProjectPath + "/" + ProjectManager.projectName + ".mp4"
                        color: Theme.textPrimary
                        background: Rectangle { color: Theme.bgCanvas; radius: 6; border.width: 1; border.color: Theme.borderSubtle }
                    }
                    MovaButton {
                        text: "..."
                        implicitWidth: 36
                        onClicked: exportFileDialog.open()
                    }
                }
            }

            ProgressBar {
                Layout.fillWidth: true
                visible: ExportEngine.exporting || ExportEngine.progress > 0
                value: ExportEngine.progress
            }

            Text {
                Layout.fillWidth: true
                text: ExportEngine.statusText
                visible: ExportEngine.statusText.length > 0
                color: Theme.accentSecondary
                font.pixelSize: 11
                wrapMode: Text.WordWrap
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 8
                MovaButton {
                    text: "Cancel Export"
                    visible: ExportEngine.exporting
                    onClicked: ExportEngine.cancelExport()
                }
                Item { Layout.fillWidth: true }
                MovaButton {
                    text: L10n.strings.cancel
                    onClicked: exportDialog.close()
                }
                MovaButton {
                    primary: true
                    enabled: !ExportEngine.exporting && PreviewController.activeSource.toString().length > 0
                    text: "Start Export"
                    onClicked: {
                        var parts = exportResCombo.currentText.split("x")
                        var w = parseInt(parts[0], 10)
                        var h = parseInt(parts[1], 10)
                        ExportEngine.startExport(
                            PreviewController.activeSource.toString().replace("file:///", ""),
                            exportOutField.text,
                            exportContainerCombo.currentText,
                            exportCodecCombo.currentText,
                            w,
                            h,
                            ProjectManager.frameRate,
                            12000,
                            ColorGrading.buildFfmpegFilterChain(),
                            "",
                            TimelineModel.totalDurationMs
                        )
                    }
                }
            }
        }
    }

    Dialog {
        id: aboutDialog
        modal: true
        anchors.centerIn: Overlay.overlay
        width: 440
        title: "About MOVA"
        standardButtons: Dialog.Ok
        background: Rectangle { color: Theme.bgSurface; radius: Theme.radiusMd; border.width: 1; border.color: Theme.borderSubtle }
        contentItem: ColumnLayout {
            spacing: 8
            Text { text: "MOVA — Professional Desktop Video Editor"; color: Theme.textPrimary; font.weight: Font.Bold; font.pixelSize: 14 }
            Text { text: "Creator: EDRIS YOUSOFI · Version " + AppController.appVersion; color: Theme.accentSecondary; font.pixelSize: 12 }
            Text { text: "100% Free, Offline-Capable, Zero Watermarks, Zero Paid APIs."; color: Theme.textSecondary; font.pixelSize: 12; wrapMode: Text.WordWrap }
            Text { text: "Shortcuts: Space (Play/Pause) · S (Split) · Ctrl+D (Duplicate) · Del (Delete) · Left/Right (Frame Step) · Ctrl+S (Save) · Ctrl+Z/Y (Undo/Redo)"; color: Theme.textMuted; font.pixelSize: 11; wrapMode: Text.WordWrap; Layout.fillWidth: true }
        }
    }

    RowLayout {
        anchors.fill: parent
        anchors.leftMargin: 12
        anchors.rightMargin: 12
        spacing: 4

        MovaButton {
            subtle: true
            text: "MOVA"
            font.weight: Font.Bold
            onClicked: toolbar.requestWelcome()
        }

        // All 11 Menus: File, Edit, View, Playback, Clip, Sequence, Effects, Transitions, Window, Export, Help
        MovaButton {
            subtle: true; font.pixelSize: 11; text: L10n.strings.menuFile
            onClicked: fileMenu.popup(0, height)
            Menu {
                id: fileMenu
                MenuItem { text: L10n.strings.newProject; onTriggered: toolbar.requestNewProject() }
                MenuItem { text: L10n.strings.openProject; onTriggered: openDialog.open() }
                MenuItem { text: L10n.strings.save + " (Ctrl+S)"; onTriggered: ProjectManager.saveProject() }
                MenuSeparator {}
                MenuItem { text: L10n.strings.welcome; onTriggered: toolbar.requestWelcome() }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: L10n.strings.menuEdit
            onClicked: editMenu.popup(0, height)
            Menu {
                id: editMenu
                MenuItem { text: L10n.strings.undo + " (Ctrl+Z)"; enabled: UndoManager.canUndo; onTriggered: UndoManager.undo() }
                MenuItem { text: L10n.strings.redo + " (Ctrl+Y)"; enabled: UndoManager.canRedo; onTriggered: UndoManager.redo() }
                MenuSeparator {}
                MenuItem { text: "Duplicate Clip (Ctrl+D)"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.duplicateSelectedClip() }
                MenuItem { text: "Delete Selected (Del)"; enabled: TimelineModel.selectedClipIds.length > 0; onTriggered: TimelineModel.deleteSelectedClips() }
                MenuItem { text: "Ripple Delete"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.rippleDeleteSelectedClip() }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: L10n.strings.menuView
            onClicked: viewMenu.popup(0, height)
            Menu {
                id: viewMenu
                MenuItem { text: "Zoom In Timeline"; onTriggered: TimelineModel.zoom = TimelineModel.zoom + 0.25 }
                MenuItem { text: "Zoom Out Timeline"; onTriggered: TimelineModel.zoom = TimelineModel.zoom - 0.25 }
                MenuItem { text: "Reset Timeline Zoom"; onTriggered: TimelineModel.zoom = 1.0 }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: L10n.strings.menuPlayback
            onClicked: playbackMenu.popup(0, height)
            Menu {
                id: playbackMenu
                MenuItem { text: "Play / Pause (Space)"; onTriggered: PreviewController.togglePlayPause() }
                MenuItem { text: "Stop"; onTriggered: PreviewController.stop() }
                MenuSeparator {}
                MenuItem { text: "Previous Frame (Left)"; onTriggered: PreviewController.stepPreviousFrame() }
                MenuItem { text: "Next Frame (Right)"; onTriggered: PreviewController.stepNextFrame() }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: "Clip"
            onClicked: clipMenu.popup(0, height)
            Menu {
                id: clipMenu
                MenuItem { text: "Split at Playhead (S)"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.splitSelectedClipAtPlayhead() }
                MenuItem { text: "Add Keyframe"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.addKeyframeAtPlayhead() }
                MenuItem { text: "Group Selected Clips"; enabled: TimelineModel.selectedClipIds.length >= 2; onTriggered: TimelineModel.groupSelectedClips() }
                MenuItem { text: "Reset Transform"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.resetSelectedClipTransform() }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: "Sequence"
            onClicked: seqMenu.popup(0, height)
            Menu {
                id: seqMenu
                MenuItem { text: "+ Add Video Track"; onTriggered: TimelineModel.addTrack("video") }
                MenuItem { text: "+ Add Audio Track"; onTriggered: TimelineModel.addTrack("audio") }
                MenuItem { text: "+ Add Text Track"; onTriggered: TimelineModel.addTrack("text") }
                MenuSeparator {}
                MenuItem { text: "Toggle Magnetic Snap"; onTriggered: TimelineModel.snapEnabled = !TimelineModel.snapEnabled }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: L10n.strings.effects
            onClicked: fxMenu.popup(0, height)
            Menu {
                id: fxMenu
                MenuItem { text: "Open Effects Panel"; onTriggered: toolbar.requestLeftTab(1) }
                MenuItem { text: "Open Audio Studio"; onTriggered: toolbar.requestLeftTab(2) }
                MenuItem { text: "Open Text & Titles"; onTriggered: toolbar.requestLeftTab(3) }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: "Transitions"
            onClicked: transMenu.popup(0, height)
            Menu {
                id: transMenu
                MenuItem { text: "Apply Cross Dissolve"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.attachTransitionToSelected("cross_dissolve", 1000, "left", 100, "easeInOut") }
                MenuItem { text: "Apply Dip to Black"; enabled: TimelineModel.selectedClipId.length > 0; onTriggered: TimelineModel.attachTransitionToSelected("dip_black", 1000, "left", 100, "easeInOut") }
                MenuItem { text: "Custom Transition Editor (Bezier)"; onTriggered: toolbar.requestOpenTransitionsEditor() }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: "Window"
            onClicked: winMenu.popup(0, height)
            Menu {
                id: winMenu
                MenuItem { text: "Media Library"; onTriggered: toolbar.requestLeftTab(0) }
                MenuItem { text: "Effects"; onTriggered: toolbar.requestLeftTab(1) }
                MenuItem { text: "Audio"; onTriggered: toolbar.requestLeftTab(2) }
                MenuItem { text: "Text"; onTriggered: toolbar.requestLeftTab(3) }
            }
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: L10n.strings.menuExport
            onClicked: exportDialog.open()
        }

        MovaButton {
            subtle: true; font.pixelSize: 11; text: "Help"
            onClicked: helpMenu.popup(0, height)
            Menu {
                id: helpMenu
                MenuItem { text: "About MOVA & Shortcuts"; onTriggered: aboutDialog.open() }
                MenuItem { text: L10n.strings.settings; onTriggered: toolbar.requestSettings() }
            }
        }

        Item { Layout.fillWidth: true }

        Text {
            text: ProjectManager.projectName + (ProjectManager.dirty ? " *" : "") +
                  " · " + ProjectManager.width + "x" + ProjectManager.height
            color: Theme.textSecondary
            font.family: Theme.fontMono
            font.pixelSize: 11
            elide: Text.ElideRight
        }

        MovaIconButton {
            text: "↶"
            enabled: UndoManager.canUndo
            tooltipText: L10n.strings.undo
            onClicked: UndoManager.undo()
        }
        MovaIconButton {
            text: "↷"
            enabled: UndoManager.canRedo
            tooltipText: L10n.strings.redo
            onClicked: UndoManager.redo()
        }
        MovaButton {
            primary: ProjectManager.dirty
            text: L10n.strings.save
            onClicked: ProjectManager.saveProject()
        }
        MovaIconButton {
            text: "⚙"
            tooltipText: L10n.strings.settings
            onClicked: toolbar.requestSettings()
        }
    }

    Rectangle {
        anchors.bottom: parent.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        height: 1
        color: Theme.borderSubtle
    }
}
