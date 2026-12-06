@echo off
chcp 65001 >nul
title Star Typing Mobile - Full Stack Launcher

echo ============================================
echo  Star Typing Mobile - Full Stack Startup
echo ============================================
echo.

echo [1/4] Starting Docker backend (PostgreSQL + FastAPI + Caddy)...
cd /d "D:\tmp\.wt\st-web-marks"
docker compose up -d
if errorlevel 1 (
    echo ERROR: Docker compose failed. Is Docker Desktop running?
    pause
    exit /b 1
)

echo.
echo [2/4] Waiting for backend health check...
timeout /t 5 /nobreak >nul

echo.
echo [3/4] Building Expo web export...
cd /d "D:\tmp\st-language-mobile"
npx expo export --platform web --output-dir dist-web --dev
if errorlevel 1 (
    echo ERROR: Expo export failed.
    pause
    exit /b 1
)

echo.
echo [4/4] Starting static web server on http://localhost:5173 ...
start "Star Typing Mobile" cmd /k "npx serve dist-web -l 5173"

echo.
echo ============================================
echo  ALL SERVICES STARTED
echo ============================================
echo.
echo Backend API:     http://localhost (via Caddy -> FastAPI:8000)
echo Mobile Web App:  http://localhost:5173
echo Pilot login:     George Orwell / 1984
echo.
echo Press any key to close this window (services keep running).
pause