# Para o Baixometro sem apagar nada.
#
# Uso:
#   scripts/stop-local.ps1              # para o modo real
#   scripts/stop-local.ps1 -Mode test   # para o modo teste
#   scripts/stop-local.ps1 -Tudo        # para os dois
#
# Os bancos continuam guardados: o proximo start encontra tudo como estava.

[CmdletBinding()]
param(
  [ValidateSet('real', 'test')]
  [string]$Mode = 'real',
  [switch]$Tudo,
  [switch]$Pause
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$compose = Join-Path $raiz 'infra\docker-compose.yml'

function Parar([string]$modo) {
  $arquivo = if ($modo -eq 'test') { Join-Path $raiz '.env.test' } else { Join-Path $raiz '.env' }
  $project = if ($modo -eq 'test') { 'infra-test' } else { 'infra' }
  if (-not (Test-Path -LiteralPath $arquivo)) {
    Write-Host "Nada para parar no modo $modo (arquivo de configuracao ausente)." -ForegroundColor DarkGray
    return
  }
  Write-Host "==> Parando o Baixometro ($modo)" -ForegroundColor Cyan
  # `stop` e nao `down`: o down descarta os volumes anonimos de compilacao
  # (/app/target) e o proximo start recompilaria tudo, passando dos 90s.
  # Com stop os containers ficam guardados e o start seguinte leva segundos.
  & docker compose --env-file $arquivo -p $project -f $compose stop
  if ($LASTEXITCODE -ne 0) {
    throw "O Docker nao conseguiu parar o modo $modo."
  }
  Write-Host "    Parado. Os dados continuam guardados." -ForegroundColor Green
}

try {
  if ($Tudo) {
    Parar 'real'
    Parar 'test'
  } else {
    Parar $Mode
  }
} catch {
  Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
  if ($Pause) { Read-Host "Pressione Enter para fechar" | Out-Null }
  exit 1
}

if ($Pause) { Read-Host "Pressione Enter para fechar" | Out-Null }
