import book from './daily-chem.cn.json' with {type:'json'}
import {randomUUID} from 'node:crypto'
import {impact,reruns} from './reruns.mjs'
import {parseArticles,compareArticles,suggestions,affected} from './clauses.mjs'
import {valid} from './archive.mjs'
import {openMcp,validateMonitor,connectedKeys,digest} from './law-mcp.mjs'

function validate(r,old,check){
 const safe=v=>typeof v==='string'&&v.trim()&&v.length<=600&&!/[<>&"'\x00-\x1f]/.test(v)
 const list=v=>Array.isArray(v)&&v.every(safe)
 check(r&&typeof r.id==='string'&&/^[A-Z][A-Z0-9_]{2,31}$/.test(r.id)&&Object.keys(r).every(k=>Object.hasOwn(book.rules[0],k)||k==='enabled'),'规则字段或编号无效')
 check(safe(r.name)&&safe(r.remedy)&&list(r.hints)&&list(r.evidence)&&typeof r.enabled==='boolean','请检查名称、关键词、材料和建议，避免特殊符号')
 check(['REVIEW','PROOF','BLOCK','TIP'].includes(r.action)&&['direct','policy','screen'].includes(r.basis),'风险或依据类型无效')
 check(list(r.categories)&&r.categories.length&&r.categories.every(k=>Object.hasOwn(book.categories,k)),'请选择产品类别')
 check(Array.isArray(r.references)&&r.references.length&&r.references.every(a=>safe(a.source)&&Object.hasOwn(book.sources,a.source)&&safe(a.clause)&&Object.keys(a).length===2),'请填写来源及条款')
 for(const k of ['when','exempt_if','satisfied_if'])check(Array.isArray(r[k])&&r[k].every(group=>list(group)&&group.every(s=>!['','__proto__','constructor','prototype'].includes(s.replace(/^!/,'')))),'条件应为二维字符串数组')
 check(r.when.length,'适用条件不能为空，始终适用请填 [[]]')
 if(old)check(old.topic===r.topic&&old.unit===r.unit,'不可更换规则主题与单元')
 else check(['sku','label','claim'].includes(r.unit)&&r.topic===(r.unit==='claim'?'custom_'+r.id:'*'),'新建规则主题无效')
 if(r.unit==='claim'&&r.topic==='custom_'+r.id)check(r.hints.length,'请填写触发关键词')
}
export function playbook(db,root,alerts,check,request,wake,local){
 db.exec(`CREATE TABLE IF NOT EXISTS editions(n INTEGER PRIMARY KEY,at INTEGER,actor TEXT,note TEXT,body TEXT);
 CREATE TABLE IF NOT EXISTS monitor(id INTEGER PRIMARY KEY,config TEXT,due INTEGER,log TEXT);
 INSERT OR IGNORE INTO monitor VALUES(1,NULL,0,'{}');
 CREATE TABLE IF NOT EXISTS baselines(k TEXT PRIMARY KEY,body TEXT);
 CREATE TABLE IF NOT EXISTS law_changes(id TEXT PRIMARY KEY,at INTEGER,body TEXT);
 CREATE TABLE IF NOT EXISTS law_sign(id TEXT,role TEXT,actor TEXT,note TEXT,at INTEGER,PRIMARY KEY(id,role));`)
 db.prepare('INSERT OR IGNORE INTO editions VALUES(1,?,?,?,?)').run(Date.parse(book.as_of),'系统','内置规则',JSON.stringify(book.rules))
 function edition(n){
  const row=n==null?db.prepare('SELECT * FROM editions ORDER BY n DESC LIMIT 1').get():db.prepare('SELECT * FROM editions WHERE n=?').get(n)
  check(row,'版本不存在')
  return {version:row.n===1?book.version:book.version+'-r'+row.n,rules:JSON.parse(row.body),as_of:row.n===1?book.as_of:new Date(row.at+28800000).toISOString().slice(0,10)}
 }
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE')
  try{fn();db.exec('UPDATE changes SET n=n+1 WHERE id=1;COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
  wake()
 }
 const monitor=()=>db.prepare('SELECT * FROM monitor').get()
 let stopped=false
 const queue=reruns(db,root,edition,wake)
 const lookup=id=>JSON.parse(db.prepare('SELECT body FROM law_changes WHERE id=?').get(id)?.body||'null')
 const update=(id,c)=>db.prepare('UPDATE law_changes SET body=? WHERE id=?').run(JSON.stringify(c),id)
 function notify(id,c,role,title){
  for(const m of db.prepare("SELECT name,role FROM members WHERE active=1 AND role IN ('法规','法务')").all()){
   if(!role||role===m.role)alerts.law(id,m.name,title+' · '+book.sources[c.key].title,Date.now())
  }
 }
 function addChange(c){
  const active=edition(),id=randomUUID()
  c.version=active.version
  c.rules=active.rules.filter(r=>c.diff?affected(r,c.key,c.diff).length:r.references.some(a=>a.source===c.key)).map(r=>({id:r.id,name:r.name,enabled:r.enabled!==false,clauses:r.references.filter(a=>a.source===c.key).map(a=>a.clause)}))
  if(c.diff){c.stage='待法规审批';c.rev=1;c.audit=[]}
  db.prepare('INSERT INTO law_changes VALUES(?,?,?)').run(id,Date.now(),JSON.stringify(c))
  notify(id,c,null,'法规变化待复核')
  return id
 }
 async function record(k,{text,articles},key,config,lease){
  const get=k=>db.prepare('SELECT body FROM baselines WHERE k=?').get(k)?.body
  const old=get(k),prior=get(k+'.articles')
  const diff=articles&&prior?compareArticles(JSON.parse(prior),articles):null
  const changed=diff?diff.length:old&&old!==text
  const scope=changed?await impact(root,key,diff):null
  if(stopped||monitor().due!==lease||monitor().config!==config)return '配置已变更'
  transaction(()=>{
   if(changed){
    let i=0
    while(old&&i<old.length&&old[i]===text[i])i++
    const excerpt=s=>s.slice(Math.max(0,i-50),i+200)
    addChange({key,vendor:JSON.parse(config).vendor,before:excerpt(old||''),after:excerpt(text),diff,...scope})
   }
   const put=db.prepare('INSERT OR REPLACE INTO baselines VALUES(?,?)')
   put.run(k,text)
   if(articles)put.run(k+'.articles',JSON.stringify(articles))
  })
  return changed?'发现差异':old?'未变化':'已建基线'
 }
 function proposed(active,c,edits){
  const options=suggestions(active,c.key,c.diff)
  check(Array.isArray(edits)&&edits.length===options.length,'修订列表已变化，请刷新')
  const changes=[]
  for(const [i,p] of options.entries()){
   const edit=edits[i]
   check(edit.id===p.id,'修订编号不匹配')
   if(edit.skip===true)continue
   const old=active.rules.find(r=>r.id===p.id)
   const r=old?{...old}:{id:p.id,name:p.name,unit:'claim',topic:'custom_'+p.id,basis:'policy',references:[{source:c.key,clause:p.no}],when:[[]],satisfied_if:[],exempt_if:[],evidence:['原文与适用性核验材料']}
   Object.assign(r,{enabled:edit.enabled,action:edit.action,remedy:edit.remedy,hints:edit.hints,categories:edit.categories})
   validate(r,old,check)
   changes.push(r)
  }
  return changes
 }
 function merged(active,patch){
  const map=new Map(active.rules.map(r=>[r.id,r]))
  for(const r of patch)map.set(r.id,r)
  return {...active,rules:[...map.values()]}
 }
 async function scan(manual=false){
  const now=Date.now()
  const job=db.prepare('UPDATE monitor SET due=? WHERE config IS NOT NULL AND ((due>=0 AND due<=?) OR (due<0 AND -due<?)) RETURNING config').get(-now,manual?Number.MAX_SAFE_INTEGER:now,now-1800000)
  if(!job){if(manual)check(false,'尚未启用或已有检查正在进行');return}
  const c=JSON.parse(job.config),results={}
  let client
  try{client=await openMcp(c.vendor,request,check)}catch{}
  for(const key of c.sources){
   if(stopped||monitor().due!==-now||monitor().config!==job.config)return
   try{
    const text=await client.search(c,key)
    const k=digest(JSON.stringify([c.vendor,c.tool,c.args,key]))
    results[key]=await record(k,text,key,job.config,-now)
   }catch{results[key]=client?'检索失败或未匹配标题，已保留基线':'连接失败，请检查凭据和服务'}
  }
  if(!stopped)db.prepare('UPDATE monitor SET due=?,log=? WHERE config=? AND due=?').run(Date.now()+c.hours*3600000,JSON.stringify({at:now,results}),job.config,-now)
 }
 const timer=local&&setInterval(()=>{scan().catch(()=>console.error('法规监测失败'))},30000)
 if(timer)timer.unref()
 async function api(d,user,visible,single,authorized){
  const admin=local&&user.role==='管理员',edit=admin||user.role==='法规'
  const op=d.op.slice(6)
  if(op==='active')return edition()
  if(op==='state'){
   const active=edition(),m=monitor(),canView=['管理员','法规','法务'].includes(user.role)
   const changes=canView?db.prepare('SELECT * FROM law_changes ORDER BY at DESC').all().map(({id,at,body})=>{
    const data=JSON.parse(body)
    if(data.diff){
     for(const r of data.rules)r.numbers=affected({references:r.clauses.map(clause=>({source:data.key,clause}))},data.key,data.diff).map(d=>d.no)
     data.options=suggestions(active,data.key,data.diff)
     data.batch=queue.progress(id,visible)
    }
    return {id,at,...data,projects:data.projects.filter(p=>visible(p.id)),failed:data.failed.filter(visible),sign:db.prepare('SELECT * FROM law_sign WHERE id=?').all(id)}
   }):[]
   return {active,edit,admin,single,canView,changes,config:admin?JSON.parse(m.config):null,keys:admin?connectedKeys():[],on:!!m.config,due:m.due,log:JSON.parse(m.log),history:db.prepare('SELECT n,at,actor,note FROM editions ORDER BY n DESC').all()}
  }
  if(op==='results'){
   check(valid(d.project)&&visible(d.project))
   return {rows:queue.results(d.project)}
  }
  if(op==='compare'){
   check(edit&&typeof d.key==='string'&&Object.hasOwn(book.sources,d.key)&&d.complete===true,'请确认新旧完整版本属于同一法规')
   let diff
   try{diff=compareArticles(parseArticles(d.before),parseArticles(d.after))}catch{check(false,'请检查条号、重复项和空正文，每条另起一行')}
   check(diff.length,'新旧条文没有实质文本差异')
   const scope=await impact(root,d.key,diff)
   let id
   transaction(()=>{
    check(authorized())
    const duplicate=db.prepare("SELECT id FROM law_changes WHERE json_extract(body,'$.fingerprint')=?").get(digest(JSON.stringify([d.key,diff])))
    check(!duplicate,'这组差异已导入，请查看已有记录')
    id=addChange({key:d.key,diff,vendor:'全文导入',fingerprint:digest(JSON.stringify([d.key,diff])),actor:user.name,...scope})
   })
   return {id}
  }
  if(['submitRevision','approveRevision','rejectRevision','retry'].includes(op)){
   check(valid(d.id)&&!single,'请启用团队并分别由法规和法务审批')
   const c=lookup(d.id),active=edition()
   check(c?.diff&&d.rev===c.rev,'记录已更新，请刷新')
   if(op==='retry'){
    check(c.release&&(admin||['法规','法务'].includes(user.role)))
    queue.retry(d.id,visible);return {}
   }
   const submit=op==='submitRevision',reject=op==='rejectRevision'
   check(!c.release&&c.stage!=='无需修订'&&user.role===(submit?'法规':'法务'))
   check(typeof d.note==='string'&&d.note.trim()&&d.note.length<=500,'请填写审批意见')
   if(submit){
    check(c.stage!=='待法务审批'||active.version!==c.base,'请等待法务审批')
    check(d.version===active.version,'当前规则已变化，请刷新')
    c.patch=proposed(active,c,d.edits)
    Object.assign(c,await impact(root,c.key,c.diff,merged(active,c.patch)))
    c.base=active.version
   }else check(c.stage==='待法务审批','请先由法规提交修订')
   transaction(()=>{
    check(authorized()&&lookup(d.id)?.rev===d.rev,'权限或记录已变化')
    check(reject||edition().version===c.base,'规则库已更新，请法规重新提交')
    if(submit||reject)db.prepare('DELETE FROM law_sign WHERE id=?').run(d.id)
    const now=Date.now()
    if(!reject)db.prepare('INSERT INTO law_sign VALUES(?,?,?,?,?)').run(d.id,user.role,user.name,d.note,now)
    if(submit||reject){
     c.stage=submit?'待法务审批':'已退回'
     notify(d.id,c,submit?'法务':'法规',c.stage)
    }else if(c.patch.length){
     check(db.prepare("SELECT 1 FROM law_sign WHERE id=? AND role='法规' AND actor<>?").get(d.id,user.name))
     const rules=merged(active,c.patch).rules
     const n=db.prepare('INSERT INTO editions(at,actor,note,body) VALUES(?,?,?,?)').run(now,user.name,'条款修订 · '+book.sources[c.key].title+' · '+d.note,JSON.stringify(rules)).lastInsertRowid
     c.stage='已发布';c.release=edition(n).version
     queue.enqueue(d.id,n,now)
    }else c.stage='无需修订'
    c.audit.push({actor:user.name,role:user.role,note:d.note,at:now,stage:c.stage,patch:submit?c.patch:undefined,base:c.base})
    c.rev++
    update(d.id,c)
   })
   return {}
  }
  if(op==='version'){check(Number.isInteger(d.n));return edition(d.n)}
  if(op==='discover'){
   check(admin)
   try{return {tools:(await openMcp(d.vendor,request,check)).tools}}catch{check(false,'无法读取工具，请检查主机环境变量、网络和法律库授权')}
  }
  if(op==='scan'){check(admin);await scan(true);return {}}
  transaction(()=>{
   if(op==='config'){
    check(admin)
    if(d.config)check(connectedKeys().includes(d.config.vendor),'请配置主机环境变量')
    db.prepare("UPDATE monitor SET config=?,due=0,log='{}'").run(d.config?JSON.stringify(validateMonitor(d.config,check)):null)
    return
   }
   check(typeof d.note==='string'&&d.note.trim()&&d.note.length<=500,'请填写变更或复核意见')
   if(op==='sign'){
    const role=single?'本机':user.role
    check(single||['法规','法务'].includes(role))
    check(valid(d.id)&&!lookup(d.id)?.diff,'条款修订需要双岗审批')
    check(valid(d.id)&&db.prepare('SELECT 1 FROM law_changes WHERE id=?').get(d.id),'记录不存在')
    check(db.prepare('INSERT OR IGNORE INTO law_sign VALUES(?,?,?,?,?)').run(d.id,role,user.name,d.note,Date.now()).changes,'该岗位已复核')
    return
   }
   check(edit)
   const active=edition()
   check(d.version===active.version,'规则库已更新，请刷新后重新编辑')
   let rules=active.rules,action
   if(op==='rollback'){
    check(Number.isInteger(d.n))
    rules=edition(d.n).rules;action='恢复 R'+d.n
   }else{
    check(op==='save')
    const r=d.rule,i=rules.findIndex(x=>x.id===r?.id)
    check(d.create===(i<0),'编号重复或规则不存在')
    validate(r,rules[i],check)
    action=(i<0?'新增 ':r.enabled===(rules[i].enabled!==false)?'编辑 ':r.enabled?'启用 ':'停用 ')+r.id
    if(i<0)rules.push(r);else rules[i]=r
   }
   db.prepare('INSERT INTO editions(at,actor,note,body) VALUES(?,?,?,?)').run(Date.now(),user.name,action+' · '+d.note,JSON.stringify(rules))
  })
  return {}
 }
 return {api,edition,close(){stopped=true;queue.close();clearInterval(timer)}}
}
