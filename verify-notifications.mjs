import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {delivery} from './delivery.mjs'
import {reminders} from './reminders.mjs'
import {accessStore} from './access.mjs'
import {randomUUID} from 'node:crypto'

const db=new DatabaseSync(':memory:')
db.exec("CREATE TABLE members(name TEXT,active INTEGER); CREATE TABLE tasks(id TEXT PRIMARY KEY,state TEXT); CREATE TABLE changes(id INTEGER,n INTEGER); INSERT INTO changes VALUES(1,0)")
const acl=accessStore(db,'.')
const contacts=['市场','研发','法规','法务'].map((name,i)=>({name,wecom:'member'+i,feishu:'ou_user'+i,mail:'user'+i+'@example.invalid'}))
for(const a of contacts)db.prepare('INSERT INTO members VALUES(?,1)').run(a.name)
const config={base:'https://192.168.1.2:8443',hours:1,contacts,wecom:{corp:'corp',agent:'12',secret:'fake-secret',on:true},feishu:{app:'app',secret:'fake-secret',on:true},mail:{host:'smtp.example.invalid',port:'587',user:'test',from:'review@example.invalid',secret:'fake-secret',on:true}}
const submitted=[]
let failure=false
const mock=delivery(async(url,options)=>{
 if(url.includes('/gettoken?'))return Response.json({access_token:'wx'})
 if(url.includes('/tenant_access_token/'))return Response.json({tenant_access_token:'fs'})
 const body=JSON.parse(options.body)
 if(body.msgtype==='textcard'){
  if(failure)return Response.json({errcode:123})
  submitted.push([body.touser,body.textcard.title,body.textcard.url])
  return Response.json({errcode:0})
 }
 const post=JSON.parse(body.content).zh_cn
 assert.equal(options.headers.Authorization,'Bearer fs')
 submitted.push([body.receive_id,post.title,post.content[0][0].href])
 return Response.json({code:0})
},options=>({async sendMail(m){
 assert.equal(options.requireTLS,true);assert.equal(options.secure,false)
 submitted.push([m.to,m.subject,m.html.match(/href="([^"]+)"/)[1]])
 return {accepted:[m.to]}
},close(){}}))
const check=(value,msg)=>assert.ok(value,msg)
const a=reminders(db,acl,mock),b=reminders(db,acl,mock)
assert.throws(()=>a.validate({...config,base:'http://127.0.0.1'},check))
assert.throws(()=>a.validate({...config,contacts:[{name:'市场',wecom:'@all'}]},check))
a.validate(config,check)
assert.ok(!JSON.stringify(a.summary()).includes('fake-secret'))
const t={id:randomUUID(),owner:'市场',stage:0,reviewers:['研发','法规','法务'],events:[],claims:['保密文案']}
const save=()=>db.prepare('INSERT OR REPLACE INTO tasks VALUES(?,?)').run(t.id,JSON.stringify(t))
async function event(op,stage,action){
 t.events.push({at:Date.now(),action,note:'保密意见'})
 t.stage=stage;a.transition(t,op);save()
 await Promise.all([a.drain(Date.now()+10),b.drain(Date.now()+10)])
}
await event('submit',0,'提交审查')
assert.equal(submitted.length,3)
assert.deepEqual(submitted.map(x=>x[0]).sort(),['member1','ou_user1','user1@example.invalid'])
const later=t.events[0].at+3600001
t.events.push({action:'逐条批注',at:later-2});save()
a.scan(later-100);assert.equal(a.summary().logs.length,3)
a.scan(later);b.scan(later);await b.drain(later+10)
assert.equal(submitted.filter(x=>x[1].includes('超时')).length,3)
await event('urge',0,'手动催办')
await event('assign',0,'改派研发')
await event('pass',1,'研发核证通过')
await event('pass',2,'法规复核通过')
await event('release',3,'法务最终放行')
assert.equal(submitted.length,21)
assert.equal(submitted.at(-1)[0],'user0@example.invalid')
a.scan(later*2);assert.equal(a.summary().logs.length,21)
for(const [,title,url] of submitted){
 assert.equal(url,config.base+'/#task='+t.id)
 assert.ok(!title.includes('保密'))
}
failure=true
await event('return',-1,'退回修改')
assert.equal(a.summary().logs.filter(l=>l.status==='等待重试').length,1)
failure=false
await b.drain(Date.now()+61000)
assert.equal(submitted.filter(x=>x[1].includes('退回修改')).length,3)
t.events.push({action:'提交审查',at:Date.now()});t.stage=0;a.transition(t,'submit');save()
await event('pass',1,'研发核证通过')
assert.equal(a.summary().logs.filter(l=>l.status==='已取消').length,3)
assert.equal(submitted.at(-1)[0],'user2@example.invalid')
db.exec("ALTER TABLE members ADD COLUMN role TEXT; UPDATE members SET role=name; CREATE TABLE law_changes(id TEXT PRIMARY KEY); CREATE TABLE law_sign(id TEXT,role TEXT)")
const lawId=randomUUID(),before=submitted.length
db.prepare('INSERT INTO law_changes VALUES(?)').run(lawId)
for(const role of ['法规','法务'])a.law(lawId,role,'法规变化待复核',Date.now())
await a.drain()
assert.equal(submitted.length-before,6)
for(const [target,title,url] of submitted.slice(before)){
 assert.ok(title.includes('法规变化待复核'))
 assert.ok(/2|3/.test(target))
 assert.equal(url,config.base+'/#law='+lawId)
}
db.close()
console.log('PASS notification queue, timeouts, links, private recipients, 3 mocked adapters, parallel workers, retries and cancellation')
