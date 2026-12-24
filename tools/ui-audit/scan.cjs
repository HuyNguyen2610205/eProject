const fs = require('node:fs')
const {createHash} = require('node:crypto')
const dir = process.argv[2]
const detector = require.resolve('../../.agents/skills/unslop-anything/scripts/detect.js')
const digest = createHash('sha256').update(fs.readFileSync(detector)).digest('hex')
if (digest !== 'a8fe4a0348f0158965a4b9e61f8bb518059568c0276417b234c03bc4c8267258') throw Error('Review detector before updating')
const {scan,stackForFile} = require(detector)
const files = []
function collect(name) {
  for (const entry of fs.readdirSync(name,{withFileTypes:true})) {
    const file = name+'/'+entry.name
    if (entry.isDirectory() && (name !== 'frontend' || ['src','public','scripts','e2e'].includes(entry.name))) collect(file)
    if (entry.isFile() && stackForFile(file)) files.push(file)
  }
}
collect('frontend')
const start = Date.now()
const audit = scan(files,{includeTests:true,platform:'web'})
for (const hit of audit.findings) {
  hit.file = hit.file.replaceAll('\\','/')
  delete hit.snippet
}
const output = {tool:'unslop-anything@4.0.0',digest,files,ms:Date.now()-start,...audit}
fs.writeFileSync(dir+'/scan.json', JSON.stringify(output,null,2),{flag:'wx'})
console.log(audit.filesScanned,'/',files.length,'files;',audit.findings.length,'signals')
if (!files.length || audit.unreadable.length || audit.filesScanned/files.length < .95) process.exitCode = 1
