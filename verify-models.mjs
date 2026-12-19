import {serve} from './server.mjs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const {chromium}=createRequire(import.meta.url)('playwright')
const calls=[],errors=[]
let response='ok'
const server=serve(async(url,init)=>{
 const data=JSON.parse(init.body)
 calls.push({url,data})
 assert.equal(init.headers.Authorization,'Bearer fake-key-local')
 if(response==='401')return new Response('unauthorized',{status:401})
 const content=data.messages.length===1?'OK':response==='ok'?JSON.stringify({findings:[
 {index:0,rules:['C002'],reason:'防脱宣称需核查资质',rewrites:['洗净发丝','清爽洗护']},
 {index:1,rules:['C004'],reason:'可能暗示医疗作用 <img src=x>',rewrites:['日常头皮护理','清爽体验']}
 ]}):response
 return Response.json({choices:[{message:{content},finish_reason:'stop'}]})
})
await once(server,'listening')
const home='http://127.0.0.1:'+server.address().port
const b=await chromium.launch()
try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(3200)
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 p.on('request',r=>{assert.ok(r.url().startsWith(home+'/'))})
 let accept=true
 p.on('dialog',d=>accept?d.accept():d.dismiss())
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 await p.goto(home)
 assert.equal((await fetch(home+'/api/test',{method:'POST'})).status,403)
 await click('配置大模型')
 await p.screenshot({path:'models.png',fullPage:true})
 assert.equal(await p.locator('.models article').count(),6)
 const card=p.locator('#model-1')
 await card.locator('input').fill('fake-key-local')
 await card.locator('select').selectOption('deepseek-v4-pro')
 response='401'
 await card.locator('.probe').click()
 await card.getByText('密钥无效或已过期').waitFor()
 assert.ok(await card.locator('.activate').isDisabled())
 response='ok'
 await card.locator('.probe').click()
 await card.locator('.activate').click()
 assert.equal(calls[1].data.model,'deepseek-v4-pro')
 assert.equal(calls[1].data.messages.length,1)
 await click('返回文案审查')
 await p.fill('#copy','强韧防脱，头皮红痒一夜消失。')
 await p.fill('#title','禁止发送的项目名称')
 accept=false;await click('开始审查');assert.equal(calls.length,2)
 accept=true;await click('开始审查')
 await p.locator('.flow').waitFor()
 assert.equal(calls.length,3)
 assert.ok(!JSON.stringify(calls).includes('禁止发送的项目名称'))
 assert.equal(await p.evaluate(()=>run.items[0].status),'BLOCK')
 assert.equal(await p.locator('#rewrite').inputValue(),'洗净发丝')
 await click('换一句');assert.equal(await p.locator('#rewrite').inputValue(),'清爽洗护')
 await click('采纳改写');await click('下一项')
 assert.equal(await p.evaluate(()=>current().q),'头皮红痒一夜消失')
 assert.equal(await p.locator('img').count(),0)
 assert.equal(await p.evaluate(()=>current().status),'REVIEW')
 await click('导出报告')
 const report=await p.locator('dialog').innerText()
 assert.ok(report.includes('deepseek-v4-pro')&&report.includes('清爽洗护')&&!report.includes('fake-key-local'))
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0)
 await click('关闭')
 for(const bad of ['not JSON',JSON.stringify({findings:[{index:0,rules:['T002'],reason:'跨品类',rewrites:['测试']}]})]){
  response=bad;await click('文案输入');await click('开始审查')
  await p.locator('.aiNotice.warn').waitFor()
  assert.equal(await p.evaluate(()=>run.items[0].status),'BLOCK')
 }
 await click('大模型供应商')
 await card.locator('select').selectOption('deepseek-flash')
 assert.equal(await p.evaluate(()=>selectedProvider),-1)
 await p.reload();await click('配置大模型')
 assert.equal(await card.locator('input').inputValue(),'')
 for(const width of [1280,390,1920]){
  await p.setViewportSize({width,height:850})
  assert.equal(await p.evaluate(()=>document.body.scrollWidth),width)
 }
 assert.deepEqual(errors,[])
 console.log('Model flow passed with stub upstream; no provider calls.')
} finally {await b.close();server.close()}
