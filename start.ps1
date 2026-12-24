param([switch]$Wait)

$ErrorActionPreference = "Stop"
$RootDir = $PSScriptRoot
Set-Location $RootDir

function New-RandomSecret {
    param([int]$ByteLength = 32)
    $bytes = New-Object byte[] $ByteLength
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
    } finally {
        $rng.Dispose()
    }
    return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
}

function Start-ProjectProcess {
    param([hashtable]$ProcessOptions, [hashtable]$ChildEnvironment)
    # Windows PowerShell lacks Start-Process -Environment.
    $saved = @{}
    try {
        foreach ($key in $ChildEnvironment.Keys) {
            $saved[$key] = [Environment]::GetEnvironmentVariable($key)
            [Environment]::SetEnvironmentVariable($key, $ChildEnvironment[$key])
        }
        Start-Process @ProcessOptions -WindowStyle Hidden -PassThru
    } finally {
        foreach ($key in $saved.Keys) {
            [Environment]::SetEnvironmentVariable($key, $saved[$key])
        }
    }
}

function Test-LocalPort {
    param([int]$Port)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        if ($iar.AsyncWaitHandle.WaitOne(500, $false)) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Load-DotEnv {
    param([string]$EnvPath)
    $map = @{}
    if (Test-Path $EnvPath) {
        foreach ($line in Get-Content $EnvPath) {
            $trimmed = $line.Trim()
            if ([string]::IsNullOrWhiteSpace($trimmed) -or $trimmed.StartsWith("#")) { continue }
            $parts = $trimmed -split '=', 2
            if ($parts.Length -eq 2) {
                $key = $parts[0].Trim()
                $val = $parts[1].Trim()
                $map[$key] = $val
                [Environment]::SetEnvironmentVariable($key, $val, "Process")
            }
        }
    }
    return $map
}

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

$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"
docker info *> $null
$dockerExit = $LASTEXITCODE
$ErrorActionPreference = $prevPref

if ($dockerExit -ne 0) {
    Write-Host "[ERROR] Docker Desktop chưa được bật. Vui lòng mở Docker Desktop rồi chạy lại .\start.ps1" -ForegroundColor Red
    exit 1
}

# 2. Cài đặt node_modules nếu chưa có
if (-not (Test-Path "$RootDir\frontend\node_modules")) {
    Write-Host "[1/6] Chưa có frontend/node_modules -> Đang chạy npm install..." -ForegroundColor Yellow
    npm --prefix "$RootDir\frontend" install
    if ($LASTEXITCODE -ne 0) { exit 1 }
} else {
    Write-Host "[1/6] Frontend dependencies đã sẵn sàng." -ForegroundColor Green
}

# 3. Nạp hoặc tự khởi tạo .env local từ .env.example (không hardcode secret trong script)
$envFile = "$RootDir\.env"
if (-not (Test-Path $envFile)) {
    Write-Host "[2/6] Chưa có .env -> Đang tạo mới .env local với secret ngẫu nhiên..." -ForegroundColor Yellow
    $generatedJwt = New-RandomSecret -ByteLength 48
    $generatedInternal = New-RandomSecret -ByteLength 32
    $generatedOutboxKey = New-RandomSecret -ByteLength 32
    $generatedDonationFpKey = New-RandomSecret -ByteLength 32
    $generatedRmqPass = New-RandomSecret -ByteLength 20
    $generatedSqlPass = "GiveAid!" + (New-RandomSecret -ByteLength 10)

    @(
        "# Auto-generated local development environment (gitignored)"
        "JWT_SECRET=$generatedJwt"
        "INTERNAL_SECRET=$generatedInternal"
        "OUTBOX_ENCRYPTION_KEY_ID=outbox-v1"
        "OUTBOX_ENCRYPTION_KEY=$generatedOutboxKey"
        "DONATION_FINGERPRINT_KEY_ID=donation-fp-v1"
        "DONATION_FINGERPRINT_KEY=$generatedDonationFpKey"
        "FRONTEND_BASE_URL=http://localhost:5173"
        "RABBITMQ_HOST=localhost"
        "RABBITMQ_PORT=5672"
        "RABBITMQ_VHOST=/"
        "RABBITMQ_USER=giveaid_app"
        "RABBITMQ_PASS=$generatedRmqPass"
        "RABBITMQ_USE_SSL=false"
        "REDIS_CONNECTION_STRING=localhost:6379,abortConnect=false"
        "REDIS_REQUIRED=false"
        "MSSQL_SA_PASSWORD=$generatedSqlPass"
        "SMTP_HOST=localhost"
        "SMTP_PORT=1025"
        "SMTP_USER="
        "SMTP_PASS="
        "SMTP_ENABLE_SSL=false"
        "SMTP_ENABLE_STARTTLS=false"
        "SMTP_SENDER_EMAIL=noreply@giveaid.local"
        "SMTP_SENDER_NAME=Give-AID Platform"
    ) | Set-Content -Path $envFile -Encoding UTF8
} else {
    Write-Host "[2/6] Đang nạp biến môi trường từ .env..." -ForegroundColor Yellow
}

$envMap = Load-DotEnv -EnvPath $envFile

# Bảo toàn cấu hình cũ và lưu hostname RabbitMQ trước khi Compose có thể tạo lại container.
$appendedEnvLines = @()
$rabbitContainerName = docker ps -a --filter "name=^/giveaid-rabbitmq$" --format "{{.Names}}"
if ($LASTEXITCODE -ne 0) { throw "Không thể kiểm tra container RabbitMQ hiện có." }
if ($rabbitContainerName -eq "giveaid-rabbitmq") {
    $currentRabbitHostname = ([string](docker inspect --format "{{.Config.Hostname}}" giveaid-rabbitmq)).Trim()
    if ($LASTEXITCODE -ne 0 -or $currentRabbitHostname -notmatch '^[A-Za-z0-9][A-Za-z0-9-]{0,62}$') {
        throw "Không xác định được hostname RabbitMQ hiện có. Kiểm tra tên node trước khi tạo lại container."
    }
    if ([string]::IsNullOrWhiteSpace($env:GIVEAID_RABBITMQ_HOSTNAME)) {
        $env:GIVEAID_RABBITMQ_HOSTNAME = $currentRabbitHostname
        $appendedEnvLines += "GIVEAID_RABBITMQ_HOSTNAME=$currentRabbitHostname"
    } elseif ($env:GIVEAID_RABBITMQ_HOSTNAME -cne $currentRabbitHostname) {
        throw "GIVEAID_RABBITMQ_HOSTNAME không khớp container hiện có ($currentRabbitHostname). Sửa .env trước khi chạy lại."
    }
}
if ([string]::IsNullOrWhiteSpace($envMap["OUTBOX_ENCRYPTION_KEY_ID"])) {
    $envMap["OUTBOX_ENCRYPTION_KEY_ID"] = "outbox-v1"
    $appendedEnvLines += "OUTBOX_ENCRYPTION_KEY_ID=outbox-v1"
}
if ([string]::IsNullOrWhiteSpace($envMap["OUTBOX_ENCRYPTION_KEY"])) {
    $newOutboxKey = New-RandomSecret -ByteLength 32
    $envMap["OUTBOX_ENCRYPTION_KEY"] = $newOutboxKey
    [Environment]::SetEnvironmentVariable("OUTBOX_ENCRYPTION_KEY", $newOutboxKey, "Process")
    $appendedEnvLines += "OUTBOX_ENCRYPTION_KEY=$newOutboxKey"
}
if ([string]::IsNullOrWhiteSpace($envMap["DONATION_FINGERPRINT_KEY_ID"])) {
    $envMap["DONATION_FINGERPRINT_KEY_ID"] = "donation-fp-v1"
    $appendedEnvLines += "DONATION_FINGERPRINT_KEY_ID=donation-fp-v1"
}
if ([string]::IsNullOrWhiteSpace($envMap["DONATION_FINGERPRINT_KEY"])) {
    $newFpKey = New-RandomSecret -ByteLength 32
    $envMap["DONATION_FINGERPRINT_KEY"] = $newFpKey
    [Environment]::SetEnvironmentVariable("DONATION_FINGERPRINT_KEY", $newFpKey, "Process")
    $appendedEnvLines += "DONATION_FINGERPRINT_KEY=$newFpKey"
}
if ([string]::IsNullOrWhiteSpace($envMap["REDIS_CONNECTION_STRING"])) {
    $envMap["REDIS_CONNECTION_STRING"] = "localhost:6379,abortConnect=false"
    $appendedEnvLines += "REDIS_CONNECTION_STRING=localhost:6379,abortConnect=false"
}
if ($appendedEnvLines.Count -gt 0) {
    Add-Content -Path $envFile -Value ("`r`n" + ($appendedEnvLines -join "`r`n")) -Encoding UTF8
    Write-Host "   + Đã bổ sung cấu hình còn thiếu vào .env hiện có." -ForegroundColor DarkCyan
}

$devJwtSecret = $envMap["JWT_SECRET"]
$devInternalSecret = $envMap["INTERNAL_SECRET"]
$outboxKeyId = if ($envMap["OUTBOX_ENCRYPTION_KEY_ID"]) { $envMap["OUTBOX_ENCRYPTION_KEY_ID"] } else { "outbox-v1" }
$outboxKey = $envMap["OUTBOX_ENCRYPTION_KEY"]
$donationFpKeyId = if ($envMap["DONATION_FINGERPRINT_KEY_ID"]) { $envMap["DONATION_FINGERPRINT_KEY_ID"] } else { "donation-fp-v1" }
$donationFpKey = $envMap["DONATION_FINGERPRINT_KEY"]
$rmqHost = if ($envMap["RABBITMQ_HOST"]) { $envMap["RABBITMQ_HOST"] } else { "localhost" }
$rmqPort = if ($envMap["RABBITMQ_PORT"]) { [int]$envMap["RABBITMQ_PORT"] } else { 5672 }
$rmqVhost = if ($envMap["RABBITMQ_VHOST"]) { $envMap["RABBITMQ_VHOST"] } else { "/" }
$rmqUser = $envMap["RABBITMQ_USER"]
$rmqPass = $envMap["RABBITMQ_PASS"]
$rmqUseSsl = ($envMap["RABBITMQ_USE_SSL"] -eq "true")
$redisConnectionString = if ($envMap["REDIS_CONNECTION_STRING"]) { $envMap["REDIS_CONNECTION_STRING"] } else { "localhost:6379,abortConnect=false" }
$redisRequired = ($envMap["REDIS_REQUIRED"] -eq "true")
$frontendBaseUrl = if ($envMap["FRONTEND_BASE_URL"]) { $envMap["FRONTEND_BASE_URL"] } else { "http://localhost:5173" }
$smtpHost = if ($envMap["SMTP_HOST"]) { $envMap["SMTP_HOST"] } else { "localhost" }
$smtpPort = if ($envMap["SMTP_PORT"]) { [int]$envMap["SMTP_PORT"] } else { 1025 }
$smtpEnableSsl = ($envMap["SMTP_ENABLE_SSL"] -eq "true")
$smtpEnableStartTls = ($envMap["SMTP_ENABLE_STARTTLS"] -eq "true")
$smtpSenderEmail = if ($envMap["SMTP_SENDER_EMAIL"]) { $envMap["SMTP_SENDER_EMAIL"] } else { "noreply@giveaid.local" }
$smtpSenderName = if ($envMap["SMTP_SENDER_NAME"]) { $envMap["SMTP_SENDER_NAME"] } else { "Give-AID Platform" }

if ([string]::IsNullOrWhiteSpace($devJwtSecret) -or [string]::IsNullOrWhiteSpace($devInternalSecret) -or [string]::IsNullOrWhiteSpace($rmqUser) -or [string]::IsNullOrWhiteSpace($rmqPass) -or [string]::IsNullOrWhiteSpace($outboxKey) -or [string]::IsNullOrWhiteSpace($donationFpKey)) {
    Write-Host "[ERROR] .env thiếu JWT_SECRET, INTERNAL_SECRET, OUTBOX_ENCRYPTION_KEY, DONATION_FINGERPRINT_KEY, RABBITMQ_USER hoặc RABBITMQ_PASS." -ForegroundColor Red
    exit 1
}

$rmqConfig = @{ Host = $rmqHost; Port = $rmqPort; VirtualHost = $rmqVhost; Username = $rmqUser; Password = $rmqPass; UseSsl = $rmqUseSsl }
$redisConfig = @{ ConnectionString = $redisConnectionString; RequireDistributed = $redisRequired }
$appConfig = @{ FrontendBaseUrl = $frontendBaseUrl }
$outboxConfig = @{ CurrentKeyId = $outboxKeyId; CurrentKey = $outboxKey }
$donationSecurityConfig = @{ FingerprintKeyId = $donationFpKeyId; FingerprintKey = $donationFpKey }

$devConfigs = @{
    "$RootDir\backend\Gateway\ApiGateway\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        Redis = $redisConfig
        # Nới lỏng rate-limit cho môi trường Development / E2E (không áp dụng Production)
        RateLimiting = @{
            EmailActionPermitLimit = 50
            EmailActionWindowMinutes = 1
            TrackingPermitLimit = 100
            TrackingWindowMinutes = 1
            AuthPermitLimit = 300
            AuthWindowMinutes = 1
        }
    }
    "$RootDir\backend\Services\Identity\Identity.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        InternalSecret = $devInternalSecret
        AppOptions = $appConfig
        OutboxEncryption = $outboxConfig
        RabbitMq = $rmqConfig
    }
    "$RootDir\backend\Services\Donation\Donation.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        InternalSecret = $devInternalSecret
        AppOptions = $appConfig
        DonationSecurity = $donationSecurityConfig
        OutboxEncryption = $outboxConfig
        RabbitMq = $rmqConfig
    }
    "$RootDir\backend\Services\Content\Content.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        JwtOptions = @{ Secret = $devJwtSecret }
        InternalSecret = $devInternalSecret
        OutboxEncryption = $outboxConfig
        RabbitMq = $rmqConfig
    }
    "$RootDir\backend\Services\Notification\Notification.Api\appsettings.Development.json" = @{
        Logging = @{ LogLevel = @{ Default = "Information"; "Microsoft.AspNetCore" = "Warning" } }
        InternalSecret = $devInternalSecret
        AppOptions = $appConfig
        OutboxEncryption = $outboxConfig
        RabbitMq = $rmqConfig
        SmtpOptions = @{
            Host = $smtpHost
            Port = $smtpPort
            Username = $envMap["SMTP_USER"]
            Password = $envMap["SMTP_PASS"]
            SenderEmail = $smtpSenderEmail
            SenderName = $smtpSenderName
            EnableSsl = $smtpEnableSsl
            EnableStartTls = $smtpEnableStartTls
        }
    }
}

foreach ($path in $devConfigs.Keys) {
    $devConfigs[$path] | ConvertTo-Json -Depth 6 | Set-Content -Path $path -Encoding UTF8
}
Write-Host "   + Đã đồng bộ cấu hình appsettings.Development.json (gitignored) từ .env." -ForegroundColor DarkGray

# 4. Bật RabbitMQ, Mailpit & Redis qua Docker Compose
Write-Host "[3/6] Khởi động RabbitMQ, Mailpit & Redis Docker containers..." -ForegroundColor Yellow
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"
docker compose -f "$RootDir\docker-compose.yml" up -d rabbitmq mailpit redis | Out-Null
if ($LASTEXITCODE -ne 0) {
    Start-Sleep -Seconds 2
    docker compose -f "$RootDir\docker-compose.yml" up -d rabbitmq mailpit redis | Out-Null
}
$composeExit = $LASTEXITCODE
$ErrorActionPreference = $prevPref
if ($composeExit -ne 0) {
    Write-Host "[ERROR] Không thể khởi động RabbitMQ / Mailpit / Redis qua Docker Compose." -ForegroundColor Red
    exit 1
}

$rmqReady = $false
for ($i = 0; $i -lt 30; $i++) {
    if (Test-LocalPort -Port $rmqPort) {
        $prevPref = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        docker exec giveaid-rabbitmq rabbitmq-diagnostics -q ping *> $null
        $pingOk = ($LASTEXITCODE -eq 0)
        $ErrorActionPreference = $prevPref
        if ($pingOk) { $rmqReady = $true; break }
    }
    Start-Sleep -Seconds 1
}
if (-not $rmqReady) {
    Write-Host "[ERROR] RabbitMQ không phản hồi trên cổng $rmqPort." -ForegroundColor Red
    exit 1
}

# Đồng bộ user ứng dụng RabbitMQ (trường hợp volume cũ từng tạo guest/guest)
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$rmqUsersOut = docker exec giveaid-rabbitmq rabbitmqctl list_users -q 2>$null
if ($rmqUsersOut -match "(?m)^$([regex]::Escape($rmqUser))\s") {
    docker exec giveaid-rabbitmq rabbitmqctl change_password $rmqUser $rmqPass *> $null
} else {
    docker exec giveaid-rabbitmq rabbitmqctl add_user $rmqUser $rmqPass *> $null
}
docker exec giveaid-rabbitmq rabbitmqctl set_user_tags $rmqUser administrator *> $null
docker exec giveaid-rabbitmq rabbitmqctl set_permissions -p $rmqVhost $rmqUser ".*" ".*" ".*" *> $null
if ($rmqUser -ne "guest" -and ($rmqUsersOut -match "(?m)^guest\s")) {
    docker exec giveaid-rabbitmq rabbitmqctl delete_user guest *> $null
}
$ErrorActionPreference = $prevPref
Write-Host "   + RabbitMQ đã sẵn sàng trên cổng $rmqPort (user: $rmqUser)." -ForegroundColor Green
Write-Host "   + Mailpit SMTP (:1025) & Web UI (http://localhost:8025) đã sẵn sàng." -ForegroundColor Green

$redisReady = $false
for ($i = 0; $i -lt 15; $i++) {
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $pong = docker exec giveaid-redis redis-cli ping 2>$null
    $ErrorActionPreference = $prevPref
    if ($pong -match "PONG") { $redisReady = $true; break }
    Start-Sleep -Seconds 1
}
if ($redisReady) {
    Write-Host "   + Redis (:6379) đã sẵn sàng cho Distributed Rate Limiting." -ForegroundColor Green
} else {
    Write-Host "   [WARN] Redis chưa phản hồi ping; Rate Limiter sẽ fallback In-Memory." -ForegroundColor Yellow
}

# 5. Kiểm tra SQL Server (Ưu tiên SQL Server local nếu đã có; nếu chưa có thì tự bật SQL Server Docker)
Write-Host "[4/6] Kiểm tra SQL Server & Khởi tạo Database..." -ForegroundColor Yellow
$sqlLocalAvailable = Test-LocalPort -Port 1433
$useDockerSql = $false

if ($sqlLocalAvailable) {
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

$dbScripts = @(
    @{ Name = "IdentityDb"; File = "$RootDir\database\01_IdentityDb_Full.sql" },
    @{ Name = "DonationDb"; File = "$RootDir\database\02_DonationDb_Full.sql" },
    @{ Name = "ContentDb"; File = "$RootDir\database\03_ContentDb_Full.sql" },
    @{ Name = "NotificationDb"; File = "$RootDir\database\04_NotificationDb_Full.sql" }
)

$aspNetEnv = if (-not [string]::IsNullOrWhiteSpace($env:ASPNETCORE_ENVIRONMENT)) {
    $env:ASPNETCORE_ENVIRONMENT.Trim()
} elseif (-not [string]::IsNullOrWhiteSpace($envMap["ASPNETCORE_ENVIRONMENT"])) {
    $envMap["ASPNETCORE_ENVIRONMENT"].Trim()
} else {
    "Development"
}
$seedDemoSetting = if (-not [string]::IsNullOrWhiteSpace($env:SEED_DEMO_DATA)) {
    $env:SEED_DEMO_DATA.Trim().ToLowerInvariant()
} elseif (-not [string]::IsNullOrWhiteSpace($envMap["SEED_DEMO_DATA"])) {
    $envMap["SEED_DEMO_DATA"].Trim().ToLowerInvariant()
} else {
    ""
}
$shouldRunDevSeed = ($aspNetEnv -eq "Development" -and $seedDemoSetting -ne "false") -or ($seedDemoSetting -eq "true" -and $aspNetEnv -notin @("Staging", "Production"))
$devSeedFile = "$RootDir\database\seeds\01_IdentityDb_DevelopmentSeed.sql"
$quickLogin = $shouldRunDevSeed -and $aspNetEnv -eq "Development" -and $env:DOTNET_ENVIRONMENT -in @($null, "", "Development")
$demoEnv = @{}
if ($quickLogin) {
    foreach ($role in "USER", "PHILANTHROPIST", "ADMIN") {
        $demoEnv["LOCAL_DEMO_$role"] = "Demo1!$(New-RandomSecret 24)"
    }
}

if ($useDockerSql) {
    $saPass = $envMap["MSSQL_SA_PASSWORD"]
    if ([string]::IsNullOrWhiteSpace($saPass)) {
        Write-Host "[ERROR] MSSQL_SA_PASSWORD chưa được cấu hình trong .env." -ForegroundColor Red
        exit 1
    }
    foreach ($db in $dbScripts) {
        $exists = docker exec giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -h -1 -Q "SET NOCOUNT ON; SELECT CASE WHEN DB_ID('$($db.Name)') IS NULL THEN 0 ELSE 1 END"
        if ($exists.Trim() -eq "0") {
            Write-Host "   + Đang khởi tạo database [$($db.Name)] trong Docker..." -ForegroundColor DarkCyan
            Get-Content $db.File -Raw | docker exec -i giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -I | Out-Null
        }
    }
    if ($shouldRunDevSeed -and (Test-Path $devSeedFile)) {
        Write-Host "   + Áp dụng Development Admin seed ($aspNetEnv)..." -ForegroundColor DarkCyan
        Get-Content $devSeedFile -Raw | docker exec -i giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -I | Out-Null
    }
    if (Test-Path "$RootDir\database\migrations") {
        $ensureHistSql = "USE [ContentDb]; IF OBJECT_ID(N'[dbo].[AppliedSqlMigrations]', N'U') IS NULL CREATE TABLE [dbo].[AppliedSqlMigrations] ([FileName] nvarchar(260) NOT NULL PRIMARY KEY, [AppliedAtUtc] datetime2 NOT NULL DEFAULT SYSUTCDATETIME());"
        docker exec giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -Q $ensureHistSql | Out-Null

        Get-ChildItem "$RootDir\database\migrations\*.sql" | Sort-Object Name | ForEach-Object {
            $migName = $_.Name
            $alreadyApplied = docker exec giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -h -1 -Q "USE [ContentDb]; SET NOCOUNT ON; SELECT COUNT(1) FROM [dbo].[AppliedSqlMigrations] WHERE [FileName] = N'$migName'"
            if ($alreadyApplied.Trim() -eq "0") {
                Get-Content $_.FullName -Raw | docker exec -i giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -I | Out-Null
                if ($LASTEXITCODE -eq 0) {
                    docker exec giveaid-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $saPass -C -Q "USE [ContentDb]; INSERT INTO [dbo].[AppliedSqlMigrations]([FileName]) VALUES (N'$migName');" | Out-Null
                }
            }
        }
    }
    $env:ConnectionStrings__DefaultConnection_Identity = "Server=localhost,1433;Database=IdentityDb;User Id=sa;Password=$saPass;TrustServerCertificate=True;MultipleActiveResultSets=true"
    $env:ConnectionStrings__DefaultConnection_Donation = "Server=localhost,1433;Database=DonationDb;User Id=sa;Password=$saPass;TrustServerCertificate=True;MultipleActiveResultSets=true"
    $env:ConnectionStrings__DefaultConnection_Content = "Server=localhost,1433;Database=ContentDb;User Id=sa;Password=$saPass;TrustServerCertificate=True;MultipleActiveResultSets=true"
    $env:ConnectionStrings__DefaultConnection_Notification = "Server=localhost,1433;Database=NotificationDb;User Id=sa;Password=$saPass;TrustServerCertificate=True;MultipleActiveResultSets=true"
} elseif (Get-Command sqlcmd -ErrorAction SilentlyContinue) {
    foreach ($db in $dbScripts) {
        $exists = sqlcmd -S localhost -E -h -1 -Q "SET NOCOUNT ON; SELECT CASE WHEN DB_ID('$($db.Name)') IS NULL THEN 0 ELSE 1 END"
        if ($exists -and $exists.Trim() -eq "0") {
            Write-Host "   + Đang khởi tạo database [$($db.Name)] trên SQL Server local..." -ForegroundColor DarkCyan
            sqlcmd -S localhost -E -I -i $db.File | Out-Null
        }
    }
    if ($shouldRunDevSeed -and (Test-Path $devSeedFile)) {
        Write-Host "   + Áp dụng Development Admin seed ($aspNetEnv)..." -ForegroundColor DarkCyan
        sqlcmd -S localhost -E -I -i $devSeedFile | Out-Null
    }
    if (Test-Path "$RootDir\database\migrations") {
        $ensureHistSql = "USE [ContentDb]; IF OBJECT_ID(N'[dbo].[AppliedSqlMigrations]', N'U') IS NULL CREATE TABLE [dbo].[AppliedSqlMigrations] ([FileName] nvarchar(260) NOT NULL PRIMARY KEY, [AppliedAtUtc] datetime2 NOT NULL DEFAULT SYSUTCDATETIME());"
        sqlcmd -S localhost -E -Q $ensureHistSql | Out-Null

        Get-ChildItem "$RootDir\database\migrations\*.sql" | Sort-Object Name | ForEach-Object {
            $migName = $_.Name
            $alreadyApplied = sqlcmd -S localhost -E -h -1 -Q "USE [ContentDb]; SET NOCOUNT ON; SELECT COUNT(1) FROM [dbo].[AppliedSqlMigrations] WHERE [FileName] = N'$migName'"
            if ($alreadyApplied -and $alreadyApplied.Trim() -eq "0") {
                sqlcmd -S localhost -E -I -i $_.FullName | Out-Null
                if ($LASTEXITCODE -eq 0) {
                    sqlcmd -S localhost -E -Q "USE [ContentDb]; INSERT INTO [dbo].[AppliedSqlMigrations]([FileName]) VALUES (N'$migName');" | Out-Null
                }
            }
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
    @{ Name = "Notification.Api"; Proj = "$RootDir\backend\Services\Notification\Notification.Api\Notification.Api.csproj"; Env = $env:ConnectionStrings__DefaultConnection_Notification },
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
    $childEnv = if ($svc.Name -eq "Identity.Api") { $demoEnv } else { @{} }
    $proc = Start-ProjectProcess -ChildEnvironment $childEnv -ProcessOptions @{
        FilePath = "dotnet"; ArgumentList = "run --project `"$($svc.Proj)`" --no-build --launch-profile http"
        WorkingDirectory = $RootDir; RedirectStandardOutput = $outLog; RedirectStandardError = $errLog
    }
    $pids += @{ Name = $svc.Name; Pid = $proc.Id }
    Write-Host "   + Started $($svc.Name) (PID: $($proc.Id))" -ForegroundColor Green
}
Remove-Item Env:ConnectionStrings__DefaultConnection -ErrorAction SilentlyContinue

$feOutLog = "$logsDir\Frontend.log"
$feErrLog = "$logsDir\Frontend.err.log"
if ($quickLogin) {
    $demoEnv.VITE_LOCAL_DEMO = "true"
    $demoEnv.VITE_API_BASE_URL = "/api"
    $demoEnv.E2E_GATEWAY_URL = "http://localhost:5169"
    Write-Host "   + Đăng nhập nhanh tại http://localhost:5173/login (chỉ dùng trên máy cá nhân)." -ForegroundColor Green
}
$feProc = Start-ProjectProcess -ChildEnvironment $demoEnv -ProcessOptions @{
    FilePath = "cmd.exe"; ArgumentList = "/c npm --prefix `"$RootDir\frontend`" run dev -- --host localhost --strictPort"
    WorkingDirectory = $RootDir; RedirectStandardOutput = $feOutLog; RedirectStandardError = $feErrLog
}
$pids += @{ Name = "Frontend"; Pid = $feProc.Id }
Write-Host "   + Started Frontend (PID: $($feProc.Id))" -ForegroundColor Green

$pids | ConvertTo-Json | Set-Content -Path "$RootDir\.running-pids.json" -Encoding UTF8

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
Write-Host "  - Mailpit UI    : http://localhost:8025"
Write-Host "  - RabbitMQ UI   : http://localhost:15672 (xem .env)"
Write-Host ""
Write-Host "  Để dừng toàn bộ hệ thống, chạy lệnh: .\stop.ps1" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Green

if ($Wait) {
    while ($true) { Start-Sleep -Seconds 60 }
}
