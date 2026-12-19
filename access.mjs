import {readdirSync,existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {valid} from './archive.mjs'

export const projectKey=m=>JSON.stringify([m.brand,m.product,m.sku])
export function accessStore(db,root){
 db.exec(`CREATE TABLE IF NOT EXISTS projects(k TEXT PRIMARY KEY, owner TEXT, readers TEXT NOT NULL DEFAULT '[]');
 CREATE TABLE IF NOT EXISTS versions(id TEXT PRIMARY KEY,k TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS inbox(seq INTEGER PRIMARY KEY, recipient TEXT, id TEXT, title TEXT, created INTEGER, seen INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS recipient_idx ON inbox(recipient,seq);`)
 const byKey=db.prepare('SELECT * FROM projects WHERE k=?')
 const lookup=db.prepare('SELECT k FROM versions WHERE id=?')
 const insert=db.prepare('INSERT OR IGNORE INTO projects(k,owner) VALUES (?,?)')
 const record=db.prepare('INSERT OR IGNORE INTO versions VALUES (?,?)')
 const keyOf=id=>lookup.get(id)?.k
 function register(m,owner){
  const k=projectKey(m)
  insert.run(k,owner||null)
  record.run(m.id,k)
 }
 // Existing versions retain their family; unowned single-user imports await administrator assignment.
 function migrate(){
  for(const dir of [root,join(root,'team')]){
   if(!existsSync(dir))continue
   for(const id of readdirSync(dir).sort()){
    if(!valid(id)||keyOf(id))continue
    const m=JSON.parse(readFileSync(join(dir,id,'index.json'),'utf8'))
    if(m.id===id)register(m,m.owner)
   }
  }
 }
 function permissions(user){
  const all=db.prepare('SELECT * FROM projects').all()
  const tasks=db.prepare('SELECT state FROM tasks').all().map(r=>JSON.parse(r.state))
  const assigned=new Set(tasks.filter(t=>[t.owner,...t.reviewers].includes(user.name)).map(t=>keyOf(t.id)))
  const projects=all.filter(p=>user.role==='管理员'||p.owner===user.name||JSON.parse(p.readers).includes(user.name)||assigned.has(p.k))
  const keys=new Set(projects.map(p=>p.k))
  const visible=id=>keys.has(keyOf(id))
  return {projects,visible,tasks:tasks.filter(t=>visible(t.id))}
 }
 function saveAllowed(m,user){
  const k=projectKey(m),p=byKey.get(k)
  return user.role==='市场'&&(!p||p.owner===user.name)&&(!m.parent||keyOf(m.parent)===k)
 }
 function share(data,user,check){
  check(valid(data.id))
  const k=keyOf(data.id),p=k&&byKey.get(k)
  check(p&&(user.role==='管理员'||user.name===p.owner))
  const owner=p.owner||data.owner
  check(typeof owner==='string'&&db.prepare("SELECT 1 FROM members WHERE name=? AND role='市场' AND active=1").get(owner),'请选择市场负责人')
  check(Array.isArray(data.readers)&&data.readers.every(name=>typeof name==='string'&&db.prepare('SELECT 1 FROM members WHERE name=? AND active=1').get(name)),'请选择有效成员')
  db.prepare('UPDATE projects SET owner=?,readers=? WHERE k=?').run(owner,JSON.stringify([...new Set(data.readers)]),k)
 }
 function notify(t,title){
  const recipient=t.stage===-1||t.stage===3?t.owner:t.reviewers[t.stage]
  if(recipient)db.prepare('INSERT INTO inbox(recipient,id,title,created) VALUES (?,?,?,?)').run(recipient,t.id,title,Date.now())
 }
 function messages(user,visible){
  return db.prepare('SELECT seq,id,title,created,seen FROM inbox WHERE recipient=? ORDER BY seq DESC').all(user.name).filter(n=>{
   if(visible(n.id))return true
   n.law=['法规','法务'].includes(user.role)&&!!db.prepare('SELECT 1 FROM law_changes WHERE id=?').get(n.id)
   return n.law
  })
 }
 return {migrate,register,saveAllowed,share,permissions,notify,messages,keyOf,owner:id=>byKey.get(keyOf(id))?.owner}
}
