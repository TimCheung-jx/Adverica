import {playbook} from './playbook.mjs'
import {reminders} from './reminders.mjs'
import {accessStore} from './access.mjs'
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import {versionPath,valid} from './archive.mjs'
const require=createRequire(import.meta.url)
const {unzipSync,strFromU8}=require('./fflate.js')
const steps=['研发','法规','法务']
class Refusal extends Error{}
function check(ok,msg='没有此操作权限'){if(!ok)throw new Refusal(msg)}
const profile=({name,role,active})=>({name,role,active})
const secret=()=>randomBytes(32).toString('hex')
function source(root,id){
 check(valid(id),'版本编号无效')
 const dir=versionPath(root,id)
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8'))
 check(meta.id===id&&meta.reviewed===true,'请先保存完整审查版本')
 const files=unzipSync(readFileSync(join(dir,'version.zip')),{filter:f=>f.name==='review.json'&&f.originalSize<=256*1024*1024})
 const {result}=JSON.parse(strFromU8(files['review.json']))
 check(Array.isArray(result?.items),'未找到审查明细')
 return {meta,claims:result.items.map(it=>String(it.q).slice(0,500)),risks:result.items.filter(it=>it.status==='BLOCK').length}
}
export function teamService(root,request=fetch,local=true){
 const file=join(root,'team.sqlite'),sessions=new Map(),attempts=new Map()
 let rules,db,acl,alerts,stopAlerts
 const waiting=new Set()
 const wake=()=>{for(const done of [...waiting])done()}
 function watch(req,res,reply,cursor){
  const done=()=>{
   cleanup()
   if(res.destroyed)return
   if(!current(req))return reply(401,{error:'会话已失效'})
   reply(200,{cursor:revision()})
  }
  const cleanup=()=>{clearInterval(poll);clearTimeout(timer);waiting.delete(done);res.off('close',cleanup)}
  const timer=setTimeout(done,20000)
  const poll=setInterval(()=>{if(cursor!==revision())done()},1000)
  res.once('close',cleanup)
  waiting.add(done)
  if(cursor!==revision())done()
 }
 const revision=()=>db.prepare('SELECT n FROM changes WHERE id=1').get().n
 const changed=()=>db.exec('UPDATE changes SET n=n+1 WHERE id=1')
 function connect(create=false){
  if(db||!create&&!existsSync(file))return
  mkdirSync(root,{recursive:true,mode:0o700})
  const {DatabaseSync}=require('node:sqlite')
  db=new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS members(name TEXT PRIMARY KEY, role TEXT, active INTEGER, salt TEXT, hash BLOB); CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, state TEXT); CREATE TABLE IF NOT EXISTS changes(id INTEGER PRIMARY KEY,n INTEGER); INSERT OR IGNORE INTO changes VALUES (1,0)')
  acl=accessStore(db,root)
  if(enabled())acl.migrate()
  alerts=reminders(db,acl)
  rules=playbook(db,root,alerts,check,request,wake,local)
  stopAlerts=alerts.start()
 }
 const member=name=>db.prepare('SELECT * FROM members WHERE name=?').get(name)
 const enabled=()=>!!db?.prepare('SELECT 1 FROM members LIMIT 1').get()
 const readTask=id=>JSON.parse(db.prepare('SELECT state FROM tasks WHERE id=?').get(id)?.state||'null')
 const write=t=>db.prepare('INSERT OR REPLACE INTO tasks VALUES (?,?)').run(t.id,JSON.stringify(t))
 function current(req){
  const key=req.headers.authorization,session=sessions.get(key)
  if(!session||session.until<=Date.now()){sessions.delete(key);return}
  const user=member(session.name)
  if(user?.active)return profile(user)
 }
 function credentials(data,role){
  const {name,password}=data
  check(typeof name==='string'&&/^[\p{L}\p{N}._-]{1,32}$/u.test(name),'账号限 1–32 个中英文字、数字、点、横线或下划线')
  check(typeof password==='string'&&password.length>=10&&password.length<=128,'密码需 10–128 个字符')
  check(!member(name),'账号已存在')
  const salt=secret()
  db.prepare('INSERT INTO members VALUES (?,?,1,?,?)').run(name,role,salt,scryptSync(password,salt,64))
 }
 function preceding(meta){
  let parent=meta.parent
  const visited=new Set()
  while(valid(parent)&&!visited.has(parent)){
   visited.add(parent)
   const path=join(versionPath(root,parent),'index.json')
   if(!existsSync(path))break
   const base=JSON.parse(readFileSync(path,'utf8'))
   if(!['brand','product','sku'].every(k=>base[k]===meta[k]))break
   const task=readTask(parent)
   if(task)return task
   parent=base.parent
  }
 }
 function transition(data,user){
  const {id,op}=data
  check(typeof id==='string','请选择版本')
  check(valid(id)&&acl.permissions(user).visible(id),'无权访问该项目')
  let task=readTask(id)
  const note=typeof data.note==='string'?data.note.trim():''
  check(note.length<=1200,'意见限 1200 字')
  const log=(t,action,extra={})=>t.events.push({action,at:Date.now(),actor:user.name,role:user.role,note,...extra})
  function assigned(name,role){
   const person=typeof name==='string'&&member(name)
   check(person?.active&&person.role===role,'请选择有效的'+role+'负责人')
   return name
  }
  if(op==='submit'){
   check(user.role==='市场'&&!task,'只允许市场提交尚未送审的版本')
   const {meta,claims,risks}=source(root,id)
   check(acl.owner(id)===user.name,'仅项目负责人可提交')
   const reviewers=steps.map((role,i)=>assigned(data.reviewers?.[i],role))
   const previous=preceding(meta)
   task={id,owner:user.name,reviewers,claims,risks,stage:0,events:[]}
   if(previous?.stage===-1){
    check(previous.owner===user.name&&!previous.next,'退回任务已重提或不属于当前账号')
    previous.next=id;task.previous=previous.id;log(previous,'已重提',{target:id});write(previous)
   }
   log(task,task.previous?'提交复审':'提交审查',{target:reviewers.join(' → ')})
  }else{
   check(task&&task.events.length===data.revision,'任务已更新，请刷新后重试')
   const stage=task.stage,role=steps[stage],handler=task.reviewers[stage]
   check(role,'任务已退回或已放行，不能继续操作')
   if(op==='urge'){
    check(user.role==='管理员'||user.name===task.owner)
    check(!task.urged||Date.now()-task.urged>=1800000,'同一节点手动催办间隔为 30 分钟')
    task.urged=Date.now()
    log(task,'手动催办',{target:handler})
   }else if(op==='assign'){
    check(user.role==='管理员'||user.name===task.owner)
    check(data.target!==handler,'请选择其他负责人')
    task.reviewers[stage]=assigned(data.target,role)
    log(task,'改派'+role,{target:handler+' → '+data.target})
   }else{
    check(note,'请填写批注或审批意见')
    if(op==='comment'){
     check(user.name===task.owner||task.reviewers.includes(user.name))
     check(Number.isInteger(data.item)&&typeof task.claims[data.item]==='string','请选择原稿中的审查条目')
     log(task,'逐条批注',{item:data.item})
    }else{
     check(user.role===role&&handler===user.name)
     if(op==='return'){task.stage=-1;log(task,'退回修改',{target:task.owner})}
     else{
      check(op===(stage===2?'release':'pass'),'当前阶段不可执行该操作')
      if(stage===2)check(data.confirm===true,'请确认放行版本和风险')
      task.stage++
      log(task,['研发核证通过','法规复核通过','法务最终放行'][stage])
     }
    }
   }
  }
  if(['submit','assign','pass'].includes(op))task.events.at(-1).hours=alerts.hours()
  alerts.transition(task,op)
  write(task)
 }
 function execute(data,user){
  const {op,name}=data
  if(op==='setup'){check(!enabled(),'管理员已创建');credentials(data,'管理员');acl.migrate()}
  else if(op==='saveNotifications')alerts.validate(data.config,check)
  else if(op==='share')acl.share(data,user,check)
  else if(op==='seen'){
   check(Number.isSafeInteger(data.seq))
   db.prepare('UPDATE inbox SET seen=1 WHERE recipient=? AND seq<=?').run(user.name,data.seq)
  }
  else if(op==='add'){
   check(user.role==='管理员'&&['市场',...steps].includes(data.role))
   credentials(data,data.role)
  }else if(op==='toggle'){
   check(user.role==='管理员'&&typeof name==='string'&&name!==user.name&&member(name))
   const active=member(name).active
   if(active){
    const busy=db.prepare('SELECT state FROM tasks').all().some(({state})=>{
     const t=JSON.parse(state)
     return (steps[t.stage]&&[t.owner,...t.reviewers].includes(name))||(t.stage===-1&&!t.next&&t.owner===name)
    })
    check(!busy,'该成员仍关联进行中的任务，请先完成交接或审批')
   }
   db.prepare('UPDATE members SET active=? WHERE name=?').run(1-active,name)
   for(const [key,s] of sessions)if(s.name===name)sessions.delete(key)
  }else transition(data,user)
 }
 return {
  edition(){return rules.edition()},
  ready(){connect(true);return enabled()},
  close(){rules?.close();stopAlerts?.();wake();db?.close()},
  access(req,user){
   if(!user.name)return {visible:()=>true,stillVisible:()=>!enabled(),commit:(m,move)=>{if(enabled())return false;move();return true}}
   return {visible:acl.permissions(user).visible,stillVisible(list){
    if(!current(req))return false
    const {visible}=acl.permissions(user)
    return list.every(m=>visible(m.id))
   },commit(m,move){
    db.exec('BEGIN IMMEDIATE')
    try{
     if(!current(req)||!acl.saveAllowed(m,user)){db.exec('ROLLBACK');return false}
     acl.register(m,user.name);move();changed();db.exec('COMMIT');wake();return true
    }catch(e){db.exec('ROLLBACK');throw e}
   }}
  },
  authorize(req,reply){
   connect()
   if(!enabled())return {}
   const user=current(req)
   if(!user){reply(401,{error:'请先登录团队账号'});return}
   if(req.url==='/api/archive/save'&&user.role!=='市场'){reply(403,{error:'仅市场可保存项目版本'});return}
   return user
  },
  async api(req,reply,res,lan){
   try{
    const parts=[];let size=0
    for await(const part of req){size+=part.length;check(size<2000000,'请求过大');parts.push(part)}
    const data=JSON.parse(Buffer.concat(parts).toString()),{op,name}=data
    check(!lan||op!=='setup','管理员请在主机创建')
    connect(op==='setup')
    if(typeof op==='string'&&op.startsWith('rules.')){
     const single=!enabled()&&!lan,user=single?{name:'本机',role:'管理员'}:current(req)
     if(!user)return reply(401,{error:'请先登录团队账号'})
     const visible=single?()=>true:acl.permissions(user).visible
     return reply(200,await rules.api(data,user,visible,single,()=>single?!enabled():current(req)?.role===user.role))
    }
    if(op==='status')return reply(200,{enabled:enabled(),user:current(req)})
    if(op==='logout'){sessions.delete(req.headers.authorization);return reply(200,{})}
    if(op==='login'){
     check(enabled()&&typeof name==='string'&&name.length<=32&&typeof data.password==='string'&&data.password.length<=128,'账号或密码错误')
     const recent=(attempts.get(name)||[]).filter(t=>t>Date.now()-60000)
     check(recent.length<6,'请稍后再尝试登录')
     attempts.set(name,[...recent,Date.now()])
     const account=member(name)
     check(account?.active&&timingSafeEqual(account.hash,scryptSync(data.password,account.salt,64)),'账号或密码错误')
     attempts.delete(name)
    }else{
     const user=current(req)
     if(op!=='setup'&&!user)return reply(401,{error:'请先登录团队账号'})
     if(op==='notifications'||op==='saveNotifications'){
      check(!lan&&user.role==='管理员','仅主机管理员可配置通知')
      if(op==='notifications')return reply(200,alerts.summary())
     }
     if(op==='watch')return watch(req,res,reply,data.cursor)
     if(op==='list'){
      const {projects,tasks,visible}=acl.permissions(user)
      return reply(200,{hours:alerts.hours(),members:db.prepare('SELECT name,role,active FROM members').all(),tasks,projects:projects.map(p=>({k:p.k,owner:p.owner,readers:user.role==='管理员'||p.owner===user.name?JSON.parse(p.readers):[]})),messages:acl.messages(user,visible),cursor:revision()})
     }
     db.exec('BEGIN IMMEDIATE')
     try{execute(data,user);changed();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
     wake()
     if(op!=='setup')return reply(200,{})
    }
    const token=secret()
    sessions.set('Bearer '+token,{name,until:Date.now()+8*3600000})
    reply(200,{token,user:profile(member(name))})
   }catch(e){reply(400,{error:e instanceof Refusal?e.message:'无法处理任务，请检查档案及 Node.js 版本'})}
  }
 }
}
