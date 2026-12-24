param([string]$Folder,[int]$ParentId)
$ErrorActionPreference='Stop'
$limit=[double](docker info --format '{{.MemTotal}}')
if ($limit -le 0) {throw 'Docker unavailable'}
function Convert-PilotBytes($value) {
  if ($value -notmatch '^([\d.]+)([KMGT]?i?B)$') {throw "Invalid docker stats unit $value"}
  $power=@('B','KiB','MiB','GiB','TiB').IndexOf($Matches[2])
  if($power -lt 0){throw 'Unknown memory unit'}
  return [double]::Parse($Matches[1],[cultureinfo]::InvariantCulture)*[math]::Pow(1024,$power)
}
$high=0
$low=0
$since=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
while((Get-Process -Id $ParentId -ErrorAction SilentlyContinue) -and !(Test-Path "$Folder/stop")){
  $watch=[Diagnostics.Stopwatch]::StartNew()
  $time=[datetime]::UtcNow
  $phase=Get-Content "$Folder/phase" -First 1
  $cpu=(Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'").PercentProcessorTime
  $free=[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,3)
  $disk=[math]::Round((Get-PSDrive -Name (Get-Item $Folder).PSDrive.Name).Free/1GB,2)
  $procs=Get-Process -Name node,dotnet,testhost,chrome-headless-shell -ErrorAction SilentlyContinue
  # A container exiting while Docker samples it can produce "-- / --".
  # Resample the whole set instead of counting unknown memory as zero.
  for ($sample=1; $sample -le 3; $sample++) {
    $stats=docker stats --no-stream --format '{{.Name}}|{{.MemUsage}}|{{.CPUPerc}}'
    if($LASTEXITCODE -ne 0){throw 'Docker stats unavailable'}
    if (!($stats -match '\|\s*--')) { break }
    if ($sample -eq 3) { throw 'Docker stats incomplete after 3 samples' }
    Start-Sleep -Milliseconds 250
  }
  if ($env:AUTOMATION_RUN) {
    $until=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $oom=docker events --since $since --until $until --filter event=oom --format '{{json .}}'
    if ($LASTEXITCODE -ne 0) { throw 'Docker events unavailable' }
    if ($oom) { Set-Content "$Folder/halt" 'Docker OOM' }
    $since=$until
  }
  $used=0
  $containers=foreach($line in $stats){
    $name,$mem,$load=$line.Split('|')
    $bytes=Convert-PilotBytes ($mem.Split(' ')[0])
    $used+=$bytes
    @{name=$name;MiB=[math]::Round($bytes/1MB,1);cpu=$load}
  }
  $pct=[math]::Round(100*$used/$limit,2)
  $row=@{utc=$time.ToString('o');phase=$phase;cpu=$cpu;freeGiB=$free;diskGiB=$disk;dockerPct=$pct;containers=@($containers);processes=@($procs|Select-Object Id,Name,PrivateMemorySize64,CPU)}
  $row|ConvertTo-Json -Depth 5 -Compress|Add-Content "$Folder/resources.jsonl"
  $high=if($cpu -gt 85){$high+1}else{0}
  $low=if($free -lt 2.5 -or $pct -gt 85){$low+1}else{0}
  if($free -lt 1.5 -or $pct -gt 95 -or $disk -lt 5){Set-Content "$Folder/halt" 'Resource limit'}
  if($high -ge 12 -or $low -ge 6){Set-Content "$Folder/pause" 'Sustained pressure'}
  Start-Sleep -Milliseconds ([math]::Max(0,5000-$watch.ElapsedMilliseconds))
}
