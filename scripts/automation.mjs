import {spawn,execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,appendFileSync,mkdirSync,statSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {catalog,dotnetCatalog,vitestCatalog} from './pilot-cases.mjs'
import {afterGoal,plan,planBatch03,integrationBatches,planIntegrationBatch,selectRuns,digest,policy,label} from './automation-plan.mjs'
import {execute} from './automation-adapters.mjs'
import {mergeCoverage} from './automation-coverage.mjs'
import {read,json,save,lines,publish,restore} from './automation-report.mjs'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const {values:args}=parseArgs({options:{current:{type:'boolean'},trial:{type:'boolean'},batch:{type:'string'},scope:{type:'string'},retry:{type:'string'},resume:{type:'string'},'pause-after':{type:'string'}}})
if(['current','trial','batch','scope','retry','resume'].filter(k=>args[k]!==undefined).length>1)
  throw Error('Select one run mode')
if(args.scope!==undefined&&!/^(unit|integration|browser|B01|B11|B12|B13|B14|B15|B16|B17|B18|B19|B20|lot-[1-9]\d*)$/.test(args.scope))throw Error('Invalid scope')
if(args.retry!==undefined&&!/^auto-\d+$/.test(args.retry))throw Error('Invalid retry ID')
if(args.current && (args.trial || args.batch!==undefined || args.resume))throw Error('Use --current alone')
if(args.batch!==undefined && (!['02','03',...integrationBatches].includes(args.batch)||args.trial||args.resume))throw Error('Use --batch=02, --batch=03, --batch=04, --batch=05, --batch=06, --batch=07, --batch=08, --batch=09 or --batch=10 alone')
const id=args.resume??'auto-'+Date.now()
if(!/^auto-\d+$/.test(id)) throw Error('Invalid run ID')
const root=resolve('test-results',id)
const base=p=>resolve(root,p)
const manifest=base('manifest.json')
// The Windows launcher opts into visible Chromium. Direct Node/CI runs stay headless.
const mode=process.env.GIVEAID_BROWSER_MODE || 'headless'
const browserSettings=args.resume ? json(manifest).browserSettings : {
  mode, slowMo:mode==='headless'?0:Number(process.env.GIVEAID_SLOW_MO ?? 300)
}
if(!['maximized','fullscreen','windowed','headless'].includes(browserSettings?.mode) ||
   !Number.isInteger(browserSettings.slowMo) || browserSettings.slowMo<0 || browserSettings.slowMo>500)
  throw Error('Invalid browser settings or incompatible checkpoint')
const trial=args.resume?json(manifest).trial:Boolean(args.trial)
const batch02=args.resume?Boolean(json(manifest).batch02):args.batch==='02'
const batch03=args.resume?Boolean(json(manifest).batch03):args.batch==='03'
const integrationBatch=args.resume?json(manifest).integrationBatch:integrationBatches.find(n=>args.batch===n)
const dotnetSuites=integrationBatch?['IntegrationTests']:batch02?['Tests']:['Tests','IntegrationTests']
const dotnetOnly=batch02||integrationBatch
const selection=args.resume?json(manifest).selection??{}:{scope:args.scope,retry:args.retry}
if(args.retry){
  selection.failed=json(resolve('test-results',args.retry,'cases.json')).filter(t=>t.status==='failed').map(t=>t.id)
  if(!selection.failed.length)throw Error('Lượt này không có bài trượt.')
}
const current=args.resume?Boolean(json(manifest).current):Boolean(args.current||args.scope||args.retry)
const attempt='attempt-'+Date.now()
const dir=base(attempt)
const file=p=>resolve(dir,p)
const lock=resolve('test-results/automation.lock')
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){if(e.code==='ESRCH')return false;throw e}}
mkdirSync('test-results',{recursive:true})
if(existsSync(lock)){
  const prior=json(lock)
  if([prior.pid,...prior.children].some(alive)) throw Error('Workspace busy, check '+lock)
  unlinkSync(lock)
}
writeFileSync(lock,JSON.stringify({pid:process.pid,children:[]}),{flag:'wx'})
const children=new Set()
const syncLock=()=>save(lock,{pid:process.pid,id,children:[...children].map(p=>p.pid)})
const env={...process.env,CI:'',VITE_API_BASE_URL:'/api',VITE_MAILPIT_URL:'',AUTOMATION_RUN:id,
  GIVEAID_BROWSER_MODE:browserSettings.mode,GIVEAID_SLOW_MO:String(browserSettings.slowMo),
  DOTNET_CLI_TELEMETRY_OPTOUT:'1'}
for(const k of Object.keys(env))if(/^(E2E_|GIVEAID_IT_|ConnectionStrings__|ServiceUrls__|ReverseProxy__|PILOT_|TESTCONTAINERS_)/i.test(k))delete env[k]
const log=event=>appendFileSync(base('journal.jsonl'),JSON.stringify({attempt,utc:new Date(),...event})+'\n',{flush:true})
const records=[]
const meta={id,trial,batch02,batch03,integrationBatch,current,selection,total:current?0:(dotnetOnly||batch03)?50:trial?320:1000,start:args.resume?json(manifest).start:Date.now(),attempt,state:'preflight',workers:dotnetOnly?1:2,batch:0}
const report=()=>publish(root,meta,records)
let monitor,stop='',deadline=Infinity,pressure=false,pausedAt=0,phaseStart=Date.now(),monitorTime=0,samples=[],lastDisplay=0
const stats=file('resources.jsonl')
const ended=p=>p.exitCode!==null||p.signalCode!==null
const phase=name=>{save(file('phase'),name);console.log(name)}
process.on('SIGINT',()=>{stop='Interrupted'})
process.on('SIGTERM',()=>{stop='Terminated'})
function fingerprint(){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:15000})
  const files=git('ls-files','--cached','--others','--exclude-standard','-z','--','backend','database','frontend/src',
    'frontend/e2e','frontend/scripts','frontend/package*.json','frontend/*config.ts','scripts').split('\0').filter(Boolean).sort()
  return digest([process.version,git('rev-parse','HEAD'),...files.map(p=>p+':'+(existsSync(p)?digest(readFileSync(p)):'deleted'))].join('\n'))
}
function guard(){
  if(stop) throw Error(stop)
  if(Date.now()>deadline) throw Error('Batch timeout')
  if(ended(monitor)||existsSync(file('halt'))) throw Error('Monitor stopped or unsafe')
  const time=statSync(stats,{throwIfNoEntry:false})?.mtimeMs
  if(!time || Date.now()-time>30000) throw Error('Telemetry unavailable')
  if(time!==monitorTime){
    monitorTime=time
    samples=lines(stats)
    const action=policy(samples,meta.workers)
    if(Date.now()-lastDisplay>=15000 && samples.length){
      lastDisplay=Date.now()
      const s=samples.at(-1)
      console.log('CPU '+s.cpu+'% | RAM trống '+s.freeGiB+' GiB | Docker '+s.dockerPct+'% | Đĩa trống '+s.diskGiB+' GiB | '+meta.workers+' worker')
    }
    if(action==='stop') throw Error('Unsafe resources')
    if(action==='pause'&&!pressure){
      pressure=true
      console.log('Tạm dừng cấp việc do tải cao')
      pausedAt=Date.now()
      meta.workers=Math.max(1,meta.workers-1)
      phaseStart=Date.now()
      log({action,workers:meta.workers,sample:samples.at(-1).utc})
    }
    if(pressure && ['increase','recovered'].includes(action) && Date.now()-pausedAt>=60000){
      pressure=false
      console.log('Tải đã giảm, tiếp tục kiểm thử')
      log({action:'recovered',workers:meta.workers})
    }
  }
  if(pressure && Date.now()-pausedAt>300000) throw Error('Sustained pressure')
}
async function ready(){
  guard()
  while(pressure){await wait(1000);guard()}
}
function kill(p){
  if(p.pid&&!ended(p))execFileSync('pwsh',['-NoProfile','-Command','[Diagnostics.Process]::GetProcessById('+p.pid+').Kill($true)'],
    {timeout:15000,windowsHide:true})
}
async function run(name,exe,argv,seconds,cwd='.',extra={}) {
  await ready()
  const start=Date.now()
  const child=spawn(exe,argv,{cwd,env:{...env,...extra},windowsHide:true})
  if(!child.pid){child.on('error',()=>{});throw Error('Cannot start '+exe)}
  children.add(child)
  syncLock()
  log({action:'start',name,pid:child.pid})
  const closed=new Promise(done=>child.once('close',done))
  for(const s of [child.stdout,child.stderr])s.on('data',chunk=>appendFileSync(file(name+'.log'),chunk))
  try{
    while(!ended(child)){
      await wait(400)
      guard()
      if(Date.now()-start>seconds*1000)throw Error(name+' timeout')
    }
    await closed
    if(child.signalCode)throw Error(name+' killed')
    log({action:'exit',name,code:child.exitCode,seconds:(Date.now()-start)/1000})
    return child.exitCode
  }catch(e){
    stop=String(e)
    save(file('halt'),stop)
    if(extra.PILOT_DIR){
      save(resolve(extra.PILOT_DIR,'halt'),stop)
      await Promise.race([closed,wait(180000,undefined,{ref:false})])
    }
    kill(child)
    throw e
  }finally{
    if(ended(child))children.delete(child)
    syncLock()
  }
}
async function requireStep(name,...params){
  phase(name)
  if(await run(name,...params))throw Error('Check '+name+'.log')
}
async function main(){
  mkdirSync(dir,{recursive:true})
  console.log(root)
  phase('preflight')
  monitor=spawn('pwsh',['-NoProfile','-File','scripts/pilot-monitor.ps1',dir,String(process.pid)],{env,windowsHide:true,stdio:'inherit'})
  for(let i=0;i<60&&!existsSync(stats)&&!ended(monitor);i++)await wait(500)
  await ready()
  const build=fingerprint()
  if(args.resume&&json(manifest).build!==build)throw Error('Workspace changed, cannot resume')
  if(!batch03){
    await requireStep('build','dotnet',['build','backend/eProject.slnx','-c','Release','-m:2','--verbosity','quiet'],600)
    for(const suite of dotnetSuites)
      await requireStep(suite,'dotnet',['test','backend/Tests/GiveAid.'+suite,'-c','Release','--no-build','--list-tests'],120)
  }
  if(!dotnetOnly){
    await requireStep('vitest',process.execPath,['node_modules/vitest/vitest.mjs','list',...(batch03?['src/__tests__/batch03/']:[]),'--json','--maxWorkers=2','--minWorkers=1'],120,'frontend')
    if(!batch03)await requireStep('playwright',process.execPath,['node_modules/@playwright/test/cli.js','test','--list','--reporter=list'],120,'frontend')
  }
  const readLog=p=>read(file(p))
  const inventory=batch03?vitestCatalog(readLog):dotnetOnly?dotnetCatalog(readLog,dotnetSuites):catalog(readLog,false)
  if(!dotnetOnly&&!batch03&&!trial){
    console.log('Đã dò '+inventory.length+' bài trong dự án.')
    if(!current)console.log('Chạy mốc 1.000 bài đến B15, loại B16–B20.')
    if(!current&&inventory.filter(t=>!afterGoal(t)).length!==1000){
      meta.state='blocked'
      meta.reason='Chế độ 1.000 cần đúng 1.000 bài. Đã dò '+inventory.length+' bài. Chọn mục 1 để chạy danh mục hiện có.'
      console.log(meta.reason)
      return
    }
  }
  const planned=integrationBatch?planIntegrationBatch(inventory,integrationBatch):batch03?planBatch03(inventory):plan(inventory,trial,batch02,current)
  if(current)save(resolve('test-results/automation-inventory.json'),{total:inventory.length,batches:planned.length,
    browserLots:planned.filter(b=>b.stage==='browser').map(b=>b.number)})
  const batches=selectRuns(planned,selection)
  meta.total=batches.flatMap(b=>b.jobs.flatMap(j=>j.tests)).length
  if(selection.failed)console.log('Chạy lại '+selection.failed.length+' bài trượt và '+(meta.total-selection.failed.length)+' bài cùng nhóm.')
  const spec=batches.map(b=>({...b,jobs:b.jobs.map(j=>({...j,tests:j.tests.map(t=>({id:t.id,title:label(t),file:t.file}))}))}))
  if(batches.some(b=>b.stage==='browser')){
    meta.browserSettings=browserSettings
    console.log('Chromium · '+browserSettings.mode+' · Slow Motion '+browserSettings.slowMo+' ms')
  }
  const config={build,trial,batch02,batch03,integrationBatch,current,selection,browserSettings,start:meta.start,batches:spec}
  if(args.resume){
    if(JSON.stringify(config)!==JSON.stringify(json(manifest)))throw Error('Inventory changed')
  }else save(manifest,config)
  meta.batches=batches.length
  const events=lines(base('journal.jsonl'))
  for(const batch of batches)for(const job of batch.jobs){
    const row=restore(root,batch,job,build,events)
    if(row)records.push(row)
  }
  const abandoned=events.filter(x=>x.action==='lease'&&!records.some(r=>r.name===x.name))
  if(abandoned.some(x=>/IntegrationTests|playwright/.test(x.name)))
    throw Error('Verify interrupted writes and cleanup before starting a clean run')
  meta.reused=records.flatMap(r=>r.matched).length
  meta.state='running'
  report()
  let stage=''
  for(const batch of batches){
    const queue=batch.jobs.filter(j=>!records.some(r=>r.name===j.name))
    if(!queue.length)continue
    if(fingerprint()!==build)throw Error('Workspace changed during run')
    await ready()
    if(stage!==batch.stage){
      phaseStart=Date.now()
      stage=batch.stage
      if(stage!=='unit')meta.workers=1
      if(stage==='browser')await requireStep('frontendBuild','pwsh',['-NoProfile','-Command','npm --prefix frontend run build'],
        600,'.',{VITE_MAILPIT_URL:'http://localhost:18025'})
    }
    meta.batch=batch.number
    phase('batch-'+batch.number+'-'+stage)
    const started=Date.now()
    const spent=lines(base('journal.jsonl')).filter(x=>x.action==='duration'&&x.batch===batch.number).reduce((a,x)=>a+x.ms,0)
    deadline=started+({unit:300000,integration:1200000,browser:1740000}[stage])-spent
    log({action:'batch',batch:batch.number,workers:meta.workers})
    const active=new Map()
    async function worker(slot){
      while(queue.length&&!stop){
        await ready()
        if(active.size>=meta.workers) return
        // Coverlet instruments the same DLL in-place. Only one testhost may use it.
        const index=queue.findIndex(j=>j.runner!=='Tests'||![...active.values()].includes('Tests'))
        if(index<0)return
        const [job]=queue.splice(index,1)
        active.set(slot,job.runner)
        const folder=file(job.name)
        mkdirSync(folder)
        const begin=Date.now()
        log({action:'lease',slot,name:job.name,ids:job.tests.map(t=>t.id)})
        try{
          const result=await execute(job,folder,run)
          const record={build,batch:batch.number,name:job.name,attempt,slot,seconds:(Date.now()-begin)/1000,
            ...result,hash:digest(readFileSync(result.artifact))}
          log({action:'commit',hash:digest(JSON.stringify(record)),record})
          save(base(job.name+'.checkpoint.json'),record)
          records.push(record)
          report()
        }catch(e){stop=String(e);throw e}
        finally{active.delete(slot)}
      }
    }
    const done=await Promise.allSettled(Array.from({length:meta.workers},(_,i)=>worker(i+1)))
    log({action:'duration',batch:batch.number,ms:Date.now()-started})
    deadline=Infinity
    const error=done.find(x=>x.status==='rejected')
    if(error)throw error.reason
    if(queue.length)throw Error('Unfinished queue')
    if(Number(args['pause-after'])===batch.number){
      meta.state='paused'
      meta.reason='Đã lưu checkpoint sau lô '+batch.number+'. Chọn mục 7 để tiếp tục.'
      console.log(meta.reason)
      return
    }
    const current=samples.filter(s=>Date.parse(s.utc)>=phaseStart)
    if(stage==='unit'&&policy(current,meta.workers)==='increase'){
      meta.workers++
      log({action:'increase',workers:meta.workers})
      phaseStart=Date.now()
    }
  }
  guard()
  if(fingerprint()!==build)throw Error('Workspace changed during run')
  phase('coverage')
  meta.coverage=mergeCoverage(root,records)
  guard()
  meta.state='complete'
}
try{await main()}
catch(e){meta.state='paused';meta.reason=String(e);console.error(e)}
finally{
  try{
    if(monitor){
      save(file('stop'),'done')
      const until=Date.now()+15000
      while(!ended(monitor)&&Date.now()<until)await wait(250)
      kill(monitor)
    }
    if(args.resume && meta.state==='paused' && meta.reused===undefined){
      save(file('resume-rejected.json'),meta)
      process.exitCode=2
    }else{
      const summary=report()
      process.exitCode=meta.state!=='complete'||summary.pending?2:summary.failed||summary.other?1:0
    }
  }finally{if(!children.size)unlinkSync(lock)}
}
