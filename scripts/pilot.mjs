import {spawn,execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdirSync, readFileSync, writeFileSync, existsSync, appendFileSync, statSync} from 'node:fs'
import {restoreBatch} from './pilot-checkpoint.mjs'
import {resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const dir=resolve('test-results','pilot-'+Date.now())
const resume=process.argv.find(a=>a.startsWith('--resume='))?.slice(9)
if(resume&&!/^pilot-\d+$/.test(resume))throw Error('Expected pilot run ID')
mkdirSync(dir,{recursive:true})
console.log(dir)
const put=(name,value)=>writeFileSync(resolve(dir,name),typeof value==='string'?value:JSON.stringify(value,null,2))
const read=name=>readFileSync(resolve(dir,name),'utf8')
const has=name=>existsSync(resolve(dir,name))
const env={...process.env,VITE_API_BASE_URL:'/api',VITE_MAILPIT_URL:'http://localhost:18025',CI:'',DOTNET_CLI_TELEMETRY_OPTOUT:'1'}
for(const key of Object.keys(env)) if(/^(GIVEAID_IT_|E2E_|ConnectionStrings__|ServiceUrls__|ReverseProxy__)/i.test(key))delete env[key]
put('phase','preflight')
const monitor=spawn('pwsh',['-NoProfile','-File','scripts/pilot-monitor.ps1',dir,String(process.pid)],{windowsHide:true,stdio:'inherit'})
const done=once(monitor,'exit')
const stages=[]
function fingerprint(){
 const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z','--','backend','database','frontend/src','frontend/e2e','frontend/scripts','frontend/package*.json','frontend/*config.ts','scripts'],{encoding:'utf8'}).split('\0').filter(Boolean).sort()
 const h=createHash('sha256')
 for(const path of files)if(existsSync(path))h.update(path).update(readFileSync(path))
 return h.digest('hex')
}
function guard(){
 if(monitor.exitCode!==null||has('halt')||(has('resources.jsonl')&&Date.now()-statSync(resolve(dir,'resources.jsonl')).mtimeMs>30000))throw Error('Resource monitor unavailable or unsafe')
}
async function run(name,exe,args,seconds,cwd='.',allowFailure=false){
 guard()
 if(has('pause'))throw Error('Sustained pressure, stop before next batch')
 if(resume&&['components','unit','integration'].includes(name)){
  const previous=resolve('test-results',resume)
  const saved=restoreBatch(previous,dir,name)
  if(saved?.exit===0){
   stages.push({...saved,reusedFrom:resume})
   appendFileSync(resolve(dir,'checkpoint.jsonl'),JSON.stringify(stages.at(-1))+'\n',{flush:true})
   put('stages.json',stages)
   return
  }
 }
 put('phase',name)
 const start=Date.now()
 const log=resolve(dir,name+'.log')
 console.log('Starting',name)
 const proc=spawn(exe,args,{cwd,env,windowsHide:true})
 const end=once(proc,'exit')
 for(const stream of [proc.stdout,proc.stderr])stream.on('data',data=>appendFileSync(log,data))
 const status=once(proc,'close')
 try{
  while(proc.exitCode===null){
   await Promise.race([wait(1000),end])
   guard()
   if(Date.now()-start>seconds*1000)throw Error(name+' timeout')
  }
  await status
 }catch(e){
  put('halt',String(e))
  if(name==='browser')await Promise.race([end,wait(180000,undefined,{ref:false})])
  if(proc.exitCode===null)await once(spawn('pwsh',['-NoProfile','-Command','[Diagnostics.Process]::GetProcessById('+proc.pid+').Kill($true)'],{windowsHide:true}),'exit')
  throw e
 }
 stages.push({name,seconds:(Date.now()-start)/1000,exit:proc.exitCode})
 appendFileSync(resolve(dir,'checkpoint.jsonl'),JSON.stringify(stages.at(-1))+'\n',{flush:true})
 put('stages.json',stages)
 console.log(stages.at(-1))
 if(proc.exitCode&&!allowFailure)throw Error('Check '+log)
}
async function pilot(){
 for(let i=0;i<30&&!has('resources.jsonl');i++)await wait(1000)
 if(!has('resources.jsonl'))throw Error('No telemetry')
 put('build-id',fingerprint())
 await run('build','dotnet',['build','backend/eProject.slnx','-c','Release','-m:2','--verbosity','quiet'],600)
 for(const suite of ['Tests','IntegrationTests'])await run(suite,'dotnet',['test','backend/Tests/GiveAid.'+suite,'-c','Release','--no-build','--list-tests'],120)
 await run('vitest',process.execPath,['node_modules/vitest/vitest.mjs','list','--json','--maxWorkers=2','--minWorkers=1'],120,'frontend')
 await run('playwright',process.execPath,['node_modules/@playwright/test/cli.js','test','--list','--reporter=list'],120,'frontend')
 if(process.argv.includes('--inventory'))return
 const {execute}=await import('./pilot-cases.mjs')
 await execute({dir,env,put,read,run,stages})
}
try{await pilot()}catch(e){put('interrupted.json',{error:String(e),stages});throw e}
finally{put('stop','done');await Promise.race([done,wait(10000,undefined,{ref:false})]);if(monitor.exitCode===null)monitor.kill()}
if(!process.argv.includes('--inventory'))execFileSync(process.execPath,['scripts/pilot-report.mjs',dir],{stdio:'inherit'})
