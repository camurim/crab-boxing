#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
OUT_DIR="${ROOT_DIR}/dist-release"
TARGET="${1:-all}" # all | linux | windows | macos

cd "${ROOT_DIR}"

GO_BIN="${GO_BIN:-$(command -v go || true)}"
if [ -z "${GO_BIN}" ] && [ -x "/usr/local/go/bin/go" ]; then
  GO_BIN="/usr/local/go/bin/go"
fi

if [ -z "${GO_BIN}" ]; then
  echo "[package] Erro: compilador Go não encontrado no PATH nem em /usr/local/go/bin/go." >&2
  exit 1
fi

echo "[package] Atualizando bundle front-end em web/dist/..."
"${SCRIPT_DIR}/build-web.sh"

mkdir -p "${OUT_DIR}"

package_linux() {
  local stage_root="${OUT_DIR}/_stage_linux"
  local pkg_dir="${stage_root}/crab-boxing-linux"
  local archive="${OUT_DIR}/crab-boxing-linux-amd64.tar.gz"

  rm -rf "${stage_root}" "${archive}"
  mkdir -p "${pkg_dir}"

  echo "[package-linux] Compilando binário Linux (amd64)..."
  CGO_ENABLED=0 GOOS=linux GOARCH=amd64 "${GO_BIN}" build -ldflags="-s -w" -o "${pkg_dir}/crab-boxing" .
  chmod 755 "${pkg_dir}/crab-boxing"

  cp "${ROOT_DIR}/public/icon.png" "${pkg_dir}/icon.png"
  cp "${ROOT_DIR}/public/icon-192.png" "${pkg_dir}/icon-192.png"

  cat > "${pkg_dir}/install.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_BIN_DIR="${HOME}/.local/bin"
ICON_512_DIR="${HOME}/.local/share/icons/hicolor/512x512/apps"
ICON_192_DIR="${HOME}/.local/share/icons/hicolor/192x192/apps"
DESKTOP_DIR="${HOME}/.local/share/applications"

mkdir -p "${INSTALL_BIN_DIR}" "${ICON_512_DIR}" "${ICON_192_DIR}" "${DESKTOP_DIR}"

install -m 755 "${DIR}/crab-boxing" "${INSTALL_BIN_DIR}/crab-boxing"
[ -f "${DIR}/icon.png" ] && install -m 644 "${DIR}/icon.png" "${ICON_512_DIR}/crab-boxing.png"
[ -f "${DIR}/icon-192.png" ] && install -m 644 "${DIR}/icon-192.png" "${ICON_192_DIR}/crab-boxing.png"

cat > "${DESKTOP_DIR}/crab-boxing.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Version=1.0
Name=Crab Boxing
GenericName=Arcade Boxing Game
Comment=Reimplementação moderna do clássico Boxing (Atari 2600) com modo LAN e Campeonato
Exec=${INSTALL_BIN_DIR}/crab-boxing
Icon=crab-boxing
Terminal=false
Categories=Game;ArcadeGame;
StartupNotify=true
StartupWMClass=crab-boxing
DESKTOP
chmod 644 "${DESKTOP_DIR}/crab-boxing.desktop"

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "${DESKTOP_DIR}" 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "${HOME}/.local/share/icons/hicolor" 2>/dev/null || true

echo "Crab Boxing instalado! Procure por 'Crab Boxing' no menu de aplicativos ou execute '${INSTALL_BIN_DIR}/crab-boxing'."
EOF
  chmod 755 "${pkg_dir}/install.sh"

  cat > "${pkg_dir}/uninstall.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

rm -f "${HOME}/.local/bin/crab-boxing"
rm -f "${HOME}/.local/share/applications/crab-boxing.desktop"
rm -f "${HOME}/.local/share/icons/hicolor/512x512/apps/crab-boxing.png"
rm -f "${HOME}/.local/share/icons/hicolor/192x192/apps/crab-boxing.png"

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "${HOME}/.local/share/applications" 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "${HOME}/.local/share/icons/hicolor" 2>/dev/null || true

echo "Crab Boxing removido com sucesso."
EOF
  chmod 755 "${pkg_dir}/uninstall.sh"

  cat > "${pkg_dir}/LEIA-ME.txt" <<'EOF'
CRAB BOXING — Versão Linux (amd64)
==================================

Como jogar diretamente:
  ./crab-boxing

Como instalar no menu de aplicativos (com ícone, sem precisar de sudo):
  ./install.sh

Como desinstalar:
  ./uninstall.sh

Flags opcionais:
  ./crab-boxing -port 8080   (alterar porta do servidor LAN)
  ./crab-boxing -server      (rodar apenas como servidor LAN sem abrir janela)
EOF

  echo "[package-linux] Empacotando ${archive}..."
  tar -czf "${archive}" -C "${stage_root}" "crab-boxing-linux"
  rm -rf "${stage_root}"
  echo "[package-linux] Gerado: ${archive}"
}

package_windows() {
  local stage_root="${OUT_DIR}/_stage_windows"
  local pkg_dir="${stage_root}/crab-boxing-windows"
  local archive="${OUT_DIR}/crab-boxing-windows-amd64.zip"

  rm -rf "${stage_root}" "${archive}"
  mkdir -p "${pkg_dir}"

  echo "[package-windows] Compilando binário Windows (amd64)..."
  CGO_ENABLED=0 GOOS=windows GOARCH=amd64 "${GO_BIN}" build -ldflags="-s -w -H windowsgui" -o "${pkg_dir}/crab-boxing.exe" .

  cp "${ROOT_DIR}/public/favicon.ico" "${pkg_dir}/crab-boxing.ico"

  cat > "${pkg_dir}/install.ps1" <<'EOF'
$ErrorActionPreference = "Stop"

$Dir = $PSScriptRoot
$InstallDir = Join-Path $env:LOCALAPPDATA "CrabBoxing"
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

$InstalledExe = Join-Path $InstallDir "crab-boxing.exe"
$InstalledIcon = Join-Path $InstallDir "crab-boxing.ico"

Copy-Item -Force (Join-Path $Dir "crab-boxing.exe") $InstalledExe
if (Test-Path (Join-Path $Dir "crab-boxing.ico")) {
  Copy-Item -Force (Join-Path $Dir "crab-boxing.ico") $InstalledIcon
}

$WshShell = New-Object -ComObject WScript.Shell

$StartShortcutPath = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Crab Boxing.lnk"
$StartShortcut = $WshShell.CreateShortcut($StartShortcutPath)
$StartShortcut.TargetPath = $InstalledExe
$StartShortcut.WorkingDirectory = $InstallDir
$StartShortcut.Description = "Crab Boxing — Arcade Top-Down"
if (Test-Path $InstalledIcon) { $StartShortcut.IconLocation = "$InstalledIcon,0" }
$StartShortcut.Save()

$DesktopDir = [Environment]::GetFolderPath("Desktop")
if ($DesktopDir -and (Test-Path $DesktopDir)) {
  $DesktopShortcut = $WshShell.CreateShortcut((Join-Path $DesktopDir "Crab Boxing.lnk"))
  $DesktopShortcut.TargetPath = $InstalledExe
  $DesktopShortcut.WorkingDirectory = $InstallDir
  $DesktopShortcut.Description = "Crab Boxing — Arcade Top-Down"
  if (Test-Path $InstalledIcon) { $DesktopShortcut.IconLocation = "$InstalledIcon,0" }
  $DesktopShortcut.Save()
}

Write-Host "Crab Boxing instalado com sucesso! Atalhos criados no Menu Iniciar e na Area de Trabalho."
EOF

  cat > "${pkg_dir}/uninstall.ps1" <<'EOF'
$ErrorActionPreference = "Stop"

$InstallDir = Join-Path $env:LOCALAPPDATA "CrabBoxing"
$StartShortcut = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Crab Boxing.lnk"
$DesktopDir = [Environment]::GetFolderPath("Desktop")
$DesktopShortcut = if ($DesktopDir) { Join-Path $DesktopDir "Crab Boxing.lnk" } else { "" }

if (Test-Path $StartShortcut) { Remove-Item -Force $StartShortcut }
if ($DesktopShortcut -and (Test-Path $DesktopShortcut)) { Remove-Item -Force $DesktopShortcut }
if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir }

Write-Host "Crab Boxing removido com sucesso."
EOF

  printf '@echo off\r\npowershell -ExecutionPolicy Bypass -File "%%~dp0install.ps1"\r\npause\r\n' > "${pkg_dir}/Instalar.bat"

  cat > "${pkg_dir}/LEIA-ME.txt" <<'EOF'
CRAB BOXING — Versão Windows (64-bit)
=====================================

Como jogar diretamente:
  De um duplo clique em crab-boxing.exe

Como instalar com icone no Menu Iniciar e na Area de Trabalho (sem Admin):
  De um duplo clique em Instalar.bat

Como desinstalar:
  Clique com o botao direito em uninstall.ps1 -> Executar com o PowerShell
EOF

  echo "[package-windows] Empacotando ${archive}..."
  if command -v zip >/dev/null 2>&1; then
    (cd "${stage_root}" && zip -qr "${archive}" "crab-boxing-windows")
  else
    python3 -c "
import os, zipfile
stage = '${stage_root}'
out = '${archive}'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(os.path.join(stage, 'crab-boxing-windows')):
        for f in files:
            full = os.path.join(root, f)
            zf.write(full, os.path.relpath(full, stage))
"
  fi
  if command -v makensis >/dev/null 2>&1; then
    "${SCRIPT_DIR}/package-windows-installer.sh" \
      --skip-web \
      --from-exe "${pkg_dir}/crab-boxing.exe" \
      --out "${OUT_DIR}"
  else
    echo "[package-windows] Nota: 'makensis' (NSIS) não encontrado; pulando geracao do instalador .exe (instale com 'sudo apt install nsis')."
  fi

  rm -rf "${stage_root}"
  echo "[package-windows] Gerado: ${archive}"
}

package_macos() {
  local stage_root="${OUT_DIR}/_stage_macos"
  local pkg_dir="${stage_root}/crab-boxing-macos-arm64"
  local archive="${OUT_DIR}/crab-boxing-macos-arm64.tar.gz"

  rm -rf "${stage_root}" "${archive}"
  mkdir -p "${pkg_dir}"

  echo "[package-macos] Compilando binário macOS Apple Silicon (darwin/arm64)..."
  CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 "${GO_BIN}" build -ldflags="-s -w" -o "${pkg_dir}/crab-boxing-macos-arm64" .
  chmod 755 "${pkg_dir}/crab-boxing-macos-arm64"

  cp "${SCRIPT_DIR}/jogar-macos.sh" "${pkg_dir}/jogar-macos.sh"
  cp "${SCRIPT_DIR}/install-macos.command" "${pkg_dir}/install-macos.command"
  cp "${SCRIPT_DIR}/uninstall-macos.sh" "${pkg_dir}/uninstall-macos.sh"
  chmod 755 "${pkg_dir}/jogar-macos.sh" "${pkg_dir}/install-macos.command" "${pkg_dir}/uninstall-macos.sh"

  cat > "${pkg_dir}/LEIA-ME-MACOS.txt" <<'EOF'
CRAB BOXING — Versão macOS Apple Silicon (M1 / M2 / M3 / M4 - arm64)
====================================================================

Como o executável é distribuído fora da App Store (sem assinatura paga
da Apple Developer), o macOS aplica a quarentena do Gatekeeper ao baixar
o arquivo pela internet. Siga os 3 passos abaixo na primeira execução:

PASSO 1: Extraia este arquivo .tar.gz (basta dar duplo clique no Finder).
PASSO 2: Abra o Terminal na pasta extraída (clique com o botão direito na
         pasta -> "Novo Terminal na Pasta").
PASSO 3: Execute o script de liberação e abertura:

    bash jogar-macos.sh

Ou, se preferir rodar o comando manualmente em uma única linha:

    xattr -d com.apple.quarantine ./crab-boxing-macos-arm64 && chmod +x ./crab-boxing-macos-arm64 && ./crab-boxing-macos-arm64

Instalação opcional (cria atalho em ~/Applications/CrabBoxing e na Mesa):
    bash install-macos.command

Desinstalação:
    bash uninstall-macos.sh

Flags opcionais:
    ./crab-boxing-macos-arm64 -port 8080   (alterar porta do servidor LAN)
    ./crab-boxing-macos-arm64 -server      (rodar apenas como servidor LAN)
EOF

  echo "[package-macos] Empacotando ${archive}..."
  tar -czf "${archive}" -C "${stage_root}" "crab-boxing-macos-arm64"
  rm -rf "${stage_root}"
  echo "[package-macos] Gerado: ${archive}"
}

case "${TARGET}" in
  linux)
    package_linux
    ;;
  windows)
    package_windows
    ;;
  macos)
    package_macos
    ;;
  all)
    package_linux
    package_windows
    package_macos
    ;;
  *)
    echo "Uso: $0 [all|linux|windows|macos]" >&2
    exit 1
    ;;
esac

echo ""
echo "[package] Pacotes disponíveis em ${OUT_DIR}:"
ls -lh "${OUT_DIR}"
