@echo off
setlocal
title PRO-Shorts-Studio Local Server (http://127.0.0.1:4321)
cd /d "%~dp0"

echo ============================================================
echo   PRO-Shorts-Studio — Local CapCut-Free Studio
echo   URL: http://127.0.0.1:4321
echo ============================================================
echo.

if not exist "node_modules" (
  echo [Setup] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install gagal.
    pause
    exit /b 1
  )
)

if not exist "studio\web\dist\index.html" (
  echo [Build] Building Web UI...
  call npm run build:web
  if errorlevel 1 (
    echo [ERROR] Build Web UI gagal.
    pause
    exit /b 1
  )
)

REM Cek apakah server sudah berjalan di port 4321
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4321/api/config' -UseBasicParsing -TimeoutSec 1; exit 0 } catch { exit 1 }"
if %errorlevel%==0 (
  echo [Info] Server sudah aktif di http://127.0.0.1:4321
  echo [Info] Membuka browser...
  start "" "http://127.0.0.1:4321"
  timeout /t 3 >nul
  exit /b 0
)

echo [Start] Menjalankan server lokal (Tekan Ctrl+C untuk berhenti)...
start "" cmd /c "timeout /t 2 >nul && start "" "http://127.0.0.1:4321""
node studio\server.mjs

echo.
echo [Info] Server dihentikan.
pause

