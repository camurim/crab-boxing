$ErrorActionPreference = "Stop"

$InstallDir = Join-Path $env:LOCALAPPDATA "CrabBoxing"
$StartShortcut = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Crab Boxing.lnk"
$DesktopDir = [Environment]::GetFolderPath("Desktop")
$DesktopShortcut = if ($DesktopDir) { Join-Path $DesktopDir "Crab Boxing.lnk" } else { "" }

if (Test-Path $StartShortcut) { Remove-Item -Force $StartShortcut }
if ($DesktopShortcut -and (Test-Path $DesktopShortcut)) { Remove-Item -Force $DesktopShortcut }
if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir }

Write-Host "Crab Boxing removido com sucesso."
