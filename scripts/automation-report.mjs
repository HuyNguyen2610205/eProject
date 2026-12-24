import {readFileSync,writeFileSync,renameSync,existsSync,globSync} from 'node:fs'
import {resolve} from 'node:path'
import {digest} from './automation-plan.mjs'
export const read=p=>readFileSync(p,'utf8').replace(/^\uFEFF/,'')
export const json=p=>JSON.parse(read(p))
export function save(p,data) {
  const tmp=p+'.'+process.pid+'.tmp'
  writeFileSync(tmp,typeof data==='string'?data:JSON.stringify(data,null,2),{flush:true})
  renameSync(tmp,p)
}
export function lines(p) {
  if(!existsSync(p)) return []
  const data=read(p)
  return data.slice(0,data.lastIndexOf('\n')+1).trim().split(/\r?\n/).filter(Boolean).map(JSON.parse)
}
const encode=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function restore(root,batch,job,build,events) {
  const path=resolve(root,job.name+'.checkpoint.json')
  const commits=events.filter(x=>x.action==='commit' && x.record.name===job.name)
  if(!commits.length&&!existsSync(path))return null
  const [entry]=commits
  if(commits.length!==1||entry.hash!==digest(JSON.stringify(entry.record)))throw Error('Invalid journal '+job.name)
  const r=entry.record
  if(r.build!==build||r.batch!==batch.number||r.name!==job.name||
    r.matched.map(t=>t.id).join()!==job.tests.map(t=>t.id).join()||
    digest(readFileSync(r.artifact))!==r.hash)
    throw Error('Invalid checkpoint '+job.name)
  if(!existsSync(path)||read(path)!==JSON.stringify(r,null,2))save(path,r)
  return r
}
export function publish(root,meta,records) {
  const path=p=>resolve(root,p)
  const tests=records.flatMap(r=>r.matched.map(t=>({...t,batch:r.batch,job:r.name,evidence:r.artifact})))
  const samples=globSync('attempt-*/resources.jsonl',{cwd:root}).flatMap(p=>lines(path(p)))
  const bugs=tests.filter(t=>t.status==='failed').map(t=>({...t,...(t.id==='B01-027'?
    {source:'Ứng dụng',severity:'Low',note:'Kiểm tra mốc cuối tháng hết hạn thẻ giả lập'}:
    {source:'Chưa xác định',severity:'Chờ phân loại',note:'Kiểm tra bằng chứng gốc'})}))
  const stats={passed:tests.filter(t=>t.status==='passed').length,failed:bugs.length,
    other:tests.filter(t=>!['passed','failed'].includes(t.status)).length,pending:meta.total-tests.length}
  const metrics=samples.length?{samples:samples.length,cpuAvg:+(samples.reduce((a,s)=>a+s.cpu,0)/samples.length).toFixed(2),
    cpuPeak:Math.max(...samples.map(s=>s.cpu)),freeGiBMin:Math.min(...samples.map(s=>s.freeGiB)),
    dockerPeak:Math.max(...samples.map(s=>s.dockerPct)),diskGiBMin:Math.min(...samples.map(s=>s.diskGiB))}:{}
  const events=lines(path('journal.jsonl'))
  const durations=events.filter(x=>x.action==='duration')
  const summary={...meta,...stats,metrics,updated:new Date(),elapsedSeconds:(Date.now()-meta.start)/1000,
    batchSeconds:durations.reduce((s,d)=>s+d.ms,0)/1000,
    workerHistory:events.filter(x=>['batch','pause','increase','recovered'].includes(x.action)),
    jobs:records.map(({matched,...r})=>({...r,count:matched.length}))}
  save(path('cases.json'),tests)
  save(path('bugs.json'),bugs)
  save(path('summary.json'),summary)
  save(path('index.html'),'<!doctype html><meta charset="utf-8"><title>GiveAid QA</title>'+
    '<style>body{font:16px system-ui;margin:4%;color:#18392f}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}pre{white-space:pre-wrap}.failed{background:#fee}</style>'+
    '<h1>GiveAid · '+encode(meta.id)+'</h1><pre>'+encode(JSON.stringify({...summary,jobs:undefined},null,2))+
    '</pre><h2>Ghi nhận lỗi</h2><pre>'+encode(JSON.stringify(bugs,null,2))+'</pre><h2>Kết quả</h2>'+
    '<table><tr><th>Lô<th>ID<th>Bài kiểm thử<th>Giây<th>Kết quả</tr>'+
    tests.map(t=>'<tr class="'+encode(t.status)+'">'+[t.batch,t.id,t.title,t.seconds,t.status].map(x=>'<td>'+encode(x)+'</td>').join('')+'</tr>').join('')+'</table>')
  const progress=meta.total?Math.floor(100*tests.length/meta.total):0
  const elapsed=Math.round(summary.elapsedSeconds)
  const done=tests.length-(meta.reused??0)
  const eta=done>0 && !meta.reused && stats.pending?' | Còn khoảng '+Math.ceil(elapsed*stats.pending/done/60)+' phút':''
  console.log(meta.state+' | Lô '+meta.batch+'/'+(meta.batches??'?')+' | '+tests.length+'/'+meta.total+' ('+progress+'%) | Đạt '+stats.passed+
    ' | Trượt '+stats.failed+' | Khác '+stats.other+' | Chờ '+stats.pending+' | '+elapsed+' giây'+eta)
  return summary
}
