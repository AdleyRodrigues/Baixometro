@echo off
setlocal
rem Sobe o Baixometro no modo real (banco de verdade) com um duplo clique.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-local.ps1" -Pause
endlocal
