param(
  [ValidateSet("all", "linux", "windows")]
  [string]$Target = "all"
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $RootDir "dist-release"
Push-Location $RootDir

try {
  Write-Host "[package] Atualizando bundle front-end em web\dist\..."
  & "$PSScriptRoot\build-web.ps1"

  New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

  if ($Target -eq "all" -or $Target -eq "windows") {
    $Stage = Join-Path $OutDir "_stage_windows"
    $PkgDir = Join-Path $Stage "crab-boxing-windows"
    $Archive = Join-Path $OutDir "crab-boxing-windows-amd64.zip"
    if (Test-Path $Stage) { Remove-Item -Recurse -Force $Stage }
    if (Test-Path $Archive) { Remove-Item -Force $Archive }
    New-Item -ItemType Directory -Force -Path $PkgDir | Out-Null

    Write-Host "[package-windows] Compilando crab-boxing.exe (amd64)..."
    $env:CGO_ENABLED = "0"
    $env:GOOS = "windows"
    $env:GOARCH = "amd64"
    go build -ldflags="-s -w -H windowsgui" -o (Join-Path $PkgDir "crab-boxing.exe") .

    Copy-Item -Force (Join-Path $RootDir "public\favicon.ico") (Join-Path $PkgDir "crab-boxing.ico")
    Copy-Item -Force (Join-Path $PSScriptRoot "install-windows.ps1") (Join-Path $PkgDir "install.ps1")
    Copy-Item -Force (Join-Path $PSScriptRoot "uninstall-windows.ps1") (Join-Path $PkgDir "uninstall.ps1")
    Set-Content -Path (Join-Path $PkgDir "Instalar.bat") -Value '@echo off' + "`r`n" + 'powershell -ExecutionPolicy Bypass -File "%~dp0install.ps1"' + "`r`n" + 'pause'

    Compress-Archive -Path $PkgDir -DestinationPath $Archive -Force
    Remove-Item -Recurse -Force $Stage
    Write-Host "[package-windows] Gerado: $Archive"
  }

  if ($Target -eq "all" -or $Target -eq "linux") {
    $Stage = Join-Path $OutDir "_stage_linux"
    $PkgDir = Join-Path $Stage "crab-boxing-linux"
    $Archive = Join-Path $OutDir "crab-boxing-linux-amd64.tar.gz"
    if (Test-Path $Stage) { Remove-Item -Recurse -Force $Stage }
    if (Test-Path $Archive) { Remove-Item -Force $Archive }
    New-Item -ItemType Directory -Force -Path $PkgDir | Out-Null

    Write-Host "[package-linux] Compilando crab-boxing (Linux amd64)..."
    $env:CGO_ENABLED = "0"
    $env:GOOS = "linux"
    $env:GOARCH = "amd64"
    go build -ldflags="-s -w" -o (Join-Path $PkgDir "crab-boxing") .

    Copy-Item -Force (Join-Path $RootDir "public\icon.png") (Join-Path $PkgDir "icon.png")
    Copy-Item -Force (Join-Path $RootDir "public\icon-192.png") (Join-Path $PkgDir "icon-192.png")
    Copy-Item -Force (Join-Path $PSScriptRoot "install-linux.sh") (Join-Path $PkgDir "install.sh")
    Copy-Item -Force (Join-Path $PSScriptRoot "uninstall-linux.sh") (Join-Path $PkgDir "uninstall.sh")

    tar -czf $Archive -C $Stage "crab-boxing-linux"
    Remove-Item -Recurse -Force $Stage
    Write-Host "[package-linux] Gerado: $Archive"
  }
}
finally {
  Pop-Location
}
