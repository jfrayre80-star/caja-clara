@echo off
chcp 65001 >nul
title Caja Clara - Instalador y Lanzador
echo ========================================================
echo   CAJA CLARA - Instalación de IA (Ollama) y Sistema
echo ========================================================
echo.

powershell -ExecutionPolicy Bypass -File "%~dp0install-ai.ps1"
if errorlevel 1 (
    echo.
    echo Ocurrió un aviso en la instalación, pero puedes abrir el sistema igual.
    pause
)

echo.
echo Iniciando Caja Clara...
call "%~dp0iniciar.bat"
pause
