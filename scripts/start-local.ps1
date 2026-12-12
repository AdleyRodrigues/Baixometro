# Sobe o Baixometro no computador do dia a dia (ou no modo teste).
#
# Uso:
#   scripts/start-local.ps1                 # modo real  (web 5173, banco baixometro)
#   scripts/start-local.ps1 -Mode test      # modo teste (web 5273, banco baixometro_test)
#   scripts/start-local.ps1 -Rebuild        # refaz as imagens antes de subir
#   scripts/start-local.ps1 -Pause          # espera uma tecla no fim (usado pelo atalho)
#
# Nada aqui apaga dados. Parar e subir de novo mantem os bancos.

[CmdletBinding()]
param(
  [ValidateSet('real', 'test')]
  [string]$Mode = 'real',
  [switch]$Rebuild,
  [switch]$NoBrowser,
  [switch]$Pause
)

$ErrorActionPreference = 'Stop'

function Write-Passo([string]$texto) { Write-Host "==> $texto" -ForegroundColor Cyan }
function Write-Ok([string]$texto) { Write-Host "    $texto" -ForegroundColor Green }
function Write-Aviso([string]$texto) { Write-Host "    $texto" -ForegroundColor Yellow }
function Write-Erro([string]$texto) { Write-Host "ERRO: $texto" -ForegroundColor Red }

function Read-EnvFile([string]$path) {
  $map = @{}
  foreach ($line in Get-Content -LiteralPath $path) {
    if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
    $parts = $line.Split('=', 2)
    $map[$parts[0].Trim()] = $parts[1].Trim()
  }
  return $map
}

function Set-EnvValue([string]$path, [string]$key, [string]$value) {
  $linhas = @(Get-Content -LiteralPath $path)
  $achou = $false
  $saida = foreach ($linha in $linhas) {
    if ($linha -match ('^\s*' + [regex]::Escape($key) + '=')) {
      $achou = $true
      "$key=$value"
    } else {
      $linha
    }
  }
  if (-not $achou) { $saida = @($saida) + "$key=$value" }
  # Sem BOM: o Docker Compose leria o BOM colado na primeira variavel.
  $utf8SemBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllLines($path, $saida, $utf8SemBom)
}

function Get-LanIp {
  $perfis = Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' }
  foreach ($perfil in $perfis) {
    $ip = $perfil.IPv4Address |
      Where-Object { $_.IPAddress -notlike '169.254.*' } |
      Select-Object -First 1
    if ($ip) { return $ip.IPAddress }
  }
  return $null
}

function Ensure-DockerEngine {
  Write-Passo "Conferindo o Docker"
  $anterior = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  docker info *> $null
  $pronto = ($LASTEXITCODE -eq 0)
  $ErrorActionPreference = $anterior
  if ($pronto) {
    Write-Ok "Docker ja esta rodando"
    return
  }

  Write-Aviso "O Docker esta parado; abrindo o Docker Desktop..."
  $atalhos = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Docker\Docker\Docker Desktop.exe')
  ) | Where-Object { $_ -and (Test-Path $_) }

  if ($atalhos.Count -eq 0) {
    throw "Nao encontrei o Docker Desktop. Instale o Docker Desktop para usar o Baixometro com um clique."
  }
  Start-Process -FilePath $atalhos[0] | Out-Null

  $limite = (Get-Date).AddSeconds(180)
  while ((Get-Date) -lt $limite) {
    Start-Sleep -Seconds 3
    $ErrorActionPreference = 'Continue'
    docker info *> $null
    $ok = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $anterior
    if ($ok) {
      Write-Ok "Docker pronto"
      return
    }
    Write-Host "    aguardando o Docker iniciar..." -ForegroundColor DarkGray
  }
  throw "O Docker Desktop nao respondeu em 3 minutos. Abra o Docker Desktop na mao e tente de novo."
}

$raiz = Split-Path -Parent $PSScriptRoot
$arquivoAmbiente = if ($Mode -eq 'test') { Join-Path $raiz '.env.test' } else { Join-Path $raiz '.env' }
$project = if ($Mode -eq 'test') { 'infra-test' } else { 'infra' }
$compose = Join-Path $raiz 'infra\docker-compose.yml'

try {
  if (-not (Test-Path -LiteralPath $arquivoAmbiente)) {
    $modelo = "$arquivoAmbiente.example"
    if (Test-Path -LiteralPath $modelo) {
      Copy-Item -LiteralPath $modelo -Destination $arquivoAmbiente
      Write-Aviso "Criei o arquivo $(Split-Path -Leaf $arquivoAmbiente) a partir do modelo."
    } else {
      throw "Falta o arquivo $(Split-Path -Leaf $arquivoAmbiente)."
    }
  }

  Ensure-DockerEngine

  Write-Passo "Descobrindo o endereco deste computador na rede"
  $lanIp = Get-LanIp
  if ($lanIp) {
    $envMap = Read-EnvFile $arquivoAmbiente
    if ($envMap['LAN_IP'] -ne $lanIp) {
      Set-EnvValue $arquivoAmbiente 'LAN_IP' $lanIp
      Write-Ok "Endereco na rede atualizado para $lanIp"
    } else {
      Write-Ok "Endereco na rede: $lanIp"
    }
  } else {
    Write-Aviso "Sem rede local agora; o celular so vai abrir quando houver Wi-Fi."
  }

  $mapa = Read-EnvFile $arquivoAmbiente
  $webPort = if ($mapa['WEB_PORT']) { $mapa['WEB_PORT'] } else { if ($Mode -eq 'test') { '5273' } else { '5173' } }
  $apiPort = if ($mapa['API_PORT']) { $mapa['API_PORT'] } else { if ($Mode -eq 'test') { '3001' } else { '3000' } }

  Write-Passo "Subindo o Baixometro ($(if ($Mode -eq 'test') { 'modo teste' } else { 'modo real' }))"
  $argumentos = @('compose', '--env-file', $arquivoAmbiente, '-p', $project, '-f', $compose, 'up', '-d')
  if ($Rebuild) { $argumentos += '--build' }
  & docker @argumentos
  if ($LASTEXITCODE -ne 0) { throw "O Docker nao conseguiu subir os servicos." }

  Write-Passo "Esperando o aplicativo responder"
  $limite = (Get-Date).AddSeconds(150)
  $apiOk = $false
  $pendencias = @()
  while ((Get-Date) -lt $limite) {
    Start-Sleep -Seconds 2
    try {
      $resposta = Invoke-RestMethod -Uri "http://127.0.0.1:$apiPort/health" -TimeoutSec 3
      if ($resposta.status -eq 'ok') { $apiOk = $true; break }
      $pendencias = @($resposta)
    } catch {
      # API ainda compilando ou banco iniciando: segue tentando.
    }
  }
  if ($apiOk) {
    $modoNaApi = (Invoke-RestMethod -Uri "http://127.0.0.1:$apiPort/health" -TimeoutSec 5).mode
    # A API responde em ingles ("real"/"test"); na janela a pessoa le em portugues.
    $modoTexto = if ($modoNaApi -eq 'test') { 'teste' } else { 'real' }
    Write-Ok "Servidor do Baixometro respondendo (modo: $modoTexto)"
    if ($Mode -eq 'real' -and $modoNaApi -eq 'test') {
      Write-Aviso "ATENCAO: o modo real subiu apontando para a base de teste. Confira o arquivo .env."
    }
    if ($Mode -eq 'test' -and $modoNaApi -ne 'test') {
      Write-Aviso "ATENCAO: o modo teste subiu sem a faixa de aviso. Confira o arquivo .env.test."
    }
  } else {
    Write-Aviso "O servidor ainda nao respondeu. Veja os detalhes com: docker logs baixometro-api$(if ($Mode -eq 'test') { '-test' })"
  }

  $urlPc = "https://127.0.0.1:$webPort"
  $hostCelular = if ($lanIp) { $lanIp } else { '127.0.0.1' }
  Write-Host ""
  Write-Host "  Baixometro no ar" -ForegroundColor Green
  Write-Host "  Neste computador : $urlPc"
  if ($lanIp) { Write-Host "  No celular       : https://${lanIp}:$webPort" }
  # HTTP de proposito: no primeiro acesso o celular ainda nao confia na CA local,
  # e https cairia no aviso de seguranca antes de instalar o certificado.
  Write-Host "  Certificado      : http://${hostCelular}:$webPort/rootCA.crt"
  Write-Host "                     (abra no celular e instale uma vez so; vale nos dois modos)"
  if ($Mode -eq 'test') {
    Write-Host "  Este e o MODO TESTE: a faixa amarela aparece no topo e nada aqui e dado real." -ForegroundColor Yellow
  }
  Write-Host "  Para parar       : duplo clique no atalho `"Baixometro (parar)`""
  Write-Host ""

  if (-not $NoBrowser -and $apiOk) {
    Start-Process $urlPc | Out-Null
  }
} catch {
  Write-Erro $_.Exception.Message
  if ($Pause) { Read-Host "Pressione Enter para fechar" | Out-Null }
  exit 1
}

if ($Pause) { Read-Host "Pressione Enter para fechar" | Out-Null }
