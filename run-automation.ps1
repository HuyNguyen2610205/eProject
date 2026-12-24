<#
.SYNOPSIS
    Chạy nhanh automation test cho Give-AID / Rooted Together.

.DESCRIPTION
    Không truyền tham số: hiện menu chọn bộ test.
    Truyền -Suite để chạy trực tiếp. Kết quả được ghi vào test-results/automation-*.log.

.PARAMETER Suite
    menu (mặc định), all/current (toàn bộ), goal (1.000 bài đến B15),
    unit, integration, browser, batch, resume, retry, report, deslop.
    Dùng -Suite list để xem thêm các lệnh cũ.

.PARAMETER Batch
    B20 chạy nhóm 50 bài mới. Số 20 chạy lô thực thi thứ 20 trong danh mục.

.PARAMETER PauseAfter
    Tạm dừng sau lô thực thi đã chọn. Mặc định 0 là chạy liên tục.

.PARAMETER BrowserMode
    Maximized (mặc định), Fullscreen, Windowed hoặc Headless. Resume dùng chế độ đã lưu.

.PARAMETER SlowMo
    Độ trễ thao tác Playwright theo mili giây (0–500). Mặc định 300, chạy ẩn luôn dùng 0.

.PARAMETER Runs
    Số lượt chạy cho E2E isolated (1-3).

.EXAMPLE
    .\run-automation.ps1
    .\run-automation.ps1 -Suite all
    .\run-automation.ps1 -Suite deslop -NoOpen
    .\run-automation.ps1 -Suite browser -BrowserMode Fullscreen -SlowMo 500
    .\run-automation.ps1 -Suite batch -Batch B20
    .\run-automation.ps1 -Suite backend-unit
    .\run-automation.ps1 -Suite quick
    .\run-automation.ps1 -Suite isolated -Runs 3
#>
#Requires -Version 7.0
param(
    [ValidateSet('menu', 'list', 'quick', 'backend-unit', 'backend-integration', 'backend', 'frontend', 'e2e-smoke', 'e2e-full', 'isolated', 'all', 'current', 'goal', 'unit', 'integration', 'browser', 'batch', 'resume', 'retry', 'report', 'deslop')]
    [string]$Suite = 'menu',

    [ValidateRange(1, 3)]
    [int]$Runs = 1,
    [string]$Batch,
    [string]$RunId,
    [ValidateRange(0, 1000)]
    [int]$PauseAfter = 0,
    [switch]$NoOpen,
    [ValidateSet('Maximized','Fullscreen','Windowed','Headless')]
    [string]$BrowserMode = 'Maximized',
    [ValidateRange(0, 500)]
    [int]$SlowMo = 300
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
Set-Location -LiteralPath $Root

# Hiển thị tiếng Việt trong cửa sổ console.
try {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [Console]::OutputEncoding = $utf8
    [Console]::InputEncoding = $utf8
    $OutputEncoding = $utf8
}
catch { }

$script:Results = @()
$script:NpmExe = 'npm'
if ($env:OS -eq 'Windows_NT') { $script:NpmExe = 'npm.cmd' }

$LogDir = Join-Path $Root 'test-results'
if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir | Out-Null
}
$LogFile = Join-Path $LogDir ("automation-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))

function Write-Title {
    param([string]$Text)
    Write-Host ''
    Write-Host ('=' * 66) -ForegroundColor DarkCyan
    Write-Host ("  {0}" -f $Text) -ForegroundColor Cyan
    Write-Host ('=' * 66) -ForegroundColor DarkCyan
}

function Assert-Command {
    param([string]$Name, [string]$Hint)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw ("Không tìm thấy '{0}'. {1}" -f $Name, $Hint)
    }
}

function Assert-FrontendDeps {
    if (-not (Test-Path (Join-Path $Root 'frontend/node_modules'))) {
        throw "Chưa cài dependencies frontend. Chạy: npm --prefix frontend install"
    }
}

function Assert-E2ECredentials {
    if ([string]::IsNullOrWhiteSpace($env:E2E_ADMIN_EMAIL) -or [string]::IsNullOrWhiteSpace($env:E2E_ADMIN_PASSWORD)) {
        throw 'Thiếu E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD. Đặt biến môi trường, hoặc chọn suite "isolated" để tự tạo tài khoản và môi trường riêng.'
    }
}

function Test-DockerRunning {
    Assert-Command 'docker' 'Cài Docker Desktop trước khi chạy integration/E2E.'
    & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker chưa chạy. Mở Docker Desktop rồi thử lại.'
    }
}

function Build-Backend {
    Assert-Command 'dotnet' 'Cài .NET 10 SDK: https://dotnet.microsoft.com/download'
    & dotnet build 'backend/eProject.slnx' -c Release --nologo
    if ($LASTEXITCODE -ne 0) { throw 'Build backend thất bại.' }
}

function Show-Tools {
    Write-Host ''
    Write-Host '  Công cụ:' -ForegroundColor DarkGray
    foreach ($item in @(
            @{ Name = 'dotnet'; Args = @('--version') },
            @{ Name = 'node'; Args = @('--version') },
            @{ Name = $script:NpmExe; Args = @('--version') },
            @{ Name = 'docker'; Args = @('--version') },
            @{ Name = 'pwsh'; Args = @('-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()') }
        )) {
        $cmd = Get-Command $item.Name -ErrorAction SilentlyContinue
        if ($cmd) {
            $version = (& $item.Name @($item.Args) 2>$null | Select-Object -First 1)
            Write-Host ("    {0,-10} {1}" -f $item.Name, $version) -ForegroundColor DarkGray
        }
        else {
            Write-Host ("    {0,-10} (chưa cài)" -f $item.Name) -ForegroundColor DarkYellow
        }
    }
}

function Invoke-Step {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    Write-Title $Name
    $global:LASTEXITCODE = 0
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $passed = $true

    try {
        & $Action | Out-Host
        if ($LASTEXITCODE -ne 0) { $passed = $false }
    }
    catch {
        $passed = $false
        Write-Host ("LỖI: {0}" -f $_.Exception.Message) -ForegroundColor Red
    }

    $watch.Stop()
    $status = 'PASS'
    if (-not $passed) { $status = 'FAIL' }
    $color = 'Green'
    if (-not $passed) { $color = 'Red' }

    Write-Host ("[{0}] {1} - {2:N1}s" -f $status, $Name, $watch.Elapsed.TotalSeconds) -ForegroundColor $color

    $script:Results += [pscustomobject]@{
        Step    = $Name
        Status  = $status
        Seconds = [math]::Round($watch.Elapsed.TotalSeconds, 1)
    }
}

function Show-Summary {
    if ($script:Results.Count -eq 0) { return }

    Write-Title 'KẾT QUẢ'
    $script:Results | Format-Table -AutoSize | Out-Host

    $failed = @($script:Results | Where-Object { $_.Status -eq 'FAIL' })
    if ($failed.Count -gt 0) {
        Write-Host ("  {0} bước thất bại. Xem log và thư mục test-results." -f $failed.Count) -ForegroundColor Red
    }
    else {
        Write-Host '  Tất cả bước đã chọn đều đạt.' -ForegroundColor Green
    }
}

function Invoke-Steps {
    param([string]$Name)

    switch ($Name) {
        'backend-unit' {
            Invoke-Step 'Backend unit tests (xUnit)' {
                Build-Backend
                $testArgs = @(
                    'test', 'backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj',
                    '-c', 'Release', '--no-build',
                    '--collect:XPlat Code Coverage',
                    '--logger', 'trx;LogFileName=quick-unit.trx',
                    '--results-directory', 'TestResults/quick-unit'
                )
                & dotnet @testArgs
                if ($LASTEXITCODE -ne 0) { throw 'Backend unit tests thất bại.' }
            }
        }

        'backend-integration' {
            Invoke-Step 'Backend integration tests (Testcontainers)' {
                Test-DockerRunning
                Build-Backend
                $testArgs = @(
                    'test', 'backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj',
                    '-c', 'Release', '--no-build',
                    '--logger', 'trx;LogFileName=quick-integration.trx',
                    '--results-directory', 'TestResults/quick-integration'
                )
                & dotnet @testArgs
                if ($LASTEXITCODE -ne 0) { throw 'Backend integration tests thất bại.' }
            }
        }

        'backend' {
            Invoke-Steps 'backend-unit'
            Invoke-Steps 'backend-integration'
        }

        'frontend' {
            Invoke-Step 'Frontend unit tests (Vitest)' {
                Assert-FrontendDeps
                & $script:NpmExe --prefix frontend test
                if ($LASTEXITCODE -ne 0) { throw 'Frontend unit tests thất bại.' }
            }
        }

        'quick' {
            Invoke-Steps 'backend-unit'
            Invoke-Steps 'frontend'
        }

        'e2e-smoke' {
            Invoke-Step 'E2E smoke (Playwright, 4 role)' {
                Assert-Command $script:NpmExe 'Cài Node.js 24 và npm trước khi chạy E2E.'
                Assert-FrontendDeps
                Assert-E2ECredentials
                & $script:NpmExe --prefix frontend run e2e:smoke
                if ($LASTEXITCODE -ne 0) { throw 'E2E smoke thất bại.' }
            }
        }

        'e2e-full' {
            Invoke-Step 'E2E full (Playwright, strict)' {
                Assert-Command $script:NpmExe 'Cài Node.js 24 và npm trước khi chạy E2E.'
                Assert-FrontendDeps
                Assert-E2ECredentials
                & $script:NpmExe --prefix frontend run e2e:full
                if ($LASTEXITCODE -ne 0) { throw 'E2E full thất bại.' }
            }
        }

        'isolated' {
            Invoke-Step ("E2E isolated (Runs={0})" -f $Runs) {
                $pwshCommand = Get-Command pwsh -ErrorAction SilentlyContinue
                if (-not $pwshCommand) {
                    throw 'Cần PowerShell 7 (pwsh). Cài bằng: winget install --id Microsoft.PowerShell -e, sau đó mở terminal mới.'
                }
                Test-DockerRunning
                & $pwshCommand.Path -NoProfile -File (Join-Path $Root 'scripts/run-isolated-e2e.ps1') -Runs $Runs
                if ($LASTEXITCODE -ne 0) { throw 'E2E isolated thất bại.' }
            }
        }

        default {
            throw ("Suite không hợp lệ: {0}" -f $Name)
        }
    }
}

function Invoke-Suite {
    param([string]$Name)

    $script:Results = @()
    Invoke-Steps -Name $Name
    Show-Summary

    $failed = @($script:Results | Where-Object { $_.Status -eq 'FAIL' })
    return ($failed.Count -eq 0)
}

function Show-AutomationInventory {
    $cache = Join-Path $LogDir 'automation-inventory.json'
    $last = $null
    if (Test-Path -LiteralPath $cache -PathType Leaf) {
        try { $last = Get-Content -LiteralPath $cache -Raw | ConvertFrom-Json } catch { }
    }
    if ($last.total -is [long] -and $last.total -gt 0 -and $last.batches -is [long] -and $last.batches -gt 0) {
        Write-Host ("  Lần dò gần nhất / Last scan   {0} bài/tests · {1} lô/batches" -f $last.total,$last.batches)
    } else {
        Write-Host '  Mốc B20 / B20 baseline   1.250 bài / 1,250 tests · 26 lô/batches'
    }
    Write-Host '  Dò lại khi chạy / Tests are counted at launch' -ForegroundColor DarkGray
}

function Show-Suites {
    Write-Title 'DANH SÁCH BỘ KIỂM THỬ / TEST SUITES'
    Show-AutomationInventory
    Write-Host '  current / all        Toàn bộ danh mục / All available tests'
    Write-Host '  goal                 1.000 bài đến B15 / 1,000 tests through B15'
    Write-Host '  unit                 Đơn vị và thành phần / Unit and component tests'
    Write-Host '  integration          Kiểm thử tích hợp / Integration tests'
    Write-Host '  browser              E2E cô lập cho 4 vai trò / Isolated E2E for all 4 roles'
    Write-Host '  batch                -Batch B20 (nhóm / group) hoặc / or -Batch 20 (lô / batch)'
    Write-Host '  resume / retry       -RunId auto-... (tiếp tục / chạy lại bài trượt)'
    Write-Host '  report               Mở báo cáo gần nhất hoặc chọn -RunId auto-...'
    Write-Host '  deslop               Quét và so sánh cảnh báo / Scan and compare findings'
    Write-Host '  -BrowserMode         Maximized (Enter) / Fullscreen / Windowed / Headless'
    Write-Host '  -SlowMo              0–500 ms (mặc định / default 300 ms)'
    Write-Host '  -NoOpen              Không tự mở báo cáo / Do not open the report'
    Write-Host '  Các lệnh riêng trước đây' -ForegroundColor DarkGray
    Write-Host '  backend-unit         Backend unit tests (xUnit)'
    Write-Host '  backend-integration  Backend integration tests (Testcontainers, cần Docker)'
    Write-Host '  backend              Cả backend unit + integration'
    Write-Host '  frontend             Frontend unit tests (Vitest)'
    Write-Host '  quick                Backend unit + Frontend unit (nhanh nhất)'
    Write-Host '  e2e-smoke            E2E smoke 4 role (cần stack chạy + E2E_ADMIN_*)'
    Write-Host '  e2e-full             E2E full strict (cần stack chạy + E2E_ADMIN_*)'
    Write-Host '  isolated             E2E full trong môi trường cô lập (cần Docker + pwsh 7)'
    Write-Host ''
    Write-Host '  Ví dụ:' -ForegroundColor DarkGray
    Write-Host '    .\run-automation.ps1 -Suite all'
    Write-Host '    .\run-automation.ps1 -Suite batch -Batch B20'
    Write-Host '    .\run-automation.ps1 -Suite quick' -ForegroundColor DarkGray
    Write-Host '    .\run-automation.ps1 -Suite isolated -Runs 3' -ForegroundColor DarkGray
}

function Get-AutomationRuns {
    param([string]$Mode)
    foreach ($dir in (Get-ChildItem -LiteralPath $LogDir -Directory -Filter 'auto-*' | Sort-Object LastWriteTime -Descending)) {
        if ($dir.Name -notmatch '^auto-\d+$') { continue }
        $summaryFile = Join-Path $dir.FullName 'summary.json'
        $hasManifest = Test-Path -LiteralPath (Join-Path $dir.FullName 'manifest.json')
        $summary = $null
        if (Test-Path -LiteralPath $summaryFile) {
            try { $summary = Get-Content -LiteralPath $summaryFile -Raw | ConvertFrom-Json }
            catch { continue }
        }
        if ($Mode -eq 'resume' -and (!$hasManifest -or $summary.state -eq 'complete')) { continue }
        if ($Mode -eq 'retry' -and (!$summary -or $summary.failed -lt 1)) { continue }
        if ($Mode -eq 'report' -and (!$hasManifest -or !(Test-Path -LiteralPath (Join-Path $dir.FullName 'index.html')))) { continue }
        [pscustomobject]@{ Id = $dir.Name; State = $summary.state; Total = $summary.total; Failed = $summary.failed }
    }
}

function Show-AutomationReport {
    param([string]$Id)
    if ($Id -cnotmatch '^auto-\d+$') { throw 'Mã lượt chạy không hợp lệ.' }
    $path = Join-Path $LogDir "$Id/index.html"
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Chưa có báo cáo cho $Id." }
    Write-Host "  Báo cáo HTML / HTML report  $path" -ForegroundColor Cyan
    $coverage = Join-Path $LogDir "$Id/coverage.json"
    if (Test-Path -LiteralPath $coverage -PathType Leaf) {
        Write-Host "  Độ bao phủ lượt này / Run coverage  $coverage"
    }
    $combined = Join-Path $LogDir "$Id/combined/coverage.json"
    if (Test-Path -LiteralPath $combined -PathType Leaf) {
        Write-Host "  Độ bao phủ gộp / Combined coverage  $combined"
    }
    if (!$NoOpen) {
        try { Invoke-Item -LiteralPath $path }
        catch { Write-Warning 'Không mở được trình duyệt. Bạn có thể mở tệp HTML ở đường dẫn trên.' }
    }
}

function Read-AutomationBrowserMode {
    Write-Title 'CHẾ ĐỘ TRÌNH DUYỆT / BROWSER MODE'
    Write-Host '  [1] Phóng to cửa sổ (Enter) | Maximized (Enter)' -ForegroundColor Green
    Write-Host '  [2] Toàn màn hình F11       | Fullscreen'
    Write-Host '  [3] Cửa sổ thường           | Windowed'
    Write-Host '  [4] Chạy ẩn                 | Headless'
    Write-Host '  [0] Quay lại                | Back'
    Write-Host "  Độ trễ khi hiển thị / Visible mode delay   $SlowMo ms"
    while ($true) {
        $answer = Read-Host '  Chọn / Select [0–4]'
        if ($null -eq $answer -or $answer -eq '0') { return }
        if ($answer -eq '') { return 'Maximized' }
        if ($answer -match '^[1-4]$') {
            return @('Maximized','Fullscreen','Windowed','Headless')[[int]$answer - 1]
        }
        Write-Warning 'Chọn từ 0 đến 4. / Enter a number from 0 to 4.'
    }
}

function Test-BrowserSelection {
    param([string]$Mode, [string]$Group, [string]$Id)
    if ($Mode -eq 'retry') {
        $cases = Get-Content -LiteralPath (Join-Path $LogDir "$Id/cases.json") -Raw | ConvertFrom-Json
        return [bool]($cases | Where-Object { $_.runner -eq 'playwright' -and $_.status -eq 'failed' })
    }
    if ($Mode -eq 'batch') {
        if ($Group -match '^[1-9]\d*$') {
            $cache = Join-Path $LogDir 'automation-inventory.json'
            try { $lots = (Get-Content -LiteralPath $cache -Raw | ConvertFrom-Json).browserLots }
            catch { $lots = $null }
            # Older inventory files do not list the browser batches.
            return ($null -eq $lots -or $Group -in $lots)
        }
        return $Group -match '^B1([1-5]|8)$'
    }
    return $Mode -in 'all','current','goal','browser'
}

function Invoke-AutomationRun {
    param([string]$Mode, [string]$Group, [string]$Id)
    if ($Mode -eq 'deslop') {
        Assert-Command node 'Cần Node.js 24 / Node.js 24 required'
        Assert-Command docker 'Cần Docker Desktop / Docker Desktop required'
        $options = if ($NoOpen) { @('--no-open') } else { @() }
        & node scripts/deslop.mjs @options | Out-Host
        return $LASTEXITCODE
    }
    if ($Mode -eq 'report') {
        if (!$Id) { $Id = (Get-AutomationRuns report | Select-Object -First 1).Id }
        if (!$Id) { throw 'Chưa có báo cáo. / No reports yet.' }
        Show-AutomationReport $Id
        return 0
    }
    $options = @()
    switch ($Mode) {
        'all'     { $options = @('--current') }
        'current' { $options = @('--current') }
        'goal'    { Write-Host 'Kiểm tra đủ 400 unit, 400 integration và 200 E2E trước khi chạy.' }
        'batch' {
            $Group = $Group.Trim()
            if ($Group -match '^B(0[2-9]|10)$') { $options = @('--batch=' + $Group.Substring(1)) }
            elseif ($Group -in @('B01','B11','B12','B13','B14','B15','B16','B17','B18','B19','B20')) { $options = @('--scope=' + $Group.ToUpperInvariant()) }
            elseif ($Group -match '^[1-9]\d*$') { $options = @("--scope=lot-$Group") }
            else { throw 'Chọn B01–B20 hoặc số lô từ 1. / Enter B01–B20 or a batch number starting at 1.' }
        }
        { $_ -in 'resume','retry' } {
            if ($Id -cnotmatch '^auto-\d+$') { throw 'Cần mã lượt chạy dạng auto-123456789.' }
            if (!(Get-AutomationRuns $Mode | Where-Object Id -eq $Id)) { throw 'Lượt đã chọn không phù hợp với thao tác này.' }
            $options = @("--$Mode=$Id")
        }
        { $_ -in 'unit','integration','browser' } { $options = @("--scope=$Mode") }
        default { throw 'Chế độ chạy không hợp lệ.' }
    }

    $usesBrowser = Test-BrowserSelection $Mode $Group $Id
    if ($usesBrowser -and $Suite -eq 'menu' -and !$script:ExplicitBrowserMode) {
        $display = Read-AutomationBrowserMode
        if (!$display) { return 0 }
        $env:GIVEAID_BROWSER_MODE = $display.ToLowerInvariant()
    }
    if ($PauseAfter) { $options += "--pause-after=$PauseAfter" }
    Assert-Command node 'Cần Node.js 24.'
    Assert-Command git 'Cần Git để xác thực checkpoint.'
    Assert-Command dotnet 'Cần .NET 10 SDK.'
    Assert-Command $script:NpmExe 'Cần npm.'
    Assert-FrontendDeps
    if ([int](& node -p "process.versions.node.split('.')[0]") -lt 24) { throw 'Cần Node.js 24 trở lên.' }
    if (!(& dotnet --list-sdks | Where-Object { $_ -match '^10\.' })) { throw 'Cần .NET 10 SDK.' }
    Test-DockerRunning
    if ((& docker info --format '{{.OSType}}') -ne 'linux') { throw 'Docker Desktop cần chạy Linux containers.' }
    if ($usesBrowser) {
        & node -e "const pw=require('./frontend/node_modules/playwright');if(!require('fs').existsSync(pw.chromium.executablePath()))process.exit(1)"
        if ($LASTEXITCODE) { throw 'Thiếu Chromium. Chạy npx playwright install chromium trong thư mục frontend.' }
    }

    Write-Title 'GIVEAID · AUTOMATION TEST'
    $runFolder = $null
    & node scripts/automation.mjs @options | ForEach-Object {
        Write-Host $_
        if ($_ -match '[\\/](auto-\d+)$' -and $_ -eq (Join-Path $LogDir $Matches[1])) {
            $runFolder = $_
        }
    }
    $code = $LASTEXITCODE
    if ($runFolder) {
        $summaryFile = Join-Path $runFolder 'summary.json'
        if (Test-Path -LiteralPath $summaryFile) {
            $s = Get-Content -LiteralPath $summaryFile -Raw | ConvertFrom-Json
            if ($s.state -eq 'blocked') {
                Write-Host '  Chưa chạy bài nào.' -ForegroundColor Yellow
            } elseif ($code -eq 2) {
                Write-Warning "Lượt chưa hoàn tất. Xem chi tiết trong $runFolder"
                if ($s.reason) { Write-Host $s.reason -ForegroundColor Yellow }
            } else {
                Write-Host ("  Tổng {0} | Đạt {1} | Trượt {2} | Khác {3} | {4:N1} giây" -f $s.total,$s.passed,$s.failed,$s.other,$s.elapsedSeconds)
                if ($s.failed) { Write-Host "  Danh sách lỗi  $runFolder/bugs.json" -ForegroundColor Yellow }
                Show-AutomationReport (Split-Path -Leaf $runFolder)
            }
        }
    }
    return $code
}

function Show-Menu {
    $modes = @('exit','current','goal','unit','integration','browser','batch','resume','retry','report','deslop')
    while ($true) {
        Write-Title 'GIVEAID · TRUNG TÂM KIỂM THỬ / AUTOMATION TEST CENTER'
        Show-AutomationInventory
        Write-Host ''
        $row = '  [{0}] {1,-30} | {2}'
        Write-Host ($row -f 1,'Chạy tất cả (Enter)','Run all available tests (Enter)') -ForegroundColor Green
        Write-Host ($row -f 2,'Chạy 1.000 bài đến B15','Run 1,000 tests through B15')
        Write-Host ($row -f 3,'Kiểm thử đơn vị và thành phần','Unit and component tests')
        Write-Host ($row -f 4,'Kiểm thử tích hợp','Integration tests')
        Write-Host ($row -f 5,'E2E cô lập cho 4 vai trò','Isolated E2E for all 4 roles')
        Write-Host ($row -f 6,'Chọn lô hoặc nhóm B01–B20','Select batch or group B01–B20')
        Write-Host ($row -f 7,'Tiếp tục từ điểm đã lưu','Resume from checkpoint')
        Write-Host ($row -f 8,'Chạy lại bài trượt','Rerun failed tests')
        Write-Host ($row -f 9,'Mở báo cáo gần nhất','Open latest report')
        Write-Host ($row -f 10,'Deslop · Quét và so sánh','Deslop · Scan and compare') -ForegroundColor Cyan
        Write-Host ($row -f 0,'Thoát','Exit')
        $choice = Read-Host '  Chọn / Select [0–10]'
        if ($null -eq $choice -or $choice -eq '0') { return }
        if ($choice -eq '') { $choice = '1' }
        if ($choice -notmatch '^([1-9]|10)$') { Write-Warning 'Chọn từ 0 đến 10. / Enter a number from 0 to 10.'; continue }
        $mode = $modes[[int]$choice]
        $group = $id = ''
        try {
            if ($mode -eq 'batch') {
                Write-Host '  Tối đa 50 bài mỗi lô / Up to 50 tests per batch'
                Write-Host '  B20 = nhóm mới / latest group (43 Vitest + 7 .NET)'
                Write-Host '  20  = lô thực thi thứ 20 / execution batch 20'
                Write-Host '  Enter để quay lại / Press Enter to go back'
                $group = Read-Host '  Số lô hoặc mã nhóm / Batch number or group code (B01–B20)'
                if (!$group) { continue }
            }
            if ($mode -in 'retry','resume') {
                $runsAvailable = @(Get-AutomationRuns $mode)
                if (!$runsAvailable.Count) { Write-Host 'Không có lượt phù hợp. / No eligible runs.'; continue }
                $states = @{ running='Đang chạy / Running'; paused='Tạm dừng / Paused'; complete='Hoàn tất / Complete' }
                for ($i=0; $i -lt $runsAvailable.Count; $i++) {
                    $r = $runsAvailable[$i]
                    $state = $states[[string]$r.State] ?? 'Chưa rõ / Unknown'
                    Write-Host ("  [{0}] {1} | {2}" -f ($i+1),$r.Id,$state)
                    Write-Host ("      Tổng / Total {0} | Trượt / Failed {1}" -f $r.Total,$r.Failed)
                }
                $index = Read-Host '  Chọn số / Select number (Enter để quay lại / Enter to go back)'
                if (!$index) { continue }
                if ($index -notmatch '^[1-9]\d*$' -or [int]$index -gt $runsAvailable.Count) { throw 'Lựa chọn không hợp lệ. / Invalid selection.' }
                $id = $runsAvailable[[int]$index-1].Id
            }
            $result = Invoke-AutomationRun $mode $group $id
            if ($result -ne 0) { Write-Host "  Mã thoát / Exit code $result · Xem phía trên / See above" -ForegroundColor Yellow }
        } catch { Write-Host $_.Exception.Message -ForegroundColor Red }
    }
}

$exitCode = 0
$script:ExplicitBrowserMode = $PSBoundParameters.ContainsKey('BrowserMode')
$previousMode = $env:GIVEAID_BROWSER_MODE
$previousDelay = $env:GIVEAID_SLOW_MO
try {
    $env:GIVEAID_BROWSER_MODE = $BrowserMode.ToLowerInvariant()
    $env:GIVEAID_SLOW_MO = [string]$SlowMo
    try { Start-Transcript -Path $LogFile -Force | Out-Null } catch { }
    if ($Suite -eq 'list') { Show-Suites }
    elseif ($Suite -eq 'menu') { Show-Menu }
    elseif ($Suite -in 'all','current','goal','batch','unit','integration','browser','retry','resume','report','deslop') {
        $exitCode = Invoke-AutomationRun $Suite $Batch $RunId
    } else {
        Show-Tools
        if (!(Invoke-Suite -Name $Suite)) { $exitCode = 1 }
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    $exitCode = 2
} finally {
    $env:GIVEAID_BROWSER_MODE = $previousMode
    $env:GIVEAID_SLOW_MO = $previousDelay
    try { Stop-Transcript | Out-Null } catch { }
}
if ($Suite -ne 'menu') { Write-Host "  Log  $LogFile" -ForegroundColor DarkGray }
exit $exitCode
