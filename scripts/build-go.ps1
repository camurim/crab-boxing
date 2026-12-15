$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
Push-Location $RootDir

try {
  if (-not (Test-Path "web\dist\index.html")) {
    throw "[build-go] web\dist\ não encontrado. Execute .\scripts\build-web.ps1 primeiro."
  }

  $Output = if ($env:OUTPUT) { $env:OUTPUT } else { "crab-boxing.exe" }
  Write-Host "[build-go] Compilando executável Go ($Output) com web/dist/ embutido..."
  go build -ldflags="-s -w" -o $Output .
  Write-Host "[build-go] Binário gerado com sucesso: $RootDir\$Output"
}
finally {
  Pop-Location
}
