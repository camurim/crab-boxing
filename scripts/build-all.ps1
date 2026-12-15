$ErrorActionPreference = "Stop"

Write-Host "[build-all] Iniciando build completo do projeto crab-boxing..."
& "$PSScriptRoot\build-web.ps1"
& "$PSScriptRoot\build-go.ps1"
Write-Host "[build-all] Todos os builds foram concluídos com sucesso."
