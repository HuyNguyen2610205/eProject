import {resolve} from 'node:path'
const selection = {
  ADM: [
    ['counts matching campaigns','translates the ledger','opens the selected receipt','disables Next'],
    ['TrendsSumEvery','AdminInboxSearches','DonationStartedBefore','SearchFindsAnOlder'],
    ['Admin follows the campaign','Admin aggregates 225']
  ],
  PHI: [
    ['localizes campaign approval and archive badges in vi','rejects unsuccessful or incomplete impact data 2','preserves real zero','shows rejection details and accepts a corrected application (Please'],
    ['CampaignVisibility_Approval','ImpactSummaryUsesOnlyTheLatestApprovedReview(hasApproval: True)','ImpactSummaryUsesOnlyTheLatestApprovedReview(hasApproval: False)','Seeded roles enforce'],
    ['Philanthropist can reapply','Seeded approved philanthropist']
  ],
  USR: [
    ['translates donation','keeps totals across','keeps unknown totals','never renders the previous'],
    ['AuthFlow_Enforces','ChangePassword_Revokes','ProgrammeRegistration_And','QueryLifecycle_Auth'],
    ['Scenarios 8-9','Regular member keeps']
  ],
  GST: [
    ['GetAllCausesAsync_Public','PublicListAndDonate_Hide','TrackDonationAsync_Enforces','ProcessDonationAsync_SimulatedCardFailure'],
    ['PublicArticle_Returns','PublicQuerySubmit_','EndToEndDonation_Persists','NgoVisibility_Include'],
    ['Guest tracking never','Guest contact validates']
  ]
}
const escape=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')
export function dotnetCatalog(read,suites=['Tests','IntegrationTests']){
  const rows=[]
  for(const runner of suites){
    for(const name of read(runner+'.log').split(/\r?\n/).map(x=>x.trim()).filter(x=>x.startsWith('GiveAid.')))
      rows.push({runner,name,short:name.split('.').at(-1)})
  }
  return rows
}
export function vitestCatalog(read){
  const rows=[]
  for(const {name,file} of JSON.parse(read('vitest.log')))rows.push({runner:'vitest',file:file.split('/frontend/').at(-1),name,short:name})
  return rows
}
export function catalog(read, selectPilot=true){
  const rows=[...dotnetCatalog(read),...vitestCatalog(read)]
  for(const line of read('playwright.log').split(/\r?\n/).filter(x=>x.includes('[chromium] › '))){
    const [,file,...title]=line.split(' › ')
    rows.push({runner:'playwright',file:file.split(':')[0],name:title.join(' › '),short:title.at(-1)})
  }
  if(!selectPilot)return rows
  for(const [role,layers] of Object.entries(selection))layers.forEach((items,i)=>items.forEach((prefix,j)=>{
    const matches=rows.filter(x=>x.short.startsWith(prefix))
    if(matches.length!==1||matches[0].id)throw Error('Ambiguous or missing '+prefix)
    const layer=['unit','api','e2e'][i]
    Object.assign(matches[0],{id:[role,layer,j+1].join('-'),role,layer})
  }))
  return rows
}
export async function execute({dir,env,put,read,run}){
  const rows=catalog(read)
  put('inventory.json',rows)
  const cases=rows.filter(x=>x.id)
  put('manifest.json',cases)
  if(cases.length!==40)throw Error('Pilot selection mismatch')
  const selected=runner=>cases.filter(x=>x.runner===runner)
  const v=selected('vitest')
  const file=name=>resolve(dir,name)
  await run('components',process.execPath,['node_modules/vitest/vitest.mjs','run',...new Set(v.map(x=>x.file)),'--maxWorkers=2','--minWorkers=1','--testTimeout=10000','--hookTimeout=15000','--teardownTimeout=15000','--reporter=json','--outputFile='+file('components.json'),'-t',v.map(x=>escape(x.short)+'$').join('|')],300,'frontend',true)
  for(const runner of ['Tests','IntegrationTests']){
    const unit=runner==='Tests'
    const label=unit?'unit':'integration'
    const filter=[...new Set(selected(runner).map(x=>'FullyQualifiedName='+x.name.split('(')[0]))].join('|')
    await run(label,'dotnet',['test','backend/Tests/GiveAid.'+runner,'-c','Release','--no-build','--filter',filter,'--results-directory',file(label),'--logger','trx;LogFileName=result.trx','--collect:XPlat Code Coverage','--blame-hang-timeout',unit?'10s':'180s','--blame-hang-dump-type','none','--','RunConfiguration.MaxCpuCount=1','xUnit.MaxParallelThreads=1','DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,json'],unit?300:1200,'.',true)
  }
  await run('frontendBuild','pwsh',['-NoProfile','-Command','npm --prefix frontend run build'],600)
  env.PILOT_DIR=dir
  env.PILOT_PATTERN=selected('playwright').map(x=>escape(x.short)+'$').join('|')
  await run('browser','pwsh',['-NoProfile','-File','scripts/run-isolated-e2e.ps1','-Pilot'],1740,'.',true)
}
