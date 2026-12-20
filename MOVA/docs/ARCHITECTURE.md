# MOVA 5-Phase Modular Architecture

**Creator:** EDRIS YOUSOFI  
**Target OS:** Windows 10 / 11 (x86_64)

## Modular Layering

1. **Core Layer (`src/core/`)**
   - `AppController`: Owns module lifecycles and coordinates cross-module events without tight coupling between UI panels.
   - `LocalizationManager`: Runtime dictionary + `isRtl` state for English (`en`), Persian (`fa`), and Dari (`prs`), driving Qt `LayoutMirroring.enabled`.
   - `UndoManager`: Extensible command stack (`IUndoCommand`) designed to support Phase 1 metadata/clip mutations and Phase 2–5 editing transactions (split, trim, ripple delete, keyframe edits).

2. **Persistence Layer (`src/project/`, `src/settings/`)**
   - `ProjectDatabase`: Uses SQLite (`QSQLITE`) to persist project metadata, media registry, tracks, timeline clips, and recent project index.
   - `ProjectManager`: Handles creation, open, save, save-as, and configurable auto-save timer.
   - `SettingsManager`: Persists user preferences (language, theme, UI density, preview quality, RAM cache budget, thread count, default project path).

3. **Media & Inspection Layer (`src/media/`, `src/audio/`, `src/effects/`, `src/text/`)**
   - `FFmpegProbe`: Inspects video/audio/image files via `libavformat` (when built with FFmpeg headers) or `ffprobe` CLI fallback.
   - `MediaLibraryModel`: Categorized, searchable `QAbstractListModel` feeding QML views.
   - `EffectsModel`, `AudioController`, `TextOverlayModel`: Data models and live preview parameter controllers ready to bind to GPU shaders and audio DSP graphs in Phases 3–4.

4. **Timeline & Preview Foundation (`src/timeline/`, `src/preview/`)**
   - `TimelineModel`: Multi-track model (`Video`, `Audio`, `Text`) supporting clip placement, track management, zoom scale, playhead positioning, and clip selection.
   - `PreviewController`: Synchronizes playback transport (`play`, `pause`, `stop`, seek, volume) between the QML `Video` surface and `TimelineModel`.

## Five-Phase Roadmap Readiness

- **Phase 1 (Current):** Core architecture, dark studio UI, Welcome Screen, Editor Workspace, SQLite Project system, Settings, EN/FA/PRS RTL localization, Timeline & Preview foundation.
- **Phase 2:** Frame-accurate NLE timeline engine (razor split, slip/slide/trim, snapping, multi-clip drag, ripple edit, proxy generation).
- **Phase 3:** Real-time GPU compositing pipeline (FFmpeg decode + OpenGL/Direct3D11/RHI shader graph for transforms, transitions, and color filters).
- **Phase 4:** Multi-track audio mixing engine, real-time DSP EQ/compression, keyframe animation curves, and advanced typography/captions.
- **Phase 5:** Hardware-accelerated FFmpeg export pipeline (NVENC/AMF/QSV/x264/x265), render queue, packaging, and Windows installer.
