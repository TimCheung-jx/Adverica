const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch()
 try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(2300)
 let errors=[],web=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))web.push(r.url())})
 p.on('dialog',d=>d.accept())
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 await p.goto(require('url').pathToFileURL(require('path').resolve('明鉴-广告审查工作台.html')).href)
 await p.screenshot({path:'input.png'})
 await click('开始审查')
 await p.screenshot({path:'result.png'})
 await click('下一项')
 await click('核对时长')
 await p.fill('#duration','24')
 await click('保存并重新判断')
 assert.equal(await p.evaluate(()=>current().status),'BLOCK')
 assert.match(await p.innerText('main'),/报告支持 24/)
 await click('上一项')
 await click('审查摘要');await click('证据对照')
 assert.equal(await p.locator('.compare a').first().getAttribute('href').then(s=>s.startsWith('https://www.samr.gov.cn')),true)
 const tests=await p.evaluate(()=>{
   const cases=[
    ['C','强韧防脱','C002','BLOCK'],['C','防断发','C008','REVIEW'],['C','防断发','C002',null],
    ['C','不用于治疗疾病','G012',null],['T','清洁牙齿','T004','EXEMPT'],['TK','儿童美白','T010','BLOCK'],
    ['H','84消毒液与酸性洁厕灵禁止混用','H008',null],['H','推荐84与洁厕灵混用','H008','BLOCK'],
    ['F','普通洗衣液杀菌消毒','W001','BLOCK'],['F','除菌率99.9%','W003','REVIEW'],['F','72小时留香','F003','REVIEW'],
    ['T','根治牙周炎','G012','BLOCK'],['H','可食用','H004','BLOCK'],['C','全网最佳','G004','REVIEW'],
    ['CS','防脱发','C002','REVIEW'],['C','专利配方','G010','PROOF'],['C','国家级','G004','REVIEW']
   ]
   return cases.map(([profile,text,id,expected])=>{
    const result=analyze({profile,text,title:'测试'})
    return [text,id,expected,result.items.flatMap(i=>i.checks).find(r=>r.id===id)?.result??null]
   })
 })
 console.log(tests.filter(t=>t[2]!==t[3]))
 assert.ok(tests.every(t=>t[2]===t[3]))
 console.log(await p.evaluate(()=>run.items.map(i=>[i.q,i.status,i.hits.map(z=>z.id)])))
 await click('核验事实');await click('保存并重新判断')
 await click('复核意见');await p.fill('#memo','复核完成 & <注意>');await click('保存意见')
 await click('采纳改写');await click('看改写稿')
 assert.match(await p.innerText('main'),/清洁头皮与发丝/)
 await click('返回核验')
 await click('核验清单');await p.check('#pack');await click('保存并查看核验结果');await click('关闭')
 await click('导出报告')
 const file=p.waitForEvent('download');await click('下载 Word');await (await file).saveAs('report.docx')
 await p.evaluate(()=>{window.print=()=>{};printReport()});await p.pdf({path:'report.pdf',format:'A4'})
 await click('规则库');await p.fill('#find','儿童');assert.ok(await p.locator('details').count()>3);await click('关闭')
 for(const [width,height] of [[1280,800],[1920,1080],[390,844]]){
 await p.setViewportSize({width,height})
 console.log(width,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]))
 }
 await p.setViewportSize({width:1440,height:900})
 await click('看改写稿');await click('编辑并重新审查');await click('开始审查')
 assert.ok(await p.evaluate(()=>!run.input.text.includes('强韧防脱')&&run.input.text.includes('清洁头皮与发丝')))
 await click('文案输入');await p.fill('#copy','春天的风。');await click('开始审查')
 assert.match(await p.innerText('main'),/未命中/)
 await click('文案输入');await p.fill('#copy','   ');await click('开始审查')
 assert.match(await p.innerText('#notice'),/有效/)
 await click('文案输入')
 await p.fill('#copy','洗衣液杀菌消毒，除菌99.9%，全网最佳。<script>alert("x")</script>')
 await p.selectOption('#profile','F');await click('开始审查')
 assert.equal(await p.evaluate(()=>run.items[0].status),'BLOCK')
 await click('导出报告');assert.equal(await p.locator('dialog script').count(),0);await click('关闭')
 console.log(await p.evaluate(()=>Object.keys(profiles).map(k=>[k,analyze(sample(k)).items.map(x=>x.status).join()])) )
 assert.deepEqual(errors,[]);assert.deepEqual(web,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
