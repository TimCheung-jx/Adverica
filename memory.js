// #aos4 Context & Knowledge: Compounding brand/category experience library.
const EXP_KEY='mingjian-experience-v1'
let expQuery='',expProfile='',expDecision=''
let experiences=(()=>{
 try{
  const arr=JSON.parse(localStorage.getItem(EXP_KEY)||'[]')
  return Array.isArray(arr)?arr:[]
 }catch{return []}
})()
function saveExperience(){
 try{localStorage.setItem(EXP_KEY,JSON.stringify(experiences))}catch{}
}
function relevantExperience(profile,brand=''){
 const b=String(brand||'').trim().toLowerCase()
 const p=String(profile||'')
 return experiences
  .map(e=>{
   let score=0
   if(b&&e.brand&&e.brand.trim().toLowerCase()===b)score+=4
   if(e.profile===p)score+=2
   else if(e.profile&&p&&e.profile[0]===p[0])score+=1
   else if(!e.profile)score+=1
   return {e,score}
  })
  .filter(x=>x.score>0||!x.e.brand)
  .sort((a,b)=>b.score-a.score||String(b.e.updatedAt||'').localeCompare(String(a.e.updatedAt||'')))
  .slice(0,12)
  .map(x=>x.e)
}
function openExperienceEditor(id='',preset=null){
 const existing=id?experiences.find(x=>x.id===id):null
 const item=existing||preset||{id:'',brand:(typeof project!=='undefined'&&project?.brand)||'',profile:run?.input?.profile||draft?.profile||'C',q:'',ruleIds:[],decision:'已采纳',replacement:'',note:''}
 dialog(existing?'编辑过审经验':'沉淀为品牌/品类经验',`<form id="expForm" class="stack">
  <p class="muted">沉淀后的经验会在同品牌/同品类后续 AI 审查时作为 Context 注入，帮助团队口径持续复利（不得违反法定强制规范）。</p>
  <div class="expRow2">
   <label>品牌（选填，留空为通用）<input id="expBrand" maxlength="40" value="${esc(item.brand)}" placeholder="如：森屿 / 全部品牌"></label>
   <label>适用类别<select id="expProf">${Object.entries(profiles).map(([k,[n]])=>`<option value="${k}" ${item.profile===k?'selected':''}>${n}</option>`).join('')}</select></label>
  </div>
  <label>典型宣称 / 禁用表述<textarea id="expQ" rows="2" required maxlength="300" placeholder="如：72小时持续控油">${esc(item.q)}</textarea></label>
  <div class="expRow2">
   <label>团队定案口径<select id="expDec">${['已采纳','已忽略','已确认'].map(d=>`<option ${item.decision===d?'selected':''}>${d}</option>`).join('')}</select></label>
   <label>关联规则编号（逗号分隔）<input id="expRules" maxlength="100" value="${esc((item.ruleIds||[]).join(', '))}" placeholder="如：G006, G007"></label>
  </div>
  <label>推荐合规替换表述（可选）<input id="expRep" maxlength="300" value="${esc(item.replacement||'')}" placeholder="如：帮助调节头皮油脂分泌（具体效果因人而异）"></label>
  <label>复核依据 / 内部口径说明<textarea id="expNote" rows="2" maxlength="400" placeholder="如：仅持第三方 24h 报告时不得宣称 72h">${esc(item.note||'')}</textarea></label>
  <div class="bar"><div>${existing?btn('删除条目',`deleteExperience('${esc(existing.id)}');modal.close()`,'outline'):''}</div><div class="row">${btn('取消','modal.close()','outline')}<button class="primary" type="submit">保存经验</button></div></div>
 </form>`)
 $('#expForm').onsubmit=e=>{
  e.preventDefault()
  const q=$('#expQ').value.trim()
  if(!q)return toast('请填写宣称或表述')
  const ruleIds=$('#expRules').value.split(/[,，\s]+/).map(s=>s.trim().toUpperCase()).filter(s=>/^[A-Z]\d{3}$/.test(s))
  const rec={
   id:existing?.id||'exp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),
   brand:$('#expBrand').value.trim(),
   profile:$('#expProf').value,
   q,
   ruleIds:[...new Set(ruleIds)],
   decision:$('#expDec').value,
   replacement:$('#expRep').value.trim(),
   note:$('#expNote').value.trim(),
   createdAt:existing?.createdAt||new Date().toISOString(),
   updatedAt:new Date().toISOString()
  }
  if(existing){
   const idx=experiences.findIndex(x=>x.id===existing.id)
   experiences[idx]=rec
  }else{
   experiences.unshift(rec)
  }
  saveExperience()
  if(typeof logAudit==='function'&&run)logAudit('沉淀过审经验',`${rec.brand||'通用'} · ${rec.q}（${rec.decision}）`)
  modal.close();if(view==='experience')draw()
  toast(existing?'经验条目已更新':'已沉淀至过审经验库（下次同品类审查自动注入）')
 }
}
function promoteToExperience(){
 if(!run||!run.items.length)return
 const it=current()
 openExperienceEditor('',{
  brand:(typeof project!=='undefined'&&project?.brand)||'',
  profile:run.input.profile,
  q:it.q,
  ruleIds:(it.hits||[]).map(r=>r.id),
  decision:it.decision||'已采纳',
  replacement:it.replacement??it.proposed??'',
  note:it.note||''
 })
}
function deleteExperience(id){
 if(!confirm('确定删除该条经验记录？'))return
 experiences=experiences.filter(x=>x.id!==id)
 saveExperience()
 if(view==='experience')draw()
 toast('已删除经验条目')
}
function exportExperience(){
 if(!experiences.length)return toast('经验库暂无条目')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify({schema:'adverica.experience.v1',exportedAt:new Date().toISOString(),items:experiences},null,2)],{type:'application/json'}))
 link.download='明鉴-过审经验库.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
async function importExperience(file){
 if(!file)return
 if(file.size>2*1024*1024)return toast('文件过大（限 2 MB）')
 let data
 try{data=JSON.parse(await file.text())}catch{return toast('无法解析 JSON 文件')}
 if(data?.schema!=='adverica.experience.v1'||!Array.isArray(data.items))return toast('不是有效的 adverica.experience.v1 经验文件')
 const seen=new Set(experiences.map(x=>x.id))
 let added=0
 for(const raw of data.items){
  if(!raw||typeof raw.q!=='string'||!raw.q.trim())continue
  const id=typeof raw.id==='string'&&raw.id&&!seen.has(raw.id)?raw.id:'exp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)
  seen.add(id)
  experiences.unshift({
   id,brand:String(raw.brand||'').slice(0,40),profile:profiles[raw.profile]?raw.profile:'C',
   q:raw.q.trim().slice(0,300),ruleIds:Array.isArray(raw.ruleIds)?raw.ruleIds.filter(s=>/^[A-Z]\d{3}$/.test(s)).slice(0,10):[],
   decision:['已采纳','已忽略','已确认'].includes(raw.decision)?raw.decision:'已采纳',
   replacement:String(raw.replacement||'').slice(0,300),note:String(raw.note||'').slice(0,400),
   createdAt:String(raw.createdAt||new Date().toISOString()),updatedAt:new Date().toISOString()
  })
  added++
 }
 saveExperience();draw();toast('已导入 '+added+' 条过审经验')
}
function experiencePage(){
 const q=expQuery.trim().toLowerCase()
 const filtered=experiences.filter(e=>{
  if(expProfile&&e.profile!==expProfile)return false
  if(expDecision&&e.decision!==expDecision)return false
  if(q&&!JSON.stringify(e).toLowerCase().includes(q))return false
  return true
 })
 const list=filtered.length
  ?`<div class="expGrid">${filtered.map(e=>`<article class="panel stack pad expCard">
   <div class="bar"><div class="row wrap"><span class="dbTag">${esc(e.brand||'通用品牌')}</span><span class="dbTag">${esc(profiles[e.profile]?.[0]||e.profile)}</span><span class="pill ${e.decision==='已忽略'?'r4':e.decision==='已确认'?'r1':'r3'}">${esc(e.decision)}</span></div>${icon('pencil-line',`openExperienceEditor('${esc(e.id)}')`,'编辑')}</div>
   <h3 class="expQuote">「${esc(e.q)}」</h3>
   ${e.replacement?`<p><b>替换口径：</b>${esc(e.replacement)}</p>`:''}
   ${e.note?`<p class="muted">${esc(e.note)}</p>`:''}
   <div class="bar"><small>${(e.ruleIds||[]).length?'规则：'+esc(e.ruleIds.join(' / ')):'通用经验'}</small><small>${esc((e.updatedAt||'').slice(0,10))}</small></div>
  </article>`).join('')}</div>`
  :`<article class="panel pad stack emptyState"><h2>暂无匹配的过审经验</h2><p class="dualCopy">在审查工作台处理风险片段后，点击<b>「沉淀为经验」</b>即可将团队口径加入此处。下次审查同品牌/品类时自动注入大模型 Context。</p>${btn(I('plus')+' 新增第一条经验','openExperienceEditor()','primary')}</article>`
 return `<div class="cHead"><div class="row"><span class="microMeta">MEMORY · ${experiences.length} LESSONS</span><b>过审经验库</b></div><div></div>
 <div class="row" style="justify-content:end">${btn('返回工作台',run?"go('review')":"go('input')",'outline')}<input id="expImport" type="file" accept=".json,application/json" hidden onchange="importExperience(this.files[0]);this.value=''">${btn('导入 JSON',"$('#expImport').click()",'outline')}${btn(I('download')+' 导出 JSON','exportExperience()','outline')}${btn(I('plus')+' 新增经验','openExperienceEditor()','primary')}</div></div><hr>
 <div class="bar wrap"><div><h1>品牌与品类过审经验库</h1><small>共 ${experiences.length} 条 · 审查同品牌/同品类时自动注入大模型 Context，让团队合规标准持续复利</small></div></div>
 <div class="row wrap"><input class="grow" style="max-width:340px" placeholder="搜索品牌、宣称、替换词或规则编号" value="${esc(expQuery)}" oninput="expQuery=this.value;draw()">
 <select aria-label="筛选类别" onchange="expProfile=this.value;draw()"><option value="">全部品类</option>${Object.entries(profiles).map(([k,[n]])=>`<option value="${k}" ${expProfile===k?'selected':''}>${n}</option>`).join('')}</select>
 <select aria-label="筛选口径" onchange="expDecision=this.value;draw()"><option value="">全部定案</option>${['已采纳','已忽略','已确认'].map(d=>`<option ${expDecision===d?'selected':''}>${d}</option>`).join('')}</select></div>
 ${list}`
}
