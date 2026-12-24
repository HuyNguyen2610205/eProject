import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const require = createRequire(resolve('frontend/package.json'))
const { values } = parseArgs({ options: { resume: { type: 'string' }, pauseFirst: { type: 'boolean' } } })
const id = values.resume ?? 'batch01-' + Date.now()
if (!/^batch01-\d+$/.test(id)) throw Error('Invalid run ID')
const root = resolve('test-results', id)
const folder = 'src/__tests__/batch01/'
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
function save(file, data) {
  const tmp = file + '.' + process.pid + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2), { flush: true })
  renameSync(tmp, file)
}
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
function fingerprint() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', timeout: 10000 })
  const files = git('ls-files','--cached','--others','--exclude-standard','-z','--','frontend/src',
    'frontend/package*.json','frontend/*config.ts','scripts/batch01*.mjs','scripts/pilot-monitor.ps1')
  const h = createHash('sha256').update(process.version).update(git('rev-parse','HEAD'))
  for (const file of files.split('\0').filter(Boolean).sort()) h.update(file).update(existsSync(file) ? hash(file) : 'deleted')
  return h.digest('hex')
}
const groups = readdirSync('frontend/' + folder).filter(f => /\.test\.tsx?$/.test(f)).sort().map(file => ({
  file, ids: [...read('frontend/' + folder + file).matchAll(/^it\('(B01-\d{3}) /gm)].map(m => m[1])
}))
const ids = groups.flatMap(g => g.ids).sort()
if (ids.length !== 50 || ids.some((x,i) => x !== 'B01-' + String(i+1).padStart(3,'0'))) throw Error('Invalid batch')
mkdirSync('test-results', { recursive: true })
if (!values.resume) mkdirSync(root)
const lock = resolve(root,'lock')
const alive = pid => {
  try { process.kill(pid, 0); return true } catch (e) { if (e.code === 'ESRCH') return false; throw e }
}
if (existsSync(lock)) {
  if (alive(Number(read(lock)))) throw Error('Already running')
  unlinkSync(lock)
}
writeFileSync(lock, String(process.pid), { flag: 'wx' })
console.log(root)
const attempt = 'attempt-' + Date.now()
const dir = resolve(root,attempt)
const path = name => resolve(dir,name)
const records = []
let monitor, interrupted = false
process.on('SIGINT', () => { interrupted = true })
process.on('SIGTERM', () => { interrupted = true })
const ended = p => p.exitCode !== null || p.signalCode !== null
function killTree(p) {
  if (p?.pid && !ended(p)) execFileSync('pwsh',['-NoProfile','-Command',
    '[Diagnostics.Process]::GetProcessById(' + p.pid + ').Kill($true)'], { windowsHide:true, timeout:15000 })
}
function guard(deadline) {
  const stats = path('resources.jsonl')
  if (interrupted || Date.now() >= deadline || ended(monitor) || existsSync(path('halt')) ||
      existsSync(path('pause')) || (existsSync(stats) && Date.now()-statSync(stats).mtimeMs > 30000))
    throw Error('Interrupted, timed out or resource guard triggered')
}
function report() {
  const coverage = require('istanbul-lib-coverage').createCoverageMap({})
  for (const r of records) coverage.merge(json(resolve(root,r.coverage)))
  const tests = records.flatMap(r => r.tests)
  const summary = { id, tests, passed: tests.filter(t=>t.status==='passed').length,
    failed: tests.filter(t=>t.status==='failed').length, pending: ids.filter(x=>!tests.some(t=>t.id===x)),
    seconds: records.reduce((s,r)=>s+r.seconds,0), coverage: coverage.getCoverageSummary().toJSON() }
  save(resolve(root,'summary.json'),summary)
  console.log({ passed:summary.passed, failed:summary.failed, pending:summary.pending.length })
  if (summary.failed) process.exitCode = 1
  if (tests.length) {
    const ctx = require('istanbul-lib-report').createContext({dir:resolve(root,'coverage'),coverageMap:coverage})
    for (const format of ['json-summary','html']) require('istanbul-reports').create(format).execute(ctx)
  }
}
async function run() {
  mkdirSync(dir)
  const build = fingerprint()
  const manifest = resolve(root,'manifest.json')
  if (!values.resume) save(manifest,{build,groups})
  if (json(manifest).build !== build) throw Error('Inputs changed. Start a new run.')
  // Commit files are authoritative. A truncated summary is regenerated on resume.
  for (const group of groups) {
    const commit = resolve(root,group.file+'.commit.json')
    if (!existsSync(commit)) continue
    const row = json(commit)
    const evidence = json(resolve(root,row.result)).testResults.flatMap(s=>s.assertionResults)
    if (row.build !== build || row.file !== group.file ||
        row.tests.some((t,i)=>t.title !== evidence[i]?.title || t.status !== evidence[i]?.status || !t.title.startsWith(t.id+' ')) ||
        row.tests.map(t=>t.id).sort().join() !== group.ids.join() ||
        hash(resolve(root,row.coverage)) !== row.digest || hash(resolve(root,row.result)) !== row.resultHash)
      throw Error('Invalid checkpoint '+group.file)
    records.push(row)
  }
  const remaining = groups.filter(g=>!records.some(r=>r.file===g.file))
  if (!remaining.length) return report()
  writeFileSync(path('phase'),'startup')
  monitor = spawn('pwsh',['-NoProfile','-File','scripts/pilot-monitor.ps1',dir,String(process.pid)],
    {windowsHide:true,stdio:'inherit'})
  const startup = Date.now()+30000
  while (!existsSync(path('resources.jsonl'))) { guard(startup); await wait(250) }
  const deadline = Date.now()+300000-records.reduce((s,r)=>s+r.seconds*1000,0)
  for (const {file,ids: expected} of remaining) {
    guard(deadline)
    writeFileSync(path('phase'),file)
    const start = Date.now()
    const result = attempt+'/'+file+'.json'
    const coverage = attempt+'/'+file+'/coverage-final.json'
    const env = { ...process.env, BATCH_EVENTS:path('events.jsonl'), CI:'', VITE_API_BASE_URL:'/api' }
    for (const key of Object.keys(env)) if (/^(E2E_|GIVEAID_IT_|ConnectionStrings__|ServiceUrls__)/i.test(key)) delete env[key]
    const p = spawn(process.execPath,['node_modules/vitest/vitest.mjs','run',folder+file,
      '--maxWorkers=1','--coverage','--coverage.reportsDirectory='+path(file),'--coverage.reporter=json',
      '--coverage.reportOnFailure','--reporter=json','--reporter='+resolve('scripts/batch01-events.mjs'),
      '--outputFile.json='+resolve(root,result)],{cwd:'frontend',env,windowsHide:true,stdio:'inherit'})
    try {
      while (!ended(p)) {
        await wait(300)
        guard(deadline)
        if (Date.now() - Math.max(start,statSync(path('events.jsonl'),{throwIfNoEntry:false})?.mtimeMs ?? 0) > 60000)
          throw Error('No worker progress for 60s in '+file)
      }
    } finally { killTree(p) }
    const data = json(resolve(root,result))
    const tests = data.testResults.flatMap(s=>s.assertionResults).map(t=>({
      id:t.title.split(' ')[0],title:t.title,status:t.status,duration:t.duration,errors:t.failureMessages
    }))
    const failures = tests.filter(t=>t.status==='failed').length
    if (tests.map(t=>t.id).sort().join() !== expected.join() || tests.some(t=>!['passed','failed'].includes(t.status)) ||
        (failures===0 && !data.success) ||
        p.exitCode !== Number(failures>0) || data.numFailedTests !== failures || fingerprint() !== build)
      throw Error('Incomplete results or changed inputs for '+file)
    const row = {build,file,result,resultHash:hash(resolve(root,result)),coverage,digest:hash(resolve(root,coverage)),
      seconds:(Date.now()-start)/1000,tests}
    save(resolve(root,file+'.commit.json'),row)
    records.push(row)
    save(resolve(root,'progress.json'),{completed:records.flatMap(r=>r.tests.map(t=>t.id))})
    console.log(file,row.seconds,failures+' failed')
    if (values.pauseFirst) break
  }
  report()
}
try { await run() }
catch (e) {
  if (existsSync(dir)) save(path('interrupted.json'),{error:String(e),completed:records.map(r=>r.file)})
  throw e
} finally {
  try {
    if (monitor) {
      writeFileSync(path('stop'),'done')
      const until = Date.now()+15000
      while (!ended(monitor) && Date.now()<until) await wait(250)
      killTree(monitor)
    }
  } finally { unlinkSync(lock) }
}
