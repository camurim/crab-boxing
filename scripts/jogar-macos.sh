#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
BIN="$DIR/crab-boxing-macos-arm64"

if [ ! -f "$BIN" ]; then
  echo "Erro: executável não encontrado em $BIN" >&2
  exit 1
fi

echo "Removendo quarentena do macOS (Gatekeeper)..."
xattr -d com.apple.quarantine "$BIN" 2>/dev/null || true
chmod +x "$BIN"

echo "Iniciando Crab Boxing..."
"$BIN" "$@"
