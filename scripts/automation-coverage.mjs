import {createRequire} from 'node:module'
import {resolve,dirname} from 'node:path'
import {globSync} from 'node:fs'
import {json,save} from './automation-report.mjs'
const require=createRequire(resolve('frontend/package.json'))

// Apply one file policy to historical and new raw artifacts. Keep authored
// migrations and compiler-generated state machines mapped to source files.
export function generatedSource(file){
  const path=file.replaceAll('\\','/')
  return /\.(?:g|g\.i|generated)\.cs$/i.test(path) ||
    /(?:^|\/)Migrations\/[^/]+(?:\.Designer|ModelSnapshot)\.cs$/i.test(path) ||
    /\.generated\.tsx?$/i.test(path)
}

export function mergeCoverage(root,records) {
  const front=require('istanbul-lib-coverage').createCoverageMap({})
  const backend=new Map()
  const missing=[]
  const excluded=new Set()
  function included(path){
    if(!generatedSource(path))return true
    excluded.add(path.replaceAll('\\','/').replace(/^.*\/(backend|frontend)\//,'$1/'))
    return false
  }
  for(const r of records){
    const cwd=dirname(r.artifact)
    if(r.matched[0].runner==='playwright')continue
    if(r.matched[0].runner==='vitest'){
      const [path]=globSync('coverage/coverage-final.json',{cwd})
      if(!path) missing.push(r.name)
      else front.merge(Object.fromEntries(Object.entries(json(resolve(cwd,path))).filter(([file])=>included(file))))
      continue
    }
    const [file]=globSync('*/coverage.json',{cwd})
    if(!file){missing.push(r.name);continue}
    for(const [module,files] of Object.entries(json(resolve(cwd,file)))){
      if(!backend.has(module))backend.set(module,{lines:new Map(),branches:new Map(),methods:new Map()})
      const m=backend.get(module)
      const add=(map,key,n)=>map.set(key,Boolean(map.get(key)||n))
      for(const [path,types] of Object.entries(files)){
        if(!included(path))continue
        for(const [type,methods] of Object.entries(types))
          for(const [method,data] of Object.entries(methods)){
            const id=[path,type,method].join('|')
            for(const [line,hits] of Object.entries(data.Lines))add(m.lines,path+'|'+line,hits)
            for(const b of data.Branches)add(m.branches,[id,b.Line,b.Offset,b.EndOffset,b.Path,b.Ordinal].join('|'),b.Hits)
            if(Object.keys(data.Lines).length)add(m.methods,id,Object.values(data.Lines).some(n=>n>0))
          }
      }
    }
  }
  const modules={}
  for(const [name,metrics] of backend){
    modules[name]={}
    for(const [key,values] of Object.entries(metrics)){
      const covered=[...values.values()].filter(Boolean).length
      modules[name][key]={covered,total:values.size,pct:values.size?+(100*covered/values.size).toFixed(2):null}
    }
  }
  if(front.files().length){
    const ctx=require('istanbul-lib-report').createContext({dir:resolve(root,'coverage'),coverageMap:front})
    require('istanbul-reports').create('html').execute(ctx)
  }
  const coverage={frontend:front.getCoverageSummary().toJSON(),backend:modules,missing,excluded:[...excluded].sort()}
  save(resolve(root,'coverage.json'),coverage)
  return coverage
}
