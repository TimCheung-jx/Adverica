const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {randomUUID}=require('node:crypto'),{once}=require('node:events'),{DatabaseSync}=require('node:sqlite'),{zipSync,strToU8}=require('./fflate.js')
;(async()=>{
 const {serve}=await import('./server.mjs')
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mingjian-stats-'))
 const browser=await chromium.launch()
 let server=serve(fetch,root)
 const errors=[],password='example-stats-test'
 const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
 async function page(name){
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>{console.log(e);errors.push(e)})
  p.on('dialog',d=>d.accept())
  await p.goto('http://127.0.0.1:'+server.address().port+'/')
  if(name){
   await p.fill('[name=name]',name);await p.fill('[name=password]',password)
   await click(p,'登录');await p.waitForFunction(()=>view==='team')
  }
  return p
 }
 const download=async(p,file)=>{
  const pending=p.waitForEvent('download');await click(p,'导出 Excel');await (await pending).saveAs(file)
 }
 try{
 const p=await page()
 await click(p,'审查数据看板');await p.getByText('没有符合条件的审查版本').waitFor()
 const examples=await p.evaluate(()=>['C','F','T','CK','H'].map(k=>analyze(sample(k))))
 const api=async(op,fields={})=>p.evaluate(([op,fields])=>teamCall(op,fields),[op,fields])
 const admin=await api('setup',{name:'管理员',password})
 await p.evaluate(token=>accessKey=token,admin.token)
 for(const name of ['项目甲','项目乙'])await api('add',{name,password,role:'市场'})
 await p.close()
 await new Promise(resolve=>server.close(resolve))
 const db=new DatabaseSync(path.join(root,'team.sqlite'))
 const brands=['森屿','澄光','微岚','小芽','柚安'],counts=[3,6,4,5,7,5,4,6,8,5,7,6]
 let n=0
 for(const [month,count] of counts.entries())for(let j=0;j<count;j++){
  const i=n++%5,id=randomUUID(),result=structuredClone(examples[i])
  const created=Date.UTC(2026,month,j+1,2)
  const m={id,owner:i===0?'项目甲':'项目乙',brand:brands[i],product:result.input.title,sku:'SKU-0'+i,title:result.input.title+' · 模拟审查 '+n,created,reviewed:true,type:'text',risks:result.items.filter(x=>x.status==='BLOCK').length,docs:0}
  if(n%4===0)result.items[0].decision='已确认'
  if(n===6)result.items[0].decision='已忽略'
  const dir=path.join(root,id);fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir,'version.zip'),zipSync({'review.json':strToU8(JSON.stringify({meta:m,input:result.input,result}))}))
  m.size=fs.statSync(path.join(dir,'version.zip')).size
  fs.writeFileSync(path.join(dir,'index.json'),JSON.stringify(m))
  const h=3600000,events=[{action:'提交审查',at:created,hours:24}]
  const t={id,events,stage:n%6===0?-1:3,owner:m.owner,reviewers:['研发甲','法规甲','法务甲']}
  if(n%6===0)events.push({action:'退回修改',at:created+30*h})
  else events.push(...['研发核证通过','法规复核通过','法务最终放行'].map((action,k)=>({action,at:created+(2+k*3)*h,hours:24})))
  db.prepare('INSERT INTO tasks VALUES (?,?)').run(id,JSON.stringify(t))
 }
 const draft=randomUUID();fs.mkdirSync(path.join(root,draft))
 fs.writeFileSync(path.join(root,draft,'index.json'),JSON.stringify({id:draft,brand:'草稿',product:'未提交',sku:'D',created:0,reviewed:false}))
 db.close();server=serve(fetch,root);await once(server,'listening')
 const a=await page('管理员')
 await click(a,'数据看板');await a.locator('.statTiles').waitFor()
 const values=await a.evaluate(()=>totals(statsData))
 assert.equal(values.count,66);assert.equal(values.closed,66);assert.equal(values.over,11);assert.equal(values.passed,55)
 assert.equal(values.avg,(55*8+11*30)/66)
 assert.equal(await a.evaluate(()=>totals(inDepartment(statsData,'法规')).avg),3)
 assert.equal(await a.evaluate(()=>totals(inDepartment(statsData,'法规')).count),55)
 await a.screenshot({path:'dashboard.png',fullPage:true})
 await download(a,'stats.xlsx')
 await a.locator('.rankLine').first().click();await a.locator('.drill').waitFor()
 await a.screenshot({path:'drill.png'})
 await click(a,'打开审查');await a.waitForFunction(()=>view==='review')
 assert.equal(await a.evaluate(()=>current().q),'深层消炎')
 await click(a,'审查数据看板');await a.locator('.statTiles').waitFor()
 await a.selectOption('select[name=brand]','森屿');await a.selectOption('select[name=sku]','SKU-00')
 await a.selectOption('select[name=department]','研发')
 await a.fill('[name=from]','2026-01-01');await a.fill('[name=to]','2026-02-28')
 await a.locator('[name=to]').blur()
 assert.equal(await a.locator('.statTile strong').first().innerText(),'2')
 await download(a,'filtered.xlsx')
 await click(a,'重置')
 await a.locator('.statTile').last().click()
 assert.equal(await a.locator('.drill .member').count(),11)
 await click(a,'打开审查');await a.waitForFunction(()=>view==='review')
 const b=await page('项目甲')
 await click(b,'数据看板');await b.locator('.statTiles').waitFor()
 assert.equal(await b.evaluate(()=>statsData.length),14)
 assert.ok(await b.evaluate(()=>statsData.every(m=>m.brand==='森屿')))
 await download(b,'authorized.xlsx')
 const paths=await b.evaluate(()=>{
  const h=3600000,t={stage:0,events:[{action:'提交审查',at:0,hours:24},{action:'改派研发',at:25*h,hours:24},{action:'逐条批注',at:26*h}]}
  return [approvalPath(t,27*h,24)[0],approvalPath(t,50*h,24)[0]]
 })
 assert.ok(paths[0].over&&!paths[0].late&&paths[1].late)
 assert.deepEqual(errors,[])
 console.log('PASS stats',values)
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
