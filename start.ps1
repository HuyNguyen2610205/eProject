param([switch]$Wait)

$ErrorActionPreference = "Stop"
$RootDir = $PSScriptRoot
Set-Location $RootDir

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "   GIVE-AID / ROOTED TOGETHER - 1-CLICK STARTUP SCRIPT      " -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. Kiểm tra công cụ cần thiết
foreach ($cmd in @("dotnet", "node", "npm", "docker")) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Host "[ERROR] Thiếu công cụ bắt buộc: '$cmd'. Vui lòng cài đặt trước khi chạy." -ForegroundColor Red
        exit 1
    }
}

# Kiểm tra Docker daemon đang chạy
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"
docker info *> $null
$dockerExit = $LASTEXITCODE
$ErrorActionPreference = $prevPref

if ($dockerExit -ne 0) {
    Write-Host "[ERROR] Docker Desktop chưa được bật. Vui lòng mở Docker Desktop rồi chạy lại .\start.ps1" -ForegroundColor Red
    exit 1
}

# 2. Cài đặt node_modules nếu chưa có (máy mới clone)
if (-not (Test-Path "$RootDir\frontend\node_modules")) {
    Write-Host "[1/6] Chưa có frontend/node_modules -> Đang chạy npm install..." -ForegroundColor Yellow
    npm --prefix "$RootDir\frontend" install
    if ($LASTEXITCODE -ne 0) { exit 1 }
} else {
    Write-Host "[1/6] Frontend dependencies đã sẵn sàng." -ForegroundColor Green
}

# 3. Tự động tạo appsettings.Development.json nếu thiếu (vì file này nằm trong .gitignore)
Write-Host "[2/6] Kiểm tra cấu hình môi trường Development..." -ForegroundColor Yellow
$devJwtSecret = "SuperSecretKeyForAuthenticationAndJwtValidation2026!eProjectSecureKey#"
$devInternalSecret = "eProject_Internal_Secret_Key_2026_Secure!"

$devConfigs = @{
    "$RootDir\backend\Gateway\ApiGateway\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
    }
    "$RootDir\backend\Services\Identity\Identity.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        InternalSecret = $devInternalSecret
    }
    "$RootDir\backend\Services\Donation\Donation.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        InternalSecret = $devInternalSecret
    }
    "$RootDir\backend\Services\Content\Content.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        InternalSecret = $devInternalSecret
    }
    "$RootDir\backend\Services\Notification\Notification.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        InternalSecret = $devInternalSecret
    }
}

foreach ($path in $devConfigs.Keys) {
    if (-not (Test-Path $path)) {
        $devConfigs[$path] | ConvertTo-Json -Depth 5 | Set-Content -Path $path -Encoding UTF8
        Write-Host "   + Đã tạo mới: $path" -ForegroundColor DarkGray
    }
}

# 4. Bật RabbitMQ qua Docker Compose
Write-Host "[3/6] Khởi động RabbitMQ Docker container..." -ForegroundColor Yellow
docker compose -f "$RootDir\docker-compose.yml" up -d rabbitmq | Out-Null

$rmqReady = $false
for ($i = 0; $i -lt 30; $i++) {
    $tcp = Test-NetConnection -ComputerName localhost -Port 5672 -WarningAction SilentlyContinue
    if ($tcp.TcpTestSucceeded) { $rmqReady = $true; break }
    Start-Sleep -Seconds 1
}
if (-not $rmqReady) {
    Write-Host "[ERROR] RabbitMQ không phản hồi trên cổng 5672." -ForegroundColor Red
    exit 1
}
Write-Host "   + RabbitMQ đã sẵn sàng trên cổng 5672 (UI: http://localhost:15672)." -ForegroundColor Green

# 5. Kiểm tra SQL Server (Ưu tiên SQL Server local nếu đã có; nếu chưa có thì tự bật SQL Server Docker)
Write-Host "[4/6] Kiểm tra SQL Server & Khởi tạo Database..." -ForegroundColor Yellow
$sqlLocalCheck = Test-NetConnection -ComputerName localhost -Port 1433 -WarningAction SilentlyContinue
$useDockerSql = $false

if ($sqlLocalCheck.TcpTestSucceeded) {
    $dockerSqlRunning = docker ps --filter "name=giveaid-mssql" --format "{{.Names}}"
    if ($dockerSqlRunning -eq "giveaid-mssql") {
        $useDockerSql = $true
        Write-Host "   + Đang dùng SQL Server Docker container (giveaid-mssql)." -ForegroundColor Green
    } else {
        Write-Host "   + Phát hiện SQL Server native trên Windows (port 1433). Bảo toàn nguyên vẹn dữ liệu gốc." -ForegroundColor Green
    }
} else {
    Write-Host "   + Chưa có SQL Server trên port 1433 -> Tự động bật SQL Server Docker (giveaid-mssql)..." -ForegroundColor Yellow
    docker compose -f "$RootDir\docker-compose.yml" --profile db up -d mssql | Out-Null
    $useDockerSql = $true

    for ($i = 0; $i -lt 45; $i++) {
        $health = docker inspect --format "{{.State.Health.Status}}" giveaid-mssql 2>$null
        if ($health -eq "healthy") { break }
        Start-Sleep -Seconds 2
    }
    Write-Host "   + SQL Server Docker đã sẵn sàng." -ForegroundColor Green
}

# Khởi tạo 3 database nếu chưa tồn tại (An toàn 100% nhờ IF DB_ID IS NULL)
$dbScripts = @(
    @{ Name = "IdentityDb"; File = "$RootDir\database\01_IdentityDb_Full.sql" },
    @{ Name = "DonationDb"; File = "$RootDir\database\02_DonationDb_Full.sql" },
    @{ Name = "ContentDb"; File = "$RootDir\database\03_ContentDb_Full.sql" }
)

if ($useDockerSql) {
    foreach ($db in $dbScripts) {
        $exists = docker exec giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "YourStrong@Passw0rd" -C -h -1 -Q "SET NOCOUNT ON; SELECT CASE WHEN DB_ID('$($db.Name)') IS NULL THEN 0 ELSE 1 END"
        if ($exists.Trim() -eq "0") {
            Write-Host "   + Đang khởi tạo database [$($db.Name)] trong Docker..." -ForegroundColor DarkCyan
            Get-Content $db.File -Raw | docker exec -i giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "YourStrong@Passw0rd" -C -I | Out-Null
        }
    }
    $env:ConnectionStrings__DefaultConnection_Identity = "Server=localhost,1433;Database=IdentityDb;User Id=sa;Password=YourStrong@Passw0rd;TrustServerCertificate=True;MultipleActiveResultSets=true"
    $env:ConnectionStrings__DefaultConnection_Donation = "Server=localhost,1433;Database=DonationDb;User Id=sa;Password=YourStrong@Passw0rd;TrustServerCertificate=True;MultipleActiveResultSets=true"
    $env:ConnectionStrings__DefaultConnection_Content = "Server=localhost,1433;Database=ContentDb;User Id=sa;Password=YourStrong@Passw0rd;TrustServerCertificate=True;MultipleActiveResultSets=true"
} elseif (Get-Command sqlcmd -ErrorAction SilentlyContinue) {
    foreach ($db in $dbScripts) {
        $exists = sqlcmd -S localhost -E -h -1 -Q "SET NOCOUNT ON; SELECT CASE WHEN DB_ID('$($db.Name)') IS NULL THEN 0 ELSE 1 END"
        if ($exists -and $exists.Trim() -eq "0") {
            Write-Host "   + Đang khởi tạo database [$($db.Name)] trên SQL Server local..." -ForegroundColor DarkCyan
            sqlcmd -S localhost -E -I -i $db.File | Out-Null
        }
    }
}

# 6. Build giải pháp Backend 1 lần
Write-Host "[5/6] Đang build toàn bộ giải pháp Backend..." -ForegroundColor Yellow
dotnet build "$RootDir\backend\eProject.slnx" --nologo -v q
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Build Backend thất bại!" -ForegroundColor Red
    exit 1
}

# 7. Khởi chạy 5 Backend Services + Frontend
Write-Host "[6/6] Đang khởi chạy 5 Microservices & Frontend..." -ForegroundColor Yellow
$pids = @()
$logsDir = "$RootDir\.logs"
if (-not (Test-Path $logsDir)) { New-Item -ItemType Directory -Path $logsDir | Out-Null }

$services = @(
    @{ Name = "Notification.Api"; Proj = "$RootDir\backend\Services\Notification\Notification.Api\Notification.Api.csproj"; Env = $null },
    @{ Name = "Identity.Api";     Proj = "$RootDir\backend\Services\Identity\Identity.Api\Identity.Api.csproj";         Env = $env:ConnectionStrings__DefaultConnection_Identity },
    @{ Name = "Donation.Api";     Proj = "$RootDir\backend\Services\Donation\Donation.Api\Donation.Api.csproj";         Env = $env:ConnectionStrings__DefaultConnection_Donation },
    @{ Name = "Content.Api";      Proj = "$RootDir\backend\Services\Content\Content.Api\Content.Api.csproj";             Env = $env:ConnectionStrings__DefaultConnection_Content },
    @{ Name = "ApiGateway";       Proj = "$RootDir\backend\Gateway\ApiGateway\ApiGateway.csproj";                        Env = $null }
)

foreach ($svc in $services) {
    $outLog = "$logsDir\$($svc.Name).log"
    $errLog = "$logsDir\$($svc.Name).err.log"
    if ($svc.Env) {
        $env:ConnectionStrings__DefaultConnection = $svc.Env
    } else {
        Remove-Item Env:ConnectionStrings__DefaultConnection -ErrorAction SilentlyContinue
    }
    $proc = Start-Process -FilePath "dotnet" -ArgumentList "run --project `"$($svc.Proj)`" --no-build --launch-profile http" -WorkingDirectory $RootDir -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
    $pids += @{ Name = $svc.Name; Pid = $proc.Id }
    Write-Host "   + Started $($svc.Name) (PID: $($proc.Id))" -ForegroundColor Green
}
Remove-Item Env:ConnectionStrings__DefaultConnection -ErrorAction SilentlyContinue

# Khởi chạy Frontend Vite
$feOutLog = "$logsDir\Frontend.log"
$feErrLog = "$logsDir\Frontend.err.log"
$feProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm --prefix `"$RootDir\frontend`" run dev" -WorkingDirectory $RootDir -WindowStyle Hidden -RedirectStandardOutput $feOutLog -RedirectStandardError $feErrLog -PassThru
$pids += @{ Name = "Frontend"; Pid = $feProc.Id }
Write-Host "   + Started Frontend (PID: $($feProc.Id))" -ForegroundColor Green

$pids | ConvertTo-Json | Set-Content -Path "$RootDir\.running-pids.json" -Encoding UTF8

# Kiểm tra nhanh /health của 5 Backend Services (tối đa 35s cho cold-start đồng thời)
Write-Host "   + Đang chờ các Microservices sẵn sàng (/health)..." -ForegroundColor Yellow
$healthUrls = @(
    @{ Name = "Notification.Api"; Url = "http://localhost:5121/health" },
    @{ Name = "Identity.Api";     Url = "http://localhost:5131/health" },
    @{ Name = "Donation.Api";     Url = "http://localhost:5141/health" },
    @{ Name = "Content.Api";      Url = "http://localhost:5151/health" },
    @{ Name = "ApiGateway";       Url = "http://localhost:5169/health" }
)
$deadline = (Get-Date).AddSeconds(35)
$pending = [System.Collections.ArrayList]::new($healthUrls)
while ($pending.Count -gt 0 -and (Get-Date) -lt $deadline) {
    for ($i = $pending.Count - 1; $i -ge 0; $i--) {
        try {
            $resp = Invoke-WebRequest -Uri $pending[$i].Url -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($resp.StatusCode -eq 200) {
                Write-Host "     [OK] $($pending[$i].Name) -> Healthy" -ForegroundColor Green
                $pending.RemoveAt($i)
            }
        } catch { }
    }
    if ($pending.Count -gt 0) { Start-Sleep -Milliseconds 800 }
}
foreach ($p in $pending) {
    Write-Host "     [WARN] $($p.Name) chưa phản hồi /health kịp thời gian chờ (xem .logs\)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "   HỆ THỐNG ĐÃ SẴN SÀNG!                                    " -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  - Frontend App  : http://localhost:5173"
Write-Host "  - API Gateway   : http://localhost:5169"
Write-Host "  - RabbitMQ UI   : http://localhost:15672 (guest / guest)"
Write-Host "  - Admin mặc định: admin@eproject.com / Admin@123"
Write-Host ""
Write-Host "  Để dừng toàn bộ hệ thống, chạy lệnh: .\stop.ps1" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Green

if ($Wait) {
    while ($true) { Start-Sleep -Seconds 60 }
}
