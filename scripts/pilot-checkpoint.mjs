import {readFileSync,cpSync} from 'node:fs'
import {resolve} from 'node:path'

// Only completed, isolated batches can be reused. Browser fixtures must be rebuilt.
export function restoreBatch(previous,dir,name){
  if(!['components','unit','integration'].includes(name))return
  const read=(root,file)=>readFileSync(resolve(root,file),'utf8')
  for(const key of ['build-id','manifest.json']){
    if(read(previous,key)!==read(dir,key))throw Error('Checkpoint mismatch')
  }
  const saved=read(previous,'checkpoint.jsonl').split('\n').slice(0,-1).map(JSON.parse).find(s=>s.name===name)
  if(saved?.exit!==0)return
  const artifact=name==='components'?'components.json':name
  cpSync(resolve(previous,artifact),resolve(dir,artifact),{recursive:true})
  return saved
}
