cmake_minimum_required(VERSION 3.24)

project(MOVA
    VERSION 1.0.0
    DESCRIPTION "MOVA — Free & Independent Professional Desktop Video Editor"
    LANGUAGES CXX
)

# ------------------------------------------------------------------------------
# Build Standard & Platform Verification (Windows 10/11 64-bit Primary Target)
# ------------------------------------------------------------------------------
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(CMAKE_AUTOMOC ON)
set(CMAKE_AUTORCC ON)
set(CMAKE_AUTOUIC ON)

if(WIN32 AND NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
    message(FATAL_ERROR "MOVA requires a 64-bit Windows toolchain (x86_64).")
endif()

# ------------------------------------------------------------------------------
# Qt 6 Dependencies (LGPLv3 compatible dynamic linking)
# ------------------------------------------------------------------------------
find_package(Qt6 6.5 REQUIRED COMPONENTS
    Core
    Gui
    Quick
    QuickControls2
    Qml
    Sql
    Multimedia
    Concurrent
)

qt_standard_project_setup(REQUIRES 6.5)

# ------------------------------------------------------------------------------
# Optional FFmpeg Development Libraries (LGPLv2.1+ / GPL depending on user build)
# If not found at configure time, MOVA falls back cleanly to ffprobe / QtMultimedia
# ------------------------------------------------------------------------------
option(MOVA_ENABLE_FFMPEG "Enable direct libavformat/libavcodec media probing" ON)
set(MOVA_HAS_FFMPEG FALSE)

if(MOVA_ENABLE_FFMPEG)
    find_package(PkgConfig QUIET)
    if(PkgConfig_FOUND)
        pkg_check_modules(FFMPEG QUIET IMPORTED_TARGET libavformat libavcodec libavutil)
        if(FFMPEG_FOUND)
            set(MOVA_HAS_FFMPEG TRUE)
            message(STATUS "MOVA: FFmpeg libraries detected via pkg-config.")
        endif()
    endif()

    if(NOT MOVA_HAS_FFMPEG AND DEFINED ENV{FFMPEG_DIR})
        set(FFMPEG_ROOT "$ENV{FFMPEG_DIR}")
        find_path(FFMPEG_INCLUDE_DIR libavformat/avformat.h PATHS "${FFMPEG_ROOT}/include")
        find_library(AVFORMAT_LIB avformat PATHS "${FFMPEG_ROOT}/lib")
        find_library(AVCODEC_LIB avcodec PATHS "${FFMPEG_ROOT}/lib")
        find_library(AVUTIL_LIB avutil PATHS "${FFMPEG_ROOT}/lib")
        if(FFMPEG_INCLUDE_DIR AND AVFORMAT_LIB AND AVCODEC_LIB AND AVUTIL_LIB)
            set(MOVA_HAS_FFMPEG TRUE)
            message(STATUS "MOVA: FFmpeg libraries detected via FFMPEG_DIR=${FFMPEG_ROOT}")
        endif()
    endif()

    if(NOT MOVA_HAS_FFMPEG)
        message(STATUS "MOVA: FFmpeg C dev headers not found; using ffprobe CLI / Qt6::Multimedia fallback.")
    endif()
endif()

# ------------------------------------------------------------------------------
# Source Files (Modular Phase 1 Architecture)
# ------------------------------------------------------------------------------
set(MOVA_CORE_SOURCES
    src/core/AppController.h
    src/core/AppController.cpp
    src/core/LocalizationManager.h
    src/core/LocalizationManager.cpp
    src/core/UndoManager.h
    src/core/UndoManager.cpp
)

set(MOVA_PROJECT_SOURCES
    src/project/ProjectData.h
    src/project/ProjectDatabase.h
    src/project/ProjectDatabase.cpp
    src/project/ProjectManager.h
    src/project/ProjectManager.cpp
)

set(MOVA_MEDIA_SOURCES
    src/media/MediaItem.h
    src/media/FFmpegProbe.h
    src/media/FFmpegProbe.cpp
    src/media/MediaLibraryModel.h
    src/media/MediaLibraryModel.cpp
)

set(MOVA_TIMELINE_SOURCES
    src/timeline/TimelineTypes.h
    src/timeline/TimelineModel.h
    src/timeline/TimelineModel.cpp
)

set(MOVA_PREVIEW_SOURCES
    src/preview/PreviewController.h
    src/preview/PreviewController.cpp
)

set(MOVA_AUDIO_SOURCES
    src/audio/AudioController.h
    src/audio/AudioController.cpp
)

set(MOVA_EFFECTS_SOURCES
    src/effects/EffectsModel.h
    src/effects/EffectsModel.cpp
)

set(MOVA_TEXT_SOURCES
    src/text/TextOverlayModel.h
    src/text/TextOverlayModel.cpp
)

set(MOVA_TRANSITIONS_SOURCES
    src/transitions/TransitionEngine.h
    src/transitions/TransitionEngine.cpp
)

set(MOVA_COLOR_SOURCES
    src/color/ColorGradingModel.h
    src/color/ColorGradingModel.cpp
)

set(MOVA_SUBTITLES_SOURCES
    src/subtitles/SubtitleManager.h
    src/subtitles/SubtitleManager.cpp
)

set(MOVA_AI_SOURCES
    src/ai/LocalAIManager.h
    src/ai/LocalAIManager.cpp
)

set(MOVA_EXPORT_SOURCES
    src/export/ExportEngine.h
    src/export/ExportEngine.cpp
)

set(MOVA_SETTINGS_SOURCES
    src/settings/SettingsManager.h
    src/settings/SettingsManager.cpp
)

set(MOVA_PLATFORM_RESOURCES "")
if(WIN32)
    list(APPEND MOVA_PLATFORM_RESOURCES resources/mova.rc)
endif()

qt_add_executable(MOVA
    src/main.cpp
    ${MOVA_CORE_SOURCES}
    ${MOVA_PROJECT_SOURCES}
    ${MOVA_MEDIA_SOURCES}
    ${MOVA_TIMELINE_SOURCES}
    ${MOVA_PREVIEW_SOURCES}
    ${MOVA_AUDIO_SOURCES}
    ${MOVA_EFFECTS_SOURCES}
    ${MOVA_TEXT_SOURCES}
    ${MOVA_TRANSITIONS_SOURCES}
    ${MOVA_COLOR_SOURCES}
    ${MOVA_SUBTITLES_SOURCES}
    ${MOVA_AI_SOURCES}
    ${MOVA_EXPORT_SOURCES}
    ${MOVA_SETTINGS_SOURCES}
    ${MOVA_PLATFORM_RESOURCES}
    resources/resources.qrc
)

set_source_files_properties(qml/styles/Theme.qml PROPERTIES QT_QML_SINGLETON_TYPE TRUE)

qt_add_qml_module(MOVA
    URI MOVA
    VERSION 1.0
    QML_FILES
        qml/Main.qml
        qml/styles/Theme.qml
        qml/components/MovaButton.qml
        qml/components/MovaIconButton.qml
        qml/components/NewProjectDialog.qml
        qml/pages/WelcomeScreen.qml
        qml/pages/EditorWorkspace.qml
        qml/pages/SettingsDialog.qml
        qml/panels/TopToolbar.qml
        qml/panels/MediaLibraryPanel.qml
        qml/panels/PreviewMonitorPanel.qml
        qml/panels/TimelinePanel.qml
        qml/panels/InspectorPanel.qml
        qml/panels/EffectsPanel.qml
        qml/panels/AudioPanel.qml
        qml/panels/TextPanel.qml
        qml/panels/ColorStudioPanel.qml
        qml/panels/SubtitlesPanel.qml
        qml/panels/LocalAIPanel.qml
        qml/panels/CustomTransitionEditor.qml
)

target_include_directories(MOVA PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_link_libraries(MOVA PRIVATE
    Qt6::Core
    Qt6::Gui
    Qt6::Quick
    Qt6::QuickControls2
    Qt6::Qml
    Qt6::Sql
    Qt6::Multimedia
    Qt6::Concurrent
)

if(MOVA_HAS_FFMPEG)
    target_compile_definitions(MOVA PRIVATE MOVA_HAS_FFMPEG=1)
    if(TARGET PkgConfig::FFMPEG)
        target_link_libraries(MOVA PRIVATE PkgConfig::FFMPEG)
    else()
        target_include_directories(MOVA PRIVATE "${FFMPEG_INCLUDE_DIR}")
        target_link_libraries(MOVA PRIVATE "${AVFORMAT_LIB}" "${AVCODEC_LIB}" "${AVUTIL_LIB}")
    endif()
endif()

set_target_properties(MOVA PROPERTIES
    WIN32_EXECUTABLE TRUE
    OUTPUT_NAME "MOVA"
)

if(MSVC)
    target_compile_options(MOVA PRIVATE /W4 /utf-8)
else()
    target_compile_options(MOVA PRIVATE -Wall -Wextra -Wpedantic)
endif()

# ------------------------------------------------------------------------------
# Windows Deployment Helper (windeployqt)
# ------------------------------------------------------------------------------
if(WIN32)
    find_program(WINDEPLOYQT_EXECUTABLE windeployqt HINTS "${Qt6_DIR}/../../../bin")
    if(WINDEPLOYQT_EXECUTABLE)
        add_custom_command(TARGET MOVA POST_BUILD
            COMMAND "${WINDEPLOYQT_EXECUTABLE}"
                --qmldir "${CMAKE_CURRENT_SOURCE_DIR}/qml"
                --no-translations
                "$<TARGET_FILE:MOVA>"
            COMMENT "Running windeployqt for MOVA Windows 64-bit package..."
        )
    endif()
endif()
