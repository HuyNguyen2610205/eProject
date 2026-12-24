param([ValidateSet('Both','Pilot','Scan','Latest')][string]$Mode='Both')
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
  $base=Join-Path $PSScriptRoot 'test-results/ui-audit'
  if ($Mode -eq 'Latest') {
    $report=Get-ChildItem "$base/audit-*/index.html" | Sort-Object FullName -Descending | Select-Object -First 1
    if (!$report) { throw 'No report' }
    Invoke-Item $report.FullName
    return
  }
  $id='audit-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $dir=Join-Path $base $id
  New-Item -Type Directory $dir | Out-Null
  Write-Host "Báo cáo / Report $dir"
  node tools/ui-audit/guard.cjs $dir before
  if ($LASTEXITCODE) { throw 'Source guard failed' }
  $monitor=$null
  $failed=$false
  try {
    if ($Mode -ne 'Scan') {
      Set-Content "$dir/phase" 'Setup'
      $monitor=Start-Process pwsh -ArgumentList "-NoProfile -File scripts/pilot-monitor.ps1 -Folder ""$dir"" -ParentId $PID" -PassThru -WindowStyle Hidden -RedirectStandardError "$dir/monitor.err"
      try { & ./scripts/run-isolated-e2e.ps1 -UiAudit $id }
      catch { Write-Warning $_; $failed=$true }
    }
    if ($Mode -ne 'Pilot' -and !(Test-Path "$dir/halt")) {
      Set-Content "$dir/phase" 'Scan'
      node tools/ui-audit/scan.cjs $dir
      if ($LASTEXITCODE) { $failed=$true }
    }
  } finally {
    Set-Content "$dir/stop" 'done'
    if ($monitor -and (!$monitor.WaitForExit(15000) -or $monitor.ExitCode)) { $failed=$true }
    node tools/ui-audit/guard.cjs $dir after
    if ($LASTEXITCODE) { $failed=$true }
    node tools/ui-audit/report.cjs $dir $Mode
    if ($LASTEXITCODE -or $failed) { throw "Audit incomplete. See $dir" }
  }
} finally { Pop-Location }
