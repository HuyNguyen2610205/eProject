import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generatedSource} from './automation-coverage.mjs'
import {identify,plan,planBatch03,integrationBatches,planIntegrationBatch,policy,selectRuns} from './automation-plan.mjs'
test('moved regression and workflow files keep historical IDs on Windows and Linux',()=>{
  const id=(runner,file)=>identify({runner,file,name:'existing regression'})
  const old=id('playwright','guest.spec.ts')
  assert.equal(id('playwright','workflows\\guest.spec.ts'),old)
  assert.equal(id('playwright','workflows/guest.spec.ts'),old)
  assert.equal(id('vitest','src/__tests__/regression/contact.test.ts'),id('vitest','src/__tests__/contact.test.ts'))
})
test('coverage excludes generated sources without hiding business logic or authored migrations',()=>{
  for(const path of ['obj/RegexGenerator.g.cs','OpenApiXmlCommentSupport.generated.cs',
    'Api\\Migrations\\Initial.Designer.cs','Migrations/AppModelSnapshot.cs','schema.generated.ts'])
    assert.equal(generatedSource(path),true,path)
  for(const path of ['Api/Migrations/Initial.cs','Program.cs','DonationService.cs','src/GeneratedReports.tsx'])
    assert.equal(generatedSource(path),false,path)
})

function demo(counts){
  return counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>({
    runner:['Tests','vitest','IntegrationTests','playwright'][i],
    file:i===1||i===3?'fake'+i+'-'+Math.floor(j/5):undefined,
    name:'example'+i+'-'+j
  })))
}

test('validates exact functional and trial sizes and keeps layers separate',()=>{
  for(const [input,trial,count] of [[[200,200,400,200],false,20],[[122,140,35,23],true,8]]){
    const rows=demo(input)
    const batches=plan(rows,trial)
    assert.equal(batches.length,count)
    assert.equal(new Set(batches.flatMap(b=>b.jobs.flatMap(j=>j.tests.map(t=>t.id)))).size,rows.length)
    assert.deepEqual(plan(rows.toReversed(),trial),batches)
    for(const b of batches){
      const tests=b.jobs.flatMap(j=>j.tests)
      assert(trial ? tests.length<=50 : tests.length===50)
      assert(tests.every(t=>b.stage==='unit'?['Tests','vitest'].includes(t.runner):
        b.stage==='integration'?t.runner==='IntegrationTests':t.runner==='playwright'))
    }
    assert.throws(()=>plan(rows.slice(1),trial))
    assert.throws(()=>plan([...rows,rows[0]],trial))
  }
})

function batch03Rows(){
  return Array.from({length:50},(_,i)=>({
    runner:'vitest',name:'B03-'+String(i+1).padStart(3,'0')+' example',file:'src/__tests__/batch03/'+Math.floor(i/20)+'.test.tsx'
  }))
}

const integrationRows=(n)=>Array.from({length:50},(_,i)=>({
    runner:'IntegrationTests',name:'GiveAid.IntegrationTests.Batch'+n+'.Example.B'+n+'_'+String(i+1).padStart(3,'0')+'_Case'
  }))

test('current includes all new batches and preserves the historical trial',()=>{
  const rows=demo([122,140,35,23])
  const added=Array.from({length:50},(_,i)=>({
    runner:'Tests',name:'GiveAid.Tests.Batch02.Example.B02_'+String(i+1).padStart(3,'0')+'_Scenario'
  }))
  const mixed=Array.from({length:50},(_,i)=>({
    runner:i<38?'vitest':'playwright',
    file:i<38?'src/__tests__/batch11/fixture'+Math.floor(i/10)+'.test.ts':'batch11.spec.ts',
    name:'B11-'+String(i+1).padStart(3,'0')+' example',
  }))
  const batch12=integrationRows('12').slice(0,15).concat(Array.from({length:35},(_,i)=>({
    runner:'playwright',file:'batch12.spec.ts',name:'B12-'+String(i+16).padStart(3,'0')+' example',
  })))
  const batch13=Array.from({length:50},(_,i)=>({
    runner:'playwright',file:'batch13.spec.ts',name:'B13-'+String(i+1).padStart(3,'0')+' example',
  }))
  const batch14=batch13.map(t=>({...t,file:'batch14.spec.ts',name:t.name.replace('B13','B14')}))
  const batch15=batch13.slice(0,30).map(t=>({...t,file:'batch15.spec.ts',name:t.name.replace('B13','B15')}))
  const batch16=Array.from({length:50},(_,i)=>{
    const id=String(i+1).padStart(3,'0')
    return i<30?{runner:'vitest',file:'src/__tests__/batch16/'+Math.floor(i/10)+'.test.tsx',name:'B16-'+id+' example'}:
      {runner:'Tests',name:'GiveAid.Tests.Batch16.Example.B16_'+id+'_Scenario'}
  })
  const batch17=Array.from({length:50},(_,i)=>{
    const id=String(i+1).padStart(3,'0')
    return i<24?{runner:'vitest',file:'src/__tests__/batch17/'+Math.floor(i/12)+'.test.tsx',name:'B17-'+id+' example'}:
      {runner:'Tests',name:'GiveAid.Tests.Batch17.Example.B17_'+id+'_Scenario'}
  })
  const batch18=Array.from({length:50},(_,i)=>{
    const id=String(i+1).padStart(3,'0')
    return i<30?{runner:'vitest',file:'src/__tests__/batch18/'+Math.floor(i/15)+'.test.tsx',name:'B18-'+id+' example'}:
      i<44?{runner:'Tests',name:'GiveAid.Tests.Batch18.Example.B18_'+id+'_Scenario'}:
      {runner:'playwright',file:'batch18.spec.ts',name:'B18-'+id+' example'}
  })
  const batch19=Array.from({length:50},(_,i)=>{
    const id=String(i+1).padStart(3,'0')
    const file=i<20?'donate':i<30?'campaign':'admin'
    return i<45?{runner:'vitest',file:'src/__tests__/batch19/'+file+'.test.tsx',name:'B19-'+id+' example'}:
      {runner:'Tests',name:'GiveAid.Tests.Batch19.Example.B19_'+id+'_Scenario'}
  })
  const batch20=Array.from({length:50},(_,i)=>{
    const id=String(i+1).padStart(3,'0')
    const file=i<12?'receipt':i<29?'admin':i<36?'impact':'catalogue'
    return i<43?{runner:'vitest',file:'src/__tests__/batch20/'+file+'.test.tsx',name:'B20-'+id+' example'}:
      {runner:'Tests',name:'GiveAid.Tests.Batch20.Example.B20_'+id+'_Scenario'}
  })
  const all=rows.concat(batch20,batch19,batch18,batch17,batch16,batch15,batch14,batch13,batch12,mixed,batch03Rows(),...integrationBatches.map(integrationRows),added)
  assert.deepEqual(plan(all,true),plan(rows,true))
  const combined=plan(all,false,false,true)
  const audit=[
    {runner:'playwright',file:'flow-audit.spec.ts',name:'FlowAudit_Closed programme'},
    {runner:'Tests',name:'GiveAid.Tests.ProgrammeTests.FlowAudit_Review'},
    {runner:'IntegrationTests',name:'GiveAid.IntegrationTests.Batch04.ReviewGatewayTests.FlowAudit_Resubmit'},
  ]
  const withAudit=plan([...all,...audit],false,false,true)
  assert.equal(withAudit.flatMap(b=>b.jobs.flatMap(j=>j.tests)).length,all.length+audit.length)
  assert.deepEqual(plan([...all,...audit],true),plan(rows,true))
  assert.deepEqual(planIntegrationBatch([...all,...audit],'04'),planIntegrationBatch(all,'04'))
  assert.equal(combined.length,26)
  const b20=selectRuns(combined,{scope:'B20'})
  assert.deepEqual(b20.map(b=>[b.stage,b.jobs.flatMap(j=>j.tests).length]),[['unit',50]])
  assert.throws(()=>plan(all.filter(t=>t!==batch20[43]),false,false,true),/B20/)
  assert.throws(()=>plan([...all,batch20[0]],false,false,true),/B20/)
  const b19=selectRuns(combined,{scope:'B19'})
  assert.deepEqual(b19.map(b=>[b.stage,b.jobs.flatMap(j=>j.tests).length]),[['unit',50]])
  assert.throws(()=>plan(all.filter(t=>t!==batch19[45]),false,false,true),/B19/)
  assert.throws(()=>plan([...all,batch19[0]],false,false,true),/B19/)
  const b18=selectRuns(combined,{scope:'B18'})
  assert.deepEqual(b18.map(b=>[b.stage,b.jobs.flatMap(j=>j.tests).length]),[['unit',44],['browser',6]])
  assert.throws(()=>plan(all.filter(t=>t!==batch18[44]),false,false,true),/B18/)
  assert.throws(()=>plan([...all,batch18[0]],false,false,true),/B18/)
  assert.equal(selectRuns(combined,{scope:"B17"}).flatMap(b=>b.jobs.flatMap(j=>j.tests)).length,50)
  assert.throws(()=>plan(all.filter(t=>t!==batch17[24]),false,false,true),/B17/)
  assert.throws(()=>plan([...all,batch17[0]],false,false,true),/B17/)
  const b16=selectRuns(combined,{scope:'B16'})
  assert.equal(b16.length,1)
  assert.equal(b16[0].jobs.flatMap(j=>j.tests).length,50)
  assert.throws(()=>plan(all.filter(t=>t!==batch16[49]),false,false,true),/B16/)
  assert.throws(()=>plan([...all,batch16[0]],false,false,true),/B16/)
  const b15=selectRuns(combined,{scope:'B15'})
  assert.deepEqual(b15.map(b=>[b.stage,b.jobs.length,b.jobs[0].tests.length]),[['browser',1,30]])
  assert.throws(()=>plan(all.filter(t=>t!==batch15[29]),false,false,true),/B15/)
  assert.throws(()=>plan([...all,batch15[0]],false,false,true),/B15/)
  const b14=selectRuns(combined,{scope:'B14'})
  assert.deepEqual(b14.map(b=>[b.stage,b.jobs.length,b.jobs[0].tests.length]),[['browser',1,50]])
  assert.throws(()=>plan(all.filter(t=>t!==batch14[49]),false,false,true),/B14/)
  assert.throws(()=>plan([...all,batch14[1]],false,false,true),/B14/)
  const b13=selectRuns(combined,{scope:'B13'})
  assert.deepEqual(b13.map(b=>[b.stage,b.jobs.length,b.jobs[0].tests.length]),[['browser',1,50]])
  assert.throws(()=>plan(all.filter(t=>t!==batch13[49]),false,false,true),/B13/)
  assert.throws(()=>plan([...all.slice(1),batch13[1]],false,false,true),/B13/)
  const b12=selectRuns(combined,{scope:'B12'})
  assert.deepEqual(b12.map(b=>[b.stage,b.jobs.flatMap(j=>j.tests).length]),[['integration',15],['browser',35]])
  assert.throws(()=>plan(all.filter(t=>t!==batch12[14]),false,false,true),/B12/)
  assert.throws(()=>plan(all.filter(t=>t!==batch12[15]),false,false,true),/B12/)
  const b11=selectRuns(combined,{scope:'B11'})
  assert.deepEqual(b11.map(b=>[b.stage,b.jobs.flatMap(j=>j.tests).length]),[['unit',38],['browser',12]])
  assert.throws(()=>plan(all.filter(t=>t!==mixed[20]),false,false,true),/B11/)
  assert.equal(new Set(combined.flatMap(b=>b.jobs.flatMap(j=>j.tests.map(t=>t.id)))).size,1250)
  const expanded=plan([...all,{runner:'IntegrationTests',name:'NewCase'}],false,false,true)
  assert.equal(expanded.flatMap(b=>b.jobs.flatMap(j=>j.tests)).length,1251)
  assert.deepEqual(plan(all,false),plan(all.filter(t=>!batch16.includes(t)&&!batch17.includes(t)&&!batch18.includes(t)&&!batch19.includes(t)&&!batch20.includes(t)),false))
  assert.equal(plan(all,false).length,20)
  assert.throws(()=>plan(rows.concat(added),false,false,true))
  assert.throws(()=>plan(all.slice(1),false,false,true))
  assert.throws(()=>plan([...all.slice(0,-1),added[0]],false,false,true))
  const batches=plan(all,false,true)
  assert.equal(batches.length,1)
  assert.deepEqual(batches[0].jobs.flatMap(j=>j.tests.map(t=>t.id)).sort(),
    added.map((_,i)=>'B02-'+String(i+1).padStart(3,'0')))
  assert.throws(()=>plan(all.slice(0,-1),false,true))
  assert.throws(()=>plan([...all.slice(0,-1),added[0]],false,true))
})

test('batch 03 accepts only the 50 new frontend IDs and keeps older trial sizes unchanged',()=>{
  const rows=demo([122,140,35,23])
  const added=batch03Rows()
  const all=rows.concat(added)
  assert.deepEqual(plan(all,true),plan(rows,true))
  const batches=planBatch03(all)
  assert.equal(batches.length,1)
  assert.equal(batches[0].jobs.length,3)
  assert.equal(batches[0].jobs.flatMap(j=>j.tests).length,50)
  assert.throws(()=>planBatch03(all.slice(0,-1)))
  assert.throws(()=>planBatch03([...all.slice(0,-1),added[0]]))
})

for(const n of integrationBatches)test('B'+n+' runs exactly one isolated integration fixture, without changing the historical trial',()=>{
  const rows=demo([122,140,35,23])
  const schedule=input=>planIntegrationBatch(input,n)
  const added=integrationRows(n)
  const all=rows.concat(integrationRows(n==='04'?'05':'04'),added)
  assert.deepEqual(plan(all,true),plan(rows,true))
  const batches=schedule(all)
  assert.equal(batches.length,1)
  assert.equal(batches[0].stage,'integration')
  assert.equal(batches[0].jobs.length,1)
  assert.equal(batches[0].jobs[0].tests.length,50)
  assert.throws(()=>schedule(all.slice(0,-1)))
  assert.throws(()=>schedule([...all.slice(0,-1),added[0]]))
})

test('launcher selects isolated layers, lots and failed fixtures',()=>{
  const rows=demo([122,140,35,23])
  rows[0].name='Theory(1)'
  rows[1].name='Theory(2)'
  const batches=plan(rows,true)
  const flatten=bs=>bs.flatMap(b=>b.jobs.flatMap(j=>j.tests))
  for(const [scope,size] of Object.entries({unit:262,integration:35,browser:23,'lot-1':50,'lot-8':23})){
    const selected=selectRuns(batches,{scope})
    assert.equal(flatten(selected).length,size)
    assert.equal(selected[0].number,1)
  }
  const tests=flatten(batches)
  const failed=[tests.find(t=>t.name==='Theory(1)').id,tests.find(t=>t.runner==='vitest').id,
    tests.find(t=>t.runner==='playwright').id]
  const retry=flatten(selectRuns(batches,{failed}))
  assert.equal(retry.length,8)
  for(const id of failed)assert(retry.some(t=>t.id===id))
  assert.throws(()=>selectRuns(batches,{failed:[]}))
  assert.throws(()=>selectRuns(batches,{failed:['missing']}))
  assert.throws(()=>selectRuns(batches,{scope:'lot-9'}))
})

test('load control respects sampling windows and worker cap',()=>{
  const samples=Array(25).fill({cpu:20,freeGiB:8,diskGiB:30,dockerPct:25})
  const change=v=>samples.map(s=>({...s,...v}))
  assert.equal(policy(samples,2),'increase')
  assert.notEqual(policy(samples.slice(1),2),'increase')
  assert.equal(policy(samples,4),'recovered')
  assert.equal(policy(change({cpu:90}).slice(-12),2),'pause')
  assert.equal(policy(change({freeGiB:2}).slice(-6),2),'pause')
  assert.equal(policy(change({dockerPct:90}).slice(-6),2),'pause')
  for(const data of [{dockerPct:96},{freeGiB:1.4},{diskGiB:4}])assert.equal(policy(change(data),2),'stop')
})
