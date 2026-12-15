#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

INSTALL_BIN_DIR="${HOME}/.local/bin"
ICON_512_DIR="${HOME}/.local/share/icons/hicolor/512x512/apps"
ICON_192_DIR="${HOME}/.local/share/icons/hicolor/192x192/apps"
DESKTOP_DIR="${HOME}/.local/share/applications"

BIN_SRC="${ROOT_DIR}/crab-boxing"
ICON_512_SRC="${ROOT_DIR}/public/icon.png"
ICON_192_SRC="${ROOT_DIR}/public/icon-192.png"

echo "=========================================="
echo "  CRAB BOXING — Instalador Linux"
echo "=========================================="

if [ ! -x "${BIN_SRC}" ]; then
  echo "[install-linux] Binário não encontrado em ${BIN_SRC}. Executando build completo..."
  "${SCRIPT_DIR}/build-all.sh"
fi

mkdir -p "${INSTALL_BIN_DIR}" "${ICON_512_DIR}" "${ICON_192_DIR}" "${DESKTOP_DIR}"

echo "[install-linux] Instalando executável em ${INSTALL_BIN_DIR}/crab-boxing..."
install -m 755 "${BIN_SRC}" "${INSTALL_BIN_DIR}/crab-boxing"

if [ -f "${ICON_512_SRC}" ]; then
  install -m 644 "${ICON_512_SRC}" "${ICON_512_DIR}/crab-boxing.png"
fi
if [ -f "${ICON_192_SRC}" ]; then
  install -m 644 "${ICON_192_SRC}" "${ICON_192_DIR}/crab-boxing.png"
fi

DESKTOP_FILE="${DESKTOP_DIR}/crab-boxing.desktop"
cat > "${DESKTOP_FILE}" <<EOF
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
EOF
chmod 644 "${DESKTOP_FILE}"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${DESKTOP_DIR}" 2>/dev/null || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "${HOME}/.local/share/icons/hicolor" 2>/dev/null || true
fi

echo ""
echo "Instalação concluída com sucesso!"
echo "  • Executável: ${INSTALL_BIN_DIR}/crab-boxing"
echo "  • Atalho:     ${DESKTOP_FILE}"
echo "  • Ícone:      ${ICON_512_DIR}/crab-boxing.png"
echo ""
if [[ ":${PATH}:" != *":${INSTALL_BIN_DIR}:"* ]]; then
  echo "Dica: adicione ${INSTALL_BIN_DIR} ao seu PATH para rodar 'crab-boxing' de qualquer terminal."
else
  echo "Você já pode iniciar procurando por 'Crab Boxing' no menu ou rodando 'crab-boxing'."
fi
