import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MOVA

Dialog {
    id: editorDialog
    modal: true
    anchors.centerIn: Overlay.overlay
    width: 820
    height: 600
    title: "Custom Transition Editor"

    property string pathMode: "bezier"
    property int durationMs: 1000
    property double speedMult: 1.0
    property double angleDeg: 0.0
    property double intensity: 100.0
    property int selectedIdx: 0
    property int draggingIdx: -1
    property var points: [
        { x: 0.1, y: 0.65, cx1: 0, cy1: 0, cx2: 0.2, cy2: -0.3 },
        { x: 0.5, y: 0.35, cx1: -0.14, cy1: 0, cx2: 0.14, cy2: 0 },
        { x: 0.9, y: 0.5, cx1: -0.2, cy1: 0.3, cx2: 0, cy2: 0 }
    ]

    background: Rectangle {
        color: Theme.bgSurface
        radius: Theme.radiusLg
        border.width: 1
        border.color: Theme.borderGlow
    }

    contentItem: ColumnLayout {
        spacing: 12

        RowLayout {
            Layout.fillWidth: true
            Text { text: "Custom Transition Editor (Bezier & Keyframes)"; color: Theme.textPrimary; font.pixelSize: 15; font.weight: Font.DemiBold; Layout.fillWidth: true }
            MovaButton { text: "Straight"; primary: editorDialog.pathMode === "straight"; onClicked: { editorDialog.pathMode = "straight"; pathCanvas.requestPaint() } }
            MovaButton { text: "Curved"; primary: editorDialog.pathMode === "curved"; onClicked: { editorDialog.pathMode = "curved"; pathCanvas.requestPaint() } }
            MovaButton { text: "Bezier"; primary: editorDialog.pathMode === "bezier"; onClicked: { editorDialog.pathMode = "bezier"; pathCanvas.requestPaint() } }
            MovaButton {
                text: "Delete Pt"
                enabled: editorDialog.points.length > 2 && editorDialog.selectedIdx > 0 && editorDialog.selectedIdx < editorDialog.points.length - 1
                onClicked: {
                    var copy = editorDialog.points.slice()
                    copy.splice(editorDialog.selectedIdx, 1)
                    editorDialog.points = copy
                    editorDialog.selectedIdx = 0
                    pathCanvas.requestPaint()
                }
            }
        }

        Rectangle {
            Layout.fillWidth: true
            Layout.fillHeight: true
            radius: Theme.radiusMd
            color: Theme.bgCanvas
            border.width: 1
            border.color: Theme.borderSubtle

            Canvas {
                id: pathCanvas
                anchors.fill: parent
                onPaint: {
                    var ctx = getContext("2d")
                    ctx.clearRect(0, 0, width, height)
                    var pts = editorDialog.points
                    if (!pts || pts.length < 2) return
                    // Path Curve
                    ctx.strokeStyle = "#38BDF8"
                    ctx.lineWidth = 3
                    ctx.beginPath()
                    ctx.moveTo(pts[0].x * width, pts[0].y * height)
                    for (var i = 0; i < pts.length - 1; ++i) {
                        var p0 = pts[i], p1 = pts[i + 1]
                        if (editorDialog.pathMode === "straight") {
                            ctx.lineTo(p1.x * width, p1.y * height)
                        } else {
                            var c1x = editorDialog.pathMode === "bezier" ? (p0.x + p0.cx2) : (p0.x + (p1.x - p0.x) * 0.35)
                            var c1y = editorDialog.pathMode === "bezier" ? (p0.y + p0.cy2) : p0.y
                            var c2x = editorDialog.pathMode === "bezier" ? (p1.x + p1.cx1) : (p1.x - (p1.x - p0.x) * 0.35)
                            var c2y = editorDialog.pathMode === "bezier" ? (p1.y + p1.cy1) : p1.y
                            ctx.bezierCurveTo(c1x * width, c1y * height, c2x * width, c2y * height, p1.x * width, p1.y * height)
                        }
                    }
                    ctx.stroke()

                    // Anchor Points
                    for (var j = 0; j < pts.length; ++j) {
                        ctx.fillStyle = j === 0 ? "#10B981" : (j === pts.length - 1 ? "#F43F5E" : "#8B5CF6")
                        ctx.strokeStyle = (j === editorDialog.selectedIdx) ? "#FFFFFF" : "#070815"
                        ctx.lineWidth = 2
                        ctx.beginPath()
                        ctx.arc(pts[j].x * width, pts[j].y * height, j === editorDialog.selectedIdx ? 9 : 7, 0, Math.PI * 2)
                        ctx.fill()
                        ctx.stroke()
                    }
                }
            }

            MouseArea {
                anchors.fill: parent
                onPressed: (mouse) => {
                    var pts = editorDialog.points
                    for (var i = 0; i < pts.length; ++i) {
                        var px = pts[i].x * width
                        var py = pts[i].y * height
                        if (Math.hypot(mouse.x - px, mouse.y - py) < 16) {
                            editorDialog.selectedIdx = i
                            editorDialog.draggingIdx = i
                            pathCanvas.requestPaint()
                            return
                        }
                    }
                }
                onPositionChanged: (mouse) => {
                    if (pressed && editorDialog.draggingIdx >= 0) {
                        var copy = editorDialog.points.slice()
                        var pt = copy[editorDialog.draggingIdx]
                        copy[editorDialog.draggingIdx] = {
                            x: Math.max(0.03, Math.min(0.97, mouse.x / width)),
                            y: Math.max(0.05, Math.min(0.95, mouse.y / height)),
                            cx1: pt.cx1, cy1: pt.cy1, cx2: pt.cx2, cy2: pt.cy2
                        }
                        editorDialog.points = copy
                        pathCanvas.requestPaint()
                    }
                }
                onReleased: editorDialog.draggingIdx = -1
                onDoubleClicked: (mouse) => {
                    var next = editorDialog.points.slice()
                    next.splice(next.length - 1, 0, {
                        x: Math.max(0.05, Math.min(0.95, mouse.x / width)),
                        y: Math.max(0.05, Math.min(0.95, mouse.y / height)),
                        cx1: -0.12, cy1: 0, cx2: 0.12, cy2: 0
                    })
                    editorDialog.points = next
                    editorDialog.selectedIdx = next.length - 2
                    pathCanvas.requestPaint()
                }
            }
        }

        GridLayout {
            Layout.fillWidth: true
            columns: 4
            columnSpacing: 10
            Text { text: "Duration: " + (editorDialog.durationMs / 1000).toFixed(2) + "s"; color: Theme.textSecondary; font.pixelSize: 11 }
            Slider { Layout.fillWidth: true; from: 200; to: 4000; stepSize: 50; value: editorDialog.durationMs; onMoved: editorDialog.durationMs = value }
            Text { text: "Speed: " + editorDialog.speedMult.toFixed(2) + "x"; color: Theme.textSecondary; font.pixelSize: 11 }
            Slider { Layout.fillWidth: true; from: 0.4; to: 2.5; stepSize: 0.05; value: editorDialog.speedMult; onMoved: editorDialog.speedMult = value }
            Text { text: "Angle: " + Math.round(editorDialog.angleDeg) + "°"; color: Theme.textSecondary; font.pixelSize: 11 }
            Slider { Layout.fillWidth: true; from: -90; to: 90; value: editorDialog.angleDeg; onMoved: editorDialog.angleDeg = value }
            Text { text: "Intensity: " + Math.round(editorDialog.intensity) + "%"; color: Theme.textSecondary; font.pixelSize: 11 }
            Slider { Layout.fillWidth: true; from: 10; to: 100; value: editorDialog.intensity; onMoved: editorDialog.intensity = value }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 12
            TextField {
                id: transNameField
                Layout.fillWidth: true
                text: "My Custom Motion Transition"
                color: Theme.textPrimary
                background: Rectangle { color: Theme.bgCanvas; radius: 6; border.width: 1; border.color: Theme.borderSubtle }
            }
            MovaButton {
                primary: true
                text: "Save Transition"
                onClicked: {
                    TransitionEngine.saveCustomTransition(
                        transNameField.text,
                        editorDialog.pathMode,
                        editorDialog.durationMs,
                        editorDialog.speedMult,
                        editorDialog.angleDeg,
                        editorDialog.intensity,
                        editorDialog.points
                    )
                    editorDialog.close()
                }
            }
        }
    }
}
