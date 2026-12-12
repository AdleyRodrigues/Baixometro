# Testa se um backup do Baixometro volta inteiro, num banco descartavel.
#
# Uso:
#   scripts/restore-test-local.ps1 -Dump "C:\Users\<voce>\Baixometro-Backups\baixometro-....dump"
#
# O banco de verdade nunca e tocado: sobe um Postgres temporario, restaura o
# arquivo nele, confere as tabelas e as notas, e apaga o temporario no fim.

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$Dump
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Dump)) {
  Write-Host "ARQUIVO NAO ENCONTRADO: $Dump" -ForegroundColor Red
  exit 1
}

$imagem = if ($env:RESTORE_IMAGE) { $env:RESTORE_IMAGE } else { 'postgres:16-alpine' }
$nome = "baixometro-restore-test-$((Get-Random -Minimum 1000 -Maximum 9999))"
$senha = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })

function Limpar {
  & docker rm -f $nome *> $null
}

try {
  Write-Host "==> Subindo um Postgres descartavel ($nome)" -ForegroundColor Cyan
  & docker run -d --name $nome -e "POSTGRES_PASSWORD=$senha" -e 'POSTGRES_DB=restore_test' $imagem *> $null
  if ($LASTEXITCODE -ne 0) { throw "Nao consegui subir o Postgres de teste." }

  Write-Host "==> Esperando o banco aceitar conexao"
  $pronto = $false
  for ($i = 0; $i -lt 40; $i++) {
    & docker exec $nome pg_isready -U postgres -d restore_test *> $null
    if ($LASTEXITCODE -eq 0) { $pronto = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $pronto) { throw "O Postgres de teste nao ficou pronto a tempo." }

  Write-Host "==> Restaurando $(Split-Path -Leaf $Dump)"
  $comando = "docker exec -i $nome pg_restore -U postgres -d restore_test --no-owner --no-privileges --exit-on-error < `"$Dump`""
  & cmd /c $comando
  if ($LASTEXITCODE -ne 0) { throw "O backup nao restaurou por completo." }

  Write-Host "==> Conferindo tabelas e contagens"
  $sql = @"
DO `$`$
DECLARE faltando text;
BEGIN
  SELECT string_agg(nome, ', ') INTO faltando
  FROM (VALUES
    ('users'), ('cities'), ('categories'), ('stores'), ('products'),
    ('product_aliases'), ('receipts'), ('receipt_items'), ('price_observations')
  ) AS esperadas(nome)
  WHERE to_regclass('public.' || nome) IS NULL;
  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'tabelas ausentes apos restaurar: %', faltando;
  END IF;
END
`$`$;
SELECT
  (SELECT count(*) FROM receipts) AS receipts,
  (SELECT count(*) FROM receipt_items) AS receipt_items,
  (SELECT count(*) FROM products) AS products;
"@
  $sql | & docker exec -i $nome psql -U postgres -d restore_test -v ON_ERROR_STOP=1 -t
  if ($LASTEXITCODE -ne 0) { throw "As conferencias do banco restaurado falharam." }

  Write-Host "==> OK: o backup volta inteiro num banco separado." -ForegroundColor Green
} catch {
  Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Limpar
}
