import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { compare, html, normalize, previous, scopes, version } from './deslop-report.mjs'

const root = resolve(import.meta.dirname, '..')
const reports = join(root, 'test-results/deslop')
const image = 'redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe'
const binaryHash = '826911c967e26cbd3ba7e1e23232ef1892d20e815aa183e612c0db33620eb917'
const archiveHash = 'e14473cc75c707dbfb277cecebc336ba88de27412dfc534da69b24513ac98676'
const digest = data => createHash('sha256').update(data).digest('hex')
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n')

function command(name, args, allowed = [0], timeout = 60000) {
  const r = spawnSync(name, args, { cwd: root, encoding: 'utf8', windowsHide: true,
    timeout, maxBuffer: 64 * 1024 * 1024 })
  if (r.error) throw r.error
  if (!allowed.includes(r.status)) throw Error(name + ' (' + r.status + ') ' + r.stderr.slice(-1000))
  return r.stdout
}

async function prepareTool(work) {
  const dir = join(work, 'tools')
  mkdirSync(dir)
  const target = join(dir, 'deslop-please')
  const cache = join(reports, 'deslop-please-' + version)
  const prior = readdirSync(reports).filter(x => x.startsWith('scan-'))
    .map(x => join(reports, x, 'tool/deslop-please'))
  const valid = p => existsSync(p) && digest(readFileSync(p)) === binaryHash
  const source = [cache, ...prior].find(valid)
  if (source) copyFileSync(source, target)
  else {
    console.log('Tải công cụ / Downloading Deslop Please v' + version)
    const url = `https://github.com/deterministic-machines/deslop-please/releases/download/v${version}/deslop-please-x86_64-unknown-linux-musl-v${version}.tar.gz`
    const res = await fetch(url, { signal: AbortSignal.timeout(120000) })
    if (!res.ok) throw Error('Download failed: HTTP ' + res.status)
    const data = Buffer.from(await res.arrayBuffer())
    if (digest(data) !== archiveHash) throw Error('Invalid archive SHA-256')
    const archive = join(work, 'tool.tar.gz')
    writeFileSync(archive, data)
    command('tar', ['-xzf', archive, '-C', dir, 'deslop-please'])
  }
  if (!valid(target)) throw Error('Invalid binary SHA-256')
  if (source !== cache) {
    copyFileSync(target, join(work, 'cache'))
    renameSync(join(work, 'cache'), cache)
  }
  return dir
}

function snapshot(dir) {
  const files = command('git', ['ls-files', '-co', '--exclude-standard', '-z', '--',
    'frontend', 'scripts', 'deployment/android']).split('\0')
  const inventory = []
  for (const file of new Set(files)) {
    if (!file || /(^|\/)(node_modules|build|dist|test-results|coverage|playwright-report)\//.test(file)) continue
    const config = /^frontend\/(package\.json|tsconfig(\.\w+)?\.json|android\/app\/build\.gradle)$/.test(file)
    if (!config && !/\.(?:[mc]?[jt]sx?|java)$/.test(file)) continue
    const src = join(root, file)
    if (!existsSync(src) || !lstatSync(src).isFile()) continue
    const dest = join(dir, file)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(src, dest)
    if (!config) inventory.push(file)
  }
  for (const folder of [scopes.automation, scopes.proxy]) {
    save(join(dir, folder, 'package.json'), { name: 'giveaid-automation' })
  }
  return inventory.sort()
}

function scan(work, tools, output, scope, folder) {
  const lang = scope === 'android' ? 'java' : 'ts'
  console.log('  Quét / Scanning  ' + folder)
  const execute = format => {
    const result = command('docker', ['run', '--rm', '--network=none', '--read-only',
      '--cap-drop=ALL', '--security-opt=no-new-privileges', '--memory=1500m', '--memory-swap=1500m',
      '--cpus=2', '--pids-limit=80', '--user=65534:65534', '-e', 'RAYON_NUM_THREADS=2',
      '-v', tools + ':/tools:ro', '-v', join(work, 'src', folder) + ':/scan:ro', '-w', '/scan',
      '--entrypoint=/bin/busybox', image, 'timeout', '600', '/tools/deslop-please',
      '--lang', lang, '--' + format], [0, 1], 660000)
    const data = JSON.parse(result)
    save(join(output, 'raw', scope + '.' + format), data)
    return data
  }
  const findings = normalize(scope, execute('json'))
  const sarif = execute('sarif')
  const results = sarif.runs.flatMap(run => run.results ?? [])
  if (results.length !== findings.length || sarif.runs[0]?.tool.driver.version !== version) {
    throw Error('Inconsistent SARIF: ' + scope)
  }
  for (const result of results) {
    result.level = 'warning'
    for (const loc of [...result.locations ?? [], ...result.relatedLocations ?? []]) {
      const artifact = loc.physicalLocation?.artifactLocation
      if (artifact?.uri) artifact.uri = folder + '/' + artifact.uri
    }
  }
  return { findings, runs: sarif.runs }
}

async function main() {
  const start = Date.now()
  const stamp = new Date(start).toISOString().replace(/[-:.Z]/g, '').replace('T', '-')
  const id = 'scan-' + stamp.slice(0, 15) + '-' + stamp.slice(15)
  console.log('Deslop Please · v' + version + ' · ' + id)
  command('docker', ['version', '--format', '{{.Server.Version}}'])
  mkdirSync(reports, { recursive: true })
  const work = mkdtempSync(join(reports, '.work-'))
  const output = join(work, 'report')
  const dest = join(reports, id)
  try {
    const tools = await prepareTool(work)
    const inventory = snapshot(join(work, 'src'))
    mkdirSync(join(output, 'raw'), { recursive: true })
    save(join(output, 'inventory.json'), inventory)
    const findings = [], runs = [], counts = []
    for (const [scope, folder] of Object.entries(scopes)) {
      const part = scan(work, tools, output, scope, folder)
      findings.push(...part.findings)
      runs.push(...part.runs)
      counts.push({ scope, count: part.findings.length })
    }
    const baseline = previous(reports)
    const diff = compare(findings, baseline)
    const meta = { schema: 1, complete: true, id, version, started: new Date(start).toISOString(),
      baseline: baseline?.id ?? null, scopes: counts, total: findings.length, files: inventory.length,
      seconds: (Date.now() - start) / 1000 }
    save(join(output, 'findings.json'), findings)
    save(join(output, 'findings.sarif'), { version: '2.1.0', runs })
    save(join(output, 'comparison.json'), { baseline: meta.baseline, ...diff })
    save(join(output, 'summary.json'), meta)
    writeFileSync(join(output, 'index.html'), html(meta, diff))
    renameSync(output, dest)
    console.log('  Tệp / Files: ' + meta.files + ' · Cảnh báo / Findings: ' + meta.total)
    console.log(baseline ? '  So với / Compared to ' + baseline.id +
      ' · Mới / New: ' + diff.added.length + ' · Còn / Existing: ' + diff.existing.length +
      ' · Đã mất / Removed: ' + diff.removed.length : '  Mốc đầu tiên / Initial baseline')
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 3 })
  }
  const report = join(dest, 'index.html')
  console.log('  Báo cáo / Report: ' + report)
  if (!process.argv.includes('--no-open')) {
    const opener = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open'
    const result = spawnSync(opener, [report], { windowsHide: true, timeout: 10000 })
    if (result.error) console.warn(result.error.message)
  }
}

main().catch(error => {
  console.error('Không hoàn thành quét / Scan failed: ' + error.message)
  process.exitCode = 2
})
