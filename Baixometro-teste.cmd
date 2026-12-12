@echo off
setlocal
rem Sobe o Baixometro no MODO TESTE (banco separado, faixa amarela na tela).
rem Use este atalho para testar sem mexer nos dados reais.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-local.ps1" -Mode test -Pause
endlocal
