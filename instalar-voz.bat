@echo off
chcp 65001 >nul
title Caja Clara - Instalar voz en español
echo ========================================================
echo   CAJA CLARA - Instalar voz del sistema
echo ========================================================
echo.
echo 1) Español
echo 2) English
echo 3) Português
echo.
set /p lang=Elige idioma (1/2/3) [1]: 
if "%lang%"=="2" (set L=en) else if "%lang%"=="3" (set L=pt) else set L=es
powershell -ExecutionPolicy Bypass -File "%~dp0install-voice.ps1" -Language %L%
echo.
pause
