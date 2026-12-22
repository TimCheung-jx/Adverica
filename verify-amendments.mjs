import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {setTimeout as delay} from 'node:timers/promises'
import {playbook} from './playbook.mjs'
import {parseArticles,compareArticles,fullLaw,matchesClause} from './clauses.mjs'
import {createEngine} from './engine.js'
import book from './daily-chem.cn.json' with {type:'json'}
import {evaluate,decide} from './evaluate.mjs'
const {zipSync,strToU8}=createRequire(import.meta.url)('./fflate.js')
const before='第九条 适用（一）不变（三）示例旧要求\n第十二条 示例旧规定\n第十七条 不变'
const after='第九条 适用（一）不变（三）示例新要求\n第十七条 不变\n第四十条 示例新增'
const diff=compareArticles(parseArticles(before),parseArticles(after))
assert.deepEqual(diff.map(x=>x.kind),['修改','废止','新增'])
assert.ok(matchesClause('9(3)',diff[0])&&!matchesClause('9(1)',diff[0]))
assert.ok(matchesClause('第五至七条',{no:'6'}))
assert.ok(matchesClause('8及28',{no:'28'})&&!matchesClause('8及28',{no:'18'}))
assert.ok(!matchesClause('6及附件2、10',{no:'2'}))
assert.throws(()=>parseArticles('第一条 a\n第1条 b'))
assert.equal(fullLaw({title:'样例',articles:[]},'样例'),null)
const root=mkdtempSync(join(tmpdir(),'review-diff-'))
const e=createEngine(book,evaluate,decide)
function fixture(text){
 const id=randomUUID(),dir=join(root,id)
 mkdirSync(dir)
 const result=e.analyze({text,title:'模拟稿',profile:'F'})
 writeFileSync(join(dir,'version.zip'),zipSync({'review.json':strToU8(JSON.stringify({result}))}))
 writeFileSync(join(dir,'index.json'),JSON.stringify({id,brand:'示例',product:text,sku:id.slice(0,5),title:text,created:Date.now(),reviewed:true,type:'text'}))
 return id
}
const original=fixture('全国最佳'),added=fixture('试验新词'),other=fixture('消炎')
const archive=join(root,original,'version.zip'),bytes=readFileSync(archive)
const db=new DatabaseSync(join(root,'test.sqlite'))
db.exec("CREATE TABLE changes(id INTEGER,n INTEGER);INSERT INTO changes VALUES(1,0);CREATE TABLE members(role TEXT,name TEXT,active INTEGER);INSERT INTO members VALUES('法规','法规甲',1),('法务','法务乙',1)")
const alerts=[],check=(v,m)=>{if(!v)throw Error(m||'denied')}
let current=before
process.env.WK_TOKEN='mock-clause-token'
const request=async(url,{body})=>{
 const {id,method}=JSON.parse(body)
 if(!id)return new Response(null,{status:202})
 const result=method==='initialize'?{protocolVersion:'2025-06-18'}:method==='tools/list'?{tools:[{name:'lookup'}]}:{structuredContent:{title:book.sources.ad.title,complete:true,fullText:current}}
 return Response.json({result,id})
}
const start=()=>playbook(db,root,{law:(id,name)=>alerts.push(name)},check,request,()=>{},true)
let service=start()
const api=(role,op,data={},visible=()=>true)=>service.api({...data,op:'rules.'+op},{name:role+'甲',role},visible,false,()=>true)
const state=async()=> (await api('法规','state')).changes[0]
try{
 await api('管理员','config',{config:{vendor:'wk',tool:'lookup',args:{query:'{{title}}'},sources:['ad'],hours:1}})
 await api('管理员','scan')
 assert.equal(await state(),undefined)
 current=after
 await api('管理员','scan')
 const c=await state(),id=c.id
 assert.deepEqual(c.diff,diff)
 assert.equal(c.stage,'待法规审批')
 assert.deepEqual(c.projects.map(r=>r.id),[original])
 assert.deepEqual(alerts,['法规甲','法务乙'])
 const edits=c.options.map(x=>({...x,hints:x.no?['试验新词']:x.hints,enabled:x.id!=='G004'}))
 const send={id,rev:1,note:'依据模拟新条文',edits,version:book.version}
 await assert.rejects(api('管理员','submitRevision',send))
 await assert.rejects(api('法规','sign',send))
 await api('法规','submitRevision',send)
 assert.equal((await state()).projects.length,2)
 await assert.rejects(api('法规','approveRevision',{...send,rev:2}))
 await api('法务','rejectRevision',{...send,rev:2})
 await assert.rejects(api('法务','approveRevision',{...send,rev:2}))
 await api('法规','submitRevision',{...send,rev:3})
 await api('法务','approveRevision',{...send,rev:4})
 await assert.rejects(api('法务','approveRevision',{...send,rev:4}))
 service.close();service=start()
 for(let i=0;i<50;i++){
  const jobs=(await state()).batch.rows
  if(jobs.length===2&&jobs.every(j=>j.status==='已重审'))break
  await delay(100)
 }
 const final=await state()
 assert.equal(final.release,'0.4.0-r2')
 assert.deepEqual(final.batch.rows.map(r=>r.project).sort(),[original,added].sort())
 assert.deepEqual((await api('法务','state',{},()=>false)).changes[0].batch.rows,[])
 await assert.rejects(api('市场','results',{project:original},()=>false))
 const report=async project=>(await api('市场','results',{project})).rows[0]?.result
 assert.ok((await report(added)).after.some(x=>x.id==='LAW_AD_40'))
 assert.ok(!(await report(original)).after.some(x=>x.id==='G004'))
 assert.equal(await report(other),undefined)
 assert.deepEqual(bytes,readFileSync(archive))
 console.log('PASS MCP, item matching, dual approval, rejection, ACL, restart, batch and immutable originals')
}finally{service.close();db.close()}
