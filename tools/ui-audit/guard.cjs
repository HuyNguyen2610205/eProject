const fs = require('node:fs')
const { createHash } = require('node:crypto')
const [, , dir, phase] = process.argv
const snapshot = {}
function visit(file) {
  const stat = fs.lstatSync(file)
  if (stat.isSymbolicLink()) throw Error('Unexpected symlink '+file)
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(file)) visit(file+'/'+name)
  } else snapshot[file] = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}
for (const file of ['src','public','index.html','DESIGN.md','package.json','package-lock.json','vite.config.ts']) visit('frontend/'+file)
visit('.unslop-anything/chart.md')
fs.writeFileSync(dir+'/'+phase+'.json',JSON.stringify(snapshot,null,2),{flag:'wx'})
if (phase === 'after' && JSON.stringify(snapshot,null,2)!==fs.readFileSync(dir+'/before.json','utf8')) throw Error('Protected files changed')
