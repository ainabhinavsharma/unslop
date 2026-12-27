@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Please install Node.js 22 or newer from https://nodejs.org/ and reopen START-HERE.cmd.
 pause
 exit /b 1
)
node tutorial/start.mjs --open
if errorlevel 1 pause
