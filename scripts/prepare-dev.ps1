$ErrorActionPreference = 'Stop'
$taskProjectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskTargetRoot = Join-Path $taskProjectRoot 'src-tauri\target\'

try {
    $taskProcesses = @(Get-CimInstance Win32_Process)
    $taskRunningApp = $taskProcesses | Where-Object {
        $_.Name -eq 'ai-helper.exe' -and $_.ExecutablePath -and
        $_.ExecutablePath.StartsWith($taskTargetRoot, [StringComparison]::OrdinalIgnoreCase)
    }
    if ($taskRunningApp) {
        Write-Host '[INFO] AI Helper is already running. Switch to the existing window.'
        exit 2
    }

    $taskConfig = Get-Content -LiteralPath (Join-Path $taskProjectRoot 'src-tauri\tauri.conf.json') -Raw | ConvertFrom-Json
    $taskPort = ([Uri]$taskConfig.build.devUrl).Port
    $taskListeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq $taskPort })
    $taskExpectedVite = [IO.Path]::GetFullPath((Join-Path $taskProjectRoot 'node_modules\vite\bin\vite.js'))
    foreach ($taskOwnerId in @($taskListeners.OwningProcess | Select-Object -Unique)) {
        $taskOwner = $taskProcesses | Where-Object { $_.ProcessId -eq $taskOwnerId } | Select-Object -First 1
        $taskIsOwnVite = $false
        if ($taskOwner.Name -eq 'node.exe' -and $taskOwner.CommandLine -match '"([^"\r\n]*vite[\\/]bin[\\/]vite\.js)"') {
            $taskVitePath = [IO.Path]::GetFullPath($Matches[1])
            $taskIsOwnVite = $taskVitePath.Equals($taskExpectedVite, [StringComparison]::OrdinalIgnoreCase)
        }
        if (-not $taskIsOwnVite) {
            Write-Host "[ERROR] Port $taskPort is used by another program (PID $taskOwnerId)."
            Write-Host 'Close that program or free the port, then launch AI Helper again.'
            exit 1
        }
        Write-Host "[INFO] Stopping the leftover AI Helper preview (PID $taskOwnerId)."
        Stop-Process -Id $taskOwnerId -ErrorAction Stop
    }
    if ($taskListeners.Count) {
        Start-Sleep -Milliseconds 500
        if (Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq $taskPort }) {
            Write-Host "[ERROR] Port $taskPort is still occupied. Please retry after the preview stops."
            exit 1
        }
    }
    exit 0
} catch {
    Write-Host "[ERROR] Could not prepare AI Helper startup: $($_.Exception.Message)"
    exit 1
}
