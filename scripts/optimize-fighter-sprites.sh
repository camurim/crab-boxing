#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
HEADS_DIR="${PROJECT_ROOT}/public/heads"

DRY_RUN=false
PROCESS_ALL=false
PREFIXES=()

usage() {
  cat <<'EOF'
Uso:
  ./scripts/optimize-fighter-sprites.sh [opções] <prefixo> [prefixo2 ...]
  ./scripts/optimize-fighter-sprites.sh --all

Otimiza em lote os sprites PNG de lutadores do Crab Boxing usando ImageMagick,
redimensionando cada sufixo para o padrão do jogo com filtro Lanczos e compressão PNG máxima:
  - *_hud.png      -> 192x192
  - *_topdown.png  -> 256x256
  - *_hit.png      -> 256x256
  - *_select.png   -> 384x384
  - *_win.png      -> 384x384
  - *_lose.png     -> 384x384

Opções:
  --all            Otimiza todos os sprites reconhecidos na pasta de cabeças
  --dir <caminho>  Diretório dos sprites (padrão: public/heads)
  --dry-run        Apenas lista os arquivos e dimensões alvo sem alterá-los
  -h, --help       Exibe esta ajuda

Exemplos:
  ./scripts/optimize-fighter-sprites.sh gabiru
  ./scripts/optimize-fighter-sprites.sh gabiru_ allz_
  ./scripts/optimize-fighter-sprites.sh --dry-run xiney
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --all)
      PROCESS_ALL=true
      shift
      ;;
    --dir)
      if [[ $# -lt 2 ]]; then
        echo "Erro: --dir exige um caminho." >&2
        exit 1
      fi
      HEADS_DIR="$2"
      shift 2
      ;;
    -*)
      echo "Erro: opção desconhecida '$1'. Use --help para ver as opções." >&2
      exit 1
      ;;
    *)
      PREFIXES+=("$1")
      shift
      ;;
  esac
done

if [[ "${PROCESS_ALL}" == false && ${#PREFIXES[@]} -eq 0 ]]; then
  echo "Erro: informe ao menos um prefixo (ex.: gabiru allz) ou use --all." >&2
  echo "Use --help para ver exemplos." >&2
  exit 1
fi

if [[ ! -d "${HEADS_DIR}" ]]; then
  echo "Erro: diretório não encontrado: ${HEADS_DIR}" >&2
  exit 1
fi

# Detecta ImageMagick (v7: magick, v6: convert)
if command -v magick >/dev/null 2>&1; then
  IM_CMD=(magick)
elif command -v convert >/dev/null 2>&1; then
  IM_CMD=(convert)
else
  echo "Erro: ImageMagick não encontrado. Instale o pacote 'imagemagick' (comando 'magick' ou 'convert')." >&2
  exit 1
fi

target_size_for_file() {
  local fname="$1"
  case "${fname}" in
    *_hud.png)     echo "192x192" ;;
    *_topdown.png) echo "256x256" ;;
    *_hit.png)     echo "256x256" ;;
    *_select.png)  echo "384x384" ;;
    *_win.png)     echo "384x384" ;;
    *_lose.png)    echo "384x384" ;;
    *)             echo "" ;;
  esac
}

file_size_bytes() {
  stat -c '%s' "$1" 2>/dev/null || stat -f '%z' "$1"
}

format_kb() {
  awk -v b="$1" 'BEGIN { printf "%.1f KB", b / 1024.0 }'
}

shopt -s nullglob

FILES=()
if [[ "${PROCESS_ALL}" == true ]]; then
  for f in "${HEADS_DIR}"/*.png; do
    FILES+=("$f")
  done
else
  for raw_prefix in "${PREFIXES[@]}"; do
    # Normaliza para garantir exatamente um '_' ao final do prefixo
    clean_prefix="${raw_prefix%_}_"
    matched=("${HEADS_DIR}/${clean_prefix}"*.png)
    if [[ ${#matched[@]} -eq 0 ]]; then
      echo "Aviso: nenhuma imagem encontrada para o prefixo '${clean_prefix}' em ${HEADS_DIR}" >&2
      continue
    fi
    FILES+=("${matched[@]}")
  done
fi

if [[ ${#FILES[@]} -eq 0 ]]; then
  echo "Nenhuma imagem encontrada para processar." >&2
  exit 1
fi

total_before=0
total_after=0
processed=0

for file in "${FILES[@]}"; do
  base="$(basename "${file}")"
  size="$(target_size_for_file "${base}")"
  if [[ -z "${size}" ]]; then
    echo "Ignorado (sufixo não reconhecido): ${base}"
    continue
  fi

  before="$(file_size_bytes "${file}")"
  if [[ "${DRY_RUN}" == true ]]; then
    printf "[dry-run] %-24s -> %-7s (atual: %s)\n" "${base}" "${size}" "$(format_kb "${before}")"
    processed=$((processed + 1))
    continue
  fi

  tmp_file="${file}.opt.tmp.png"
  trap 'rm -f "${tmp_file}"' EXIT

  "${IM_CMD[@]}" "${file}" \
    -filter Lanczos \
    -resize "${size}!" \
    -strip \
    -define png:compression-level=9 \
    -define png:compression-strategy=1 \
    PNG32:"${tmp_file}"

  mv -f "${tmp_file}" "${file}"
  trap - EXIT

  after="$(file_size_bytes "${file}")"
  total_before=$((total_before + before))
  total_after=$((total_after + after))
  processed=$((processed + 1))

  printf "%-24s %-7s  %10s -> %10s\n" \
    "${base}" "${size}" "$(format_kb "${before}")" "$(format_kb "${after}")"
done

if [[ "${DRY_RUN}" == true ]]; then
  echo "Dry-run concluído: ${processed} arquivo(s) elegível(is)."
  exit 0
fi

if [[ ${processed} -eq 0 ]]; then
  echo "Nenhuma imagem com sufixo válido foi processada." >&2
  exit 1
fi

pct="$(awk -v b="${total_before}" -v a="${total_after}" 'BEGIN { if (b > 0) printf "%.1f", (1 - a/b) * 100; else print "0.0" }')"
printf "\nConcluído (%d arquivos): %s -> %s (%s%% de redução)\n" \
  "${processed}" "$(format_kb "${total_before}")" "$(format_kb "${total_after}")" "${pct}"
