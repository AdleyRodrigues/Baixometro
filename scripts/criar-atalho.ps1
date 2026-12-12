# Cria os atalhos de um clique na Area de Trabalho.
#
# Uso (uma vez so):
#   scripts/criar-atalho.ps1
#
# Cria: "Baixometro" (modo real), "Baixometro (teste)" e "Baixometro (parar)".
# O icone e gerado a partir do logo do app e fica em %LOCALAPPDATA%\Baixometro,
# fora do repositorio (imagem nao entra no Git).

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$areaTrabalho = [Environment]::GetFolderPath('Desktop')
$pastaIcones = Join-Path $env:LOCALAPPDATA 'Baixometro'
New-Item -ItemType Directory -Force -Path $pastaIcones | Out-Null

function New-Icone {
  $png = Join-Path $raiz 'apps\web\public\pwa-512x512.png'
  $ico = Join-Path $pastaIcones 'baixometro.ico'
  if (-not (Test-Path -LiteralPath $png)) { return $null }
  try {
    Add-Type -AssemblyName System.Drawing
    $origem = [System.Drawing.Image]::FromFile($png)
    $bmp = New-Object System.Drawing.Bitmap 256, 256
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($origem, 0, 0, 256, 256)
    $g.Dispose()
    $origem.Dispose()
    $icone = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
    $arquivo = [System.IO.File]::Create($ico)
    $icone.Save($arquivo)
    $arquivo.Close()
    $bmp.Dispose()
    return $ico
  } catch {
    return $null
  }
}

function New-Atalho([string]$nome, [string]$alvo, [string]$argumentos, [string]$icone) {
  $caminho = Join-Path $areaTrabalho "$nome.lnk"
  $shell = New-Object -ComObject WScript.Shell
  $atalho = $shell.CreateShortcut($caminho)
  $atalho.TargetPath = $alvo
  $atalho.Arguments = $argumentos
  $atalho.WorkingDirectory = $raiz
  $atalho.Description = "Baixometro - precos de supermercado"
  if ($icone) { $atalho.IconLocation = "$icone,0" }
  $atalho.Save()
  Write-Host "    Criado: $caminho" -ForegroundColor Green
}

$icone = New-Icone
$cmd = Join-Path $env:SystemRoot 'System32\cmd.exe'
$prefixo = '/c ""' + (Join-Path $raiz 'Baixometro.cmd') + '""'
$prefixoTeste = '/c ""' + (Join-Path $raiz 'Baixometro-teste.cmd') + '""'
$prefixoParar = '/c ""' + (Join-Path $raiz 'Baixometro-parar.cmd') + '""'

Write-Host "==> Criando atalhos na Area de Trabalho" -ForegroundColor Cyan
New-Atalho 'Baixometro' $cmd $prefixo $icone
New-Atalho 'Baixometro (teste)' $cmd $prefixoTeste $icone
New-Atalho 'Baixometro (parar)' $cmd $prefixoParar $icone

Write-Host "Pronto. Duplo clique em 'Baixometro' para subir; '(parar)' derruba sem apagar dados." -ForegroundColor Green
if (-not $icone) {
  Write-Host "Aviso: nao consegui gerar o icone do logo; os atalhos usam o icone padrao." -ForegroundColor Yellow
}
