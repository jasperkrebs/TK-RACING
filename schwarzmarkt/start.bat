@echo off
chcp 65001 >nul
title Schwarzmarkt
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node server.js --open
pause
exit /b
:nonode
echo Node.js fehlt noch. Die Download-Seite wird geoeffnet.
echo Bitte die LTS-Version installieren und start.bat danach noch einmal starten.
start "" https://nodejs.org/de/download
pause
