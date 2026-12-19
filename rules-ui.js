const initialRules={version:book.version,as_of:book.as_of}
let ruleState,ruleTab=0,ruleQuery='',ruleCat='',ruleStatus=''
const linkedLaw=()=>location.hash.match(/^#law=([a-f0-9-]{36})$/)?.[1]
const lawDate=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
function applyRules(active){
 Object.assign(book,active)
 for(const id in ruleMap)delete ruleMap[id]
 for(const r of book.rules)ruleMap[r.id]=r
}
async function syncRules(){
 if(hosted)try{applyRules(await teamCall('rules.active'))}catch(e){toast('无法加载生效规则 · '+e.message);return false}
 return true
}
function sameRules(){
 if((run.ruleVersion||initialRules.version)===book.version)return true
 alert('此记录使用旧版规则。请返回输入页重新审查后再调整事实。')
 return false
}
async function openRules(tab=0,id,vendor){
 try{
  const state=await teamCall('rules.state')
  if(tab===1&&state.canView)await loadIndex()
  ruleState=state;applyRules(state.active);ruleTab=tab
  modal.close();go('rules')
  if(id){
   const i=state.changes.findIndex(x=>x.id===id)
   if(i>=0)lawDetail(i);else toast('未找到可查看的复核记录')
  }else if(vendor!=null&&state.admin)monitorForm(vendor)
 }catch(e){toast(e.message)}
}
async function publishRule(op,data){
 try{
  await teamCall('rules.'+op,{version:book.version,...data})
  await openRules(ruleTab)
  toast(op==='scan'?'检查结束，请查看各来源状态':'已保存')
 }catch(e){alert(e.message)}
}
const missingRoles=c=>c.diff?(c.release||c.stage==='无需修订'?[]:[c.stage]):(ruleState.single?['本机']:['法规','法务']).filter(role=>!c.sign.some(s=>s.role===role))
function rulesPage(){
 const s=ruleState,enabled=book.rules.filter(r=>r.enabled!==false).length,n=s.changes.filter(c=>missingRoles(c).length).length
 return `<div class="bar wrap"><div><h1>Playbook 规则管理</h1><small>当前生效 v${book.version}　·　${enabled} 条启用　·　${book.rules.length-enabled} 条停用</small></div>
 <div class="row wrap">${syncButton()}${btn('返回工作台',"go('input')",'outline')}${btn(I('rotate-cw')+' 刷新','openRules(ruleTab)','outline')}${!ruleTab&&s.edit?btn(I('plus')+' 新增规则','ruleForm()','primary'):''}</div></div>
 <div class="bar wrap"><div class="seg">${['规则清单','法规监测'+(n?' · '+n+' 待复核':''),'版本历史'].map((t,i)=>btn(t,'openRules('+i+')',i===ruleTab?'on':'')).join('')}</div>
 <span class="pill ${s.on?'r3':'r4'}">${s.on?'监测已开启'+(s.config?' · 每 '+s.config.hours+' 小时':''):'法规监测未启用'}</span></div>
 ${ruleTab===1?lawsPage():ruleTab===2?versionsPage():`<div class="panel rulePanel"><div class="row wrap ruleFilters">
 <input class="grow" placeholder="搜索编号、名称、关键词或法规" value="${esc(ruleQuery)}" oninput="ruleQuery=this.value;showRuleRows()">
 <select aria-label="品类" onchange="ruleCat=this.value;showRuleRows()"><option value="">全部品类</option>${Object.entries(book.categories).map(([k,v])=>`<option value="${k}" ${k===ruleCat?'selected':''}>${v.split(/[（，]/)[0]}</option>`).join('')}</select>
 <select aria-label="状态" onchange="ruleStatus=this.value;showRuleRows()"><option value="">全部状态</option>${['启用','停用'].map(v=>`<option ${v===ruleStatus?'selected':''}>${v}</option>`).join('')}</select></div>
 <div class="ruleLine ruleHeader"><span>规则编号 / 名称</span><span>适用范围</span><span>风险处理</span><span>法规依据</span><span>状态</span><span>操作</span></div>
 <div id="ruleRows">${ruleRows()}</div></div>`}`
}
function showRuleRows(){$('#ruleRows').innerHTML=ruleRows()}
function ruleRows(){
 return book.rules.map((r,i)=>{
  const on=r.enabled!==false,state=on?'启用':'停用',refs=clause(r).map(x=>x.title).join('、')
  if(ruleCat&&!r.categories.includes(ruleCat)||ruleStatus&&ruleStatus!==state||!(JSON.stringify(r)+refs).toLowerCase().includes(ruleQuery.trim().toLowerCase()))return ''
  return `<div class="ruleLine"><div><small>${r.id} · ${units[r.unit]}</small><b>${esc(r.name)}</b></div>
  <span>${r.categories.length===6?'全部品类':r.categories.map(k=>book.categories[k].split(/[（，]/)[0]).join('、')}</span>
  <div>${pill(r.action)}</div><span class="ruleRefs" title="${esc(refs)}">${esc(refs)}</span>
  <span class="${on?'ruleOn':'muted'}">● ${state}</span><div class="row">${btn(ruleState.edit?'编辑':'详情','ruleForm('+i+')','accent')}${ruleState.edit?btn(on?'停用':'启用','flipRule('+i+')','outline'):''}</div></div>`
 }).join('')||'<p class="pad">没有匹配的规则。</p>'
}
function flipRule(i){
 const rule={...book.rules[i],enabled:book.rules[i].enabled===false}
 const note=prompt((rule.enabled?'启用':'停用')+' '+rule.id+' 后将发布新版本，请填写原因')
 if(note)publishRule('save',{rule,note,create:false})
}
const ruleOptions=(obj,v)=>Object.entries(obj).map(([k,t])=>`<option value="${esc(k)}" ${v===k?'selected':''}>${esc(t)}</option>`).join('')
function ruleForm(i=-1){
 const r=book.rules[i]||{id:'',name:'',categories:['F'],action:'REVIEW',unit:'claim',basis:'policy',hints:[],evidence:[],when:[[]],exempt_if:[],satisfied_if:[],references:[{source:'ad',clause:''}]}
 if(!ruleState.edit)return dialog(r.name,ruleDetail(r).replace('<details>','<details open>'))
 const ref=a=>`<div class="row"><select name="source">${ruleOptions(Object.fromEntries(Object.entries(book.sources).map(([k,s])=>[k,s.title])),a.source)}</select><input name="clause" placeholder="条款" value="${esc(a.clause)}" required>${btn('移除','this.parentElement.remove()','muted')}</div>`
 dialog(i<0?'新增规则':'编辑规则 · '+r.id,`<form class="stack rbForm" onsubmit="event.preventDefault();saveRule(this,${i})">
 <div class="row"><label>规则编号<input name="id" required pattern="[A-Z][A-Z0-9_]{2,31}" placeholder="如 X001" value="${r.id}" ${i<0?'':'readonly'}></label><label class="grow">名称<input name="name" required value="${esc(r.name)}"></label></div>
 <div class="row"><label>单元<select name="unit" ${i<0?'':'disabled'}>${ruleOptions(units,r.unit)}</select></label><label>风险处理<select name="action">${ruleOptions(Object.fromEntries(Object.entries(labels).slice(0,4)),r.action)}</select></label><label>依据类型<select name="basis">${ruleOptions(bases,r.basis)}</select></label></div>
 <div class="row wrap">${Object.entries(book.categories).map(([k,v])=>`<label class="row"><input type="checkbox" name="categories" value="${k}" ${r.categories.includes(k)?'checked':''}>${v.split(/[（，]/)[0]}</label>`).join('')}</div>
 <label>触发关键词（用 ｜ 分隔）<input name="hints" value="${esc(r.hints.join('｜'))}"></label>
 <small>宣称按关键词召回，内置主题还会使用原有模式。产品与包装按品类进入核验。</small>
 <label>核验材料（用 ｜ 分隔）<input name="evidence" value="${esc(r.evidence.join('｜'))}"></label>
 <label>修改建议<input name="remedy" required value="${esc(r.remedy)}"></label>
 <div class="bar">法规依据${btn('添加依据',"document.getElementById('refRows').append(document.getElementById('refTemplate').content.cloneNode(true))",'accent')}</div>
 <template id="refTemplate">${ref({source:'ad'})}</template><div id="refRows" class="stack">${r.references.map(ref).join('')}</div>
 <details><summary>适用、豁免和满足条件</summary><p>二维 JSON 数组，组内全部成立，组间任一成立。! 表示否定，示例 [["有检测报告","!超出有效期"]]。空数组 [] 表示无条件组，[[]] 始终成立。</p>
 ${Object.entries({when:'适用',exempt_if:'豁免',satisfied_if:'满足'}).map(([k,t])=>`<label>${t}<textarea name="${k}">${esc(JSON.stringify(r[k]))}</textarea></label>`).join('')}</details>
 <label>变更说明<input name="note" required maxlength="500"></label>
 <button class="primary">发布新版本${r.enabled===false?'（保持停用）':''}</button></form>`)
}
function saveRule(form,i){
 const f=new FormData(form),old=book.rules[i],rule={enabled:true,...old}
 for(const k of ['id','name','unit','basis','action','remedy'])if(f.has(k))rule[k]=f.get(k).trim()
 if(!old)rule.topic=rule.unit==='claim'?'custom_'+rule.id:'*'
 for(const k of ['hints','evidence'])rule[k]=f.get(k).split(/[｜|]/).map(s=>s.trim()).filter(Boolean)
 rule.categories=f.getAll('categories')
 rule.references=f.getAll('source').map((source,j)=>({source,clause:f.getAll('clause')[j].trim()}))
 try{for(const k of ['when','exempt_if','satisfied_if'])rule[k]=JSON.parse(f.get(k))}catch{return alert('请检查条件 JSON 格式')}
 publishRule('save',{rule,create:!old,note:f.get('note')})
}
function versionsPage(){
 return '<div class="panel pad stack">'+ruleState.history.map(({n,at,actor,note},i)=>`<div class="bar wrap"><div><b>R${n}　${esc(note)}</b><small>${esc(actor)}　·　${lawDate(at)}</small></div><div class="row">${!i?'<span class="pill r3">当前版本</span>':''}${btn('查看快照','versionDetail('+n+')','outline')}${i&&ruleState.edit?btn('恢复此版','restoreRules('+n+')','accent'):''}</div></div>`).join('<hr>')+'</div>'
}
async function versionDetail(n){
 try{
  const v=await teamCall('rules.version',{n})
  dialog('R'+n+' · '+v.version,v.rules.map(r=>(r.enabled===false?'<small>已停用</small>':'')+ruleDetail(r).replace('</summary>','</summary><p>'+labels[r.action]+' · '+esc(r.categories.join(' / '))+' · '+esc(r.hints.join('、'))+'</p>')).join(''))
 }catch(e){toast(e.message)}
}
function restoreRules(n){
 const note=prompt('将 R'+n+' 的全部规则恢复为新版本，保留现有历史。请填写原因')
 if(note)publishRule('rollback',{n,note})
}
function lawsPage(){
 const s=ruleState,m=s.config,l=s.log
 return `<section class="panel pad stack"><div class="bar wrap"><div><h2>${m?suppliers.find(x=>x.id===m.vendor).name+' · '+m.tool:'法律数据库 MCP'}</h2>
 <small>${s.on?s.due<0?'正在检查':s.due?'下次检查 '+lawDate(s.due):'等待首次检查':'由主机管理员配置，首次成功检索建立对照基线'}</small></div>
 <div class="row wrap">${s.admin?(s.on?btn('暂停监测','pauseMonitor()','outline')+btn('立即检查','scanLaws(this)','outline'):'')+btn('配置监测','monitorForm()','primary'):''}</div></div>
 <p>仅发送所选法规名称和检索参数。检索结果差异可能来自排序、摘要或版本变化，请对照原文复核。条款修订须经双岗审批，历史结论保持不变。</p>
 ${l.at?'<hr><b>最近检查 · '+lawDate(l.at)+'</b>'+Object.entries(l.results).map(([k,v])=>'<div class="bar"><span>'+esc(book.sources[k].title)+'</span><span class="pill r'+(v.includes('失败')?0:v==='发现差异'?1:3)+'">'+esc(v)+'</span></div>').join(''):''}</section>
 <div class="bar"><h2>变化复核</h2>${s.edit?btn('比对新旧全文','compareForm()','primary'):''}</div>${s.changes.map((c,i)=>c.diff?revisionRow(c,i):`<div class="panel pad bar wrap"><div><b>${esc(book.sources[c.key].title)}</b><small>${lawDate(c.at)}　·　${c.rules.length} 条关联规则　·　${c.projects.length} 个可见历史版本</small></div><div class="row"><span class="pill ${missingRoles(c).length?'r1':'r3'}">${missingRoles(c).length?'待'+missingRoles(c).join('、')+'复核':'已复核'}</span>${btn('查看影响','lawDetail('+i+')','outline')}</div></div>`).join('')||'<div class="panel pad"><p>'+(s.canView?'暂无变化记录。':'仅管理员、法规和法务可查看复核记录。')+'</p></div>'}`
}
function pauseMonitor(){if(confirm('暂停自动检查并清除监测配置？历史记录和基线保留。'))publishRule('config',{config:null})}
async function scanLaws(b){
 b.disabled=true;b.textContent='正在检查…'
 await publishRule('scan',{})
 b.disabled=false;b.textContent='立即检查'
}
function monitorForm(index){
 const old=ruleState.config,vendor=index==null?old?.vendor||'wk':suppliers[index].id,c=old?.vendor===vendor?old:null
 const s=suppliers.find(x=>x.id===vendor)
 dialog('配置法规监测',`<form class="stack rbForm" id="lawConfig" onsubmit="event.preventDefault();saveMonitor(this)">
 <label>法律数据库<select name="vendor" onchange="monitorForm(this.selectedIndex)">${ruleOptions({wk:'威科先行',pkulaw:'北大法宝'},vendor)}</select></label>
 <div class="bar"><small>${s.ref} · ${ruleState.keys.includes(vendor)?'主机已配置':'请在主机设置环境变量后重启'}　<a target="_blank" rel="noreferrer" href="${s.docs}">接入文档</a></small>${btn('读取工具','discoverLaw(this)','outline')}</div>
 <label>只读法规检索工具<input required name="tool" list="lawTools" value="${esc(c?.tool||(vendor==='wk'?'search_law_keyword':''))}" placeholder="读取工具后选择或填写准确名称"></label><datalist id="lawTools"></datalist>
 <div id="lawSchema"></div><label>检索参数 JSON<textarea name="args" required>${esc(JSON.stringify(c?.args||(vendor==='wk'?{query:'{{title}}',output_format:'json'}:{keyword:'{{title}}'})))}</textarea></label>
 <p>请按工具参数说明调整示例，保留 {{title}} 作为法规名称。请勿填写密钥或项目内容。</p>
 <label>自动检查周期<select name="hours">${ruleOptions({1:'每小时',6:'每 6 小时',24:'每天'},String(c?.hours||24))}</select></label>
 <details open><summary>选择法规来源</summary>${Object.entries(book.sources).map(([k,v])=>`<label class="row"><input type="checkbox" name="sources" value="${k}" ${(c?.sources||['ad']).includes(k)?'checked':''}>${esc(v.title)}</label>`).join('')}</details>
 <button class="primary">启用监测</button></form>`)
}
async function discoverLaw(b){
 const form=b.form
 b.disabled=true
 try{
  const {tools}=await teamCall('rules.discover',{vendor:form.elements.vendor.value})
  form.querySelector('#lawTools').innerHTML=tools.map(t=>'<option value="'+esc(t.name)+'"></option>').join('')
  form.querySelector('#lawSchema').innerHTML=tools.map(t=>'<details><summary>'+esc(t.name)+'</summary><p>'+esc(JSON.stringify(t.inputSchema))+'</p></details>').join('')||'未发现可用工具'
 }catch(e){alert(e.message)}finally{b.disabled=false}
}
function saveMonitor(form){
 const f=new FormData(form)
 let args
 try{args=JSON.parse(f.get('args'))}catch{return alert('检索参数不是有效 JSON')}
 publishRule('config',{config:{vendor:f.get('vendor'),tool:f.get('tool'),hours:Number(f.get('hours')),sources:f.getAll('sources'),args}})
}
function lawDetail(i){
 if(ruleState.changes[i].diff)return revisionDetail(i)
 const c=ruleState.changes[i],s=book.sources[c.key],role=ruleState.single?'本机':identity?.role
 dialog(s.title,`<div class="stack rbForm"><div class="bar"><small>${lawDate(c.at)} · ${c.vendor} · v${c.version}</small><a href="${s.url}" target="_blank" rel="noreferrer">核对原文 ↗</a></div>
 <div class="preview"><b>上次检索</b><p>${esc(c.before)}</p><hr><b>本次检索</b><p>${esc(c.after)}</p></div>
 <h3>同一来源的规则 · ${c.rules.length}</h3>
 <details><summary>查看当时的条款引用</summary>${c.rules.map(r=>`<p>${r.id}　${esc(r.name)}${r.enabled?'':'（已停用）'} · ${esc(r.clauses.join('、'))}</p>`).join('')}</details>
 <h3>可见历史版本 · ${c.projects.length}</h3>
 ${c.failed.length?'<p>另有 '+c.failed.length+' 份档案读取失败，请人工检查。</p>':''}
 ${c.projects.map(p=>{
  const m=versionFor(p.id)
  return m?'<div class="bar"><div>'+esc(projectName(m)+' · '+versionLabel(m))+'<small>'+esc(p.rules.join('、'))+'</small></div>'+btn('打开审查',"modal.close();restoreVersion("+historyRows.indexOf(m)+")",'outline')+'</div>':''
 }).join('')}
 <h3>复核意见</h3>${c.sign.map(r=>'<p>'+esc(r.role+' · '+r.actor+' · '+lawDate(r.at))+'<br>'+esc(r.note)+'</p>').join('')}
 ${missingRoles(c).includes(role)?`<textarea id="lawNote" maxlength="500" placeholder="是否涉及实质修订、需修改的规则及重审建议"></textarea>${btn(role+'确认复核',"signLaw("+i+")",'primary')}`:'<p>'+(missingRoles(c).length?'等待'+missingRoles(c).join('、')+'复核':'已完成复核')+'</p>'}</div>`)
}
function signLaw(i){
 const note=$('#lawNote').value.trim()
 if(note&&confirm('确认提交本岗位复核意见？提交后保留记录。'))publishRule('sign',{id:ruleState.changes[i].id,note})
 else if(!note)alert('请填写复核意见')
}
