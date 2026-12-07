@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Caja Clara
set "CAJA_OPEN=1"

if exist "runtime\node.exe" (
  "runtime\node.exe" server.mjs
  goto :end
)

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  No encontramos Node.js en esta computadora.
  echo.
  echo  Opcion 1: instala Node.js desde https://nodejs.org
  echo  Opcion 2: copia la carpeta runtime\node.exe junto a este archivo.
  echo.
  pause
  exit /b 1
)

node server.mjs

:end
if errorlevel 1 (
  echo.
  echo  La aplicacion se detuvo con un error.
  pause
)
