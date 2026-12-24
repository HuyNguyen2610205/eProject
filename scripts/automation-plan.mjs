import {createHash} from 'node:crypto'
export const digest = value => createHash('sha256').update(value).digest('hex')
export const layer = runner => ({Tests:'unit',vitest:'unit',IntegrationTests:'integration',playwright:'browser'})[runner]
export const method = t => t.name.split('(')[0]
// Keep pre-refactor test IDs stable for historical reports and failed-test selection.
function identityPath({runner, file = ''}) {
  if (runner === 'vitest') return file.replace('src/__tests__/regression/', 'src/__tests__/')
  if (runner === 'playwright') return file.replace(/^workflows[\\/]/, '')
  return file
}
export const key = t => [t.runner,identityPath(t),t.name].join('\0')
export const label = t => t.file ? t.name : method(t)
const batch02Id = t => t.runner==='Tests' && /^GiveAid\.Tests\.Batch02\.[^.]+\.B02_(\d{3})_/.exec(t.name)?.[1]
const flowAudit=t=>t.runner==='playwright' ? t.file==='flow-audit.spec.ts'
  : ['Tests','IntegrationTests'].includes(t.runner) && method(t).includes('.FlowAudit_')
const inIntegrationBatch=(t,n)=>!flowAudit(t) && t.runner==='IntegrationTests' && t.name.startsWith('GiveAid.IntegrationTests.Batch'+n+'.')
function integrationId(t){
  if(t.runner!=='IntegrationTests')return
  const match=/^GiveAid\.IntegrationTests\.Batch(0[4-9]|10|12)\.[^.]+\.B\1_(\d{3})_/.exec(t.name)
  if(match)return 'B'+match[1]+'-'+match[2]
}
const mixedGroups={B16:{front:30,units:50},B17:{front:24,units:50},B18:{front:30,units:44},B19:{front:45,units:50},B20:{front:43,units:50}}
const inUnitGroup=(t,group)=>t.runner==='vitest' && t.file?.startsWith('src/__tests__/batch'+group.slice(1)+'/') ||
  t.runner==='Tests' && t.name.startsWith('GiveAid.Tests.Batch'+group.slice(1)+'.')
const inGroup=(t,group)=>inUnitGroup(t,group) || (mixedGroups[group].units<50 && inBrowserGroup(t,group))
export const afterGoal=t=>flowAudit(t) || Object.keys(mixedGroups).some(group=>inGroup(t,group))
function unitId(t){
  if(t.runner!=='Tests')return
  const match=/^GiveAid\.Tests\.Batch(16|17|18|19|20)\.[^.]+\.B\1_(\d{3})_/.exec(t.name)
  if(match)return 'B'+match[1]+'-'+match[2]
}
function validateGroup(rows,group){
  const tests=rows.filter(t=>inGroup(t,group)).sort((a,b)=>identify(a).localeCompare(identify(b)))
  const {front,units}=mixedGroups[group]
  if(tests.length!==50 || tests.some((t,i)=>identify(t)!==group+'-'+String(i+1).padStart(3,'0') ||
    t.runner!==(i<front?'vitest':i<units?'Tests':'playwright')))throw Error('Expected '+group+' with '+front+' Vitest followed by '+(units-front)+' .NET unit tests and '+(50-units)+' browser tests')
  return tests
}
export const identify = t => unitId(t) ?? integrationId(t) ?? (batch02Id(t) ? 'B02-'+batch02Id(t) :
  /^B(?:0[13]|11|12|13|14|15|16|17|18|19|20)-\d{3} /.test(t.name) ? t.name.split(' ')[0] : t.runner+'-'+digest(key(t)).slice(0,16))

const inBatch11=t=>t.runner==='vitest' && t.file?.startsWith('src/__tests__/batch11/') ||
  t.runner==='playwright' && t.file==='batch11.spec.ts'
function validateBatch11(rows){
  const tests=rows.filter(inBatch11).sort((a,b)=>identify(a).localeCompare(identify(b)))
  if(tests.length!==50 || tests.some((t,i)=>identify(t)!=='B11-'+String(i+1).padStart(3,'0') ||
    t.runner!==(i<38?'vitest':'playwright')))throw Error('Expected B11-001..038 Vitest and B11-039..050 Playwright')
  return tests
}

const inBatch12=t=>inIntegrationBatch(t,'12') ||
  t.runner==='playwright' && t.file==='batch12.spec.ts'
function validateBatch12(rows){
  const tests=rows.filter(inBatch12).sort((a,b)=>identify(a).localeCompare(identify(b)))
  if(tests.length!==50 || tests.some((t,i)=>identify(t)!=='B12-'+String(i+1).padStart(3,'0') ||
    t.runner!==(i<15?'IntegrationTests':'playwright')))throw Error('Expected B12-001..015 integration and B12-016..050 Playwright')
  return tests
}

const browserSizes={B13:50,B14:50,B15:30}
const browserGroups=Object.keys(browserSizes)
const inBrowserGroup=(t,group)=>t.runner==='playwright' && t.file==='batch'+group.slice(1)+'.spec.ts'
function validateBrowserGroup(rows,group){
  const tests=rows.filter(t=>inBrowserGroup(t,group))
  const ids=tests.map(identify).sort()
  if(ids.length!==browserSizes[group] || ids.some((id,i)=>id!==group+'-'+String(i+1).padStart(3,'0')))
    throw Error('Expected exactly '+group+'-001 through '+group+'-0'+browserSizes[group])
  return tests
}

const inBatch03=t=>t.runner==='vitest' && t.file?.startsWith('src/__tests__/batch03/')
function selectBatch03(rows){
  const selected=rows.filter(inBatch03)
  const ids=selected.map(identify).sort()
  if(ids.length!==50 || ids.some((id,i)=>id!=='B03-'+String(i+1).padStart(3,'0')))
    throw Error('Expected exactly B03-001 through B03-050')
  return selected
}
export function planBatch03(rows){
  return pack(selectBatch03(rows),[50,0,0])
}
function selectIntegrationBatch(rows,n){
  const selected=rows.filter(t=>inIntegrationBatch(t,n))
  const ids=selected.map(identify).sort()
  if(ids.length!==50 || ids.some((id,i)=>id!=='B'+n+'-'+String(i+1).padStart(3,'0')))
    throw Error('Expected exactly B'+n+'-001 through B'+n+'-050')
  return selected
}
export const integrationBatches=['04','05','06','07','08','09','10']
export const planIntegrationBatch=(rows,n)=>pack(selectIntegrationBatch(rows,n),[0,50,0])

// Do not split parameterized xUnit methods or Vitest files across filters.
export function plan(rows,trial,batch02=false,current=false) {
  if(!current)rows=rows.filter(t=>!afterGoal(t))
  if(trial)rows=rows.filter(t=>!integrationBatches.some(n=>inIntegrationBatch(t,n)))
  if(trial)rows=rows.filter(t=>!inBatch03(t)&&!inBatch11(t)&&!inBatch12(t)&&!browserGroups.some(group=>inBrowserGroup(t,group)))
  if(current){
    for(const group of Object.keys(mixedGroups))validateGroup(rows,group)
    validateBatch11(rows)
    validateBatch12(rows)
    for(const group of browserGroups)validateBrowserGroup(rows,group)
    selectBatch03(rows)
    for(const n of integrationBatches)selectIntegrationBatch(rows,n)
  }
  if(batch02 || current) {
    const added=rows.filter(t=>t.runner==='Tests' && t.name.startsWith('GiveAid.Tests.Batch02.'))
    const ids=added.map(identify).sort()
    if(ids.length!==50 || ids.some((id,i)=>id!=='B02-'+String(i+1).padStart(3,'0')))
      throw Error('Expected exactly B02-001 through B02-050')
    if(batch02)rows=added
  } else if(trial) rows=rows.filter(t=>!batch02Id(t))
  if(current){
    // Accept new tests, but fail closed if discovery loses a baseline suite.
    for(const [runner,min] of Object.entries({Tests:244,vitest:400,IntegrationTests:400,playwright:206}))
      if(rows.filter(t=>t.runner===runner).length<min)throw Error('Incomplete inventory: '+runner)
    return pack(rows)
  }
  const counts = batch02 ? [50,0,0] : trial ? [262,35,23] : [400,400,200]
  if (trial && (rows.filter(t=>t.runner==='vitest').length!==140 || rows.filter(t=>t.runner==='Tests').length!==122))
    throw Error('Trial inventory changed')
  return pack(rows,counts)
}

export function selectRuns(batches,{scope,failed}={}){
  if(!scope&&!failed)return batches
  const tests=batches.flatMap(b=>b.jobs.flatMap(j=>j.tests))
  if(scope?.startsWith('lot-')){
    const batch=batches.find(b=>'lot-'+b.number===scope)
    if(!batch)throw Error('Không có lô này. Số lô hiện có là '+batches.length)
    return pack(batch.jobs.flatMap(j=>j.tests))
  }
  if(failed){
    // Vitest runs a whole file, and xUnit filters all rows of one theory together.
    const group=t=>t.runner==='vitest'?t.file:t.runner==='playwright'?t.id:t.runner+':'+method(t)
    const ids=new Set(failed)
    const matches=tests.filter(t=>ids.has(t.id))
    if(!ids.size||matches.length!==ids.size)throw Error('Không tìm thấy đầy đủ ID bài trượt trong danh mục.')
    const groups=new Set(matches.map(group))
    return pack(tests.filter(t=>groups.has(group(t))))
  }
  if(Object.hasOwn(mixedGroups,scope)){
    const {units}=mixedGroups[scope]
    return pack(validateGroup(tests,scope),[units,0,50-units])
  }
  if(browserGroups.includes(scope))return pack(validateBrowserGroup(tests,scope),[0,0,browserSizes[scope]])
  if(scope==='B12')return pack(validateBatch12(tests),[0,15,35])
  if(scope==='B11')return pack(validateBatch11(tests),[38,0,12])
  const selected=tests.filter(t=>scope==='B01'?t.id.startsWith('B01-'):layer(t.runner)===scope)
  if(!selected.length || (scope==='B01'&&selected.length!==50))throw Error('Invalid scope '+scope)
  return pack(selected)
}

function pack(rows,counts){
  const unique = new Set(rows.map(identify))
  if (unique.size!==rows.length || new Set(rows.map(key)).size!==rows.length) throw Error('Duplicate test ID')
  const batches=[]
  for (const [index,stage] of ['unit','integration','browser'].entries()) {
    const cases = rows.filter(t=>layer(t.runner)===stage).sort((a,b)=>key(a).localeCompare(key(b),'en'))
    if (counts && cases.length!==counts[index]) throw Error(stage+' expected '+counts[index]+', discovered '+cases.length+' ('+rows.length+' overall)')
    const groups = Object.values(Object.groupBy(cases,t=> t.file || method(t))).sort((a,b)=>b.length-a.length)
    while(groups.length) {
      const batch = {number:batches.length+1,stage,jobs:[]}
      let size=0
      while(size<50) {
        const i=groups.findIndex(g=>g.length<=50-size)
        if(i<0) break
        const [g]=groups.splice(i,1)
        const runner=g[0].runner
        let job=batch.jobs.find(j=>j.runner===runner && (stage!=='unit'||(runner==='Tests' && j.tests.length+g.length<=14)))
        if(!job) {
          job={name:'b'+batch.number+'-'+runner+'-'+batch.jobs.length,runner,tests:[]}
          batch.jobs.push(job)
        }
        job.tests.push(...g.map(t=>({...t,id:identify(t)})))
        size+=g.length
      }
      if(!size || (counts && size!==50 && groups.length)) throw Error('Cannot safely pack '+stage+' without splitting a fixture')
      batches.push(batch)
    }
  }
  if(batches.flatMap(b=>b.jobs).flatMap(j=>j.tests).length!==rows.length) throw Error('Unassigned tests')
  return batches
}

export function policy(samples,workers) {
  const last=samples.at(-1)
  if(!last || last.freeGiB<1.5 || last.dockerPct>95 || last.diskGiB<5) return 'stop'
  const all=(n,fn)=>samples.length>=n && samples.slice(-n).every(fn)
  if(all(12,s=>s.cpu>85)||all(6,s=>s.freeGiB<2.5||s.dockerPct>85)) return 'pause'
  if(workers<4 && all(25,s=>s.freeGiB>4 && s.dockerPct<70) &&
     samples.slice(-25).reduce((a,s)=>a+s.cpu,0)/25<65) return 'increase'
  return all(12,s=>s.cpu<75 && s.freeGiB>3 && s.dockerPct<80)?'recovered':'hold'
}
