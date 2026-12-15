#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${ROOT_DIR}"

GO_BIN="${GO_BIN:-$(command -v go || true)}"
if [ -z "${GO_BIN}" ] && [ -x "/usr/local/go/bin/go" ]; then
  GO_BIN="/usr/local/go/bin/go"
fi

if [ -z "${GO_BIN}" ]; then
  echo "[build-go] Erro: compilador Go não encontrado no PATH nem em /usr/local/go/bin/go." >&2
  exit 1
fi

if [ ! -f "web/dist/index.html" ]; then
  echo "[build-go] web/dist/ não encontrado. Execute ./scripts/build-web.sh primeiro." >&2
  exit 1
fi

OUTPUT="${OUTPUT:-crab-boxing}"
echo "[build-go] Compilando executável Go (${OUTPUT}) com web/dist/ embutido..."
"${GO_BIN}" build -ldflags="-s -w" -o "${OUTPUT}" .
echo "[build-go] Binário gerado com sucesso: ${ROOT_DIR}/${OUTPUT}"
