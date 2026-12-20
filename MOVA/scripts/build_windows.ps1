param(
    [string]$QtDir = "C:\Qt\6.7.2\msvc2022_64",
    [string]$BuildType = "Release",
    [string]$BuildDir = "build"
)

$ErrorActionPreference = "Stop"
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  MOVA Professional Video Editor — Windows x64 Build" -ForegroundColor Cyan
Write-Host "  Creator: EDRIS YOUSOFI" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

if (-not (Test-Path "$QtDir\bin\qmake.exe")) {
    throw "Qt 6 not found at '$QtDir'. Pass -QtDir 'C:\Qt\<version>\msvc2022_64'."
}

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $RepoRoot
try {
    $HasNinja = $null -ne (Get-Command ninja -ErrorAction SilentlyContinue)
    if ($HasNinja) {
        cmake -B $BuildDir -G Ninja "-DCMAKE_BUILD_TYPE=$BuildType" "-DCMAKE_PREFIX_PATH=$QtDir"
        cmake --build $BuildDir --config $BuildType
        $ExePath = Join-Path $BuildDir "MOVA.exe"
    } else {
        cmake -B $BuildDir -G "Visual Studio 17 2022" -A x64 "-DCMAKE_PREFIX_PATH=$QtDir"
        cmake --build $BuildDir --config $BuildType
        $ExePath = Join-Path $BuildDir "$BuildType\MOVA.exe"
    }

    & "$QtDir\bin\windeployqt.exe" --qmldir "qml" --no-translations $ExePath

    $FolderSizeMb = [Math]::Round(((Get-ChildItem (Split-Path $ExePath) -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 2)
    Write-Host "`n[SUCCESS] Built: $ExePath (Package size: $FolderSizeMb MB)" -ForegroundColor Green

    if (Get-Command ffmpeg -ErrorAction SilentlyContinue) {
        Write-Host "[OK] FFmpeg detected on PATH." -ForegroundColor Green
    } else {
        Write-Host "[NOTE] FFmpeg not in PATH. Bundle ffmpeg.exe & ffprobe.exe beside MOVA.exe for export." -ForegroundColor Yellow
    }
} finally {
    Pop-Location
}
