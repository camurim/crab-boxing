$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
Push-Location $RootDir

try {
  if (-not (Test-Path "node_modules")) {
    Write-Host "[build-web] Instalando dependências..."
    npm install
  }

  Write-Host "[build-web] Verificando tipos TypeScript e gerando bundle estático em web/dist/..."
  npm run build
  Write-Host "[build-web] Build concluído com sucesso em web/dist/"
}
finally {
  Pop-Location
}
