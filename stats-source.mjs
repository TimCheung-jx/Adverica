import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createRequire} from 'node:module'
const {unzipSync,strFromU8}=createRequire(import.meta.url)('./fflate.js')
const cache=new Map()

// Only approved archive paths reach this function. Versions are immutable.
export async function riskSummary(dir){
 if(cache.has(dir))return cache.get(dir)
 const files=unzipSync(await readFile(join(dir,'version.zip')),{filter:f=>f.name==='review.json'&&f.originalSize<=256*1024*1024})
 const {result}=JSON.parse(strFromU8(files['review.json']))
 const items=result.items.map(({q,status,decision,visual},i)=>({q:String(q),status,decision,visual:!!visual,i}))
 if(cache.size>=500)cache.delete(cache.keys().next().value)
 cache.set(dir,items)
 return items
}

export async function archiveResult(dir){
 const files=unzipSync(await readFile(join(dir,'version.zip')),{filter:f=>f.name==='review.json'&&f.originalSize<=256*1024*1024})
 const {result}=JSON.parse(strFromU8(files['review.json']))
 return result
}
