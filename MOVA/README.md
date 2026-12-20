# MOVA — Professional Desktop Video Editor (Advanced Release)

**Creator:** EDRIS YOUSOFI  
**Version:** 2.0.0 (Repaired & Advanced Studio)  
**Target Platform:** Windows 10 & Windows 11 (64-bit / x86_64)  
**License Model:** 100% Free, Independent, Offline-Capable, Zero Subscriptions, Zero Watermarks, Zero Paid APIs

---

## Overview

MOVA is a native C++17 / Qt 6 / QML desktop non-linear video editor engineered with a clean modular architecture. Building directly on the Phase 1 foundation, this release repairs core isolation bugs and introduces real transitions, the Custom Transition Editor (Bezier/Curved/Straight paths), professional timeline editing, color grading with `.cube` LUT import, SRT subtitle import/export, modular local AI tools, and real FFmpeg export.

---

## Key Repaired & Upgraded Systems

1. **Real Transition Engine (`src/transitions/TransitionEngine.*`)**:
   - 11 real transitions: Cross Dissolve, Fade, Dip to Black, Dip to White, Slide, Push, Zoom, Blur Transition, Wipe, Directional Wipe, Smooth Reveal.
   - Configurable duration, direction, intensity, and easing curve (`linear`, `easeIn`, `easeOut`, `easeInOut`, `cubicBezier`) + FFmpeg `xfade` mapping.
2. **Custom Transition Editor (`qml/panels/CustomTransitionEditor.qml`)**:
   - Interactive Start/End/Intermediate points, draggable Bezier control handles, Straight/Curved/Bezier paths, speed/duration/angle, live preview, save & reuse.
3. **Font Size vs Video Scale Isolation Fix (`src/timeline/TimelineTypes.h`, `src/text/TextOverlayModel.*`, `qml/panels/PreviewMonitorPanel.qml`)**:
   - Strictly separated `VideoTransform` and `TextLayerProperties` structs and independent QML layers so changing Font Size can never scale video.
4. **Pro Multi-Track Timeline (`src/timeline/TimelineModel.*`)**:
   - Split at playhead, Trim, Ripple Delete, Duplicate, Magnetic Snap, Keyframes, Track Add/Remove/Rename/Hide/Mute/Lock.
5. **Color Grading (`src/color/ColorGradingModel.*`)**:
   - Exposure, Contrast, Brightness, Saturation, Temperature, Tint, Highlights, Shadows, Whites, Blacks, HSL, Vignette, `.cube` LUT validation & FFmpeg filter builder.
6. **Subtitles & System Fonts (`src/subtitles/SubtitleManager.*`)**:
   - Real Windows system font enumeration via `QFontDatabase::families()` + full SRT Import & Export (`SrtCodec`).
7. **Modular Local AI (`src/ai/LocalAIManager.*`) — Zero Paid APIs**:
   - Local FFmpeg `silencedetect`, scene change detection, Smart Reframe math, Voice Enhancement DSP chain, and optional offline `whisper.cpp` CLI integration.
8. **Real Export Engine (`src/export/ExportEngine.*`)**:
   - `QProcess` FFmpeg exporter supporting MP4/MOV/MKV, `libx264`/`libx265`, 720p/1080p/1440p/4K, FPS, Bitrate, live `-progress pipe:1` progress tracking, and cancel.

---

## Technology Stack & License Audit

| Component | Version | License | Compatibility |
| :--- | :--- | :--- | :--- |
| **C++ Standard** | C++17 | ISO Standard | Fully compatible |
| **Qt 6** (`Core`, `Gui`, `Quick`, `QuickControls2`, `Sql`, `Multimedia`, `Concurrent`) | 6.5+ | LGPLv3 (dynamic linking) | Free for open & independent desktop distribution when dynamically linked |
| **SQLite** (via `Qt6::Sql` `QSQLITE` driver) | 3.x | Public Domain | Unrestricted, zero external setup |
| **FFmpeg** (`ffmpeg` / `ffprobe` / `libav*`) | 6.x / 7.x | LGPLv2.1+ (or user GPL build) | Required on PATH for export, `xfade`, `vidstab`, `silencedetect` |
| **whisper.cpp** *(Optional local AI plugin)* | Latest | MIT | 100% free offline Speech-to-Text binary |
| **CMake** | 3.24+ | BSD 3-Clause | Build system only |

---

## Running Core C++17 Automated Tests (No Qt Required)

You can verify Font/Video isolation, Cubic Bezier transition path math, Split, and Ripple Delete directly with any C++17 compiler:

```bash
g++ -std=c++17 -Wall -Wextra -Werror tests/test_mova_core.cpp -o test_mova_core
./test_mova_core
```

---

## Building & Running Desktop App on Windows 10 / 11 (64-bit)

```powershell
# 1. Configure (replace C:\Qt\6.7.2\msvc2022_64 with your Qt installation path)
cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH="C:/Qt/6.7.2/msvc2022_64"

# 2. Build
cmake --build build --config Release

# 3. Run MOVA
.\build\MOVA.exe
```

---

## Project Architecture

```text
MOVA/
├── CMakeLists.txt
├── LICENSE
├── README.md
├── docs/ARCHITECTURE.md
├── tests/test_mova_core.cpp           # Standalone C++17 unit tests
├── resources/                         # mova.rc, resources.qrc, mova_logo.svg
├── src/
│   ├── main.cpp
│   ├── core/                          # AppController, LocalizationManager (EN/FA/PRS + RTL), UndoManager
│   ├── project/                       # SQLite ProjectDatabase, ProjectManager
│   ├── media/                         # MediaLibraryModel, FFmpegProbe
│   ├── timeline/                      # TimelineTypes (isolated Video/Text structs), TimelineModel
│   ├── transitions/                   # TransitionEngine (11 built-ins + Bezier Custom Transitions)
│   ├── color/                         # ColorGradingModel (.cube LUT + FFmpeg filter chain)
│   ├── subtitles/                     # SubtitleManager (SRT import/export + QFontDatabase)
│   ├── ai/                            # LocalAIManager (Silence, Scene, Reframe, Voice, whisper.cpp)
│   ├── export/                        # ExportEngine (FFmpeg QProcess MP4/MOV/MKV H.264/H.265)
│   ├── preview/                       # PreviewController
│   ├── audio/                         # AudioController
│   ├── effects/                       # EffectsModel
│   ├── text/                          # TextOverlayModel (isolated from video scale)
│   └── settings/                      # SettingsManager
└── qml/
    ├── Main.qml
    ├── styles/Theme.qml
    ├── components/
    ├── pages/
    └── panels/                        # Including CustomTransitionEditor.qml & fixed PreviewMonitorPanel.qml
```

---

## راهنمای فارسی (خلاصه)

نرم‌افزار **MOVA** یک تدوین‌گر ویدیوی دسکتاپ واقعی، رایگان و مستقل برای **Windows 10 و Windows 11 (۶۴ بیتی)** است که با **C++17، Qt 6، QML، CMake، SQLite و FFmpeg** توسعه داده شده است.

- **سازنده:** EDRIS YOUSOFI
- **زبان‌های پشتیبانی‌شده:** English، فارسی، دری (با پشتیبانی کامل از راست‌چین / RTL)
- **رفع باگ حیاتی:** جداسازی کامل ساختار فونت/متن از مقیاس ویدیو (تغییر اندازه فونت هیچ‌گاه ویدیو را بزرگ یا کوچک نمی‌کند).
- **قابلیت‌های پیشرفته:** ۱۱ ترانزیشن واقعی + ویرایشگر ترانزیشن اختصاصی با منحنی Bezier، خط زمان حرفه‌ای (Split، Trim، Ripple Delete، Snap، Keyframes)، اصلاح رنگ با `.cube` LUT، ویرایشگر متن و زیرنویس SRT، ابزارهای هوشمند محلی و خروجی واقعی FFmpeg.
