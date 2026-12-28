@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto offline
node studio/start.mjs --open
if not errorlevel 1 exit /b 0
:offline
start "" "%~dp0index.html"
