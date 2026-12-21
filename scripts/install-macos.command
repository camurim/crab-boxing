#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
SRC_BIN="$DIR/crab-boxing-macos-arm64"
if [ ! -f "$SRC_BIN" ] && [ -f "$DIR/../dist-release/crab-boxing-macos-arm64" ]; then
  SRC_BIN="$DIR/../dist-release/crab-boxing-macos-arm64"
fi

if [ ! -f "$SRC_BIN" ]; then
  echo "Erro: binário crab-boxing-macos-arm64 não encontrado em $DIR." >&2
  exit 1
fi

INSTALL_DIR="${HOME}/Applications/CrabBoxing"
mkdir -p "${INSTALL_DIR}"

echo "Instalando Crab Boxing em ${INSTALL_DIR}..."
cp -f "${SRC_BIN}" "${INSTALL_DIR}/crab-boxing-macos-arm64"
xattr -d com.apple.quarantine "${INSTALL_DIR}/crab-boxing-macos-arm64" 2>/dev/null || true
chmod 755 "${INSTALL_DIR}/crab-boxing-macos-arm64"

LAUNCHER="${INSTALL_DIR}/Crab Boxing.command"
cat > "${LAUNCHER}" <<'EOF'
#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
BIN="$DIR/crab-boxing-macos-arm64"
xattr -d com.apple.quarantine "$BIN" 2>/dev/null || true
chmod +x "$BIN"
exec "$BIN"
EOF
chmod 755 "${LAUNCHER}"

if [ -d "${HOME}/Desktop" ]; then
  ln -sf "${LAUNCHER}" "${HOME}/Desktop/Crab Boxing.command"
fi

echo ""
echo "Crab Boxing instalado com sucesso!"
echo "  - Atalho criado em: ${LAUNCHER}"
echo "  - Atalho na Mesa:   ${HOME}/Desktop/Crab Boxing.command"
echo "  - Para desinstalar: bash uninstall-macos.sh"
