#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
OUT_DIR="${ROOT_DIR}/dist-release"
NSI_FILE="${ROOT_DIR}/packaging/windows/crab-boxing.nsi"
ICON_FILE="${ROOT_DIR}/public/favicon.ico"

VERSION=""
SKIP_WEB="false"
FROM_EXE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version)
      VERSION="${2#v}"
      shift 2
      ;;
    --skip-web)
      SKIP_WEB="true"
      shift
      ;;
    --from-exe)
      FROM_EXE="$2"
      shift 2
      ;;
    --out)
      OUT_DIR="$2"
      shift 2
      ;;
    -h|--help)
      cat <<EOF
Uso: $(basename "$0") [--version X.Y.Z] [--skip-web] [--from-exe caminho/crab-boxing.exe] [--out dir]

Gera o instalador Windows 64-bit (NSIS) em dist-release/crab-boxing-windows-amd64-setup.exe
a partir do Linux usando cross-compilação Pure Go + makensis.
EOF
      exit 0
      ;;
    *)
      echo "[win-installer] Opção desconhecida: $1" >&2
      exit 1
      ;;
  esac
done

if ! command -v makensis >/dev/null 2>&1; then
  echo "[win-installer] Erro: 'makensis' (NSIS) não encontrado no PATH." >&2
  echo "  Instale com:" >&2
  echo "    Debian/Ubuntu: sudo apt-get install -y nsis" >&2
  echo "    Fedora:        sudo dnf install -y mingw64-nsis" >&2
  echo "    Arch Linux:    sudo pacman -S nsis" >&2
  exit 1
fi

if [ -z "${VERSION}" ] && [ -f "${ROOT_DIR}/public/assets/changelog.json" ]; then
  VERSION="$(python3 -c 'import json; d=json.load(open("'"${ROOT_DIR}/public/assets/changelog.json"'", encoding="utf-8")); print((d.get("currentVersion") or "0.1.1").lstrip("v"))' 2>/dev/null || echo "0.1.1")"
fi
VERSION="${VERSION:-0.1.1}"

mkdir -p "${OUT_DIR}"
OUT_DIR="$(cd "${OUT_DIR}" && pwd)"

STAGE_DIR="$(mktemp -d)"
trap 'rm -rf "${STAGE_DIR}"' EXIT

if [ -n "${FROM_EXE}" ]; then
  if [ ! -f "${FROM_EXE}" ]; then
    echo "[win-installer] Erro: executável não encontrado em ${FROM_EXE}" >&2
    exit 1
  fi
  cp "${FROM_EXE}" "${STAGE_DIR}/crab-boxing.exe"
else
  GO_BIN="${GO_BIN:-$(command -v go || true)}"
  if [ -z "${GO_BIN}" ] && [ -x "/usr/local/go/bin/go" ]; then
    GO_BIN="/usr/local/go/bin/go"
  fi
  if [ -z "${GO_BIN}" ]; then
    echo "[win-installer] Erro: compilador Go não encontrado no PATH nem em /usr/local/go/bin/go." >&2
    exit 1
  fi

  if [ "${SKIP_WEB}" != "true" ]; then
    "${SCRIPT_DIR}/build-web.sh"
  fi

  echo "[win-installer] Compilando crab-boxing.exe (Windows amd64, Pure Go)..."
  (
    cd "${ROOT_DIR}"
    CGO_ENABLED=0 GOOS=windows GOARCH=amd64 "${GO_BIN}" build -ldflags="-s -w -H windowsgui" -o "${STAGE_DIR}/crab-boxing.exe" .
  )
fi

cp "${ICON_FILE}" "${STAGE_DIR}/crab-boxing.ico"

OUT_EXE="${OUT_DIR}/crab-boxing-windows-amd64-setup.exe"
rm -f "${OUT_EXE}"

echo "[win-installer] Gerando instalador NSIS v${VERSION} em ${OUT_EXE}..."
makensis -V2 \
  -DAPP_VERSION="${VERSION}" \
  -DBUNDLE_DIR="${STAGE_DIR}" \
  -DICON_FILE="${ICON_FILE}" \
  -DOUT_FILE="${OUT_EXE}" \
  "${NSI_FILE}"

echo "[win-installer] Instalador gerado com sucesso: ${OUT_EXE}"
ls -lh "${OUT_EXE}"
