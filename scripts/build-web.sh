#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${ROOT_DIR}"

if [ ! -d "node_modules" ]; then
  echo "[build-web] Instalando dependências..."
  npm install
fi

echo "[build-web] Verificando tipos TypeScript e gerando bundle estático em web/dist/..."
npm run build
echo "[build-web] Build concluído com sucesso em web/dist/"
