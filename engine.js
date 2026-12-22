export function createEngine(book,evaluate,decide){
const ruleMap = Object.fromEntries(book.rules.map(r=>[r.id,r]))
const labels={BLOCK:'高危必改',PROOF:'需补证',REVIEW:'待核验',TIP:'建议优化',EXEMPT:'适用豁免',SATISFIED:'已满足',SKIP:'不适用',CLEAR:'未命中'}
const order=Object.keys(labels)
const profiles={
 C:['普通化妆品','森屿净澈洗发露','强韧防脱，72小时持续控油*，深层消炎。98%用户认可，国家专利配方，敏感肌适用。'],
 CS:['特殊化妆品','清透防晒乳','全天防晒，100%安全，零刺激。'],
 CK:['儿童普通化妆品','儿童沐浴露','食品级配方，温和无泪，零添加。'],
 F:['织物洗护','清风洗衣液','杀菌消毒，除菌率99.9%，8倍洁净力，留香72小时，一颗顶八盖。'],
 H:['家居清洁','柚香洗洁精','食品级可入口，果蔬直洗，一喷即净，零残留。'],
 T:['成人牙膏','薄荷牙膏','根治牙龈出血，防蛀，抑制牙菌斑，持久清新口气。'],
 TK:['儿童牙膏','小芽儿童牙膏','儿童美白，有效防龋，抗敏感。'],
 D:['消毒产品','家用消毒液','根治皮炎，杀菌率99.99%。'],
 U:['其他 / 待定','清新漱口水','治疗牙周炎，清新口气。']
}
const extra={
 absolute:/最(好|佳|高|强|优|大|新|低|快|先进|受欢迎)|第一|顶级|国家级|唯一|首选|首屈一指|NO\.?1|全球首[发布创]/i,
 ranking:/销量|市占率|市场占有率|排行|销冠|连续.{0,6}领先/,
 medical:/治疗|治愈|根治|消炎|抗炎|医治|药效|治好|治脱|预防.{0,6}(皮炎|湿疹|皮肤病|牙周炎|流感|手足口|病毒|过敏)|(?:再生|修复)牙釉质|牙釉质(?:再生|修复)|修复细胞|止痛|抗过敏|脱敏|祛疤|排毒|活血|化瘀|药用|红肿.{0,3}痒/,
 concept_medical:/药妆|医学护肤|医用级?|医美级?|医院同款|院线级|械字号|干细胞|外泌体|细胞级?(?:再生|修护|修复)|自愈力|换肤|皮肤科推荐/,
 public_order:/低俗|庸俗|擦边|容貌焦虑|羞辱/,
 honor_endorse:/诺贝尔奖?|国家级科研|权威认证|央视推荐|医生推荐|皮肤科医生|皮肤科专家|金奖|黑科技|荣誉称号|FDA认证|ECOCERT|有机认证|SGS认证|ISO认证|欧盟认证/i,
 price_promo:/原价\s*\d+|划线价|全网最低价?|历史最低|专享价|倒计时抢购|仅限今天/,
 before_after:/前后对比|对比图|使用前(?:后)?|使用后|刷单|水军|好评率\s*\d+%/,
 efficacy_guarantee:/假一赔[十百]|无效(?:全额)?退款|包有效|保证效果|包治|包退|承诺.{0,4}见效|\d+天(?:见效|淡斑|祛皱|祛痘|美白|焕亮|生发)/,
 quantified:/\d+(?:\.\d+)?(?:%|倍|小时|分钟|秒|天|周|个月|h\b|h(?=[^a-z]))|[两二三四五六七八九十百]+倍/i,
 citation:/\d+(?:\.\d+)?%|调查|研究显示|实测|数据显示|检测表明|经检测|实验表明|报告显示/,
 composition:/不添加|不含|0添加|无添加|天然|无硅|零添加|(?:0|零|无|不含)(?:防腐剂|激素|酒精|香精|色素|荧光剂|重金属|硫酸盐|矿物油|paraben)/i,
 footnote:/[*※]|注[:：]/,safety:/无毒|绝对安全|零刺激|100%(?:安全|纯天然|除菌|除螨)|除菌100%|零风险|可食用|可入口|食品级|放心吃|误食无害/,
 offer:/买.{1,4}[赠送]|加赠|赠品/,native_ad:/种草|测评|评测|购买链接/,
 endorsement:/代言|推荐|亲测/,disparage:/(?:碾压|吊打)(?:同行|竞品)|(?:别家|同行).{0,6}(?:垃圾|有毒|劣质|假货|含激素)/,
 special:/防(止)?脱(发|落)?|减少头发脱落|美白|染发|烫发|防晒|祛斑/,
 growth:/生发|促进.{0,4}(毛发|头发)生长|再生毛囊|调节激素/,
 human_trial:/防(止)?脱|美白|祛斑|防晒|祛痘|修护|滋养/,
 trial:/温和|无刺激|控油|去屑|去头屑|防断发|祛屑|紧致|舒缓|抗皱/,
 sensitive:/敏感(皮肤|肌)|无泪/,efficacy:/清洁|清新口气|保湿|滋润|补水|控油|蓬松|柔顺/,
 microbe:/除菌|抑菌|抗菌|杀菌|灭菌|去除细菌/,disinfection:/灭菌|消毒|灭活.{0,6}病毒|病毒.{0,6}灭活|杀灭|杀菌|抑菌|抗菌/,
 wash_power:/去污|倍.{0,3}(洁净|洗净)|洁净力|洗净力/,dose:/浓缩|顶.{0,5}(盖|瓶)/,fragrance:/留香|持香/,
 baby:/婴幼儿|婴儿|宝宝/,food_wash:/(清洗|洗净|直洗|洗)(水果|果蔬|蔬菜|食品)|(水果|果蔬|蔬菜).{0,5}洗/,
 edible:/入口|食用|食品级|能喝/,grease:/去油|溶油|去油污/,rinse:/免洗|免冲|无残留/,
 caries:/防龋|防蛀|预防龋齿/,oral_human:/抑制?牙菌斑|抗敏|抗牙本质敏感|减轻牙龈/,oral_other:/美白|去渍|抗牙石|减轻口臭/
}
const normalize=s=>s.normalize('NFKC').replace(/[\s\u200b-\u200d]/g,'')
function detect(segment,category){
 const raw=normalize(segment)
 // 只消去明确否定的局部词组，保留同句其他风险；跳过双重否定（如“不会不治疗”）。
 const text=raw.replace(/(?<![不无非未])(?<!不会|并非|不是|没有|未曾)(?:不能|不可|不具备|不含有|不具有|不代表|并非|不用于|不宣称|不支持|不提供|非(?=医疗|药用|药品|治疗|消毒)|不|无)(?:任何)?(?:治疗|消炎|杀菌|消毒|防脱发?|生发|可食用|食用|入口|药效|医疗|药用|药品|抗菌|美白)(?:作用|功能|功效)?/g,'')
 const found=new Set()
 const pool=book.rules.filter(r=>r.enabled!==false&&r.unit==='claim'&&r.categories.includes(category)&&r.topic!=='*')
 for(const r of pool){
  const k=r.topic
  if(k==='unsafe_mix')continue
  if(extra[k]?.test(text)||r.hints.some(h=>(h!=='注'||k.startsWith('custom_'))&&text.includes(normalize(h))))found.add(k)
 }
 if(category==='H'&&/84|含氯/.test(raw)&&/洁厕|酸性/.test(raw)&&/混用|混合|一起用/.test(raw)){
  if(!/严禁|切勿|不要|禁止|不能|不可|请勿/.test(raw))found.add('unsafe_mix')
  else if(!/杀菌|病毒|灭菌|抑菌/.test(text))found.delete('disinfection')
 }
 if(category==='C'&&/防断发/.test(text)&&!/防脱|美白|染发|烫发|防晒|祛斑|新功效/.test(text))found.delete('special')
 if(/^(?:最佳使用时间|最佳使用方法|最佳保存温度)/.test(text))found.add('absolute')
 return {text,topics:[...found].filter(t=>pool.some(r=>r.topic===t))}
}
function factsFor(profile,text,topics,whole){
 const has=t=>topics.includes(t), cat=profile[0], child=profile.endsWith('K')||/儿童|婴幼儿|全家使用|全家适用|全人群/.test(whole)
 const f={'属于广告':true,'属于儿童产品':child,'特殊化妆品':profile==='CS','属于牙膏标签内容':false}
 if(has('medical'))Object.assign(f,{'已排除疾病治疗医疗用语及药械混淆':false,'已排除医疗作用暗示':false,'已排除疾病治疗暗示':false})
 if(has('concept_medical'))f['已排除药妆、干细胞、外泌体等禁限用医疗概念宣称']=false
 if(has('endorsement'))f['涉及未满十周岁代言人']=/小孩|儿童|小朋友|宝宝|小学生|幼儿|少儿|萌娃|\b[1-9]岁/.test(text)?true:false
 if(has('special')){
  f['确属第十六条特殊功效']=/防脱|防止脱|防晒|减少头发脱落|美白|祛斑|染发|烫发|新功效/.test(text)&&!/染发后|烫发后|染发前|烫发前|物理遮盖/.test(text)?true:null
  if(profile!=='CS')f['特殊注册有效且覆盖本项功效']=false
 }
 if(has('growth'))f['宣称促进生发或调节激素']=/促进生发|生发液|再生毛囊|调节激素|^生发$|生发功效/.test(text)?true:null
 if(has('disinfection')){
   f['已确认仅普通清洁用途']=true
   if(/杀菌消毒|灭活病毒|灭菌|用于消毒|消毒杀菌|^消毒$/.test(text))f['确属消毒用途宣称']=true
 }
 if(has('unsafe_mix'))f['明确鼓励含氯消毒剂和酸性清洁剂混用']=/建议|可以|推荐|效果更|加倍/.test(text)?true:null
 if(has('edible')&&/可食用|放心喝|可入口|能喝/.test(text))f['已排除可食用或入口安全暗示']=false
 if(has('absolute')&&/^(最佳使用时间|最佳使用方法|最佳保存温度)/.test(text))f['仅使用时间方法或保存提示']=true
 if(has('citation')&&!/来源|出自|报告编号|数据来自|依据.{1,10}报告/.test(whole)&&!has('footnote'))f['已标明出处']=false
 if(has('footnote')&&!/(注[:：]|来源|说明[:：]|\*[^*\n]{2,}报告)/.test(whole)&&whole.split('*').length===2)f['角标清晰且唯一关联对应说明']=false
 if(has('patent')){
  if(!/专利号|ZL\d|CN\d/i.test(whole))f['专利号正确标明']=false
  if(!/发明|实用新型|外观设计/.test(whole))f['专利种类正确标明']=false
 }
 if(cat==='T'){
   f['本项为防龋']=has('caries')&&!has('oral_other')&&!has('oral_human')
   f['本项为清洁']=/清洁/.test(text)&&!has('oral_other')&&!has('oral_human')&&!has('caries')
   if(/^(仅|用于|日常|基础)?清洁(牙齿|口腔|牙面)?[。！!]*$/.test(whole))f['整品仅宣称清洁']=true
   else if(has('caries')||has('oral_other')||has('oral_human'))f['整品仅宣称清洁']=false
 }
 if(cat==='C'&&has('quantified')&&/控油|持妆|留香|保湿|去屑|祛痘|防晒|去油/.test(text))f['量化的是化妆品功效']=true
 return f
}
function checkUnit(category,unit,topics,facts){
 if(!book.rules.some(r=>r.unit===unit&&r.categories.includes(category)))return []
 return evaluate({category,unit,topics,facts},book).map(z=>({...ruleMap[z.id],result:z.result}))
}
function refreshItem(it){
 it.checks=checkUnit(it.category,it.unit,it.topics,it.facts)
 if(it.packageFlag&&ruleMap.C018.enabled!==false&&ruleMap.C018.categories.includes(it.category))it.checks.push({...ruleMap.C018,result:decide(ruleMap.C018,it.facts)})
 it.hits=it.checks.filter(z=>z.result!=='SKIP'&&z.id!=='G003')
 const priority=x=>order.indexOf(x.result)*10+(['C005','C006','T003','T004','T005'].includes(x.id)?2:0)
 it.hits.sort((a,b)=>priority(a)-priority(b)||Number(a.id.startsWith('G'))-Number(b.id.startsWith('G')))
 it.status=it.hits[0]?.result||'CLEAR'
 return it
}
function splitCopy(text){
 const segments=[]
 for(const match of text.matchAll(/[^，。；！？、,;!?\n\r]+/gu)){
  const q=match[0].trim()
  if(q)segments.push({q,start:match.index+match[0].indexOf(q)})
 }
 return segments
}
function analyze(input){
 const {text,profile}=input, category=profile[0],whole=normalize(text)
 const items=[]
 for(const {start,q} of splitCopy(text)){
  const {text:clean,topics}=detect(q,category)
  if(!topics.length)continue
  const facts=factsFor(profile,clean,topics,whole)
  const it=refreshItem({product:input.title,unit:'claim',category,topics,facts,start,q,note:'',decision:'',replacement:null})
  if(it.hits.length)items.push(it)
 }
 const facts=factsFor(profile,'',[],whole)
 const sku=checkUnit(category,'sku',[],facts)
 const label=book.rules.some(r=>r.unit==='label'&&r.categories.includes(category))?checkUnit(category,'label',[],facts):[]
 return {ruleVersion:book.version,ruleDate:book.as_of,contextCheck:ruleMap.G003.enabled!==false&&ruleMap.G003.categories.includes(category)?ruleMap.G003.remedy:false,input,items,facts,sku,label,time:new Date().toLocaleString('zh-CN')}
}
function suggestion(it,alt=false){
 if(it.ai)return it.ai.rewrites[Number(alt)]??it.ai.rewrites[0]
 const q=it.q
 if(/禁止|严禁|不能|切勿|不可|请勿|注意事项|警告/.test(q))return q
 if(/混用|混合/.test(q))return '请按产品说明单独使用'
 if(/消炎|防脱|生发|洗发|控油|头皮|头屑|去屑|毛囊/.test(q)&&it.category==='C'&&/洗发|头屑|头皮|发丝|防脱|生发/.test(it.product+' '+q))return alt?'洗去发丝多余油脂':'清洁头皮与发丝'
 if(/留香|持香|芳香/.test(q))return alt?'洗后淡淡清香':'清新香气'
 if(/保湿|滋润/.test(q)&&it.category==='C')return alt?'日常肌肤护理':'水润肤感'
 if(/去油|油污/.test(q)&&it.category==='H')return alt?'清洗日常油渍':'清洁表面油污'
 if(/销量|报告|用户认可|推荐|专利|排名|赠|最佳使用|^\*/.test(q))return ''
 const choices={F:['日常衣物洗护','洗去衣物污渍'],H:['日常清洁','清洁日常污渍'],C:['日常护理','日常清洁护理'],T:['清洁牙齿','日常口腔清洁'],D:['请按说明书使用',''],U:['','']}
 return choices[it.category][Number(alt)]
}
function revised(run){
 let text=run.input.text
 for(const it of run.items.filter(i=>!i.visual).sort((a,b)=>b.start-a.start)){
  if(it.replacement===null)continue
  let start=it.start,end=start+it.q.length
  if(it.replacement===''){
   if(/^[，、,；;]/.test(text.slice(end)))end++
   else if(start&&/[，、,；;]/.test(text[start-1]))start--
   else if(/^[。！!？?]/.test(text.slice(end)))end++
  }
  text=text.slice(0,start)+it.replacement+text.slice(end)
 }
 return text
}

return {ruleMap,labels,order,profiles,extra,normalize,detect,factsFor,checkUnit,refreshItem,splitCopy,analyze,suggestion,revised}
}
