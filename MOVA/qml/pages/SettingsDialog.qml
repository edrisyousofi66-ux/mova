import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Dialog {
    id: dialog
    modal: true
    anchors.centerIn: Overlay.overlay
    width: 600
    padding: 24
    title: L10n.strings.settings

    background: Rectangle {
        color: Theme.bgSurface
        radius: Theme.radiusLg
        border.width: 1
        border.color: Theme.borderSubtle
    }

    contentItem: ColumnLayout {
        spacing: 16

        Text {
            text: L10n.strings.settings
            color: Theme.textPrimary
            font.pixelSize: 18
            font.weight: Font.DemiBold
        }

        GridLayout {
            Layout.fillWidth: true
            columns: 2
            rowSpacing: 14
            columnSpacing: 16

            Text { text: L10n.strings.language; color: Theme.textSecondary; font.pixelSize: 13 }
            ComboBox {
                Layout.fillWidth: true
                model: ["English (en)", "فارسی (fa)", "دری (prs)"]
                currentIndex: SettingsManager.language === "fa" ? 1 : (SettingsManager.language === "prs" ? 2 : 0)
                onActivated: (idx) => {
                    SettingsManager.language = idx === 1 ? "fa" : (idx === 2 ? "prs" : "en")
                }
            }

            Text { text: L10n.strings.theme; color: Theme.textSecondary; font.pixelSize: 13 }
            ComboBox {
                Layout.fillWidth: true
                model: ["Obsidian Studio (Default)", "Midnight Carbon"]
                currentIndex: SettingsManager.theme === "carbon" ? 1 : 0
                onActivated: (idx) => { SettingsManager.theme = idx === 1 ? "carbon" : "obsidian" }
            }

            Text { text: L10n.strings.previewQuality; color: Theme.textSecondary; font.pixelSize: 13 }
            ComboBox {
                Layout.fillWidth: true
                model: ["Full (1/1)", "Half (1/2)", "Quarter (1/4)"]
                currentIndex: SettingsManager.previewQuality === "full" ? 0 : (SettingsManager.previewQuality === "quarter" ? 2 : 1)
                onActivated: (idx) => {
                    SettingsManager.previewQuality = idx === 0 ? "full" : (idx === 2 ? "quarter" : "half")
                }
            }

            Text { text: L10n.strings.memoryLimit + " (" + SettingsManager.memoryLimitMb + " MB)"; color: Theme.textSecondary; font.pixelSize: 13 }
            Slider {
                Layout.fillWidth: true
                from: 1024
                to: 16384
                stepSize: 512
                value: SettingsManager.memoryLimitMb
                onMoved: SettingsManager.memoryLimitMb = value
            }

            Text { text: L10n.strings.performance + " (GPU Accel)"; color: Theme.textSecondary; font.pixelSize: 13 }
            CheckBox {
                text: "Enable Hardware Acceleration (" + SettingsManager.workerThreads + " Threads)"
                checked: SettingsManager.hardwareAcceleration
                onToggled: SettingsManager.hardwareAcceleration = checked
            }

            Text { text: L10n.strings.saveLocation; color: Theme.textSecondary; font.pixelSize: 13 }
            TextField {
                Layout.fillWidth: true
                text: SettingsManager.defaultProjectPath
                color: Theme.textPrimary
                onEditingFinished: SettingsManager.defaultProjectPath = text
                background: Rectangle {
                    color: Theme.bgCanvas
                    radius: Theme.radiusSm
                    border.width: 1
                    border.color: Theme.borderSubtle
                }
            }
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.topMargin: 8
            MovaButton {
                text: L10n.strings.reset
                onClicked: SettingsManager.resetDefaults()
            }
            Item { Layout.fillWidth: true }
            MovaButton {
                primary: true
                text: "Done"
                onClicked: dialog.close()
            }
        }
    }
}
