$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$InstallDir = Join-Path $env:LOCALAPPDATA "CrabBoxing"
$ExeSource = Join-Path $RootDir "crab-boxing.exe"
$IconSource = Join-Path $RootDir "public\favicon.ico"

Write-Host "=========================================="
Write-Host "  CRAB BOXING — Instalador Windows"
Write-Host "=========================================="

if (-not (Test-Path $ExeSource)) {
  Write-Host "[install-windows] crab-boxing.exe não encontrado. Executando build completo..."
  & "$PSScriptRoot\build-all.ps1"
}

if (-not (Test-Path $ExeSource)) {
  throw "Não foi possível localizar $ExeSource após o build."
}

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

$InstalledExe = Join-Path $InstallDir "crab-boxing.exe"
$InstalledIcon = Join-Path $InstallDir "crab-boxing.ico"

Write-Host "[install-windows] Copiando executável para $InstallDir..."
Copy-Item -Force $ExeSource $InstalledExe

if (Test-Path $IconSource) {
  Copy-Item -Force $IconSource $InstalledIcon
}

$WshShell = New-Object -ComObject WScript.Shell

# Atalho no Menu Iniciar
$StartMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$StartShortcutPath = Join-Path $StartMenuDir "Crab Boxing.lnk"
$StartShortcut = $WshShell.CreateShortcut($StartShortcutPath)
$StartShortcut.TargetPath = $InstalledExe
$StartShortcut.WorkingDirectory = $InstallDir
$StartShortcut.Description = "Crab Boxing — Arcade Top-Down"
if (Test-Path $InstalledIcon) {
  $StartShortcut.IconLocation = "$InstalledIcon,0"
}
$StartShortcut.Save()

# Atalho na Área de Trabalho
$DesktopDir = [Environment]::GetFolderPath("Desktop")
if ($DesktopDir -and (Test-Path $DesktopDir)) {
  $DesktopShortcutPath = Join-Path $DesktopDir "Crab Boxing.lnk"
  $DesktopShortcut = $WshShell.CreateShortcut($DesktopShortcutPath)
  $DesktopShortcut.TargetPath = $InstalledExe
  $DesktopShortcut.WorkingDirectory = $InstallDir
  $DesktopShortcut.Description = "Crab Boxing — Arcade Top-Down"
  if (Test-Path $InstalledIcon) {
    $DesktopShortcut.IconLocation = "$InstalledIcon,0"
  }
  $DesktopShortcut.Save()
}

Write-Host ""
Write-Host "Instalação concluída com sucesso!"
Write-Host "  • Executável:  $InstalledExe"
Write-Host "  • Menu Iniciar: $StartShortcutPath"
Write-Host "  • Área de Trabalho: Crab Boxing.lnk"
