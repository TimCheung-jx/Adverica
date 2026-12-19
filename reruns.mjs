import {readdir,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import book from './daily-chem.cn.json' with {type:'json'}
import {createEngine} from './engine.js'
import {evaluate,decide} from './evaluate.mjs'
import {valid,versionPath} from './archive.mjs'
import {archiveResult} from './stats-source.mjs'
import {affected} from './clauses.mjs'

const engine=v=>createEngine({...book,...v},evaluate,decide)
function findings(run){
 const rows=[]
 function add(r,q){
  if(r.result!=='SKIP')rows.push({id:r.id,name:r.name,q,status:r.result,remedy:r.remedy,references:r.references})
 }
 for(const r of run.sku||[])add(r,'产品核验')
 if(run.pack)for(const r of run.label||[])add(r,'包装标注')
 for(const it of run.items)for(const r of it.checks||it.hits||[])add(r,it.q)
 return rows
}
function recheck(original,e){
 const run=e.analyze(original.input)
 run.pack=!!original.pack||original.media?.type==='pack'
 if(run.pack)for(const it of run.items){
  it.facts['属于牙膏标签内容']=true
  it.packageFlag=it.category==='C'&&run.facts['属于儿童产品']&&/食品级|可食用/.test(it.q)&&!/不可食用|非食品级/.test(it.q)
  e.refreshItem(it)
 }
 return findings(run)
}
export async function impact(root,key,changes,proposed,until=Infinity){
 const projects=[],failed=[],e=proposed&&engine(proposed)
 const relevant=r=>changes?affected(r,key,changes).length:r.references.some(a=>a.source===key)
 for(const dir of [root,join(root,'team')]){
  let ids
  try{ids=await readdir(dir)}catch(err){if(err.code==='ENOENT')continue;throw err}
  for(const id of ids.filter(valid)){
   try{
    const path=join(dir,id),meta=JSON.parse(await readFile(join(path,'index.json'),'utf8'))
    if(!meta.reviewed||meta.created>until)continue
    const run=await archiveResult(path)
    const rules=new Set(findings(run).filter(relevant).map(r=>r.id))
    if(e)for(const r of recheck(run,e).filter(relevant))rules.add(r.id)
    if(rules.size)projects.push({id,rules:[...rules]})
   }catch{failed.push(id)}
  }
 }
 return {projects,failed}
}
export function reruns(db,root,edition,wake){
 db.exec(`CREATE TABLE IF NOT EXISTS batches(change TEXT PRIMARY KEY,n INTEGER,at INTEGER,status TEXT);
 CREATE TABLE IF NOT EXISTS reruns(change TEXT,project TEXT,status TEXT,result TEXT,PRIMARY KEY(change,project));`)
 const batch=id=>db.prepare('SELECT * FROM batches WHERE change=?').get(id)
 const rows=id=>db.prepare('SELECT project,status FROM reruns WHERE change=?').all(id)
 const enqueue=(id,n,at)=>db.prepare("INSERT INTO batches VALUES(?,?,?,'准备中')").run(id,n,at)
 const progress=(id,visible)=>{
  const b=batch(id)
  if(!b)return
  return {...b,rows:rows(id).filter(r=>visible(r.project))}
 }
 const results=project=>db.prepare('SELECT r.change,r.status,r.result,b.at,b.n FROM reruns r JOIN batches b ON b.change=r.change WHERE project=? ORDER BY b.at DESC').all(project).map(r=>({...r,result:JSON.parse(r.result)}))
 function retry(id,visible){
  const b=batch(id)
  if(!b)return
  if(b.status==='扫描失败'){db.prepare("UPDATE batches SET status='准备中' WHERE change=?").run(id);return}
  for(const row of rows(id))if(row.status==='失败'&&visible(row.project))db.prepare("UPDATE reruns SET status='排队中' WHERE change=? AND project=?").run(id,row.project)
 }
 let busy=false,closed=false
 async function drain(){
  if(busy||closed)return
  busy=true
  try{
   const b=db.prepare("SELECT * FROM batches WHERE status='准备中' ORDER BY at LIMIT 1").get()
   if(b){
    try{
     const c=JSON.parse(db.prepare('SELECT body FROM law_changes WHERE id=?').get(b.change).body)
     const scope=await impact(root,c.key,c.diff,edition(b.n),b.at)
     if(closed)return
     db.exec('BEGIN IMMEDIATE')
     try{
      const insert=db.prepare("INSERT OR IGNORE INTO reruns VALUES(?,?,'排队中',NULL)")
      for(const id of [...scope.projects.map(p=>p.id),...scope.failed])insert.run(b.change,id)
      db.prepare("UPDATE batches SET status='已建批次' WHERE change=?").run(b.change)
      db.exec('COMMIT')
     }catch(err){db.exec('ROLLBACK');throw err}
    }catch{if(!closed)db.prepare("UPDATE batches SET status='扫描失败' WHERE change=?").run(b.change)}
   }
   if(closed)return
   const jobs=db.prepare("SELECT * FROM reruns WHERE status='排队中' LIMIT 8").all()
   for(const j of jobs){
    let result=null
    try{
     const active=edition(batch(j.change).n)
     const original=await archiveResult(versionPath(root,j.project))
     const before=findings(original),after=recheck(original,engine(active))
     result=JSON.stringify({version:active.version,previous:original.ruleVersion||book.version,at:Date.now(),before,after})
    }catch{}
    if(closed)return
    db.prepare("UPDATE reruns SET status=?,result=? WHERE change=? AND project=? AND status='排队中'").run(result?'已重审':'失败',result,j.change,j.project)
   }
   if(b||jobs.length){db.exec('UPDATE changes SET n=n+1 WHERE id=1');wake()}
  }finally{busy=false}
 }
 const timer=setInterval(()=>drain().catch(()=>console.error('重审队列处理失败')),1500)
 timer.unref()
 return {progress,enqueue,results,retry,close(){closed=true;clearInterval(timer)}}
}
