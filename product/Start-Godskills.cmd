@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo Godskills needs Node.js 24 or newer.
  echo Install Node.js, then open this launcher again.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:4321 when the server is ready.
echo Keep this window open while using Godskills Studio.
node "%~dp0bin\godskills.mjs" studio
if errorlevel 1 pause
