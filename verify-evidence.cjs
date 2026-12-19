const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const {serve}=await import('./server.mjs')
 const server=serve(),b=await chromium.launch()
 try{
 const p=await b.newPage({viewport:{width:1440,height:940}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e)})
 p.on('dialog',d=>d.accept())
 p.setDefaultTimeout(6000)
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 await p.goto('http://127.0.0.1:'+server.address().port+'/')
 await click('开始审查');await click('证据核验')
 await p.setInputFiles('#proofFiles',['模拟检测报告.pdf','模拟备案凭证.png','模拟专利证书.pdf'].map(n=>'样例/'+n))
 await p.waitForFunction(()=>!document.querySelector('dialog').open,null,{timeout:200000})
 const docs=await p.evaluate(()=>proofState().docs.map(d=>[d.type,d.full]))
 console.log(docs,await p.evaluate(()=>proofList().map(a=>[a.it.q,...a.rows.map(r=>r.reason)])))
 await p.locator('.proofClaims button').filter({hasText:'控油'}).first().click()
 await p.screenshot({path:'proof.png',fullPage:true})
 await click('导出报告')
 const file=p.waitForEvent('download');await click('下载 Word');await (await file).saveAs('proof.docx')
 await p.evaluate(()=>{window.print=()=>{};printReport()});await p.pdf({path:'proof.pdf',format:'A4'})
 await p.evaluate(()=>modal.close())
 assert.deepEqual(docs.map(d=>d[0]),['lab','reg','patent'])
 const report=await p.evaluate(()=>reportLines().map(r=>r.text).join('\n'))
 for(const s of ['数据冲突','证据缺失','超出范围','E01 第 2 页','24小时','95%','实用新型'])assert.ok(report.includes(s),s)
 await p.locator('.proofResults button').filter({hasText:'E01'}).first().click()
 assert.equal(await p.inputValue('dialog select:last-of-type'),'1')
 const extra=await p.evaluate(()=>{
  const check=(q,type,text)=>checkProof({q,topics:[]},extractProof({id:1,override:type,pages:[{page:1,text}]}),proofState(),type).map(r=>r.status)
  return [
   check('发明专利 ZL202310000001.1','patent','实用新型专利证书\n专利号：ZL202320000002.2'),
   check('控油','reg','有效期至：2020年01月01日\n备案功效：控油'),
   check('除菌99.9%','lab','抑菌率99%'),
   check('控油1小时','lab','控油60分钟'),
   check('保湿24小时','lab','保湿24小时以上'),
   check('控油','reg','粤G妆网备字2026000001\n产品名称：另一款洗发水')
  ]
 })
 assert.equal(extra[0].filter(k=>k==='conflict').length,2)
 for(const i of [1,2,5])assert.ok(extra[i].includes('scope'))
 assert.ok(!extra[2].includes('conflict')&&extra[3].includes('aligned')&&!extra[4].includes('aligned'))
 await p.fill('#pText','检测结果：持续控油72小时')
 await click('保存并比对')
 assert.match(await p.innerText('.proofResults'),/字段相符/)
 await p.locator('.proofFile').first().click();await click('移除材料')
 assert.match(await p.innerText('.proofResults'),/证据缺失/)
 await click('文案输入');await click('包装设计稿');await p.setInputFiles('#upload','样例/pack.pdf')
 await click('开始审查');await p.locator('.viewer').waitFor({timeout:200000})
 await click('证据核验')
 assert.equal(await p.locator('.proofFile').count(),0)
 await p.setInputFiles('#proofFiles','样例/模拟检测报告.pdf')
 await p.locator('.proofFile').waitFor({timeout:200000})
 const pack=await p.evaluate(()=>reportLines().map(r=>r.text).join('\n'))
 assert.match(pack,/未覆盖完整时长/)
 await p.locator('.proofClaims button').filter({hasText:'控油'}).first().click()
 await click('查看原稿');await p.locator('.viewer').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS evidence')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
