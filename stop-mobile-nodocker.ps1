# Star Typing Mobile — остановка локальных API (uvicorn) и Expo web, освобождение 8000/5173.
# Запуск: stop-mobile-nodocker.cmd. Без остановки, только проверка: -WhatIf.

param([switch]$WhatIf)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$Mobile  = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend = if ($env:STW_BACKEND_DIR) { $env:STW_BACKEND_DIR } else { "D:\tmp\stw-vim\backend" }
$ports   = @(8000, 5173)

Write-Host "=== Star Typing Mobile — остановка ===" -ForegroundColor Cyan

function Stop-PortOwner([int]$Port) {
    $connections = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
    if ($connections.Count -eq 0) {
        Write-Host "Порт ${Port}: свободен." -ForegroundColor DarkGray
        return
    }

    foreach ($connection in $connections) {
        $processId = [int]$connection.OwningProcess
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
        if (-not $process) {
            Write-Host "Порт ${Port}: PID $processId уже нет в системе." -ForegroundColor Yellow
            continue
        }

        $commandLine = [string]$process.CommandLine
        # У дочерних процессов в командной строке нет пути — узнаём свои по
        # имени процесса и признаку uvicorn/Expo, а не по каталогу.
        $looksOurs = ($process.Name -in @("python.exe", "pythonw.exe", "node.exe", "npm.cmd", "cmd.exe")) -and
                     ($commandLine -match "uvicorn|app\.main:app|expo|metro|npx")

        if (-not $looksOurs) {
            Write-Host "Порт ${Port}: PID $processId ($($process.Name)) — не наш процесс, пропускаю." -ForegroundColor Yellow
            Write-Host "  $commandLine" -ForegroundColor DarkGray
            continue
        }

        Write-Host "Порт ${Port}: останавливаю PID $processId ($($process.Name))..." -ForegroundColor Green
        if ($WhatIf) {
            Write-Host "  WHATIF: taskkill /PID $processId /T /F" -ForegroundColor DarkGray
        } else {
            & taskkill.exe /PID $processId /T /F 2>&1 | Out-Null
        }
    }
}

foreach ($port in $ports) {
    Stop-PortOwner -Port $port
}

if ($WhatIf) {
    Write-Host "Проверка закончена: ничего не останавливал." -ForegroundColor Cyan
    exit 0
}

$busy = @()
for ($i = 0; $i -lt 10; $i++) {
    $busy = @($ports | ForEach-Object { Get-NetTCPConnection -LocalPort $_ -State Listen -ErrorAction SilentlyContinue })
    if ($busy.Count -eq 0) { break }
    Start-Sleep -Seconds 1
}

if ($busy.Count -gt 0) {
    Write-Host "Порты всё ещё заняты — проверь окна uvicorn/Metro." -ForegroundColor Red
    $busy | Select-Object LocalPort, OwningProcess | Format-Table -AutoSize
    exit 1
}

Write-Host "Готово: порты 8000 и 5173 свободны." -ForegroundColor Green
