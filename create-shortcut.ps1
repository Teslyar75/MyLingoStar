<#
.SYNOPSIS
    Creates a desktop shortcut for Star Typing Mobile launcher

.DESCRIPTION
    Creates a .lnk shortcut on the Desktop that runs start-all.ps1
    Run this once to create the shortcut, then use the shortcut anytime.
#>

$ErrorActionPreference = 'Stop'

$scriptPath = "D:\tmp\st-language-mobile\start-all.ps1"
$shortcutName = "Star Typing Mobile.lnk"
$desktop = [Environment]::GetFolderPath("Desktop")
$shortcutPath = Join-Path $desktop $shortcutName

if (-not (Test-Path $scriptPath)) {
    Write-Error "Launcher script not found: $scriptPath"
    exit 1
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "powershell.exe"
$shortcut.Arguments = "-ExecutionPolicy Bypass -NoExit -File `"$scriptPath`""
$shortcut.WorkingDirectory = "D:\tmp\st-language-mobile"
$shortcut.IconLocation = "C:\Program Files\Docker\Docker\resources\docker.ico"
$shortcut.Description = "Start Star Typing Mobile full stack (backend + mobile web)"
$shortcut.Save()

Write-Host "Shortcut created: $shortcutPath" -ForegroundColor Green
Write-Host "You can now double-click it on your Desktop to start everything."