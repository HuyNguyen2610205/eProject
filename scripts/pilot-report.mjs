import {readFileSync,writeFileSync,existsSync,globSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
const dir=resolve(process.argv[2])
const read=p=>readFileSync(join(dir,p),'utf8').replace(/^\uFEFF/,'')
const json=p=>JSON.parse(read(p))
const stages=json('stages.json')
const manifest=json('manifest.json')
const inventory=json('inventory.json')
const stats=read('resources.jsonl').trim().split(/\r?\n/).map(x=>JSON.parse(x))
const dotnet=JSON.parse(execFileSync('pwsh',['-NoProfile','-Command',
  '$rows=foreach($p in Get-ChildItem -Path "$env:PILOT_DATA/*/result.trx"){([xml](Get-Content -LiteralPath $p.FullName -Raw)).TestRun.Results.UnitTestResult | ForEach-Object { [pscustomobject]@{name=$_.testName;status=$_.outcome;seconds=([timespan]$_.duration).TotalSeconds} }}; ConvertTo-Json -InputObject @($rows) -Compress'
],{env:{...process.env,PILOT_DATA:dir},encoding:'utf8'}))
const excluded=[]
const results=dotnet.map(x=>({...x,runner:x.name.startsWith('GiveAid.Tests.')?'Tests':'IntegrationTests'}))
for(const f of json('components.json').testResults)for(const a of f.assertionResults){
  if(['pending','skipped'].includes(a.status)&&!manifest.some(t=>t.runner==='vitest'&&t.name===a.title)){
    excluded.push(a.title)
  }else results.push({runner:'vitest',name:a.title,seconds:a.duration/1000,status:a.status})
}
let browser
if(existsSync(join(dir,'browser-folder'))){
 browser=read('browser-folder').trim()
 const report=join(browser,'results-1')
 if(existsSync(join(report,'quality-summary.json'))){
  const summary=JSON.parse(readFileSync(join(report,'quality-summary.json'),'utf8'))
  const times=JSON.parse(execFileSync('pwsh',['-NoProfile','-Command',
   '$xml=[xml](Get-Content -LiteralPath $env:PILOT_XML -Raw); $r=foreach($suite in $xml.testsuites.testsuite){foreach($c in $suite.testcase){@{name=$c.name;seconds=[double]$c.time}}}; ConvertTo-Json -InputObject @($r) -Compress'
  ],{env:{...process.env,PILOT_XML:join(report,'e2e-junit.xml')},encoding:'utf8'}))
  for(const t of summary.tests){
   const name=t.title.split(' > ').slice(3).join(' › ')
   const tm=times.find(x=>x.name===name)
   results.push({runner:'playwright',name,seconds:tm?.seconds,status:t.outcome==='expected'?'passed':t.outcome})
  }
 }
}
const cases=manifest.map(test=>{
 const hits=results.filter(x=>x.runner===test.runner&&x.name===test.name)
 return {...test,status:hits.length===1?hits[0].status.toLowerCase():hits.length?'duplicate':'missing',seconds:hits[0]?.seconds}
})
const group=(items,prop)=>Object.fromEntries(Object.entries(Object.groupBy(items,x=>x[prop])).map(([k,v])=>[k,v.length]))
const round=x=>Math.round(x*100)/100
const metrics=rows=>{
 const values=k=>rows.map(x=>x[k])
 return {samples:rows.length,cpuAvg:round(values('cpu').reduce((a,b)=>a+b,0)/rows.length),cpuPeak:Math.max(...values('cpu')),minFreeGiB:Math.min(...values('freeGiB')),minDiskGiB:Math.min(...values('diskGiB')),dockerPeakPct:Math.max(...values('dockerPct'))}
}
const modules={}
for(const root of ['unit','integration']){
 const path=globSync(root+'/*/coverage.json',{cwd:dir})[0]
 if(!path)continue
 for(const [module,files] of Object.entries(json(path))){
 const metrics=modules[module]??={lines:new Map(),branches:new Map(),methods:new Map()}
 const add=(map,key,hit)=>map.set(key,Boolean(map.get(key)||hit))
 for(const [file,types] of Object.entries(files))for(const [type,methods] of Object.entries(types))for(const [method,m] of Object.entries(methods)){
 const id=[file,type,method].join('|')
 for(const [line,count] of Object.entries(m.Lines))add(metrics.lines,file+'|'+line,count)
 for(const b of m.Branches)add(metrics.branches,id+'|'+[b.Line,b.Offset,b.EndOffset,b.Path,b.Ordinal].join(','),b.Hits)
 if(Object.keys(m.Lines).length)add(metrics.methods,id,Object.values(m.Lines).some(x=>x>0))
 }
 }
}
const coverage={}
for(const [name,sets] of Object.entries(modules)){
 coverage[name]={}
 for(const [key,map] of Object.entries(sets)){
  const hit=[...map.values()].filter(Boolean).length
  coverage[name][key]={hit,total:map.size,pct:map.size?round(100*hit/map.size):null}
 }
}
const unexpected=results.filter(x=>!cases.some(t=>t.runner===x.runner&&t.name===x.name))
const summary={inventory:group(inventory,'runner'),duplicates:inventory.length-new Set(inventory.map(x=>[x.runner,x.file,x.name].join('|'))).size,byRole:group(cases,'role'),byLayer:group(cases,'layer'),outcomes:group(cases,'status'),unexpected,stages,browser,resources:metrics(stats),byPhase:Object.fromEntries(Object.entries(Object.groupBy(stats,x=>x.phase)).map(([k,v])=>[k,metrics(v)])),coverage,cases}
summary.filteredOutsidePilot=excluded
summary.totalCoverage={}
for(const metric of ['lines','branches','methods']){
 const counts=Object.values(coverage).map(x=>x[metric])
 const hit=counts.reduce((a,x)=>a+x.hit,0)
 const total=counts.reduce((a,x)=>a+x.total,0)
 summary.totalCoverage[metric]={hit,total,pct:total?round(100*hit/total):null}
}
writeFileSync(join(dir,'summary.json'),JSON.stringify(summary,null,2))
console.log(JSON.stringify({...summary,cases:cases.filter(x=>x.status!=='passed'||x.seconds==null),byPhase:undefined},null,2))
if(unexpected.length||cases.length!==40||cases.some(x=>x.status!=='passed')||stages.some(x=>x.exit!==0))process.exitCode=1
