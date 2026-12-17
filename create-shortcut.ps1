$ErrorActionPreference = 'Stop'

$Mobile = Split-Path -Parent $MyInvocation.MyCommand.Path
$desktop = [Environment]::GetFolderPath("Desktop")
$shell = New-Object -ComObject WScript.Shell
$shortcuts = @(
    @{
        Name = "Star Typing Mobile.lnk"
        Target = Join-Path $Mobile "start-mobile-nodocker.cmd"
        Description = "Start Star Typing Mobile without Docker"
    },
    @{
        Name = "Star Typing Mobile — Остановить.lnk"
        Target = Join-Path $Mobile "stop-mobile-nodocker.cmd"
        Description = "Stop Star Typing Mobile services"
    }
)

foreach ($item in $shortcuts) {
    if (-not (Test-Path -LiteralPath $item.Target)) {
        throw "Launcher script not found: $($item.Target)"
    }

    $shortcut = $shell.CreateShortcut((Join-Path $desktop $item.Name))
    $shortcut.TargetPath = $item.Target
    $shortcut.WorkingDirectory = $Mobile
    $shortcut.IconLocation = Join-Path $Mobile "assets\icon.ico"
    $shortcut.Description = $item.Description
    $shortcut.Save()
}

Write-Host "Mobile start and stop shortcuts updated on the Desktop." -ForegroundColor Green
