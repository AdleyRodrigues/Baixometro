# Backup do banco real do Baixometro, direto para uma pasta fora do repositorio.
#
# Uso manual:
#   scripts/backup-local.ps1
#   scripts/backup-local.ps1 -BackupDir "D:\Backups" -KeepDays 14
#
# Agendamento diario (uma vez so):
#   scripts/registrar-backup-diario.ps1
#
# Nunca toca no banco de teste e nunca apaga o banco real: apenas le.

[CmdletBinding()]
param(
  [string]$BackupDir = (Join-Path $env:USERPROFILE 'Baixometro-Backups'),
  [int]$KeepDays = 7
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot

function Read-EnvFile([string]$path) {
  $map = @{}
  if (-not (Test-Path -LiteralPath $path)) { return $map }
  foreach ($line in Get-Content -LiteralPath $path) {
    if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
    $parts = $line.Split('=', 2)
    $map[$parts[0].Trim()] = $parts[1].Trim()
  }
  return $map
}

$mapa = Read-EnvFile (Join-Path $raiz '.env')
$container = if ($mapa['POSTGRES_CONTAINER']) { $mapa['POSTGRES_CONTAINER'] } else { 'baixometro-postgres' }
$usuario = if ($mapa['POSTGRES_USER']) { $mapa['POSTGRES_USER'] } else { 'baixometro' }
$banco = if ($mapa['POSTGRES_DB']) { $mapa['POSTGRES_DB'] } else { 'baixometro' }

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$log = Join-Path $BackupDir 'backup.log'

function Write-Log([string]$texto) {
  $linha = "[{0}] {1}" -f (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'), $texto
  Write-Host $linha
  Add-Content -LiteralPath $log -Value $linha -Encoding UTF8
}

$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$arquivo = Join-Path $BackupDir "baixometro-$stamp.dump"

Write-Log "Gerando backup de $banco a partir do container $container"

$rodando = (& docker ps --format '{{.Names}}') -contains $container
if (-not $rodando) {
  Write-Log "FALHOU: o container $container nao esta rodando. Suba com Baixometro.cmd e tente de novo."
  exit 1
}

# O cmd /c e necessario: o PowerShell 5.1 reescreveria o arquivo como texto e
# corromperia o dump binario.
$comando = "docker exec $container pg_dump -U $usuario -d $banco -Fc > `"$arquivo`""
& cmd /c $comando
if ($LASTEXITCODE -ne 0) {
  Write-Log "FALHOU: o pg_dump terminou com erro $LASTEXITCODE"
  if (Test-Path -LiteralPath $arquivo) { Remove-Item -LiteralPath $arquivo -Force }
  exit 1
}

$tamanho = (Get-Item -LiteralPath $arquivo).Length
if ($tamanho -lt 512) {
  Write-Log "FALHOU: o backup saiu pequeno demais ($tamanho bytes)."
  Remove-Item -LiteralPath $arquivo -Force
  exit 1
}

$magic = [System.IO.File]::ReadAllBytes($arquivo)[0..4]
$assinatura = [System.Text.Encoding]::ASCII.GetString($magic)
if ($assinatura -ne 'PGDMP') {
  Write-Log "FALHOU: o arquivo nao parece um backup valido do Postgres (assinatura $assinatura)."
  exit 1
}

Write-Log "OK: $(Split-Path -Leaf $arquivo) ($([math]::Round($tamanho / 1KB, 1)) KB)"

$limite = (Get-Date).AddDays(-$KeepDays)
$antigos = Get-ChildItem -LiteralPath $BackupDir -Filter 'baixometro-*.dump' |
  Where-Object { $_.LastWriteTime -lt $limite }
foreach ($antigo in $antigos) {
  Remove-Item -LiteralPath $antigo.FullName -Force
  Write-Log "Removido backup antigo: $($antigo.Name)"
}

Write-Log "Pasta dos backups: $BackupDir (guarda os ultimos $KeepDays dias)"
