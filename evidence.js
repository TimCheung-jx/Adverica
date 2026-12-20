// 证据判断不改变原有 Playbook 事实；只有在相同指标与单位内才比较数值。
const docTypes={lab:'检测报告',reg:'备案 / 注册凭证',patent:'专利证书',other:'其他佐证'}
const verdicts={conflict:'数据冲突',scope:'超出范围',missing:'证据缺失',review:'待核验',aligned:'字段相符'}
const severity=Object.keys(verdicts)
const verdictColor={conflict:0,scope:0,missing:1,review:2,aligned:3}
const endpoints={
 控油:/控油|抑制油脂/,留香:/留香|持香/,保湿:/保湿|锁水/,杀菌:/杀菌|杀灭|灭菌/,抑菌:/抑菌/,除菌:/除菌|去除细菌/,抗菌:/抗菌/,除螨:/除螨/,杀螨:/杀螨/,
 清洁:/清洁|洁净|洗净|去污/,去油:/去油|溶油/,防脱发:/防脱|减少头发脱落/,防断发:/防断发/,防晒:/防晒/,祛斑美白:/祛斑|美白/,修护:/修护/,去屑:/去屑|去头屑/,温和:/温和|无刺激/,敏感肌:/敏感肌|敏感皮肤/,无泪:/无泪/,防龋:/防龋|防蛀/,抗敏:/抗敏/,抑牙菌斑:/抑制?牙菌斑/,用户认可:/认可|满意度/,销量:/销量|销售量/,消毒:/消毒|灭活病毒/,芳香:/芳香/,染发:/染发/,烫发:/烫发/,祛痘:/祛痘/,抗皱:/抗皱/,舒缓:/舒缓/,滋养:/滋养/,紧致:/紧致/
}
const effectsOf=t=>Object.keys(endpoints).filter(k=>endpoints[k].test(t))
const bacteria=t=>[...new Set(t.match(/金黄色葡萄球菌|大肠(?:杆菌|埃希菌)|白色念珠菌|铜绿假单胞菌|肺炎克雷伯菌|黑曲霉菌?/g)||[])].map(s=>s==='大肠埃希菌'?'大肠杆菌':s)
const filingEffects=t=>effectsOf(t).filter(x=>!['用户认可','销量','敏感肌','无泪'].includes(x))
const microbial=['杀菌','抑菌','除菌','抗菌']
const idMatch=t=>t.match(/(?:ZL|CN)\d{8,13}(?:\.[0-9X]|[A-Z]\d?)?/i)?.[0]?.toUpperCase()
const patentKind=t=>t.match(/外观设计|实用新型|发明(?=专利|$)/)?.[0]
const filingNumber=t=>t.match(/(?:国妆(?:特字?|网备进字?|进字?)|[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼]G?妆网备字)[A-Z0-9-]{5,30}/i)?.[0]
const cleanID=s=>normalize(s||'').toUpperCase().replace(/[.·-]/g,'')
const timeFactors={'小时':60,h:60,'分钟':1,min:1,'天':1440,'秒':1/60}
function measurements(text){
 const list=[]
 for(const m of text.matchAll(/(≥|≤|>|<|至少|不低于|不超过|高于|低于|约)?(\d+(?:\.\d+)?)(小时|分钟|min|秒|天|h(?![a-z])|%|倍)/gi)){
  const factor=timeFactors[m[3].toLowerCase()]
  list.push({display:m[0],unit:factor?'时长':m[3],value:Number(m[2])*(factor||1),bound:m[1]||''})
 }
 return list
}
const extractors={
 产品:/^(?:样品名称|受检样品|产品中文名称|产品名称|样品名|受检产品|品名|送检产品)[:：]?(.{2,90})$/,
 主体:/^(?:注册人|备案人|专利权人|生产企业|委托单位|送检单位|申请人)(?:名称)?[:：]?(.{2,90})$/,
 机构:/^(?:检验机构|检测机构|出具机构|实验室名称|检测单位)[:：]?(.{2,90})$/,
 报告编号:/(?:检测报告编号|检验报告编号|报告编号|报告号|样品编号)[:：]?([A-Za-z0-9_\-()/.]{3,60})/,
 备案编号:/(?:备案编号|注册证书编号|备案号|注册证号|注册编号)[:：]?([一-龥A-Z0-9-]{5,45})/i,
 专利号:/(?:专利号|授权公告号)[:：]?((?:ZL|CN)?\d{8,13}(?:\.[0-9X]|[A-Z]\d?)?)/i,
 专利名称:/(?:发明名称|专利名称|实用新型名称|外观设计名称)[:：]?(.{2,90})/,
 范围:/^(?:功效范围|注册功效|备案功效|功效宣称|批准功效|功效类别|适用范围|核准范围|许可范围|使用范围|适用对象|宣称功效|注册范围|产品功效|适用人群)[:：]?(.{1,160})$/,
 试验条件:/^(?:检测条件|测试条件|试验条件|样本量|对照组|稀释比例|使用浓度|接触时间|测试方法|检测方法|作用时间)[:：]?(.{1,150})$/,
 截止日期:/(?:有效期至|有效期限至|到期日|有效截止日期|截止日期|有效期)[:：]?(?:\d{4}[-./年]\d{1,2}[-./月]\d{1,2}日?(?:至|~|—|-))?(\d{4}[-./年]\d{1,2}[-./月]\d{1,2}日?)/,
 出具日期:/(?:报告日期|签发日期|授权公告日|发证日期|检测日期|备案日期|出具日期)[:：]?(\d{4}[-./年]\d{1,2}[-./月]\d{1,2}日?)/
}
function extractProof(doc){
 const rows=[],fields=[],readings=[]
 for(const [page,p] of doc.pages.entries()){
  const lines=p.text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  let active=[]
  for(let i=0;i<lines.length;i++){
   const raw=lines[i],t=normalize(raw)
   const line={page,raw,text:t}
   rows.push(line)
   const add=(key,value)=>{if(value)fields.push({key,value,page,raw:joined===t?raw:raw+' '+lines[i+1]})}
   const joined=(/[:：]$/.test(t)||/^(产品名称|样品名称|报告编号|备案编号|专利号|备案功效|有效期至)$/.test(t))&&lines[i+1]?t+normalize(lines[i+1]):t
   for(const [key,re] of Object.entries(extractors))add(key,re.exec(joined)?.[1])
   if(!extractors.专利号.test(t))add('专利号',idMatch(t))
   if(!extractors.备案编号.test(t))add('备案编号',filingNumber(t))
   add('专利类型',patentKind(t))
   add('产品类别',t.match(/普通化妆品|特殊化妆品|儿童牙膏|儿童化妆品|消毒产品/)?.[0])
   for(const b of bacteria(t))add('测试菌种',b)
   if(/产品名称|样品名称|公司|专利名称|检测机构|执行标准|生产日期|保质期|有效期|报告编号|备案编号/.test(t))continue
   const fx=effectsOf(t)
   if(/检测项目|试验项目|检验项目|测试项目|评价项目/.test(t))active=fx
   else if(fx.length&&!/条件|温度|浓度/.test(t))active=fx
   const related=fx.length?fx:active
   const numbers=measurements(t)
   if(/条件|浓度|温度|湿度|作用时间|接触时间|样品规格|对照组|报告日期|生产批号|有效期限/.test(t))continue
   if(related.length||numbers.length){
    readings.push({...line,fx:related,numbers})
    for(const n of numbers)add('检测数值',(related.join('/')||'待归属')+' '+n.display)
   }
  }
 }
 const full=rows.map(l=>l.text).join('\n')
 const type=/专利证书|专利权人|授权公告号/.test(full)?'patent':/检测报告|检验报告|测试报告|评价报告|检测项目|检测结果/.test(full)?'lab':/备案|注册证|化妆品注册|注册编号/.test(full)?'reg':/专利号/.test(full)?'patent':readings.some(r=>r.numbers.length)?'lab':'other'
 return {...doc,fields,readings,rows,full,type:doc.override||type}
}
function proofRequirements(it,proofs=run?.proofs,items=run?.items){
 const t=normalize(it.q),topics=it.topics||[],keys=[]
 if(it.visual)return []
 if(/专利/.test(t)||topics.includes('patent')||idMatch(t))keys.push('patent')
 if(topics.some(x=>['special','disinfection','new_effect','growth','food_wash','registration'].includes(x))||filingNumber(t)||(/^(C|T)/.test(it.category)&&filingEffects(t).length&&proofs?.docs.some(d=>d.type==='reg'&&(!d.claims||d.claims.includes(items?.indexOf(it)))&&fieldValues(d,'范围').length)))keys.push('reg')
 if(topics.some(x=>['quantified','citation','ranking','trial','human_trial','sensitive','microbe','caries','oral_human','oral_other','mite','wash_power','dose','fragrance','grease','surface','rinse','fabric','environment','baby','basic_care'].includes(x))||measurements(t).length)keys.push('lab')
 if(!keys.length&&topics.some(x=>['efficacy','composition','safety','edible','endorsement'].includes(x)))keys.push('other')
 return keys
}
function proofState(){
 if(!run.proofs){
  const text=run.input.text.split('\n').map(normalize)
  const product=text.map(l=>extractors.产品.exec(l)?.[1]).find(Boolean)||(/洗发露|洗发水|牙膏|洗洁精|洗衣液|洗衣凝珠|沐浴露|护手霜|身体乳|防晒乳/.test(run.input.title)?run.input.title:'')
  run.proofs={docs:[],product,referenceDate:new Date().toLocaleDateString('sv-SE'),next:1}
 }
 return run.proofs
}
function fieldValues(doc,key){return [...new Set(doc.fields.filter(f=>f.key===key).map(f=>f.value))]}
function checkProof(it,doc,state,kind){
 const t=normalize(it.q),fx=kind==='reg'?filingEffects(t):effectsOf(t),results=[]
 function push(status,reason,row){
  results.push({status,reason,doc:doc.id,kind,page:row?.page,raw:row?.raw})
 }
 const field=k=>doc.fields.find(f=>f.key===k)
 const products=fieldValues(doc,'产品')
 const unknownProduct=!state.product.trim()||!products.length
 if(products.length>1){push('review','材料涉及多个产品，需拆分核验',field('产品'));return results}
 if(!unknownProduct&&normalize(state.product)!==normalize(products[0])){
  push('scope','产品不一致：'+state.product+' / '+products[0],field('产品'));return results
 }
 for(const f of doc.fields.filter(f=>f.key==='截止日期')){
  const date=f.value.match(/\d+/g).map(s=>s.padStart(2,'0')).join('-')
  if(isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)push('review','请核对有效期识别值',f)
  else if(date<state.referenceDate)push('scope','材料标注截止日 '+date+' 早于核验日 '+state.referenceDate,f)
 }
 if(kind==='patent'){
  const num=idMatch(t)||extractors.专利号.exec(t)?.[1],type=patentKind(t)
  const cert=field('专利号'),certType=field('专利类型')
  if(num&&cert){
   if(/^CN/i.test(num)!==/^CN/i.test(cert.value))push('review','公告号与专利号不能直接互比',cert)
   else if(cleanID(num).replace(/^ZL/,'')!==cleanID(cert.value).replace(/^ZL/,''))push('conflict','专利号码不同：'+num+' / '+cert.value,cert)
   else push('aligned','专利号码相同，仍须核对权利范围',cert)
  }else push('missing',!cert?'证书未提取到专利号':'宣称片段未列专利号，需核对其他标注',cert)
  if(type&&certType&&type!==certType.value)push('conflict','宣称'+type+'专利，证书为'+certType.value,certType)
  if(!certType||!type)push('review','请核对专利类型与广告标注',certType)
  push('review','证书不能单独证明权利存续、许可关系或产品适用性',field('主体')||field('专利名称'))
 }else if(kind==='reg'){
  const ids=[...new Set(splitCopy(run.input.text).map(seg=>filingNumber(normalize(seg.q))).filter(Boolean))]
  const num=filingNumber(t)||extractors.备案编号.exec(t)?.[1]||(ids.length===1?ids[0]:null),reg=field('备案编号')
  if(!reg)push('missing','未提取到备案或注册编号')
  else if(!num&&ids.length>1)push('review','原稿含多个备案编号，请逐一核对',reg)
  else if(num)push(cleanID(num)===cleanID(reg.value)?'aligned':'conflict','宣称编号 '+num+' / 凭证编号 '+reg.value,reg)
  const scopes=fieldValues(doc,'范围'),cls=field('产品类别')
  if(it.topics.includes('special')&&cls?.value==='普通化妆品')push('scope','凭证标注普通化妆品，不能据此支持所述特殊功效',cls)
  if(fx.length&&scopes.length){
   const absent=fx.filter(x=>!effectsOf(scopes.join('、')).includes(x))
   if(absent.length)push('scope','所列范围未见「'+absent.join('、')+'」，请核对完整凭证',field('范围'))
   else push('aligned','范围字段含「'+fx.join('、')+'」，须核实实际授权',field('范围'))
  }else if(!num||fx.length)push('review','未能确认核准的功效范围',cls||reg)
 }else if(kind==='lab'){
  const requested=measurements(t)
  const available=doc.readings.filter(r=>r.fx.some(x=>fx.includes(x)))
  const germ=fx.find(x=>microbial.includes(x))
  const otherGerm=doc.readings.find(r=>r.fx.some(x=>microbial.includes(x)&&x!==germ))
  if(germ&&!available.some(r=>r.fx.includes(germ))&&otherGerm)push('scope','宣称'+germ+'，报告检测'+otherGerm.fx.join('/')+'，不可替代',otherGerm)
  const species=fieldValues(doc,'测试菌种'),required=bacteria(t)
  if(germ&&species.length){
   if(required.some(b=>!species.includes(b))||/所有菌|全部细菌|各种细菌|全菌种/.test(t))push('scope','宣称菌种超出已提取范围：'+species.join('、'),field('测试菌种'))
   else if(!required.length)push('review','报告仅见'+species.join('、')+'，核对是否需要限定菌种',field('测试菌种'))
  }else if(germ)push('review','报告未识别出试验菌种')
  if(fx.length&&!available.length&&!results.some(r=>r.status==='scope'))push('missing','报告未找到相应指标：'+fx.join('、'))
  for(const m of requested){
   const entries=available.flatMap(r=>r.numbers.filter(n=>n.unit===m.unit).map(n=>({n,r})))
   const first=entries[0]
   if(!first){
    if(!fx.length)push('review','请核实 '+m.display+' 的指标及比较对象，不能仅按数值匹配')
    else if(available.length)push('missing','未提取到与 '+m.display+' 同单位的检测结果',available[0])
    continue
   }
   const {n,r}=first
   if(fx.length!==1||r.fx.length!==1||new Set(entries.map(e=>e.n.display)).size>1||m.bound||n.bound||/以上|以下|左右|超过|不足|至多|至少|[~～]|\d-\d/.test(t+r.text)||/未达到|不合格|对照|标准值|要求值|不得|未检出/.test(r.text)){
    push('review','宣称 '+m.display+'，报告 '+[...new Set(entries.map(e=>e.n.display))].join('、')+'，请核对限定词、样本与指标',r);continue
   }
   if(m.value>n.value)push(m.unit==='时长'?'scope':'conflict',fx[0]+'：宣称 '+m.display+'，报告 '+n.display+(m.unit==='时长'?'，未覆盖完整时长':''),r)
   else if(m.value<n.value)push('review','宣称 '+m.display+' 低于报告 '+n.display+'，需确认是否可推及该值',r)
   else push('aligned',fx[0]+' '+m.display+' 与报告数值相符，仍需核对条件',r)
  }
  if(!requested.length&&available.length)push('review','报告出现对应项目，需核实结论、方法与使用场景',available[0])
 }else push('review','请人工核实材料类型及其与宣称的关系',doc.rows[0])
 if(unknownProduct&&kind!=='patent')push('review','产品名称未完整匹配，请确认是否同款',field('产品'))
 if(!results.length)push('review','未找到足够的结构化数据，请核对原件')
 return results
}
function proofRows(it){
 const state=proofState()
 return proofRequirements(it).flatMap(kind=>{
  const pool=state.docs.filter(d=>d.type===kind&&(!d.claims||d.claims.includes(run.items.indexOf(it))))
  if(!pool.length)return [{kind,status:'missing',reason:'未关联'+docTypes[kind]}]
  const matches=pool.map(doc=>checkProof(it,doc,state,kind))
  // 未手动分配时，保留相关报告；不可跨报告拼接出一条合格结论。
  const useful=matches.filter((rows,i)=>pool[i].claims||rows.some(r=>r.status==='conflict'||r.status==='aligned'||r.status==='scope'||r.raw&&r.status==='review'&&!r.reason.startsWith('产品名称')))
  return (useful.length?useful:matches).flat()
 })
}
function topProof(rows){return severity.find(k=>rows.some(r=>r.status===k))}
