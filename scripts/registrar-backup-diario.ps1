# Liga o backup diario do banco real, uma vez por dia, sem janela aberta.
#
# Uso (uma vez so):
#   scripts/registrar-backup-diario.ps1
#   scripts/registrar-backup-diario.ps1 -Hora "21:00"
#
# Para conferir depois:  Get-ScheduledTask -TaskName "Baixometro backup diario"
# Para desligar:         Unregister-ScheduledTask -TaskName "Baixometro backup diario" -Confirm:$false

[CmdletBinding()]
param(
  [string]$Hora = '20:00',
  [string]$BackupDir = (Join-Path $env:USERPROFILE 'Baixometro-Backups')
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$scriptBackup = Join-Path $PSScriptRoot 'backup-local.ps1'
$nomeTarefa = 'Baixometro backup diario'

if (-not (Test-Path -LiteralPath $scriptBackup)) {
  Write-Host "ERRO: nao encontrei $scriptBackup" -ForegroundColor Red
  exit 1
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# Os caminhos tem espaco ("C:\Projects Github\..."), entao a tarefa e montada
# com os cmdlets do Windows, que tratam as aspas corretamente. O schtasks /TR
# antigo quebrava o comando no primeiro espaco e recusava criar a tarefa.
try {
  $argumentos = "-NoProfile -ExecutionPolicy Bypass -File `"$scriptBackup`" -BackupDir `"$BackupDir`""
  $acao = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argumentos
  $gatilho = New-ScheduledTaskTrigger -Daily -At $Hora
  $config = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
  Register-ScheduledTask -TaskName $nomeTarefa -Action $acao -Trigger $gatilho -Settings $config `
    -Description 'Backup diario do banco real do Baixometro' -Force | Out-Null
} catch {
  Write-Host "ERRO: o Windows nao aceitou criar a tarefa: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Rode este script em um terminal normal do seu usuario (sem 'Executar como administrador')." -ForegroundColor Yellow
  exit 1
}

Write-Host "Backup diario ligado as $Hora. Arquivos em $BackupDir" -ForegroundColor Green
Write-Host "O backup so roda se o container do banco estiver de pe naquele horario;"
Write-Host "se estiver parado, ele anota a falha em backup.log e nao apaga nada."
Write-Host "Para testar agora, sem esperar o horario: scripts\backup-local.ps1"
