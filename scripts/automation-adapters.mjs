import {readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {method,label} from './automation-plan.mjs'
const read=p=>readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const escape=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')

export async function execute(job,dir,run) {
  const {tests,runner,name}=job
  const file=p=>resolve(dir,p)
  let exit, results, artifact
  if(runner==='vitest') {
    artifact=file('result.json')
    exit=await run(name,process.execPath,['node_modules/vitest/vitest.mjs','run',tests[0].file,
      '--maxWorkers=1','--minWorkers=1','--retry=0','--reporter=json','--outputFile='+artifact,
      '--coverage','--coverage.reporter=json','--coverage.reportOnFailure','--coverage.reportsDirectory='+file('coverage')],
      300,'frontend',{VITE_MAILPIT_URL:''})
    const data=JSON.parse(read(artifact))
    results=data.testResults.flatMap(f=>f.assertionResults.map(t=>({
      name:[...t.ancestorTitles,t.title].join(' > '),status:t.status,seconds:(t.duration??0)/1000
    })))
  } else if(runner==='playwright') {
    const pattern=tests.map(t=>escape(t.short)+'$').join('|')
    exit=await run(name,'pwsh',['-NoProfile','-File','scripts/run-isolated-e2e.ps1','-Pilot'],1740,'.',
      {PILOT_DIR:dir,PILOT_PATTERN:pattern})
    const folder=read(file('browser-folder')).trim()
    artifact=resolve(folder,'results-1','quality-summary.json')
    const data=JSON.parse(read(artifact))
    results=data.tests.map(t=>({name:t.title.split(' > ').slice(3).join(' › '),
      seconds:t.seconds,status:t.outcome==='expected'?'passed':t.outcome==='unexpected'?'failed':t.outcome}))
    if(!existsSync(file('cleanup-ok'))) throw Error('Browser cleanup unverified')
  } else {
    const unit=runner==='Tests'
    artifact=file('result.trx')
    const filter=[...new Set(tests.map(t=>'FullyQualifiedName='+method(t)))].join('|')
    exit=await run(name,'dotnet',['test','backend/Tests/GiveAid.'+runner,'-c','Release','--no-build',
      '--filter',filter,'--results-directory',dir,'--logger','trx;LogFileName=result.trx',
      '--blame-hang-timeout',unit?'10s':'180s','--blame-hang-dump-type','none',
      '--collect:XPlat Code Coverage','--','RunConfiguration.MaxCpuCount=1','xUnit.MaxParallelThreads=1',
      'DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,json'],unit?300:1200)
    const script='$r=foreach($t in ([xml](Get-Content -LiteralPath $env:TRX_PATH -Raw)).TestRun.Results.UnitTestResult){@{name=$t.testName;status=$t.outcome.ToLowerInvariant();seconds=([timespan]$t.duration).TotalSeconds}}; ConvertTo-Json -InputObject @($r) -Compress'
    results=JSON.parse(execFileSync('pwsh',['-NoProfile','-Command',script],
      {env:{...process.env,TRX_PATH:artifact},encoding:'utf8',timeout:15000,windowsHide:true}))
  }
  const matched=tests.map(t=>{
    const hits=results.filter(x=>x.name===t.name)
    if(hits.length!==1) throw Error('Result mismatch '+name+' '+t.id+' ('+hits.length+')')
    return {id:t.id,title:label(t),runner,status:hits[0].status,seconds:hits[0].seconds}
  })
  if(results.length!==matched.length || (exit!==0 && matched.every(t=>t.status==='passed')))
    throw Error('Unexpected runner result '+name)
  return {matched,artifact}
}
