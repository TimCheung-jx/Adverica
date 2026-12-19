import {channels,delivery,email} from './delivery.mjs'

const defaults={base:'',hours:24,wecom:{},feishu:{},mail:{port:'465'},contacts:[]}
const keys={wecom:['corp','agent'],feishu:['app'],mail:['host','port','user','from']}
const patterns={wecom:/^[A-Za-z0-9_.-]{1,64}$/,feishu:/^ou_[A-Za-z0-9_-]{4,100}$/,mail:email}
const stages=['研发核证','法规复核','法务审批']
const recipient=t=>stages[t.stage]?t.reviewers[t.stage]:t.owner
const currentStep=t=>t.events.findLastIndex(e=>!['逐条批注','手动催办','已重提'].includes(e.action))
const hour=3600000
export function reminders(db,acl,send=delivery()){
 db.exec(`CREATE TABLE IF NOT EXISTS notify_config(id INTEGER PRIMARY KEY,settings TEXT);
 CREATE TABLE IF NOT EXISTS deliveries(seq INTEGER PRIMARY KEY,task TEXT,step INTEGER,recipient TEXT,channel TEXT,title TEXT,created INTEGER,status TEXT,tries INTEGER DEFAULT 0,due INTEGER);
 CREATE INDEX IF NOT EXISTS pending_delivery ON deliveries(status,due);`)
 const settings=()=>JSON.parse(db.prepare('SELECT settings FROM notify_config WHERE id=1').get()?.settings||'null')||defaults
 const task=id=>JSON.parse(db.prepare('SELECT state FROM tasks WHERE id=?').get(id)?.state||'null')
 const address=(c,name,k)=>c.contacts.find(a=>a.name===name)?.[k]
 function validate(data,check){
  const old=settings(),c={base:data.base,hours:Number(data.hours),contacts:[]}
  check(Number.isInteger(c.hours)&&c.hours>=1&&c.hours<=720,'审批时限为 1–720 小时')
  if(c.base){
   let u
   try{u=new URL(c.base)}catch{}
   check(u?.protocol==='https:'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname),'请填写成员可访问的 HTTPS 工作台根地址')
   c.base=u.origin
  }
  for(const k of channels){
   const input=data[k],out=c[k]={on:input.on===true}
   for(const field of keys[k]){
    const value=input[field]||''
    check(typeof value==='string'&&value.length<=254&&!/[\r\n]/.test(value),'配置字段无效')
    out[field]=value.trim()
   }
   const same=keys[k].every(f=>old[k][f]===out[f])
   out.secret=input.secret||(same&&!input.clear?old[k].secret:'')
   check(!out.secret||typeof out.secret==='string'&&out.secret.length<=1024,'凭据无效')
   if(!out.on)continue
   check(c.base&&keys[k].every(f=>out[f])&&out.secret,'请填写工作台地址和已启用渠道的全部配置，变更账号后需重新填写密钥')
   if(k==='wecom')check(/^[1-9]\d{0,12}$/.test(out.agent),'AgentId 必须为正整数')
   if(k==='mail')check(email.test(out.from)&&/^[A-Za-z0-9.-]+$/.test(out.host)&&['465','587'].includes(out.port),'请核对 SMTP 主机、端口和发件邮箱')
  }
  for(const a of data.contacts){
   check(typeof a.name==='string'&&db.prepare('SELECT 1 FROM members WHERE name=?').get(a.name),'成员不存在')
   const contact={name:a.name}
   for(const k of channels){
    const v=(a[k]||'').trim()
    check(!v||patterns[k].test(v),'请检查 '+a.name+' 的渠道接收地址')
    contact[k]=v
   }
   c.contacts.push(contact)
  }
  db.prepare('INSERT OR REPLACE INTO notify_config VALUES(1,?)').run(JSON.stringify(c))
 }
 function summary(){
  const config=structuredClone(settings())
  for(const k of channels){config[k].saved=!!config[k].secret;delete config[k].secret}
  return {config,logs:db.prepare('SELECT seq,recipient,channel,title,status,tries,created FROM deliveries ORDER BY seq DESC LIMIT 40').all()}
 }
 function push(t,title,now=Date.now()){
  const name=recipient(t)
  acl.notify(t,title)
  enqueue(t.id,currentStep(t),name,title,now)
 }
 function law(id,name,title,now){
  db.prepare('INSERT INTO inbox(recipient,id,title,created) VALUES(?,?,?,?)').run(name,id,title,now)
  enqueue(id,-1,name,title,now)
 }
 function enqueue(id,step,name,title,now){
  const c=settings()
  for(const k of channels)if(c[k].on){
   db.prepare('INSERT INTO deliveries(task,step,recipient,channel,title,created,status,due) VALUES(?,?,?,?,?,?,?,?)')
    .run(id,step,name,k,title,now,address(c,name,k)?'待发送':'未绑定',now)
  }
 }
 function transition(t,op){
  const title={submit:t.previous?'复审分配':'任务分配',assign:'任务改派',pass:'审批流转',return:'退回修改',release:'最终放行',urge:'手动催办'}[op]
  if(!title)return
  if(op!=='urge'){delete t.reminded;delete t.urged}
  push(t,title+(stages[t.stage]?' · 待'+stages[t.stage]:''))
 }
 function scan(now=Date.now()){
  const interval=settings().hours*hour
  const rows=db.prepare('SELECT state FROM tasks').all()
  for(const row of rows){
   const t=JSON.parse(row.state)
   if(!stages[t.stage]||t.reminded||now<t.events[currentStep(t)].at+interval)continue
   db.exec('BEGIN IMMEDIATE')
   try{
    if(db.prepare('SELECT state FROM tasks WHERE id=?').get(t.id)?.state===row.state){
     t.reminded=now
     push(t,'审批超时 · 待'+stages[t.stage],now)
     db.prepare('UPDATE tasks SET state=? WHERE id=?').run(JSON.stringify(t),t.id)
     db.exec('UPDATE changes SET n=n+1 WHERE id=1')
    }
    db.exec('COMMIT')
   }catch(e){db.exec('ROLLBACK');throw e}
  }
 }
 let closed=false,busy=false
 async function drain(now=Date.now()){
  if(busy||closed)return
  busy=true
  try{
   for(let n=0;n<25&&!closed;n++){
    const row=db.prepare(`UPDATE deliveries SET status='发送中',tries=tries+1,due=? WHERE seq=(
     SELECT seq FROM deliveries WHERE status IN ('待发送','等待重试','发送中') AND due<=? ORDER BY seq LIMIT 1) RETURNING *`).get(now+300000,now)
    if(!row)break
    const c=settings(),k=row.channel,t=task(row.task),to=address(c,row.recipient,k)
    let status='已取消'
    const pending=row.step===-1?db.prepare("SELECT 1 FROM law_changes l JOIN members m ON m.name=? WHERE l.id=? AND m.role IN ('法规','法务') AND NOT EXISTS(SELECT 1 FROM law_sign WHERE id=l.id AND role=m.role)").get(row.recipient,row.task):t&&!t.next&&currentStep(t)===row.step&&recipient(t)===row.recipient
    if(pending&&c[k].on&&to&&db.prepare('SELECT active FROM members WHERE name=?').get(row.recipient)?.active){
     try{
      await send(k,c[k],to,row.title+' · '+row.task.slice(0,8),c.base+(row.step===-1?'/#law=':'/#task=')+row.task)
      status='已投递'
     }catch{status=row.tries<3?'等待重试':'投递失败'}
    }
    if(!closed)db.prepare('UPDATE deliveries SET status=?,due=? WHERE seq=? AND tries=?').run(status,now+60000*row.tries,row.seq,row.tries)
   }
  }finally{busy=false}
 }
 let lastScan=0
 function tick(){
  try{
   if(Date.now()-lastScan>=30000){scan();lastScan=Date.now()}
   drain().catch(()=>console.error('投递队列暂时不可用'))
  }catch{console.error('催办检查暂时不可用')}
 }
 function start(){
  const timer=setInterval(tick,3000);timer.unref()
  return ()=>{closed=true;clearInterval(timer)}
 }
 return {law,summary,validate,transition,scan,drain,start,hours:()=>settings().hours}
}
