@echo off
setlocal EnableExtensions

echo ========================================================
echo   MOVA Professional Video Editor — Windows x64 Build
echo   Creator: EDRIS YOUSOFI
echo ========================================================

if "%QT_DIR%"=="" (
    set "QT_DIR=C:\Qt\6.7.2\msvc2022_64"
)

if not exist "%QT_DIR%\bin\qmake.exe" (
    echo [ERROR] Qt 6 not found at: %QT_DIR%
    echo Set QT_DIR before running, e.g.: set QT_DIR=C:\Qt\6.8.0\msvc2022_64
    exit /b 1
)

where cmake >nul 2>&1 || (
    echo [ERROR] CMake not found in PATH.
    exit /b 1
)

where cl >nul 2>&1 || (
    if exist "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" (
        call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat"
    ) else (
        echo [ERROR] MSVC 64-bit compiler not found. Open x64 Native Tools Command Prompt for VS 2022.
        exit /b 1
    )
)

pushd "%~dp0\.."

where ninja >nul 2>&1
if %ERRORLEVEL%==0 (
    echo [1/3] Configuring with Ninja...
    cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH="%QT_DIR%" || goto :fail
    echo [2/3] Building MOVA.exe...
    cmake --build build --config Release || goto :fail
    set "OUT_EXE=build\MOVA.exe"
) else (
    echo [1/3] Configuring with Visual Studio 2022 x64...
    cmake -B build -G "Visual Studio 17 2022" -A x64 -DCMAKE_PREFIX_PATH="%QT_DIR%" || goto :fail
    echo [2/3] Building MOVA.exe...
    cmake --build build --config Release || goto :fail
    set "OUT_EXE=build\Release\MOVA.exe"
)

echo [3/3] Running windeployqt...
"%QT_DIR%\bin\windeployqt.exe" --qmldir qml --no-translations "%OUT_EXE%" || goto :fail

echo.
echo [SUCCESS] Built: %CD%\%OUT_EXE%
where ffmpeg >nul 2>&1 && (echo [OK] FFmpeg detected in PATH.) || (echo [NOTE] FFmpeg not found in PATH. Place ffmpeg.exe and ffprobe.exe beside MOVA.exe for full export.)
popd
exit /b 0

:fail
echo [FAILED] Build aborted.
popd
exit /b 1
