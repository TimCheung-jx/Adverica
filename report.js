function reportLines(info=project){
 const lines=[],add=(text,level=0)=>lines.push({text,level})
 const {input,items}=run
 add(run.media?'明鉴  /  广告与包装审查报告':'明鉴  /  广告文案审查报告',1)
 add(input.title,2)
 if(info.brand)add('品牌　'+info.brand+'　产品　'+info.product+'　SKU　'+info.sku+(info.note?'　版本说明　'+info.note:''))
 if(run.media){
  add(formats[run.media.type]+' · '+run.media.name+' · '+run.media.tiles.length+' 张预览。坐标以渲染图左上角为原点，长图含切片偏移。')
  add('OCR 与模型估框可能有误。未检测到的字段须对照整份物料人工核实。改写不改变原图。')
  if(run.ai?.partial)add('视觉审查不完整　'+run.ai.partial)
  for(const [i,t] of run.media.tiles.entries())if(!t.lines.length)add(tileLabel(t,i)+' 无 OCR 文字，需人工核对。')
 }
 add(profiles[input.profile][0]+'　·　中国大陆　·　'+run.time+'　·　Playbook v'+(run.ruleVersion||initialRules.version)+'（'+(run.ruleDate||initialRules.as_of)+'）')
 add('原稿匹配 '+items.length+' 个片段，其中高危 '+items.filter(i=>i.status==='BLOCK').length+' 项，已处理 '+items.filter(i=>i.decision).length+' 项。产品与包装清单另列。')
 add(run.ai?'审查模型　'+run.ai.label+(run.ai.error?' · 调用失败，仅本地初筛 · '+run.ai.error:' · 返回 '+run.ai.count+' 条语义提示'):'审查方式　本地规则初筛')
 add('仅覆盖识别出的主题。模型意见不构成法律结论，忽略、采纳或未命中均不代表批准发布。')
 add('一　审查原稿',2)
 if(run.media)run.media.tiles.forEach((t,i)=>{add(tileLabel(t,i));add(t.lines.map(l=>l.text).join('\n')||'未识别到文字')})
 else add(input.text)
 const sources=new Set()
 function result(r){
  const refs=r.references.map(({source,clause})=>{sources.add(source);return book.sources[source].title+' · '+clause})
  add(r.id+'　'+labels[r.result]+'　'+r.name+'（'+bases[r.basis]+'）')
  add('依据　'+refs.join(' / '))
  if(pending(r))add('核验　'+r.evidence.join('、')+'。'+r.remedy)
 }
 add('二　宣称核验',2);if(run.contextCheck!==false)add('G003 · '+(run.contextCheck||'请人工检查否定语境、片段边界与未命中的隐含宣称。'))
 if(!items.length)add('未识别到配置内的宣称，请复核隐含语义与原文。')
 for(const [i,it] of items.entries()){
  add(pad(i+1)+'　'+it.q+'　｜　'+labels[it.status]+' · '+(it.decision||'未处理'),2)
  if(run.media)add(locationText(it))
  if(!it.visual)add('原稿第 '+input.text.slice(0,it.start).split('\n').length+' 行，字符位置 '+(it.start+1)+'–'+(it.start+it.q.length))
  if(it.ai)add('模型提示　'+it.ai.rules.join(' / ')+'　'+it.ai.reason)
  if(it.hours!=null)add('同条件时长对照　宣称 '+hours(it)+' 小时，报告支持 '+it.hours+' 小时（人工录入）')
  for(const r of it.checks.filter(z=>z.id!=='G003'))result(r)
  const facts=fields(it.checks).filter(k=>it.facts[k]!=null).map(k=>k+'＝'+(it.facts[k]?'是':'否'))
  if(facts.length)add('判断输入（含自动推断）　'+facts.join('，'))
  if(it.note)add('复核意见　'+it.note)
  add((it.replacement!==null?'已采纳':'改写候选')+'　'+((it.replacement??it.proposed??suggestion(it))||'删除该片段'))
 }
 add('三　产品与包装',2)
 if(!run.pack)add('未纳入包装核验，不能据此判断包装完整性。')
 if(run.media&&run.pack){add('包装 OCR 线索（须核对原图）',2);for(const row of fieldEvidence())add(row)}
 for(const z of checks())result(z)
 addProofReport(add)
 add('五　改写稿（仅应用已采纳内容，须另行审查）',2);add(revised(run)||'全文删除')
 for(const it of items)if(it.visual&&it.replacement!==null)add('画面整改　'+locationText(it)+'　'+(it.replacement||'删除该元素'))
 add('六　来源索引',2)
 for(const k of sources){add(book.sources[k].title);add(book.sources[k].url)}
 return lines
}
let reportPages=[]
async function report(){
 if(!run)return toast('完成文案审查后即可导出报告')
 const target=run
 reportPages=[]
 if(run.media){
  dialog('正在生成报告','正在绘制风险标注…')
  try{reportPages=await annotatedPages()}catch{modal.close();return toast('标注生成失败，请检查图片后重试')}
  if(!modal.open||target!==run)return
 }
 const body=reportLines().map(({text,level})=>{
  const tag=level===1?'h2':level===2?'h3':'p'
  return '<'+tag+'>'+esc(text)+'</'+tag+'>'
 }).join('')
 dialog('报告预览','<div class="doc report">'+body+reportPages.map(p=>'<div class="proofPage">'+esc(p.caption)+'<img src="'+p.url+'"></div>').join('')+'</div><br><div class="row wrap">'+btn(I('printer')+' 打印 / 存为 PDF','printReport()','outline')+btn(I('download')+' 下载 Word','downloadWord()','primary')+'</div>')
}
async function printReport(){
 $('#paper').innerHTML=modal.querySelector('.doc').innerHTML
 await Promise.all([...$('#paper').querySelectorAll('img')].map(img=>img.decode()))
 modal.close();window.print()
}
function wordBytes(pages,info){
 const types='http://schemas.openxmlformats.org/package/2006/content-types'
 const rels='http://schemas.openxmlformats.org/package/2006/relationships'
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
 const compose=body=>fflate.strToU8(xml+body)
 const paras=reportLines(info).map(({text,level})=>text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').split(/\r?\n/).map(s=>
 `<w:p><w:pPr>${level?'<w:keepNext/>':''}<w:spacing w:before="${level?200:0}" w:after="100"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="微软雅黑"/>${level?'<w:b/>':''}<w:color w:val="${level?'4236BC':'273349'}"/><w:sz w:val="${[21,36,26][level]}"/></w:rPr><w:t xml:space="preserve">${esc(s)}</w:t></w:r></w:p>`).join('')).join('')
 const media=wordMedia(pages)
 const bytes=fflate.zipSync({
 ...media.files,
 '[Content_Types].xml':compose(`<Types xmlns="${types}"><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
 '_rels/.rels':compose(`<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
 'word/document.xml':compose(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras}${media.body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1100" w:bottom="1100" w:left="1200" w:right="1200"/></w:sectPr></w:body></w:document>`)
 })
 return bytes
}
function downloadWord(){
 const bytes=wordBytes(reportPages)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}))
 a.download=run.input.title.replace(/[\\/:*?"<>|]/g,'_')+'-审查报告.docx';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
