import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Dialogs
import MOVA

Rectangle {
    id: colorPanel
    color: Theme.bgSurface

    FileDialog {
        id: lutFileDialog
        title: "Import .cube 3D LUT"
        nameFilters: ["Cube LUT (*.cube)"]
        onAccepted: ColorGrading.importCubeLut(selectedFile.toString().replace("file:///", ""))
    }

    ScrollView {
        anchors.fill: parent
        contentWidth: availableWidth
        clip: true

        ColumnLayout {
            width: colorPanel.width - 24
            x: 12
            y: 12
            spacing: 10

            RowLayout {
                Layout.fillWidth: true
                Text {
                    text: "Color Studio"
                    color: Theme.textPrimary
                    font.pixelSize: 13
                    font.weight: Font.DemiBold
                    Layout.fillWidth: true
                }
                MovaButton {
                    subtle: true
                    implicitHeight: 26
                    text: "Reset"
                    onClicked: ColorGrading.resetAll()
                }
            }

            Repeater {
                model: [
                    { label: "Exposure",    prop: "exposure",    from: -2.0, to: 2.0,   step: 0.05 },
                    { label: "Contrast",    prop: "contrast",    from: -100, to: 100,   step: 1 },
                    { label: "Brightness",  prop: "brightness",  from: -100, to: 100,   step: 1 },
                    { label: "Saturation",  prop: "saturation",  from: -100, to: 100,   step: 1 },
                    { label: "Temperature", prop: "temperature", from: -100, to: 100,   step: 1 },
                    { label: "Tint",        prop: "tint",        from: -100, to: 100,   step: 1 },
                    { label: "Highlights",  prop: "highlights",  from: -100, to: 100,   step: 1 },
                    { label: "Shadows",     prop: "shadows",     from: -100, to: 100,   step: 1 },
                    { label: "Whites",      prop: "whites",      from: -100, to: 100,   step: 1 },
                    { label: "Blacks",      prop: "blacks",      from: -100, to: 100,   step: 1 },
                    { label: "HSL Hue",     prop: "hslHue",      from: -180, to: 180,   step: 1 },
                    { label: "HSL Sat",     prop: "hslSat",      from: -100, to: 100,   step: 1 },
                    { label: "Vignette",    prop: "vignette",    from: 0,    to: 100,   step: 1 }
                ]
                delegate: ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 2
                    RowLayout {
                        Layout.fillWidth: true
                        Text {
                            text: modelData.label
                            color: Theme.textSecondary
                            font.pixelSize: 11
                            Layout.fillWidth: true
                        }
                        Text {
                            text: (modelData.step < 1)
                                  ? ColorGrading[modelData.prop].toFixed(2)
                                  : Math.round(ColorGrading[modelData.prop]).toString()
                            color: Theme.accentSecondary
                            font.family: Theme.fontMono
                            font.pixelSize: 10
                        }
                    }
                    Slider {
                        Layout.fillWidth: true
                        from: modelData.from
                        to: modelData.to
                        stepSize: modelData.step
                        value: ColorGrading[modelData.prop]
                        onMoved: ColorGrading[modelData.prop] = value
                    }
                }
            }

            Rectangle {
                Layout.fillWidth: true
                height: 1
                color: Theme.borderSubtle
            }

            MovaButton {
                Layout.fillWidth: true
                primary: true
                text: "Import .cube LUT"
                onClicked: lutFileDialog.open()
            }

            Text {
                visible: ColorGrading.lutFilePath.length > 0
                Layout.fillWidth: true
                text: "LUT: " + ColorGrading.lutFilePath
                color: Theme.textMuted
                font.family: Theme.fontMono
                font.pixelSize: 10
                elide: Text.ElideMiddle
            }

            Rectangle {
                Layout.fillWidth: true
                implicitHeight: 54
                radius: Theme.radiusSm
                color: Theme.bgCanvas
                border.width: 1
                border.color: Theme.borderSubtle

                Text {
                    anchors.fill: parent
                    anchors.margins: 8
                    text: {
                        var chain = ColorGrading.buildFfmpegFilterChain()
                        return chain.length > 0 ? ("FFmpeg: " + chain) : "FFmpeg: Default (neutral)"
                    }
                    color: Theme.textMuted
                    font.family: Theme.fontMono
                    font.pixelSize: 9
                    wrapMode: Text.WrapAnywhere
                    elide: Text.ElideRight
                }
            }

            Item { height: 12 }
        }
    }
}
