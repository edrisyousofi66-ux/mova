; MOVA — Windows 10/11 (64-bit) Inno Setup Installer Script
; Creator: EDRIS YOUSOFI
; License: Free, Independent, Zero Subscriptions, Zero Watermarks
; Usage: Run build_windows.cmd (or .ps1) first, optionally copy ffmpeg.exe & ffprobe.exe into ..\build\,
;        then compile this script with Inno Setup Compiler (ISCC.exe MOVA_Setup.iss).

#define MyAppName "MOVA"
#define MyAppVersion "2.0.0"
#define MyAppPublisher "EDRIS YOUSOFI"
#define MyAppExeName "MOVA.exe"
#define MyBuildDir "..\build"

[Setup]
AppId={{8F9C6E42-3A14-4C9B-9E27-D2B5401C7A10}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
LicenseFile=..\LICENSE
OutputDir=..\dist
OutputBaseFilename=MOVA-Setup-v{#MyAppVersion}-win64
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
UninstallDisplayIcon={app}\{#MyAppExeName}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
; Core executable and windeployqt Qt 6 runtime DLLs / QML modules
Source: "{#MyBuildDir}\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#MyBuildDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.obj,*.pdb,*.exp,*.lib,*.ilk,CMakeCache.txt,CMakeFiles\*,build.ninja,*.cmake,Makefile,.ninja_*"
; Optional documentation & license
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
