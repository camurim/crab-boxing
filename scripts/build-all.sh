#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "[build-all] Iniciando build completo do projeto crab-boxing..."
"${SCRIPT_DIR}/build-web.sh"
"${SCRIPT_DIR}/build-go.sh"
echo "[build-all] Todos os builds foram concluídos com sucesso."
