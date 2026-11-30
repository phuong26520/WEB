@echo off
setlocal
cd /d "%~dp0"
if not exist live-exe-config.json (
  copy /y live-exe-config.example.json live-exe-config.json >nul
  echo Created live-exe-config.json. Fill account and producer_token, then run again.
  exit /b 2
)
node exe-live-bridge.cjs
