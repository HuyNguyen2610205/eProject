param(
    [string]$Server = "localhost",
    [string]$BackupDir = "$PSScriptRoot\backups",
    [switch]$TrialRestore
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$databases = @("IdentityDb", "DonationDb", "ContentDb", "NotificationDb")

$sqlDataDir = (sqlcmd -S $Server -E -h -1 -Q "SET NOCOUNT ON; SELECT CAST(SERVERPROPERTY('InstanceDefaultDataPath') AS nvarchar(4000))").Trim()
$sqlLogDir = (sqlcmd -S $Server -E -h -1 -Q "SET NOCOUNT ON; SELECT CAST(SERVERPROPERTY('InstanceDefaultLogPath') AS nvarchar(4000))").Trim()

foreach ($db in $databases) {
    $bakFile = Join-Path $BackupDir "${db}_${stamp}.bak"
    Write-Host "=== Backing up [$db] -> $bakFile ===" -ForegroundColor Cyan
    sqlcmd -S $Server -E -Q "BACKUP DATABASE [$db] TO DISK = N'$bakFile' WITH INIT, FORMAT, STATS = 25;"
    if ($LASTEXITCODE -ne 0) { throw "BACKUP DATABASE failed for $db" }

    Write-Host "=== Verifying [$db] ===" -ForegroundColor Yellow
    sqlcmd -S $Server -E -Q "RESTORE VERIFYONLY FROM DISK = N'$bakFile';"
    if ($LASTEXITCODE -ne 0) { throw "RESTORE VERIFYONLY failed for $db" }

    $hash = (Get-FileHash -Path $bakFile -Algorithm SHA256).Hash
    Write-Host "SHA256 ($db): $hash" -ForegroundColor Green

    if ($TrialRestore) {
        $verifyDb = "${db}_Verify_${stamp}"
        $dataFile = Join-Path $sqlDataDir "${verifyDb}.mdf"
        $logFile = Join-Path $sqlLogDir "${verifyDb}_log.ldf"

        $fileList = sqlcmd -S $Server -E -h -1 -s "|" -W -Q "SET NOCOUNT ON; RESTORE FILELISTONLY FROM DISK = N'$bakFile';"
        $logicalData = $db
        $logicalLog = "${db}_log"
        foreach ($line in $fileList) {
            if ($line -match '\|D\|') { $logicalData = ($line -split '\|')[0].Trim() }
            if ($line -match '\|L\|') { $logicalLog = ($line -split '\|')[0].Trim() }
        }

        Write-Host "=== Trial Restoring [$db] -> [$verifyDb] ($logicalData / $logicalLog) ===" -ForegroundColor Magenta
        sqlcmd -S $Server -E -Q "RESTORE DATABASE [$verifyDb] FROM DISK = N'$bakFile' WITH MOVE N'$logicalData' TO N'$dataFile', MOVE N'$logicalLog' TO N'$logFile', REPLACE;"
        if ($LASTEXITCODE -ne 0) { throw "Trial RESTORE failed for $db" }

        $tableCount = (sqlcmd -S $Server -E -h -1 -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM [$verifyDb].INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'").Trim()
        Write-Host "Trial Restore OK [$verifyDb]: $tableCount base tables" -ForegroundColor Green

        sqlcmd -S $Server -E -Q "ALTER DATABASE [$verifyDb] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$verifyDb];" | Out-Null
    }
}

Write-Host "All 4 databases backed up & verified successfully." -ForegroundColor Green
