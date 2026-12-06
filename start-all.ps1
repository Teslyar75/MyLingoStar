<# 
.SYNOPSIS
    Start Star Typing Mobile full stack (backend + mobile web)

.DESCRIPTION
    Starts Docker backend (PostgreSQL, FastAPI, Caddy), builds Expo web export,
    and serves it on http://localhost:5173

.NOTES
    Run from PowerShell as Administrator for best results
    Or create a desktop shortcut targeting:
    powershell.exe -ExecutionPolicy Bypass -File "D:\tmp\st-language-mobile\start-all.ps1"
#>

$ErrorActionPreference = 'Stop'

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Star Typing Mobile - Full Stack Launcher" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

# Check Docker
Write-Host "[1/4] Checking Docker..." -ForegroundColor Yellow
try {
    docker version --format '{{.Server.Version}}' | Out-Null
    Write-Host "    Docker OK" -ForegroundColor Green
} catch {
    Write-Error "Docker not available. Start Docker Desktop first."
    Read-Host "Press Enter to exit"
    exit 1
}

# Start backend
Write-Host "`n[2/4] Starting Docker backend (PostgreSQL + FastAPI + Caddy)..." -ForegroundColor Yellow
Set-Location "D:\tmp\.wt\st-web-marks"
docker compose up -d
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker compose failed"
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "    Waiting for health checks..." -ForegroundColor Yellow
Start-Sleep -Seconds 8

# Verify backend
try {
    $resp = Invoke-WebRequest -Uri "http://localhost/api/pilots/me" -Headers @{Authorization="Bearer dummy"} -ErrorAction Stop -TimeoutSec 5
} catch {
    Write-Warning "Backend not responding yet (may still be starting)"
}

# Build Expo web
Write-Host "`n[3/4] Building Expo web export..." -ForegroundColor Yellow
Set-Location "D:\tmp\st-language-mobile"
npx expo export --platform web --output-dir dist-web --dev
if ($LASTEXITCODE -ne 0) {
    Write-Error "Expo export failed"
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host "    Build complete" -ForegroundColor Green

# Serve static files
Write-Host "`n[4/4] Starting static web server on http://localhost:5173 ..." -ForegroundColor Yellow
$serveProcess = Start-Process -FilePath "npx" -ArgumentList "serve dist-web -l 5173" -WindowStyle Normal -PassThru

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "  ALL SERVICES STARTED" -ForegroundColor Green
Write-Host "============================================`n" -ForegroundColor Cyan
Write-Host "Backend API:     http://localhost (via Caddy -> FastAPI:8000)"
Write-Host "Mobile Web App:  http://localhost:5173"
Write-Host "Pilot login:     George Orwell / 1984"
Write-Host ""
Write-Host "The web server runs in a separate window."
Write-Host "Close this window to stop the launcher (services keep running)."
Read-Host "Press Enter to exit"