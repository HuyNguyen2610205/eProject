import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const version = '0.3.0'
export const scopes = {
  frontend: 'frontend',
  automation: 'scripts',
  android: 'frontend/android/app',
  proxy: 'deployment',
}

export function normalize(scope, report) {
  if (!Array.isArray(report.diagnostics) || report.count !== report.diagnostics.length ||
      report.ok !== (report.count === 0)) throw Error('Invalid scan result: ' + scope)
  return report.diagnostics.map(d => {
    if (![d.lint, d.key, d.message].every(x => typeof x === 'string' && x)) {
      throw Error('Invalid diagnostic: ' + scope)
    }
    const file = d.lint === 'wide-directory' ? d.key : d.file
    const location = file ? scopes[scope] + '/' + file + (d.line && file === d.file ? ':' + d.line : '') : d.key
    return { ...d, scope, location, fingerprint: JSON.stringify([scope, d.lint, d.key]) }
  })
}

export function previous(directory) {
  const candidates = []
  for (const id of readdirSync(directory).filter(x => /^scan-\d{8}-\d{6}(-\d+)?$/.test(x))) {
    const read = file => JSON.parse(readFileSync(join(directory, id, file), 'utf8'))
    try {
      const meta = read('summary.json')
      // The original manual audit wrote a tool label instead of a schema version.
      const legacy = meta.tool === 'Deslop Please ' + version && meta.covered > 0 &&
        meta.scopes?.length === Object.keys(scopes).length && meta.scopes.every(s => s.count === s.sarif)
      if (!legacy && (meta.schema !== 1 || meta.version !== version || !meta.complete)) continue
      const time = Date.parse(legacy ? meta.date : meta.started)
      if (Number.isFinite(time)) candidates.push({ id, time, read, total: meta.total })
    } catch {
      // Interrupted, incomplete or unreadable runs must never replace a valid baseline.
    }
  }
  for (const { id, read, total } of candidates.sort((a,b) => b.time - a.time)) {
    try {
      const findings = Object.keys(scopes).flatMap(s => normalize(s, read('raw/' + s + '.json')))
      if (findings.length === total) return { id, findings }
    } catch {
      // Fall back to the next complete scan if any raw output is missing.
    }
  }
  return null
}

export function compare(current, baseline) {
  const pending = new Map()
  for (const item of baseline?.findings ?? []) {
    if (!pending.has(item.fingerprint)) pending.set(item.fingerprint, [])
    pending.get(item.fingerprint).push(item)
  }
  const diff = { initial: [], added: [], existing: [], removed: [] }
  for (const item of current) {
    if (!baseline) diff.initial.push(item)
    else if (pending.get(item.fingerprint)?.pop()) diff.existing.push(item)
    else diff.added.push(item)
  }
  diff.removed = [...pending.values()].flat()
  return diff
}

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function html(meta, diff) {
  const labels = { initial: 'Mốc ban đầu', added: 'Mới', existing: 'Còn tồn tại', removed: 'Không còn ghi nhận' }
  const groups = Object.entries(diff).filter(([key]) => meta.baseline ? key !== 'initial' : key === 'initial')
  return `<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GiveAid · Deslop ${meta.id}</title>
<style>
body{font:16px/1.55 system-ui;background:#f4f6f1;color:#193f34;max-width:980px;margin:auto;padding:22px}
header,article{padding:24px;border-radius:16px;background:white;margin:12px 0}
header{background:#153f33;color:white}h1{font:36px Georgia;margin:14px 0}a{color:inherit}
nav{display:flex;gap:14px;flex-wrap:wrap;margin:20px 0}nav a{padding:10px;background:#dfede5;border-radius:9px}
article{border-left:4px solid #91a6a0;overflow-wrap:anywhere}.added{border-color:#cf7a24}.removed{border-color:#32976a}
code{display:block;margin-top:5px}summary{cursor:pointer}small{overflow-wrap:anywhere}
</style>
<header>GIVEAID　/　DESLOP PLEASE v${version}　/　${meta.id}
<h1>${meta.total} cảnh báo</h1>${meta.files} tệp nguồn · ${meta.seconds} giây · Chỉ tham khảo
<p>${meta.baseline ? 'So với <a href="../'+meta.baseline+'/index.html">'+meta.baseline+'</a>' : 'Lượt đầu tiên, chưa có mốc so sánh.'}</p></header>
<nav>${groups.map(([k, rows]) => `<a href="#${k}">${labels[k]} · ${rows.length}</a>`).join('')}
<a href="findings.json">JSON</a><a href="comparison.json">So sánh</a><a href="findings.sarif">SARIF</a><a href="inventory.json">Danh mục</a></nav>
<p>${meta.scopes.map(s => s.scope+' · '+s.count).join('　/　')}</p>
<small>Ghép theo nhóm quét, quy tắc và khóa Deslop, bỏ qua thay đổi số dòng. Đổi tên hoặc di chuyển có thể tạo cặp mất và mới. Cảnh báo biến mất chưa chứng minh lỗi đã được sửa. Chỉ phân tích JS, TS, JSX, TSX và Java. Không chạy test hay sửa mã.</small>
${groups.map(([key, rows]) => `<section id="${key}"><h2>${labels[key]} · ${rows.length}</h2>
${rows.map(row => `<article class="${key}"><b>${escape(row.lint)}</b><code>${escape(row.location)}</code>
<p>${escape(row.message)}</p><details><summary>Chi tiết</summary>${(row.notes ?? []).map(escape).join('<br>')}</details></article>`).join('')}</section>`).join('')}
</html>`
}
