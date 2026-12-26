const REPORT_CASES=[
 {match:['G012','C004','D004','T002'],title:'化妆品/日化使用医疗用语及宣称治疗效果案',detail:'参考市场监管总局通报及地方（如杭州拱墅区）查处案例：当事人在直播或详情页宣称普通护肤/日化产品对“红、肿、痒、刺痛、痘痘、过敏”等具有治疗效果，违反《广告法》第十七条，被依法责令停止发布并处以罚款。'},
 {match:['C002','C003'],title:'普通化妆品违规宣称特殊功效（防脱/祛斑/美白）案',detail:'参考多地市场监管局查处案例：普通化妆品未取得特殊化妆品注册证而宣称“防脱发、祛斑、美白”等功效，且无法提供相应功效评价依据，违反《广告法》及《化妆品监督管理条例》，被责令停止违法行为并处以 2 万至 20 万元不等罚款。'},
 {match:['C035'],title:'宣称“药妆/医学护肤/干细胞/外泌体”等禁限用概念案',detail:'参考多地药监及市场监管通报案例：在宣传中使用“药妆、医学护肤品、干细胞、外泌体、细胞级再生”等禁限用或医疗化概念，被认定为明示/暗示医疗作用或虚假宣传并予以处罚。'},
 {match:['G019'],title:'日化口腔产品低俗营销违背公序良俗案',detail:'参考市场监管总局公布的典型案例（含“舒客”品牌牙贴违法广告案等）：广告视频中使用低俗、庸俗用语，违反《广告法》第九条第（七）项“违背社会良好风尚”，被依法查处。'},
 {match:['W001','W002','D002'],title:'消毒/清洁产品夸大抗病毒或超范围宣称案',detail:'参考辽宁沈阳等市场监管局查处虚假消毒液广告案：宣称“对冠状病毒杀灭有效”等与商品实际性能、用途不符的内容，违反《广告法》第二十八条，被责令停止发布并处罚款。'},
 {match:['G015','G022'],title:'虚假“种草”测评与夸大效果宣传案',detail:'参考上海等市场监管部门查处美妆虚假种草案例：通过“红人亲测”、虚构使用效果或隐瞒商业推广意图误导消费者，违反《广告法》及《反不正当竞争法（2025修订）》第九条并被依法查处。'},
 {match:['G005','G006','G007','G008'],title:'引证数据未标明出处或缺乏可比证据支撑案',detail:'参考市场监管日常执法典型情形：广告中使用“98%用户认可”“实测”“销量领先”“持续时长”等数据或排名，但未注明真实出处、统计范围，或无法提供同款同条件检测报告支撑，易被认定违反《广告法》第十一条或第二十八条。'},
 {match:['G009','G010'],title:'专利宣称未标明专利号及专利种类案',detail:'参考市场监管执法典型情形：宣称“国家专利/专利配方”但未同时标明专利号与专利种类，或以申请中/失效专利冒充已授权专利，违反《广告法》第十二条，面临责令停止发布及罚款风险。'},
 {match:['H004','H003'],title:'洗涤/日化产品宣称“食品级/可食用”误导宣传案',detail:'参考市场监管合规提示及执法口径：我国现行法规标准中不存在“食品级”洗涤剂或化妆品，宣称“食品级、可入口、可食用”易使消费者误解产品属性与安全性，违反《广告法》第四条。'},
 {match:['G004'],title:'商品使用“国家级/最佳/全网第一”绝对化用语案',detail:'参考《广告法》第九条第（三）项及《广告绝对化用语执法指南》：除指南规定的特定例外场景外，在广告中使用“国家级、最高级、最佳、全网第一”等指向商品核心品质或功效的绝对化用语，将被责令停止发布并处以罚款。'},
 {match:['G011'],title:'商业宣传贬低其他经营者商品案',detail:'参考《广告法》第十三条及《反不正当竞争法》相关执法案例：在广告或测评对比中贬损同行产品（如“别家有毒/同行都是垃圾”），易构成商业诋毁或违法对比广告。'},
 {match:['G013','G014','G024'],title:'代言人未实际使用、未满十周岁或受罚未满三年代言案',detail:'参考《广告法》第三十八条：广告代言人不得为其未使用过的商品作推荐、证明；不得利用不满十周岁的未成年人作为代言人；不得利用在虚假广告中作推荐、证明受到行政处罚未满三年的主体作为代言人。'},
 {match:['G020'],title:'虚构荣誉奖项或权威机构认证案',detail:'参考多地市场监管局行政处罚案例：宣称“诺贝尔奖技术、权威认证、FDA认证、皮肤科专家推荐”但无法提供真实有效证书或授权范围不符的，违反《广告法》第四条、第十一条或第二十八条，构成虚假广告。'},
 {match:['G021','G023'],title:'虚构原价价格欺诈与绝对效果承诺案',detail:'参考市场监管价格与广告执法案例：在直播或促销中虚构原价/划线价（被比较价格高于前七日最低成交价或临时提价）、宣称全网最低价无依据，或作出“7天见效、无效全额退款”等保证，违反《明码标价和禁止价格欺诈规定》第十六、十七条及《广告法》《消费者权益保护法实施条例》第十四条。'},
 {match:['H008'],title:'含氯消毒剂与酸性清洁剂混用安全风险提示',detail:'参考应急管理部门安全提示：84消毒液（含氯）与洁厕灵（酸性）混用会产生有毒氯气，广告与标签严禁鼓励或暗示混用，须显著标示安全警示。'},
 {match:['T010'],title:'儿童牙膏超范围宣称美白或抗敏功效案',detail:'参考《牙膏监督管理办法》及儿童牙膏相关监管规定：儿童牙膏仅允许宣称清洁、防龋功效，禁止宣称美白、抗敏感等超范围功效。'}
]

function matchedCases(items){
 const hitIds=new Set(items.flatMap(it=>it.checks.filter(z=>z.id!=='G003'&&z.result!=='SKIP').map(z=>z.id)))
 return REPORT_CASES.filter(c=>c.match.some(id=>hitIds.has(id)))
}

function humanStatus(s){
 return ({BLOCK:'高风险（建议发布前必改）',PROOF:'需补充证明材料',REVIEW:'待人工核验',TIP:'建议优化表述',EXEMPT:'符合豁免情形',SATISFIED:'已满足要求',SKIP:'不适用',CLEAR:'未见明显问题'})[s]||labels[s]||s
}

function reportLines(info=project){
 const isEn=typeof lang!=='undefined'&&lang==='en'
 const tr=s=>(isEn&&typeof translateString==='function')?translateString(s):s
 const lines=[],add=(text,level=0)=>lines.push({text,level})
 const {input,items}=run
 const high=items.filter(i=>i.status==='BLOCK').length
 const proofCnt=items.filter(i=>i.status==='PROOF').length
 const reviewCnt=items.filter(i=>i.status==='REVIEW'||i.status==='TIP').length
 const docs=run.proofs?.docs||[]
 const sources=new Set()

 if(isEn){
  add(run.media?'Adverica · Ad & Packaging Compliance Review Memo':'Adverica · Ad Copy Compliance Review Memo',1)
  add('Product: '+input.title+(info.brand?'  |  Brand: '+info.brand:'')+(info.sku?'  |  SKU: '+info.sku:''))
  add('Category: '+tr(profiles[input.profile][0])+' (Mainland China)  |  Reviewed: '+run.time+'  |  Playbook: v'+(run.ruleVersion||book.version)+' ('+(run.ruleDate||book.as_of)+')')
  add('Executive Summary: '+items.length+' claim(s) flagged — '+high+' BLOCK, '+proofCnt+' PROOF, '+reviewCnt+' REVIEW/TIP.'+(run.ai?' AI Model: '+run.ai.label+(run.ai.error?' (incomplete; local rules only)':' (analysis & summary complete'+(run.ai.mcpRefs?.length?'; '+run.ai.mcpRefs.length+' live MCP source(s) retrieved':'')+')')+'.':' Method: Local Playbook screening.'))
  if(run.ai?.summary)add('AI Synthesis: '+run.ai.summary)
  add('Disclaimer: Pre-launch compliance screening memo only; does not constitute formal legal advice. All findings require final human legal approval before release.')

  add('1. Ad Content',2)
  if(info.note)add('Version Note: '+info.note)
  if(run.media){
   add('Material: '+tr(formats[run.media.type])+'  |  File: '+run.media.name+' ('+run.media.tiles.length+' rendered preview(s))')
   run.media.tiles.forEach((t,i)=>add(tileLabel(t,i)+': '+(t.lines.map(l=>l.text).join('; ')||'No text detected; verify original artwork.')))
  }else{
   add(input.text)
  }
  add('Attached Evidence: '+(docs.length?docs.length+' file(s) ('+docs.map(d=>d.name+' ['+(docTypes[d.type]||'Other')+']').join(', ')+')':'None uploaded yet.'))

  add('2. Legal Risks',2)
  if(!items.length){
   add('No configured risk rules were triggered. Human review of implied claims and visual context is still required.')
  }else{
   for(const [i,it] of items.entries()){
    const activeChecks=it.checks.filter(z=>z.id!=='G003'&&z.result!=='SKIP')
    const primary=it.hits[0]||activeChecks[0]
    add(pad(i+1)+'. "'+it.q+'" — '+tr(it.status==='BLOCK'?'高危必改':it.status==='PROOF'?'需补证':it.status==='REVIEW'?'待核验':'建议优化')+(it.decision?' ('+tr(it.decision)+')':''),2)
    if(run.media)add('Location: '+locationText(it))
    if(primary)add('Primary Risk: '+tr(primary.name)+' — '+primary.remedy)
    if(it.ai?.reason)add('AI Analysis: '+it.ai.reason)
    if(it.note)add('Reviewer Note: '+it.note)
    for(const z of activeChecks)for(const ref of z.references||[])sources.add(ref.source)
   }
  }
  for(const z of checks())for(const ref of z.references||[])sources.add(ref.source)

  add('3. Penalty Cases',2)
  const mcpCases=(run.ai?.mcpRefs||[]).filter(r=>r.kind==='penalty'||r.kind==='case')
  const aiCases=run.ai?.cases||[]
  const cases=matchedCases(items)
  if(!mcpCases.length&&!aiCases.length&&!cases.length){
   add('No directly matching public administrative penalty cases found.')
  }else{
   let num=1
   for(const r of mcpCases)add((num++)+'. ['+r.server+' · '+r.label+'] '+r.excerpt)
   for(const c of aiCases)add((num++)+'. '+c.title+(c.source?' ['+c.source+']':'')+': '+c.summary)
   for(const c of cases)add((num++)+'. '+c.title+': '+c.detail)
  }

  add('4. Revision Suggestions',2)
  if(run.ai?.suggestions?.length){
   for(const [idx,sg] of run.ai.suggestions.entries())add((idx+1)+'. '+sg)
  }
  for(const [i,it] of items.entries()){
   if(it.decision==='已忽略')add(pad(i+1)+'. "'+it.q+'": Ignored as false positive.')
   else{
    const target=(it.replacement??it.proposed??suggestion(it))
    add(pad(i+1)+'. "'+it.q+'" -> '+(it.replacement!==null?'Accepted: ':'Suggested: ')+(target?'"'+target+'"':'[Delete]'))
   }
  }
  add('Accepted Copy Draft: '+(revised(run)||'[All deleted]'))

  add('5. Rules & Legal Basis',2)
  const seenRule=new Set()
  for(const list of [...items.map(it=>it.checks),checks()]){
   for(const z of list){
    if(z.id==='G003'||z.result==='SKIP'||seenRule.has(z.id))continue
    seenRule.add(z.id)
    const refs=(z.references||[]).map(({source,clause})=>{sources.add(source);return tr(book.sources[source].title)+' Art. '+String(clause).replace(/^第|条$/g,'')}).join('; ')
    add('• '+z.id+' '+tr(z.name)+' ('+tr(labels[z.result])+' | '+tr(bases[z.basis])+'): '+(refs||'Internal policy'))
   }
  }
  if(sources.size){
   add('Official Sources:')
   for(const k of sources)add('• '+tr(book.sources[k].title)+'  '+book.sources[k].url)
  }
  const mcpLawRefs=(run.ai?.mcpRefs||[]).filter(r=>r.kind!=='penalty'&&r.kind!=='case')
  if(mcpLawRefs.length){
   add('Live MCP References:')
   for(const r of mcpLawRefs)add('• ['+r.server+' · '+r.label+'] '+r.excerpt)
  }
  if(typeof auditReportLines==='function')for(const l of auditReportLines(true))add(l.text,l.level)
  add('This report is AI-generated for reference only and may contain errors.')
  return lines
 }

 add(run.media?'明鉴 Adverica · 广告与包装合规审查意见书':'明鉴 Adverica · 广告文案合规审查意见书',1)
 add('产品名称：'+input.title+(info.brand?'　｜　品牌：'+info.brand:'')+(info.sku?'　｜　SKU：'+info.sku:''))
 add('产品类别：'+profiles[input.profile][0]+'（中国大陆）　｜　审查时间：'+run.time+'　｜　规则版本：v'+(run.ruleVersion||book.version)+'（'+(run.ruleDate||book.as_of)+'）')
 add('审查结论摘要：本次共识别 '+items.length+' 处需关注宣称，其中高风险 '+high+' 处、需补证 '+proofCnt+' 处、待人工核验/优化 '+reviewCnt+' 处。'+(run.ai?'已启用辅助模型：'+run.ai.label+(run.ai.error?'（调用未完成，仅基于本地规则初筛）':'（语义分析、总结与建议已生成'+(run.ai.mcpRefs?.length?'；已通过 MCP 检索 '+run.ai.mcpRefs.length+' 条外部法规/标准/案例':'')+'）')+'。':'审查方式：本地规则初筛。'))
 if(run.ai?.summary)add('综合分析意见（大模型）：'+run.ai.summary)
 add('重要声明：本意见书系上市前合规初筛辅助文件，不构成正式法律意见。所有未命中项、已忽略项或模型意见，均须在发布前由企业法务及业务负责人最终审定。')

 // 一、广告内容
 add('一、广告内容',2)
 if(info.note)add('版本说明：'+info.note)
 if(run.media){
  add('物料类型：'+formats[run.media.type]+'　｜　文件名：'+run.media.name+'（共 '+run.media.tiles.length+' 张渲染预览图）')
  if(run.ai?.partial)add('识别提示：视觉模型未完成全部切片复核（'+run.ai.partial+'），请对照原图人工核查。')
  run.media.tiles.forEach((t,i)=>{
   add(tileLabel(t,i)+'识别内容：'+(t.lines.map(l=>l.text).join('；')||'未识别到文字，请人工核对原图。'))
  })
 }else{
  add('待审广告原文：')
  add(input.text)
 }
 if(docs.length){
  add('已关联证明材料：共 '+docs.length+' 份（'+docs.map(d=>d.name+'［'+(docTypes[d.type]||'其他')+'］').join('、')+'）。')
 }else{
  add('已关联证明材料：暂未上传检测报告、备案凭证或专利证书。')
 }

 // 二、法律风险
 add('二、法律风险',2)
 if(!items.length){
  add('本次初筛未发现明显命中风险规则的宣称内容。鉴于规则无法覆盖全部隐含语义、画面暗示及特定语境，发布前仍须人工复核全文完整性。')
 }else{
  add('经审查，待审内容存在以下合规风险事项（按原文顺序排列）：')
  for(const [i,it] of items.entries()){
   const activeChecks=it.checks.filter(z=>z.id!=='G003'&&z.result!=='SKIP')
   const primary=it.hits[0]||activeChecks[0]
   add(pad(i+1)+'、「'+it.q+'」——'+humanStatus(it.status)+(it.decision?'（人工状态：'+it.decision+'）':''),2)
   if(run.media)add('所在位置：'+locationText(it))
   if(primary){
    add('主要风险：'+primary.name+'。'+primary.remedy)
   }
   const otherNames=activeChecks.slice(1).filter(z=>pending(z)).map(z=>z.name)
   if(otherNames.length){
    add('同时涉及：'+[...new Set(otherNames)].join('、')+'。')
   }
   if(it.hours!=null){
    add('数据核对：广告宣称 '+hours(it)+' 小时，人工录入报告支持最长 '+it.hours+' 小时。'+(it.hours<hours(it)?'宣称时长超出报告支持范围，存在重大不一致风险。':'仍须核对样本、条件及其他指标是否完全可比。'))
   }
   if(it.ai?.reason){
    add('辅助分析提示：'+it.ai.reason)
   }
   const ev=[...new Set(activeChecks.filter(pending).flatMap(z=>z.evidence||[]))]
   if(ev.length)add('建议核验材料：'+ev.join('、')+'。')
   if(it.note)add('复核意见：'+it.note)
   for(const z of activeChecks)for(const ref of z.references||[])sources.add(ref.source)
  }
 }
 if(run.pack){
  const labelPending=checks().filter(pending)
  add('产品与包装核验风险：'+(!labelPending.length?'当前已勾选字段未见明显缺项，仍请对照实物包装终审。':'尚有以下 '+labelPending.length+' 项产品/包装义务需补充确认：'+labelPending.map(z=>z.name).join('、')+'。'))
  for(const z of checks())for(const ref of z.references||[])sources.add(ref.source)
 }else{
  add('产品与包装核验说明：本次未纳入包装标签核验，不能据此判断包装标识完整性。')
 }
 if(run.proofs&&docs.length===0&&items.length){
  const needProofItems=items.filter(it=>proofRequirements(it).length)
  if(needProofItems.length){
   add('资质与证据缺口：共有 '+needProofItems.length+' 处宣称（'+needProofItems.map(it=>'「'+it.q+'」').join('、')+'）尚未关联对应检测报告、注册/备案凭证或专利证书，建议补齐证据后再行发布。')
  }
 }

 // 三、处罚案例
 add('三、处罚案例',2)
 const mcpCases=(run.ai?.mcpRefs||[]).filter(r=>r.kind==='penalty'||r.kind==='case')
 const aiCases=run.ai?.cases||[]
 const cases=matchedCases(items)
 if(!mcpCases.length&&!aiCases.length&&!cases.length){
  add('未发现与本次问题直接对应的公开典型处罚案例。')
 }else{
  let num=1
  if(mcpCases.length){
   add('（一）通过 MCP 实时检索到的行政处罚 / 民商事案例：')
   for(const r of mcpCases){
    add((num++)+'. ［'+r.server+' · '+r.label+'］检索词「'+r.query+'」：'+r.excerpt)
   }
  }
  if(aiCases.length){
   add((mcpCases.length?'（二）':'')+'大模型归纳参考案例：')
   for(const c of aiCases){
    add((num++)+'. '+c.title+(c.source?'［'+c.source+'］':'')+'：'+c.summary)
   }
  }
  if(cases.length){
   add((mcpCases.length||aiCases.length?'（三）':'')+'以下为国家市场监督管理总局及地方市场监管/药监部门公开通报的同类典型执法情形，供风险评估参考（不代表具体个案必然适用相同处罚幅度）：')
   for(const c of cases){
    add((num++)+'. '+c.title+'：'+c.detail)
   }
  }
 }

 // 四、修改建议
 add('四、修改建议',2)
 if(run.ai?.suggestions?.length){
  add('总体整改建议（大模型）：')
  for(const [idx,sg] of run.ai.suggestions.entries())add((idx+1)+'. '+sg)
 }
 if(!items.length){
  add('暂无必须修改的文字项，建议发布前完成人工通读复核。')
 }else{
  for(const [i,it] of items.entries()){
   if(it.decision==='已忽略'){
    add(pad(i+1)+'、「'+it.q+'」：经人工核定已忽略误报，暂不修改。')
   }else{
    const target=(it.replacement??it.proposed??suggestion(it))
    const act=it.replacement!==null?'已采纳修改':'建议修改为'
    add(pad(i+1)+'、「'+it.q+'」→ '+act+'：'+(target?'「'+target+'」':'删除该表述')+'。')
   }
  }
  add('整改后参考稿（仅应用已采纳的修改，未采纳项保留原文；定稿前仍须再次审查）：')
  add(revised(run)||'（全文已删除）')
  for(const it of items)if(it.visual&&it.replacement!==null)add('画面整改建议：'+locationText(it)+'——'+(it.replacement||'建议删除或替换该画面元素'))
 }

 // 五、规则和法律依据
 add('五、规则和法律依据',2)
 const usedRules=[]
 const seenRule=new Set()
 for(const it of items){
  for(const z of it.checks){
   if(z.id==='G003'||z.result==='SKIP'||seenRule.has(z.id))continue
   seenRule.add(z.id);usedRules.push(z)
   for(const ref of z.references||[])sources.add(ref.source)
  }
 }
 for(const z of checks()){
  if(seenRule.has(z.id)||z.result==='SKIP')continue
  seenRule.add(z.id);usedRules.push(z)
  for(const ref of z.references||[])sources.add(ref.source)
 }
 if(usedRules.length){
  add('（一）本次命中的规则及对应条款：')
  for(const z of usedRules){
   const refs=(z.references||[]).map(({source,clause})=>{
    sources.add(source)
    return '《'+book.sources[source].title+'》第'+String(clause).replace(/^第|条$/g,'')+'条'
   }).join('、')
   add('• '+z.id+' '+z.name+'（'+labels[z.result]+'｜'+bases[z.basis]+'）：'+(refs||'内部风控规则'))
  }
 }
 if(run.contextCheck!==false){
  add('• 语境完整性提示（G003）：'+run.contextCheck)
 }
 if(sources.size){
  add('（二）参考法规与官方来源索引：')
  for(const k of sources){
   add('• 《'+book.sources[k].title+'》　'+book.sources[k].url)
  }
 }
 const mcpLawRefs=(run.ai?.mcpRefs||[]).filter(r=>r.kind!=='penalty'&&r.kind!=='case')
 if(mcpLawRefs.length){
  add('（三）本次审查通过 MCP 自动检索的实时法规 / 标准 / 商业调查摘要：')
  for(const r of mcpLawRefs){
   add('• ［'+r.server+' · '+r.label+'］'+r.excerpt)
  }
 }
 if(typeof auditReportLines==='function')for(const l of auditReportLines(false))add(l.text,l.level)
 add('本报告由AI生成，AI可能会出错，仅供参考。')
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
 dialog('报告预览','<div class="doc report">'+body+reportPages.map(p=>'<div class="proofPage">'+esc(p.caption)+'<img src="'+p.url+'"></div>').join('')+'</div><br><div class="bar wrap"><label class="inlineCheck"><input type="checkbox" '+(run.includeAudit?'checked':'')+' onchange="run.includeAudit=this.checked;report()"> 附入 AI/MCP 审计轨迹附录</label><div class="row wrap">'+btn(I('printer')+' 打印 / 存为 PDF','printReport()','outline')+btn(I('download')+' 下载 Word','downloadWord()','primary')+'</div></div>')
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
 `<w:p><w:pPr>${level?'<w:keepNext/>':''}<w:spacing w:before="${level===1?220:level===2?160:0}" w:after="${level?80:60}" w:line="320" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="微软雅黑"/>${level?'<w:b/>':''}<w:color w:val="${level===1?'1B2436':level===2?'312E81':'273349'}"/><w:sz w:val="${[21,34,24][level]}"/></w:rPr><w:t xml:space="preserve">${esc(s)}</w:t></w:r></w:p>`).join('')).join('')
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
 const isEn=typeof lang!=='undefined'&&lang==='en'
 a.download=run.input.title.replace(/[\\/:*?"<>|]/g,'_')+(isEn?'-Compliance-Memo.docx':'-合规审查意见书.docx');a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
