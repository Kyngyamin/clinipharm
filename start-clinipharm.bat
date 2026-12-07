@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe sur ce PC.
  echo Installe Node.js LTS puis relance ce fichier.
  pause
  exit /b 1
)
echo Demarrage du serveur Clinipharm...
node server.js
pause
