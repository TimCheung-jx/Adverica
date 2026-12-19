import {riskSummary} from './stats-source.mjs'
import {mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'
import {createReadStream,createWriteStream,existsSync,renameSync} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

export const library=fileURLToPath(new URL('../明鉴本地档案/',import.meta.url))
export const valid=id=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
export const versionPath=(root,id)=>existsSync(join(root,'team',id))?join(root,'team',id):join(root,id)
export async function archive(req,res,reply,root=library,user={},access){
 const store=user.name?join(root,'team'):root
 let temp
 try{
  await mkdir(store,{recursive:true,mode:0o700})
  const stats=req.url==='/api/archive/stats'
  if(stats||req.url==='/api/archive'){
   const list=[]
   for(const dir of new Set([root,store]))for(const id of await readdir(dir)){
    if(!valid(id)||!access.visible(id))continue
    const entry=JSON.parse(await readFile(join(dir,id,'index.json'),'utf8'))
    if(stats&&entry.reviewed){
     try{entry.fragments=await riskSummary(join(dir,id))}catch{entry.fragments=null}
    }
    list.push(entry)
   }
   if(stats&&!access.stillVisible(list))return reply(403,{error:'项目权限已变化，请重新加载'})
   return reply(200,list.sort((a,b)=>b.created-a.created))
  }
  if(req.url==='/api/archive/save'){
   const size=Number(req.headers['content-length'])
   if(!size||size>256*1024*1024)return reply(413,{error:'单版本限 256 MB，请拆分材料'})
   const meta=JSON.parse(decodeURIComponent(req.headers['x-project']))
   if(meta.parent!=null&&!valid(meta.parent))return reply(400,{error:'来源版本无效'})
   if(!['brand','product','sku','title','type'].every(k=>typeof meta[k]==='string'&&meta[k].trim()&&meta[k].length<=260))return reply(400,{error:'请补全项目字段'})
   const id=randomUUID(),entry={...meta,owner:user.name,id,created:Date.now(),size}
   temp=join(store,'.writing-'+id)
   await mkdir(temp,{mode:0o700})
   await pipeline(req,createWriteStream(join(temp,'version.zip'),{mode:0o600}))
   await writeFile(join(temp,'index.json'),JSON.stringify(entry),{mode:0o600})
   if(!access.commit(entry,()=>renameSync(temp,join(store,id)))){
    await rm(temp,{recursive:true,force:true})
    return reply(403,{error:'无权写入该项目或来源版本不属于此项目'})
   }
   temp=null
   return reply(200,entry)
  }
  const id=req.url.slice('/api/archive/'.length)
  if(!valid(id)||!access.visible(id))return reply(404,{error:'版本不存在'})
  const dir=versionPath(root,id)
  const entry=JSON.parse(await readFile(join(dir,'index.json'),'utf8'))
  res.writeHead(200,{'Content-Type':'application/zip','Content-Length':entry.size})
  await pipeline(createReadStream(join(dir,'version.zip')),res)
 }catch(e){
  if(temp)await rm(temp,{recursive:true,force:true}).catch(()=>{})
  if(!res.headersSent&&!res.destroyed)reply(500,{error:e.code==='ENOSPC'?'磁盘空间不足':'档案读写失败，请检查本地档案目录及权限'})
 }
}
