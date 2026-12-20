import QtQuick
import QtQuick.Controls
import QtQuick.Window
import MOVA

ApplicationWindow {
    id: root
    visible: true
    width: 1440
    height: 900
    minimumWidth: 1120
    minimumHeight: 720
    color: Theme.bgCanvas
    title: ProjectManager.hasOpenProject
           ? ("MOVA — " + ProjectManager.projectName + (ProjectManager.dirty ? " *" : ""))
           : "MOVA — Professional Video Editor"

    LayoutMirroring.enabled: L10n.isRtl
    LayoutMirroring.childrenInherit: true

    // Keyboard shortcuts
    Shortcut {
        sequence: StandardKey.Save
        onActivated: ProjectManager.saveProject()
    }
    Shortcut {
        sequence: StandardKey.Undo
        onActivated: UndoManager.undo()
    }
    Shortcut {
        sequence: StandardKey.Redo
        onActivated: UndoManager.redo()
    }
    Shortcut {
        sequence: "Space"
        enabled: AppController.activePage === "editor"
        onActivated: PreviewController.togglePlayPause()
    }
    Shortcut {
        sequence: "Delete"
        enabled: AppController.activePage === "editor"
        onActivated: TimelineModel.deleteSelectedClips()
    }
    Shortcut {
        sequence: "S"
        enabled: AppController.activePage === "editor"
        onActivated: TimelineModel.splitSelectedClipAtPlayhead()
    }
    Shortcut {
        sequence: "Ctrl+D"
        enabled: AppController.activePage === "editor"
        onActivated: TimelineModel.duplicateSelectedClip()
    }
    Shortcut {
        sequence: "Left"
        enabled: AppController.activePage === "editor"
        onActivated: PreviewController.stepPreviousFrame()
    }
    Shortcut {
        sequence: "Right"
        enabled: AppController.activePage === "editor"
        onActivated: PreviewController.stepNextFrame()
    }

    Loader {
        id: pageLoader
        anchors.fill: parent
        sourceComponent: AppController.activePage === "editor" ? editorComp : welcomeComp
    }

    Component {
        id: welcomeComp
        WelcomeScreen {
            onRequestNewProject: newProjectDialog.open()
            onRequestSettings: settingsDialog.open()
        }
    }

    Component {
        id: editorComp
        EditorWorkspace {
            onRequestNewProject: newProjectDialog.open()
            onRequestSettings: settingsDialog.open()
            onRequestWelcome: {
                ProjectManager.closeProject()
                AppController.activePage = "welcome"
            }
        }
    }

    NewProjectDialog {
        id: newProjectDialog
    }

    SettingsDialog {
        id: settingsDialog
    }
}
