$RootDir = $PSScriptRoot
Set-Location $RootDir

Write-Host "Đang dừng toàn bộ Backend Services và Frontend..." -ForegroundColor Yellow

if (Test-Path "$RootDir\.running-pids.json") {
    $pids = Get-Content "$RootDir\.running-pids.json" -Raw | ConvertFrom-Json
    foreach ($item in $pids) {
        try {
            $proc = Get-Process -Id $item.Pid -ErrorAction SilentlyContinue
            if ($proc) {
                taskkill /PID $item.Pid /T /F *> $null
                Write-Host "  - Đã dừng $($item.Name) (PID: $($item.Pid))" -ForegroundColor DarkGray
            }
        } catch {}
    }
    Remove-Item "$RootDir\.running-pids.json" -Force -ErrorAction SilentlyContinue
}

Write-Host "Đang dừng Docker containers (RabbitMQ / SQL Server nếu có)..." -ForegroundColor Yellow
docker compose -f "$RootDir\docker-compose.yml" --profile db stop | Out-Null

Write-Host "Đã dừng toàn bộ hệ thống sạch sẽ." -ForegroundColor Green
