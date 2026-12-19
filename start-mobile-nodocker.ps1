# Star Typing Mobile — запуск без Docker: локальный FastAPI (uvicorn) + Expo web.
# Мобильный клиент лежит здесь, общий API — в клоне Wed_Star_Typing_Version.
# Путь к API можно переопределить переменной STW_BACKEND_DIR.
# Остановка: stop-mobile-nodocker.cmd.

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$Mobile      = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend     = if ($env:STW_BACKEND_DIR) { $env:STW_BACKEND_DIR } else { "D:\tmp\stw-vim\backend" }
$DesktopRepo = if ($env:STAMINA_DESKTOP_DIR) { $env:STAMINA_DESKTOP_DIR } else { "D:\Star_Typing" }

$ApiHealth = "http://127.0.0.1:8000/api/health"
$SiteUrl   = "http://localhost:5173/"

# API берёт словари, грамматику и книги из десктопа — только на чтение.
# База остаётся своя: backend\star_typing_web.db.
$env:STAMINA_REPO_ROOT   = $DesktopRepo
$env:DESKTOP_DATA_DIR    = Join-Path $env:APPDATA "Stamina"
$env:VOSK_MODEL_DIR      = Join-Path $DesktopRepo "models"
$env:ENGLISH_DATA_DIR    = Join-Path $DesktopRepo "stamina\english\data"
$env:ALLOW_DEV_SECRET    = "1"
# Мобильный клиент ходит прямо на 8000 — Caddy из docker-compose здесь не нужен.
$env:EXPO_PUBLIC_API_URL = "http://192.168.0.104:8000"

Write-Host "=== Star Typing Mobile (без Docker) ===" -ForegroundColor Cyan

function Test-Url([string]$Url) {
    try {
        $r = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 2
        return $r.StatusCode -eq 200
    } catch {
        return $false
    }
}

function Start-Api {
    if (-not (Test-Path (Join-Path $Backend "app\main.py"))) {
        Write-Host "Не нашёл API: $Backend" -ForegroundColor Red
        Write-Host "Укажи путь к клону Wed_Star_Typing_Version: `$env:STW_BACKEND_DIR = 'D:\путь\backend'" -ForegroundColor Yellow
        exit 1
    }

    $python = Join-Path $Backend ".venv\Scripts\python.exe"
    if (-not (Test-Path $python)) { $python = "python" }

    & $python -c "import fastapi, uvicorn" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "У $python нет fastapi/uvicorn." -ForegroundColor Red
        Write-Host "Поставь зависимости: $python -m pip install -r `"$Backend\requirements.txt`"" -ForegroundColor Yellow
        exit 1
    }

    Write-Host "Запускаю API для устройств в локальной сети на порту 8000..." -ForegroundColor Green
    Start-Process -FilePath $python `
        -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000") `
        -WorkingDirectory $Backend -WindowStyle Normal
}

function Start-Ui {
    if (-not (Test-Path (Join-Path $Mobile "node_modules"))) {
        Write-Host "Нет node_modules — выполняю npm install..." -ForegroundColor Yellow
        & npm.cmd install --prefix $Mobile
    }
    Write-Host "Запускаю Expo web на http://localhost:5173 ..." -ForegroundColor Green
    Start-Process -FilePath "cmd.exe" `
        -ArgumentList @("/c", "npx expo start --port 5173") `
        -WorkingDirectory $Mobile -WindowStyle Normal
}

if (Test-Url $ApiHealth) { Write-Host "API уже запущен — не дублирую." -ForegroundColor DarkGray } else { Start-Api }
if (Test-Url $SiteUrl)   { Write-Host "Сайт уже запущен — не дублирую." -ForegroundColor DarkGray } else { Start-Ui }

# API поднимается за пару секунд, Metro на первом запуске — дольше.
$apiReady = $false
for ($i = 0; $i -lt 60; $i++) {
    if (Test-Url $ApiHealth) { $apiReady = $true; break }
    Start-Sleep -Seconds 1
}

$siteReady = $false
for ($i = 0; $i -lt 120; $i++) {
    if (Test-Url $SiteUrl) { $siteReady = $true; break }
    Start-Sleep -Seconds 1
}

if ($apiReady) { Write-Host "API: $ApiHealth — отвечает." -ForegroundColor Green }
else { Write-Host "API ещё не ответил — смотри открытое окно uvicorn." -ForegroundColor Yellow }

if ($siteReady) {
    Write-Host "Готово: $SiteUrl" -ForegroundColor Green
} else {
    Write-Host "Мобильный сайт ещё собирается — смотри открытое окно Metro (первый запуск бывает долгим)." -ForegroundColor Yellow
}

Start-Process $SiteUrl
