const fs = require('node:fs')
const [, ,dir,mode] = process.argv
const read = name => fs.readFileSync(dir+'/'+name,'utf8')
const has = name => fs.existsSync(dir+'/'+name)
const load = name => JSON.parse(read(name))
const rows = fs.readdirSync(dir).filter(n=>/^(guest|member|philanthropist|admin)-.*\.json$/.test(n)).map(load)
const scan = has('scan.json') ? load('scan.json') : null
const hits = scan?.findings || []
const samples = has('resources.jsonl') ? read('resources.jsonl').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse) : []
const resources = samples.length ? {
  samples:samples.length, maxCPU:Math.max(...samples.map(r=>r.cpu)),
  minFreeGiB:Math.min(...samples.map(r=>r.freeGiB)),
  minDiskGiB:Math.min(...samples.map(r=>r.diskGiB)), maxDockerPct:Math.max(...samples.map(r=>r.dockerPct))
} : null
const countBy = (list,key) => Object.fromEntries(Object.entries(Object.groupBy(list,key)).map(([k,v])=>[k,v.length]).sort((a,b)=>b[1]-a[1]))
const guard = has('after.json') && read('before.json')===read('after.json')
const captured = rows.filter(r=>r.ok && has(r.id+'.png'))
const retries = captured.filter(r=>!r.keyboard && has('retry/'+r.id+'.json')).map(r=>{
  const attempt = load('retry/'+r.id+'.json')
  if (attempt.id !== r.id || attempt.url !== r.url || attempt.lang !== r.lang ||
      attempt.width !== r.width || attempt.height !== r.height || attempt.role !== r.role) {
    throw Error('Retry does not match original case')
  }
  return attempt
})
const recovered = retries.filter(r=>r.ok && r.keyboard && has('retry/'+r.id+'.png'))
const summary = {
  mode, guard, protectedFiles:Object.keys(load('before.json')).length,
  elapsedSeconds:Math.round((fs.statSync(dir+'/after.json').mtimeMs-fs.statSync(dir+'/before.json').mtimeMs)/1000),
  resources,captured:captured.length,roles:countBy(captured,r=>r.role),
  stable:captured.filter(r=>r.stable).length,
  keyboardPassed:captured.filter(r=>r.keyboard).length,
  keyboardRecovered:recovered.map(r=>r.id),
  keyboardAfterRetries:captured.filter(r=>r.keyboard).length + recovered.length,
  tabletContrast:captured.filter(r=>r.contrast).map(({lang,contrast})=>({lang,...contrast})),
  stableFirstPair:captured.filter(r=>r.stable && (r.comparisons??1)===1).length,
  missingLabels:captured.filter(r=>r.unlabelled?.length).length,
  overflow:captured.filter(r=>r.overflow>1).length, unnamed:captured.filter(r=>r.unnamed).length,
  broken:captured.filter(r=>r.broken).length, errors:rows.reduce((n,r)=>n+r.errors,0),
  scanned:scan?.filesScanned, eligible:scan?.files.length, signals:hits.length,
  affected:new Set(hits.map(h=>h.file)).size, severity:countBy(hits,h=>h.severity), rules:countBy(hits,h=>h.rule)
}
console.log(summary)
const escape = value => String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const table = (heads,body)=>'<table><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+
  body.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</table>'
const html = [
  '<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>GiveAid · UI audit</title>',
  '<style>body{font:16px/1.5 system-ui;color:#18352a;margin:4vw}th,td{padding:8px;text-align:left;border-bottom:1px solid #ddd}th{background:#e3eee7}pre{white-space:pre-wrap}a{color:#2d7b56}</style>',
  '<h1>GiveAid · Unslop Anything 4.0.0</h1>',
  '<p>Cảnh báo cần xác minh. Ảnh chụp trên dữ liệu thử, chưa phê duyệt làm chuẩn. Số lượng ảnh ổn định dựa trên hai lần chụp liên tiếp. Ảnh ngoài danh sách cho phép có thể bị chặn.</p>',
  '<a href="report.json">JSON</a><pre>'+escape(JSON.stringify(summary,null,2))+'</pre>',
  has('review.md') ? '<h2>Đối chiếu thủ công</h2><pre>'+escape(read('review.md'))+'</pre>' : '',
  rows.length ? table(['Ảnh','Tiêu đề','Tràn ngang (px)','Nút thiếu tên','Trường chưa gắn nhãn','Ảnh lỗi','Yêu cầu chặn','Ổn định','ms'],
    rows.map(r=>[r.ok?'<a href="'+escape(r.id)+'.png">'+escape(r.id)+'</a>':escape(r.id)+' FAILED',escape(r.heading),r.overflow,escape(r.icons?.join(', ') || r.unnamed),escape(r.unlabelled?.join(', ')),r.broken,r.blocked,r.stable,r.ms])) : '',
  scan ? '<h2>Quét mã · <a href="scan.json">JSON</a></h2>'+table(['Mức','Quy tắc','Vị trí','Nhận xét tự động'],
    hits.map(h=>[h.severity,h.rule,escape(h.file)+':'+h.line,escape(h.message)])) : '',
  '</html>'
]
fs.writeFileSync(dir+'/report.json',JSON.stringify({summary,rows,retries,review:has('review.md') ? read('review.md') : undefined},null,2))
fs.writeFileSync(dir+'/index.html',html.join('\n'))
if (!guard || has('halt') || (mode!=='Scan' && captured.length!==48) || (mode!=='Pilot' && !scan)) process.exitCode=1
