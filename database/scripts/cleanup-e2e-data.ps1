param(
    [string]$TestRunId = $env:E2E_TEST_RUN_ID,
    [string]$Environment = $(if (-not [string]::IsNullOrWhiteSpace($env:ASPNETCORE_ENVIRONMENT)) { $env:ASPNETCORE_ENVIRONMENT } elseif (-not [string]::IsNullOrWhiteSpace($env:DOTNET_ENVIRONMENT)) { $env:DOTNET_ENVIRONMENT } else { "Development" }),
    [switch]$CleanupEnabled,
    [string]$Server = "",
    [string]$SqlUser = "",
    [string]$SqlPassword = "",
    [string]$MailpitUrl = $(if (-not [string]::IsNullOrWhiteSpace($env:E2E_MAILPIT_URL)) { $env:E2E_MAILPIT_URL } else { "http://127.0.0.1:8025" }),
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")

# Guard 1: Tuyệt đối từ chối ngoài Development / Testing (chặn Production & Staging trước mọi kết nối DB)
$allowedEnvs = @("Development", "Testing")
$envNormalized = if ($null -eq $Environment) { "" } else { $Environment.Trim() }
$matchedEnv = $allowedEnvs | Where-Object { $_ -ieq $envNormalized } | Select-Object -First 1
if (-not $matchedEnv) {
    throw "[F-04 GUARD] Refusing E2E cleanup in environment '$Environment'. Cleanup is permitted ONLY in Development or Testing."
}

# Guard 2: Bắt buộc bật cờ opt-in rõ ràng (-CleanupEnabled hoặc E2E_CLEANUP_ENABLED=true)
$flagEnabled = $CleanupEnabled.IsPresent -or ($env:E2E_CLEANUP_ENABLED -ieq "true")
if (-not $flagEnabled) {
    throw "[F-04 GUARD] Refusing E2E cleanup because neither -CleanupEnabled nor E2E_CLEANUP_ENABLED=true is set."
}

# Guard 3: Bắt buộc TestRunId hợp lệ (chống wildcard / empty / SQL injection)
if ([string]::IsNullOrWhiteSpace($TestRunId) -or $TestRunId -notmatch '^[A-Za-z0-9_-]{6,64}$') {
    throw "[F-04 GUARD] Invalid or missing TestRunId ('$TestRunId'). Expected 6-64 characters matching ^[A-Za-z0-9_-]{6,64}$."
}

function Read-DotEnvValue {
    param([string]$Key)
    $dotEnvPath = Join-Path $RepoRoot ".env"
    if (-not (Test-Path $dotEnvPath)) { return $null }
    foreach ($line in Get-Content -Path $dotEnvPath -Encoding UTF8) {
        $trimmed = $line.Trim()
        if ($trimmed -eq "" -or $trimmed.StartsWith("#")) { continue }
        $idx = $trimmed.IndexOf('=')
        if ($idx -le 0) { continue }
        $k = $trimmed.Substring(0, $idx).Trim()
        if ($k -ieq $Key) {
            return $trimmed.Substring($idx + 1).Trim().Trim('"').Trim("'")
        }
    }
    return $null
}

$useDockerSql = $false
$dockerContainer = ""
$sqlcmdExe = $null
$cmdObj = Get-Command sqlcmd -ErrorAction SilentlyContinue
if ($cmdObj) {
    $sqlcmdExe = $cmdObj.Source
} elseif (Test-Path "/opt/mssql-tools18/bin/sqlcmd") {
    $sqlcmdExe = "/opt/mssql-tools18/bin/sqlcmd"
} elseif (Test-Path "/opt/mssql-tools/bin/sqlcmd") {
    $sqlcmdExe = "/opt/mssql-tools/bin/sqlcmd"
}

if ([string]::IsNullOrWhiteSpace($Server)) {
    $dockerSql = $null
    try {
        $dockerSql = docker ps --filter "name=giveaid-mssql" --filter "status=running" --format "{{.Names}}" 2>$null
    } catch { }

    if ($dockerSql -eq "giveaid-mssql") {
        $useDockerSql = $true
        $dockerContainer = "giveaid-mssql"
        $Server = "localhost"
        if ([string]::IsNullOrWhiteSpace($SqlUser)) { $SqlUser = "sa" }
        if ([string]::IsNullOrWhiteSpace($SqlPassword)) {
            $SqlPassword = if (-not [string]::IsNullOrWhiteSpace($env:MSSQL_SA_PASSWORD)) { $env:MSSQL_SA_PASSWORD } elseif (-not [string]::IsNullOrWhiteSpace($env:SA_PASSWORD)) { $env:SA_PASSWORD } else { $val = Read-DotEnvValue -Key "MSSQL_SA_PASSWORD"; if (-not $val) { $val = Read-DotEnvValue -Key "SA_PASSWORD" }; $val }
        }
    } else {
        $Server = "localhost"
    }
} elseif (-not $sqlcmdExe -and $Server -match ',(\d+)$') {
    $mappedPort = $Matches[1]
    try {
        $cid = docker ps --filter "publish=$mappedPort" --filter "status=running" --format "{{.ID}}" 2>$null | Select-Object -First 1
        if (-not [string]::IsNullOrWhiteSpace($cid)) {
            $useDockerSql = $true
            $dockerContainer = $cid.Trim()
        }
    } catch { }
}

$sqlScript = @"
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @RunId nvarchar(64) = N'$TestRunId';
DECLARE @EmailToken nvarchar(80) = N'.' + @RunId + N'.';
DECLARE @UserDomainSuffix nvarchar(20) = N'@example.com';

DECLARE @DeletedUsers int = 0;
DECLARE @DeletedDonations int = 0;
DECLARE @DeletedCauses int = 0;
DECLARE @DeletedRegistrations int = 0;
DECLARE @DeletedQueries int = 0;
DECLARE @DeletedInvitations int = 0;

BEGIN TRANSACTION;

IF DB_ID(N'IdentityDb') IS NOT NULL AND OBJECT_ID(N'[IdentityDb].[dbo].[AspNetUsers]', N'U') IS NOT NULL
BEGIN
    DELETE FROM [IdentityDb].[dbo].[AspNetUsers]
    WHERE [Email] LIKE N'%' + @UserDomainSuffix
      AND CHARINDEX(@EmailToken, [Email]) > 0
      AND ISNULL([NormalizedEmail], N'') <> N'ADMIN@EPROJECT.COM';
    SET @DeletedUsers = @@ROWCOUNT;
END

IF DB_ID(N'DonationDb') IS NOT NULL AND OBJECT_ID(N'[DonationDb].[dbo].[Donations]', N'U') IS NOT NULL
BEGIN
    DECLARE @TargetCauseIds TABLE ([Id] int PRIMARY KEY);

    IF OBJECT_ID(N'[DonationDb].[dbo].[Causes]', N'U') IS NOT NULL
    BEGIN
        INSERT INTO @TargetCauseIds ([Id])
        SELECT [Id]
        FROM [DonationDb].[dbo].[Causes]
        WHERE CHARINDEX(@RunId, [Name]) > 0
           OR CHARINDEX(@RunId, [Slug]) > 0;
    END

    DELETE FROM [DonationDb].[dbo].[Donations]
    WHERE CHARINDEX(@EmailToken, ISNULL([DonorEmail], N'')) > 0
       OR CHARINDEX(@RunId, ISNULL([Notes], N'')) > 0
       OR [CauseId] IN (SELECT [Id] FROM @TargetCauseIds);
    SET @DeletedDonations = @@ROWCOUNT;

    IF OBJECT_ID(N'[DonationDb].[dbo].[Causes]', N'U') IS NOT NULL
    BEGIN
        DELETE FROM [DonationDb].[dbo].[Causes]
        WHERE [Id] IN (SELECT [Id] FROM @TargetCauseIds);
        SET @DeletedCauses = @@ROWCOUNT;
    END
END

IF DB_ID(N'ContentDb') IS NOT NULL
BEGIN
    IF OBJECT_ID(N'[ContentDb].[dbo].[Queries]', N'U') IS NOT NULL
    BEGIN
        DELETE FROM [ContentDb].[dbo].[Queries]
        WHERE [Email] LIKE N'%' + @UserDomainSuffix
          AND CHARINDEX(@EmailToken, [Email]) > 0
          AND [Subject] = N'E2E Query ' + @RunId;
        SET @DeletedQueries = @@ROWCOUNT;
    END

    IF OBJECT_ID(N'[ContentDb].[dbo].[ProgrammeRegistrations]', N'U') IS NOT NULL
    BEGIN
        DELETE FROM [ContentDb].[dbo].[ProgrammeRegistrations]
        WHERE CHARINDEX(@EmailToken, ISNULL([Email], N'')) > 0
           OR CHARINDEX(@RunId, ISNULL([Motivation], N'')) > 0;
        SET @DeletedRegistrations = @@ROWCOUNT;
    END

    IF OBJECT_ID(N'[ContentDb].[dbo].[EmailInvitations]', N'U') IS NOT NULL
    BEGIN
        DELETE FROM [ContentDb].[dbo].[EmailInvitations]
        WHERE CHARINDEX(@EmailToken, ISNULL([SenderEmail], N'')) > 0
           OR CHARINDEX(@EmailToken, ISNULL([RecipientEmail], N'')) > 0
           OR CHARINDEX(@RunId, ISNULL([Message], N'')) > 0;
        SET @DeletedInvitations = @@ROWCOUNT;
    END
END

$(if ($DryRun) { "ROLLBACK TRANSACTION;" } else { "COMMIT TRANSACTION;" })

PRINT N'IdentityDb.AspNetUsers=' + CAST(@DeletedUsers AS nvarchar(20));
PRINT N'DonationDb.Donations=' + CAST(@DeletedDonations AS nvarchar(20));
PRINT N'DonationDb.Causes=' + CAST(@DeletedCauses AS nvarchar(20));
PRINT N'ContentDb.ProgrammeRegistrations=' + CAST(@DeletedRegistrations AS nvarchar(20));
PRINT N'ContentDb.Queries=' + CAST(@DeletedQueries AS nvarchar(20));
PRINT N'ContentDb.EmailInvitations=' + CAST(@DeletedInvitations AS nvarchar(20));
"@

$tempSql = [System.IO.Path]::GetTempFileName()
try {
    [System.IO.File]::WriteAllText($tempSql, $sqlScript, [System.Text.UTF8Encoding]::new($false))

    if ($useDockerSql) {
        if ([string]::IsNullOrWhiteSpace($SqlPassword)) {
            throw "[F-04] Docker SQL container '$dockerContainer' is running, but SQL password was not provided (MSSQL_SA_PASSWORD, SA_PASSWORD, or -SqlPassword)."
        }
        if ([string]::IsNullOrWhiteSpace($SqlUser)) { $SqlUser = "sa" }
        $shCmd = 'if [ -x /opt/mssql-tools18/bin/sqlcmd ]; then exec /opt/mssql-tools18/bin/sqlcmd -C -I -S localhost -U "$1" -P "$2" -b; else exec /opt/mssql-tools/bin/sqlcmd -C -I -S localhost -U "$1" -P "$2" -b; fi'
        $sqlOut = $sqlScript | docker exec -i $dockerContainer sh -c $shCmd sh $SqlUser $SqlPassword
    } else {
        if (-not $sqlcmdExe) {
            throw "[F-04] 'sqlcmd' was not found in PATH and no matching SQL Server Docker container was detected for server '$Server'."
        }
        $sqlArgs = @("-S", $Server, "-I", "-b", "-i", $tempSql)
        if (-not [string]::IsNullOrWhiteSpace($SqlUser) -and -not [string]::IsNullOrWhiteSpace($SqlPassword)) {
            $sqlcmdHelp = (& $sqlcmdExe -? 2>&1 | Out-String)
            if ($sqlcmdHelp -match '\s-C\b') {
                $sqlArgs += @("-C")
            }
            $sqlArgs += @("-U", $SqlUser, "-P", $SqlPassword)
        } else {
            $sqlArgs += @("-E")
        }
        $sqlOut = & $sqlcmdExe @sqlArgs
    }

    if ($LASTEXITCODE -ne 0) {
        throw "E2E cleanup SQL failed with exit code $LASTEXITCODE.`n$($sqlOut -join "`n")"
    }

    Write-Host "[F-04 Cleanup] Env=$matchedEnv, RunId=$TestRunId, DryRun=$($DryRun.IsPresent)" -ForegroundColor Cyan
    foreach ($line in $sqlOut) {
        if (-not [string]::IsNullOrWhiteSpace($line)) {
            Write-Host "  $line"
        }
    }
} finally {
    Remove-Item -Path $tempSql -Force -ErrorAction SilentlyContinue
}

# Best-effort Mailpit message purge scoped strictly to TestRunId (only in non-DryRun)
if (-not $DryRun -and -not [string]::IsNullOrWhiteSpace($MailpitUrl)) {
    try {
        $listUri = "$($MailpitUrl.TrimEnd('/'))/api/v1/messages?limit=500"
        $resp = Invoke-RestMethod -Uri $listUri -Method Get -TimeoutSec 3 -ErrorAction Stop
        $idsToDelete = @()
        $messages = if ($null -ne $resp -and $null -ne $resp.messages) { $resp.messages } else { @() }
        foreach ($m in $messages) {
            $hit = $false
            if (($m.Subject -and $m.Subject.Contains($TestRunId)) -or ($m.Snippet -and $m.Snippet.Contains($TestRunId))) {
                $hit = $true
            }
            if (-not $hit -and $m.To) {
                foreach ($t in $m.To) {
                    if ($t.Address -and $t.Address.Contains(".$TestRunId.")) {
                        $hit = $true
                        break
                    }
                }
            }
            if ($hit -and $m.ID) {
                $idsToDelete += $m.ID
            }
        }

        if ($idsToDelete.Count -gt 0) {
            $deleteUri = "$($MailpitUrl.TrimEnd('/'))/api/v1/messages"
            $body = @{ IDs = $idsToDelete } | ConvertTo-Json -Compress
            Invoke-RestMethod -Uri $deleteUri -Method Delete -ContentType "application/json" -Body $body -TimeoutSec 3 -ErrorAction Stop | Out-Null
            Write-Host "  Mailpit.Messages=$($idsToDelete.Count)"
        } else {
            Write-Host "  Mailpit.Messages=0"
        }
    } catch {
        Write-Host "  Mailpit cleanup skipped ($($_.Exception.Message))" -ForegroundColor DarkGray
    }
}
