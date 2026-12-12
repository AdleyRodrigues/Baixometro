@echo off
setlocal
rem Para o Baixometro dos dois modos sem apagar dados.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-local.ps1" -Tudo -Pause
endlocal
