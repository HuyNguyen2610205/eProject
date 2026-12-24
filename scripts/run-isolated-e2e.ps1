param(
  [ValidateRange(1,3)][int]$Runs = 1,
  [switch]$Pilot,
  [switch]$Demo,
  [ValidatePattern('^audit-[0-9]{17}$')][string]$UiAudit,
  [ValidatePattern('^[a-zA-Z0-9_.-]+(\|[a-zA-Z0-9_.-]+)*$')][string]$Grep
)
$ErrorActionPreference = 'Stop'
if ($Grep -and ($Pilot -or $UiAudit)) { throw 'Filtered runs require a standalone E2E environment.' }
$root = Split-Path $PSScriptRoot -Parent
if ($Demo) {
  if ($Pilot -or $UiAudit -or $Grep -or $Runs -ne 1) { throw 'Run the demo separately from tests.' }
  if (!(Test-Path "$root/frontend/node_modules/vite/bin/vite.js")) {
    npm --prefix "$root/frontend" ci
    if ($LASTEXITCODE) { throw 'Frontend installation failed' }
  }
  Write-Host 'Preparing disposable demo databases and services...'
}
if ($UiAudit) {
  $auditDir = Join-Path $root "test-results/ui-audit/$UiAudit"
  if ($Pilot -or !(Test-Path "$auditDir/before.json")) { throw 'Use run-ui-audit.ps1' }
}
$run = 'e2e_' + [Guid]::NewGuid().ToString('N').Substring(0,12)
$logs = Join-Path $root "test-results/$run"
$deadlineUtc = [DateTime]::UtcNow.AddMinutes(6)
function Assert-PilotActive {
  if ($UiAudit -and ((Test-Path "$auditDir/halt") -or [DateTime]::UtcNow -gt $deadlineUtc)) { throw 'UI audit limit reached' }
  if ($Pilot -and ((Test-Path "$env:PILOT_DIR/halt") -or [DateTime]::UtcNow -gt $deadlineUtc)) {
    throw 'Pilot stopped or environment deadline reached'
  }
}
if ($Pilot) {
  if (!$env:PILOT_DIR -or !$env:PILOT_PATTERN) { throw 'Use scripts/pilot.mjs' }
  Set-Content "$env:PILOT_DIR/browser-folder" $logs
}
New-Item -ItemType Directory -Force $logs | Out-Null
$containers = @()
$processes = @()
$password = 'Test!' + [Guid]::NewGuid().ToString('N') + 'aA1'
function Docker-Checked([string[]]$Arguments) {
  $output = & docker @Arguments 2>&1
  if ($LASTEXITCODE -ne 0) { throw "Docker command failed: $output" }
  return $output
}
function Sql([string]$Text) {
  $Text | docker exec -i "$run-sql" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $password -C -I -b | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Test SQL failed' }
}
function Wait-Url([string]$Url) {
  $deadline = [DateTime]::UtcNow.AddSeconds(120)
  do {
    Assert-PilotActive
    try { Invoke-WebRequest $Url -TimeoutSec 3 | Out-Null; return } catch { Start-Sleep -Seconds 1 }
  } while ([DateTime]::UtcNow -lt $deadline)
  throw "Service unavailable: $Url. Logs: $logs"
}
try {
  foreach ($port in @(15433,15673,16379,18025,11025,15121,15131,15141,15151,15169,15173)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Test port $port is occupied" }
  }
  foreach ($item in @(
    @{name='sql';args=@('--memory','3g','-p','127.0.0.1:15433:1433','-e','ACCEPT_EULA=Y','-e','MSSQL_MEMORY_LIMIT_MB=2048','-e',"MSSQL_SA_PASSWORD=$password",'mcr.microsoft.com/mssql/server:2022-latest')},
    @{name='rabbit';args=@('-p','127.0.0.1:15673:5672','-e','RABBITMQ_DEFAULT_USER=e2e','-e',"RABBITMQ_DEFAULT_PASS=$password",'rabbitmq:3.13-management-alpine')},
    @{name='redis';args=@('-p','127.0.0.1:16379:6379','redis:7-alpine')},
    @{name='mail';args=@('-p','127.0.0.1:18025:8025','-p','127.0.0.1:11025:1025','-e','MP_ALLOWED_HOSTS=localhost,127.0.0.1','axllent/mailpit:latest')}
  )) {
    $name = "$run-$($item.name)"
    Docker-Checked (@('run','-d','--name',$name) + $item.args) | Out-Null
    $containers += $name
  }
  $ready = $false
  for ($i=0; $i -lt 90; $i++) {
    Assert-PilotActive
    docker exec "$run-sql" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $password -C -Q 'SELECT 1' *> $null
    if ($LASTEXITCODE -eq 0) { $ready=$true; break }; Start-Sleep -Seconds 1
  }
  if (!$ready) { throw 'Test SQL did not start' }
  foreach ($file in @('01_IdentityDb_Full.sql','02_DonationDb_Full.sql','03_ContentDb_Full.sql','04_NotificationDb_Full.sql')) { Sql (Get-Content (Join-Path $root "database/$file") -Raw) }
  foreach ($file in Get-ChildItem (Join-Path $root 'database/migrations/*.sql') | Sort-Object Name) { Sql (Get-Content $file.FullName -Raw) }
  Sql ("EXEC sys.sp_set_session_context @key=N'e2e_disposable', @value=1;`nGO`n" + (Get-Content (Join-Path $root 'database/scripts/seed-isolated-e2e.sql') -Raw))
  if (!$Pilot) {
    dotnet build (Join-Path $root 'backend/eProject.slnx') -c Release --verbosity quiet
    if ($LASTEXITCODE -ne 0) { throw 'Backend build failed' }
    dotnet build-server shutdown | Out-Null
    if (!$Demo) {
      $previousApiUrl = $env:VITE_API_BASE_URL
      $previousMailUrl = $env:VITE_MAILPIT_URL
      try {
        $env:VITE_API_BASE_URL = '/api'
        $env:VITE_MAILPIT_URL = 'http://localhost:18025'
        if ($UiAudit) {
          Push-Location "$root/frontend"
          try { node node_modules/vite/bin/vite.js build --outDir "$auditDir/web" }
          finally { Pop-Location }
        } else { npm --prefix (Join-Path $root 'frontend') run build }
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
      } finally {
        $env:VITE_API_BASE_URL = $previousApiUrl
        $env:VITE_MAILPIT_URL = $previousMailUrl
      }
    }
  }
  Assert-PilotActive
  $base = @{
    ASPNETCORE_ENVIRONMENT='Development'; DOTNET_ENVIRONMENT='Development';
    JwtOptions__Secret=([Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N'));
    InternalSecret=[Guid]::NewGuid().ToString('N');
    OutboxEncryption__CurrentKeyId='e2e'; OutboxEncryption__CurrentKey=[Guid]::NewGuid().ToString('N');
    DonationSecurity__FingerprintKeyId='e2e'; DonationSecurity__FingerprintKey=[Guid]::NewGuid().ToString('N');
    RabbitMq__Host='127.0.0.1'; RabbitMq__Port='15673'; RabbitMq__Username='e2e'; RabbitMq__Password=$password;
    Redis__ConnectionString='127.0.0.1:16379'; Redis__RequireDistributed='true';
    AppOptions__FrontendBaseUrl='http://localhost:15173';
    FRONTEND_BASE_URL='http://localhost:15173';
    ServiceUrls__NotificationService='http://localhost:15121';
    SmtpOptions__Host='127.0.0.1'; SmtpOptions__Port='11025'; SmtpOptions__EnableSsl='false'; SmtpOptions__EnableStartTls='false';
    SmtpOptions__SenderEmail='noreply@example.com'; SmtpOptions__SenderName='E2E';
    RateLimiting__GeneralPermitLimit='2000'; RateLimiting__AuthPermitLimit='1000'; RateLimiting__EmailActionPermitLimit='200';
    # All browser fixtures submit tickets from the same loopback IP.
    RateLimiting__QuerySubmitPermitLimit='100'; RateLimiting__TrackingPermitLimit='200'; Logging__LogLevel__Default='Warning'
  }
  foreach ($svc in @(@{name='Notification';port=15121},@{name='Identity';port=15131},@{name='Donation';port=15141},@{name='Content';port=15151},@{name='ApiGateway';port=15169})) {
    $envs=$base.Clone(); $envs.ASPNETCORE_URLS="http://localhost:$($svc.port)"
    $name=$svc.name
    $folder=if($name -eq 'ApiGateway'){"backend/Gateway/ApiGateway"}else{"backend/Services/$name/$name.Api"}
    $assembly=if($name -eq 'ApiGateway'){'ApiGateway'}else{"$name.Api"}
    $envs.ConnectionStrings__DefaultConnection="Server=127.0.0.1,15433;Database=${name}Db;User Id=sa;Password=$password;TrustServerCertificate=True"
    if($name -eq 'ApiGateway') {
      foreach($entry in @(@('identity',15131),@('donation',15141),@('content',15151),@('notification',15121))) {
        $envs["ReverseProxy__Clusters__$($entry[0])-cluster__Destinations__$($entry[0])-api__Address"]="http://localhost:$($entry[1])"
      }
    }
    # Use a private content root: never load local development secrets or write application uploads.
    $contentRoot = Join-Path $logs $name
    New-Item -ItemType Directory -Force $contentRoot | Out-Null
    Copy-Item -LiteralPath (Join-Path $root "$folder/appsettings.json") -Destination $contentRoot
    $dll = Join-Path $root "$folder/bin/Release/net10.0/$assembly.dll"
    $processes += Start-Process dotnet -ArgumentList "`"$dll`" --contentRoot `"$contentRoot`"" -WorkingDirectory $contentRoot -Environment $envs -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs/$name.log" -RedirectStandardError "$logs/$name.err"
  }
  if ($Demo) {
    foreach($port in @(15121,15131,15141,15151,15169)){ Wait-Url "http://localhost:$port/health" }
    $demoEnv = @{ E2E_GATEWAY_URL='http://localhost:15169'; VITE_API_BASE_URL='/api'; VITE_MAILPIT_URL='http://localhost:18025'; VITE_LOCAL_DEMO='true' }
    foreach ($role in 'User','Philanthropist','Admin') {
      $email = "demo.$($role.ToLowerInvariant())@example.com"
      $secret = 'Demo!' + [Guid]::NewGuid().ToString('N') + 'aA1'
      $body = @{fullName="Demo $role";email=$email;password=$secret;confirmPassword=$secret} | ConvertTo-Json
      Invoke-RestMethod 'http://localhost:15169/api/auth/register' -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 30 | Out-Null
      Sql "USE IdentityDb;
        UPDATE AspNetUsers SET EmailConfirmed=1 WHERE Email='$email';
        INSERT INTO AspNetUserRoles(UserId,RoleId)
        SELECT u.Id,r.Id FROM AspNetUsers u CROSS JOIN AspNetRoles r
        WHERE u.Email='$email' AND r.Name='$role'
        AND NOT EXISTS(SELECT 1 FROM AspNetUserRoles ur WHERE ur.UserId=u.Id AND ur.RoleId=r.Id);"
      $demoEnv["LOCAL_DEMO_$($role.ToUpperInvariant())"] = $secret
    }
    $processes += Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js --host localhost --port 15173 --strictPort' -WorkingDirectory "$root/frontend" -Environment $demoEnv -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs/frontend.log" -RedirectStandardError "$logs/frontend.err"
    Wait-Url 'http://localhost:15173/login'
    Write-Host 'Open http://localhost:15173/login in a private window. Press Ctrl+C to stop and discard the demo.'
    while (!(Test-Path "$logs/stop")) {
      if ($processes.HasExited -contains $true) { throw "Demo service stopped. See $logs" }
      Start-Sleep 1
    }
    return
  }
  $preview='node_modules/vite/bin/vite.js preview --port 15173 --strictPort'
  if ($UiAudit) { $preview += " --outDir ../test-results/ui-audit/$UiAudit/web" }
  $processes += Start-Process node -ArgumentList $preview -WorkingDirectory (Join-Path $root 'frontend') -Environment @{E2E_GATEWAY_URL='http://localhost:15169'} -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs/frontend.log" -RedirectStandardError "$logs/frontend.err"
  foreach($port in @(15121,15131,15141,15151,15169)){ Wait-Url "http://localhost:$port/health" }
  Wait-Url 'http://localhost:15173'
  $accounts=@{}
  foreach($role in @('admin')) {
    $email="$role.$run@example.com"
    $body=@{fullName="E2E $role";email=$email;password=$password;confirmPassword=$password}|ConvertTo-Json
    Invoke-RestMethod 'http://localhost:15169/api/auth/register' -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 30 | Out-Null
    Sql "USE IdentityDb; UPDATE AspNetUsers SET EmailConfirmed=1 WHERE Email='$email';"
    $accounts[$role]=$email
  }
  Sql "USE IdentityDb; INSERT INTO AspNetUserRoles(UserId,RoleId) SELECT u.Id,r.Id FROM AspNetUsers u CROSS JOIN AspNetRoles r WHERE u.Email='$($accounts.admin)' AND r.NormalizedName='ADMIN' AND NOT EXISTS(SELECT 1 FROM AspNetUserRoles ur WHERE ur.UserId=u.Id AND ur.RoleId=r.Id);"
  $testEnv=@{E2E_ADMIN_EMAIL=$accounts.admin;E2E_ADMIN_PASSWORD=$password;E2E_BASE_URL='http://localhost:15173';E2E_MAILPIT_URL='http://localhost:18025';E2E_TEST_RUN_ID=$run;E2E_SEED='true';E2E_CLEANUP_ENABLED='false';ASPNETCORE_ENVIRONMENT='Development'}
  if ($UiAudit) {
    $testEnv.UI_AUDIT=$UiAudit
    $testEnv.E2E_REQUIRE_ADMIN='true'
    Set-Content "$auditDir/phase" 'Chromium'
    Set-Content "$auditDir/session" $run
    $deadlineUtc=[DateTime]::UtcNow.AddMinutes(16)
    $p=Start-Process node -ArgumentList 'node_modules/@playwright/test/cli.js test --config=../tools/ui-audit/playwright.config.cjs' -WorkingDirectory (Join-Path $root 'frontend') -Environment $testEnv -WindowStyle Hidden -PassThru -RedirectStandardOutput "$auditDir/browser.log" -RedirectStandardError "$auditDir/browser.err"
    try { while (!$p.WaitForExit(1000)) { Assert-PilotActive } }
    finally { if (!$p.HasExited) { $p.Kill($true) } }
    if ($p.ExitCode) { throw "Check $auditDir/browser.log" }
    return
  }
  for($iteration=1;$iteration -le $Runs;$iteration++) {
    $testEnv.E2E_TEST_RUN_ID = "${run}_$iteration"
    $arguments = @('scripts/run-e2e.mjs','full')
    if ($Grep) {
      $arguments += @('--grep', $Grep)
      Write-Host "Filtered E2E run $iteration/$Runs; isolated environment $run; filter $Grep"
      Set-Content "$logs/filter.txt" $Grep
    } else { Write-Host "Full E2E run $iteration/$Runs; isolated environment $run" }
    $p=Start-Process node -ArgumentList $arguments -WorkingDirectory (Join-Path $root 'frontend') -Environment $testEnv -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs/e2e-$iteration.log" -RedirectStandardError "$logs/e2e-$iteration.err"
    if ($Pilot) {
      $deadlineUtc = [DateTime]::UtcNow.AddMinutes(20)
      try {
        while (!$p.WaitForExit(1000)) { Assert-PilotActive }
      } finally {
        if (!$p.HasExited) { $p.Kill($true) }
      }
    } else { $p.WaitForExit() }
    Copy-Item -Path (Join-Path $root 'frontend/test-results') -Destination "$logs/results-$iteration" -Recurse
    Copy-Item -Path (Join-Path $root 'frontend/playwright-report') -Destination "$logs/report-$iteration" -Recurse
    Get-Content "$logs/e2e-$iteration.log"
    if($p.ExitCode -ne 0){ Get-Content "$logs/e2e-$iteration.err"; throw "E2E failed; inspect $logs" }
  }
} finally {
  foreach($p in $processes){ if(!$p.HasExited){ Stop-Process -Id $p.Id -ErrorAction SilentlyContinue } }
  foreach($name in $containers){ docker rm -fv $name *> $null }
  $private=Join-Path $logs 'environment.private.json'
  if(Test-Path $private){Remove-Item -LiteralPath $private}
  if ($Pilot -and $env:AUTOMATION_RUN) {
    foreach ($proc in $processes) {
      if (!$proc.WaitForExit(5000)) { throw 'Service cleanup timeout' }
    }
    $left = Docker-Checked @('ps','-a','--filter',"name=$run",'--format','{{.Names}}')
    if ($left) { throw 'Temporary E2E containers still present' }
    Set-Content "$env:PILOT_DIR/cleanup-ok" $run
  }
}
