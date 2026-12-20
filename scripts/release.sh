#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

REMOTE="origin"
BRANCH=""
REPO=""
COMMIT_MSG=""
SKIP_CHECKS=false
SKIP_DOCS=false
WATCH=true
DRY_RUN=false
TAG=""

usage() {
  cat <<'EOF'
Uso: ./scripts/release.sh <tag> [opções]

Automatiza o fluxo completo de publicação de uma Release no GitHub Actions
para o Crab Boxing (validação local, commit opcional, push da branch,
criação/push da tag e acompanhamento direto do workflow Release Crab Boxing).

Argumentos:
  <tag>                    Versão da release (ex.: v0.1.2 ou 0.1.2 — adiciona 'v' automaticamente)

Opções:
  -m, --message <msg>      Se houver alterações não commitadas, faz git add -A + commit antes da tag
      --remote <nome>      Remote Git (padrão: origin)
      --branch <nome>      Branch alvo para push (padrão: branch atual)
      --repo <owner/repo>  Repositório GitHub para o gh CLI (padrão: detectado da URL do remote)
      --skip-checks        Pula npm run typecheck e go test ./...
      --skip-docs          Pula atualização automática do manual (.docx)
      --no-watch           Não acompanha a execução do workflow com gh run watch
      --dry-run            Simula o fluxo exibindo os comandos sem alterar Git nem disparar release
  -h, --help               Exibe esta ajuda

Exemplos:
  ./scripts/release.sh v0.1.2
  ./scripts/release.sh 0.1.2 -m "feat: ajustes no modo Rogue-Lite"
  ./scripts/release.sh v0.2.0 --no-watch
  ./scripts/release.sh v0.2.0 --dry-run
EOF
}

log() {
  printf '[release] %s\n' "$*"
}

err() {
  printf '[release] ERRO: %s\n' "$*" >&2
  exit 1
}

run_cmd() {
  if $DRY_RUN; then
    printf '[dry-run] %s\n' "$*"
  else
    "$@"
  fi
}

require_cmd() {
  local cmd="$1"
  command -v "$cmd" >/dev/null 2>&1 || err "Comando obrigatório não encontrado: $cmd"
}

detect_github_repo() {
  local url
  url="$(git remote get-url "$REMOTE" 2>/dev/null || true)"
  if [[ "$url" =~ github\.com[:/]([^/]+/[^/.]+)(\.git)?$ ]]; then
    printf '%s' "${BASH_REMATCH[1]}"
  fi
}

# Parse de argumentos
while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    -m|--message)
      [[ $# -ge 2 ]] || err "Faltou o texto após $1"
      COMMIT_MSG="$2"
      shift 2
      ;;
    --remote)
      [[ $# -ge 2 ]] || err "Faltou o nome do remote após --remote"
      REMOTE="$2"
      shift 2
      ;;
    --branch)
      [[ $# -ge 2 ]] || err "Faltou o nome da branch após --branch"
      BRANCH="$2"
      shift 2
      ;;
    --repo)
      [[ $# -ge 2 ]] || err "Faltou owner/repo após --repo"
      REPO="$2"
      shift 2
      ;;
    --skip-checks)
      SKIP_CHECKS=true
      shift
      ;;
    --skip-docs)
      SKIP_DOCS=true
      shift
      ;;
    --no-watch)
      WATCH=false
      shift
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    -*)
      err "Opção desconhecida: $1 (use --help para ver as opções)"
      ;;
    *)
      if [[ -z "$TAG" ]]; then
        TAG="$1"
      else
        err "Argumento inesperado: $1 (tag já definida como $TAG)"
      fi
      shift
      ;;
  esac
done

[[ -n "$TAG" ]] || { usage; err "Informe a tag da release (ex.: ./scripts/release.sh v0.1.2)."; }

# Normaliza prefixo 'v' exigido pelo gatilho 'v*' do .github/workflows/release.yml
if [[ "$TAG" != v* ]]; then
  TAG="v$TAG"
fi

if [[ ! "$TAG" =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)?([-.][0-9A-Za-z.]+)?$ ]]; then
  err "Tag inválida: '$TAG'. Use formato semântico como v0.1.2, v1.4.0 ou v1.5.0-beta.1."
fi

require_cmd git

if [[ -z "$BRANCH" ]]; then
  BRANCH="$(git rev-parse --abbrev-ref HEAD)"
fi
[[ "$BRANCH" != "HEAD" ]] || err "Você está em detached HEAD. Faça checkout de uma branch ou passe --branch."

if [[ -z "$REPO" ]]; then
  REPO="$(detect_github_repo)"
fi

# Valida se a tag já existe localmente ou no remote
if git rev-parse -q --verify "refs/tags/$TAG" >/dev/null 2>&1; then
  err "A tag '$TAG' já existe localmente. Escolha uma nova versão (ex.: incremente o patch)."
fi

if git ls-remote --tags "$REMOTE" "refs/tags/$TAG" | grep -q "refs/tags/$TAG"; then
  err "A tag '$TAG' já existe no remote '$REMOTE'. Escolha uma nova versão."
fi

log "Preparando release $TAG (branch: $BRANCH, remote: $REMOTE${REPO:+, repo: $REPO})"

# Atualiza manual .docx antes de checar/commitar
if ! $SKIP_DOCS && [[ -f "scripts/update-manual-docx.py" ]]; then
  if command -v python3 >/dev/null 2>&1; then
    log "Atualizando manual (.docx)..."
    run_cmd python3 scripts/update-manual-docx.py
  else
    log "Aviso: python3 não encontrado — pulando atualização do manual (.docx)."
  fi
fi

# Validações locais antes de publicar
if ! $SKIP_CHECKS; then
  require_cmd npm
  require_cmd go
  log "Executando validações locais (npm run build + go test)..."
  run_cmd npm run build
  run_cmd go test -v ./...
fi

# Verifica working tree (garante que nenhum commit fique de fora da tag)
if [[ -n "$(git status --porcelain)" ]]; then
  if [[ -n "$COMMIT_MSG" ]]; then
    log "Alterações pendentes detectadas — criando commit antes da tag..."
    run_cmd git add -A
    run_cmd git commit -m "$COMMIT_MSG"
  else
    err "Há alterações não commitadas no repositório. Faça commit antes ou passe -m \"sua mensagem\" para commitar automaticamente antes da tag."
  fi
fi

# 1. Push da branch
log "Enviando branch '$BRANCH' para '$REMOTE'..."
run_cmd git push "$REMOTE" "$BRANCH"

# 2. Cria e envia a tag anotada
log "Criando e enviando tag '$TAG'..."
run_cmd git tag -a "$TAG" -m "Release $TAG"
run_cmd git push "$REMOTE" "$TAG"

if $DRY_RUN; then
  log "Dry-run concluído com sucesso. Nenhuma alteração foi feita."
  exit 0
fi

# 3. Acompanha especificamente o workflow Release Crab Boxing (sem ambiguidade com o workflow CI)
if $WATCH; then
  if ! command -v gh >/dev/null 2>&1; then
    log "Tag '$TAG' enviada! Instale o GitHub CLI (gh) para acompanhar o build direto no terminal."
    exit 0
  fi
  if [[ -z "$REPO" ]]; then
    log "Tag '$TAG' enviada! Não foi possível detectar owner/repo automaticamente — passe --repo para acompanhar com gh."
    exit 0
  fi

  log "Aguardando o GitHub Actions iniciar o workflow 'Release Crab Boxing' para $TAG..."
  RUN_ID=""
  for _ in $(seq 1 20); do
    RUN_ID="$(gh run list -R "$REPO" --workflow release.yml --branch "$TAG" --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null || true)"
    if [[ -n "$RUN_ID" ]]; then
      break
    fi
    sleep 2
  done

  if [[ -z "$RUN_ID" ]]; then
    log "Aviso: não foi possível localizar o Run ID automaticamente. Acompanhe com: gh run list -R $REPO --workflow release.yml"
    exit 0
  fi

  log "Acompanhando Release Crab Boxing (Run #$RUN_ID)..."
  gh run watch "$RUN_ID" -R "$REPO" --exit-status

  log "Release $TAG publicada com sucesso!"
  gh release view "$TAG" -R "$REPO" --json url --jq '"URL: " + .url' 2>/dev/null || true
else
  log "Tag '$TAG' enviada com sucesso! O workflow 'Release Crab Boxing' já está rodando no GitHub Actions."
fi
