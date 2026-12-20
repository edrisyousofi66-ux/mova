import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Dialog {
    id: dialog
    modal: true
    anchors.centerIn: Overlay.overlay
    width: 520
    padding: 24
    title: L10n.strings.newProject

    property int selectedWidth: 1920
    property int selectedHeight: 1080
    property double selectedFps: 30.0

    background: Rectangle {
        color: Theme.bgSurface
        radius: Theme.radiusLg
        border.width: 1
        border.color: Theme.borderSubtle
    }

    header: Item {
        implicitHeight: 56
        Text {
            anchors.verticalCenter: parent.verticalCenter
            anchors.left: parent.left
            anchors.leftMargin: 24
            text: L10n.strings.newProject
            color: Theme.textPrimary
            font.pixelSize: 18
            font.weight: Font.DemiBold
        }
        Rectangle {
            anchors.bottom: parent.bottom
            anchors.left: parent.left
            anchors.right: parent.right
            height: 1
            color: Theme.borderSubtle
        }
    }

    contentItem: ColumnLayout {
        spacing: 16

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 6
            Text { text: L10n.strings.projectName; color: Theme.textSecondary; font.pixelSize: 12 }
            TextField {
                id: nameField
                Layout.fillWidth: true
                text: "MOVA Sequence 01"
                color: Theme.textPrimary
                padding: 10
                background: Rectangle {
                    color: Theme.bgCanvas
                    radius: Theme.radiusSm
                    border.width: 1
                    border.color: nameField.activeFocus ? Theme.accentPrimary : Theme.borderSubtle
                }
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 6
            Text { text: L10n.strings.saveLocation; color: Theme.textSecondary; font.pixelSize: 12 }
            RowLayout {
                Layout.fillWidth: true
                spacing: 8
                TextField {
                    id: pathField
                    Layout.fillWidth: true
                    text: SettingsManager.defaultProjectPath
                    color: Theme.textPrimary
                    padding: 10
                    background: Rectangle {
                        color: Theme.bgCanvas
                        radius: Theme.radiusSm
                        border.width: 1
                        border.color: pathField.activeFocus ? Theme.accentPrimary : Theme.borderSubtle
                    }
                }
                MovaButton {
                    text: "..."
                    onClicked: folderDialog.open()
                }
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 12

            ColumnLayout {
                Layout.fillWidth: true
                spacing: 6
                Text { text: L10n.strings.resolution; color: Theme.textSecondary; font.pixelSize: 12 }
                ComboBox {
                    id: resBox
                    Layout.fillWidth: true
                    model: ["1920 x 1080 (Full HD)", "3840 x 2160 (4K UHD)", "1280 x 720 (HD)", "1080 x 1920 (Vertical)"]
                    onCurrentIndexChanged: {
                        if (currentIndex === 0) { dialog.selectedWidth = 1920; dialog.selectedHeight = 1080 }
                        else if (currentIndex === 1) { dialog.selectedWidth = 3840; dialog.selectedHeight = 2160 }
                        else if (currentIndex === 2) { dialog.selectedWidth = 1280; dialog.selectedHeight = 720 }
                        else { dialog.selectedWidth = 1080; dialog.selectedHeight = 1920 }
                    }
                }
            }

            ColumnLayout {
                Layout.fillWidth: true
                spacing: 6
                Text { text: L10n.strings.frameRate; color: Theme.textSecondary; font.pixelSize: 12 }
                ComboBox {
                    id: fpsBox
                    Layout.fillWidth: true
                    model: ["24 fps (Cinema)", "30 fps (Standard)", "60 fps (Smooth)"]
                    currentIndex: 1
                    onCurrentIndexChanged: {
                        dialog.selectedFps = currentIndex === 0 ? 24.0 : (currentIndex === 1 ? 30.0 : 60.0)
                    }
                }
            }
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.topMargin: 8
            Item { Layout.fillWidth: true }
            MovaButton {
                text: L10n.strings.cancel
                onClicked: dialog.close()
            }
            MovaButton {
                primary: true
                text: L10n.strings.create
                onClicked: {
                    if (ProjectManager.createProject(nameField.text, pathField.text, dialog.selectedWidth, dialog.selectedHeight, dialog.selectedFps)) {
                        dialog.close()
                    }
                }
            }
        }
    }

    FolderDialog {
        id: folderDialog
        onAccepted: pathField.text = selectedFolder.toString()
    }
}
