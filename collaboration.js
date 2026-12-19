let identity=null,accessKey='',members=[],tasks=[],selectedTask='',onlyMine=false
const roles=['研发','法规','法务']
const mayEdit=()=>!identity||identity.role==='市场'
const teamHeaders=()=>accessKey?{Authorization:'Bearer '+accessKey}:{}
const taskFor=id=>tasks.find(t=>t.id===id)
const versionFor=id=>historyRows.find(m=>m.id===id)
const handler=t=>t.stage===-1&&!t.next?t.owner:t.reviewers[t.stage]
const stageName=t=>t.next?'已重提':t.stage===-1?'退回修改':['研发核证','法规复核','法务审批','已放行'][t.stage]
const taskPill=t=>'<span class="pill r'+(t.next?2:t.stage===3?3:t.stage===-1?0:1)+'">'+stageName(t)+'</span>'
const taskButton=()=>btn(I('list-checks')+' '+(identity?'协作审批 · '+esc(identity.name):'协作审批'),'openTeam()','outline')
async function teamCall(op,fields={},endpoint='/api/team'){
 const response=await fetch(endpoint,{method:'POST',headers:{'X-Mingjian':'1','Content-Type':'application/json',...teamHeaders()},body:JSON.stringify({...fields,op})})
 const data=await response.json()
 if(!response.ok)throw Object.assign(Error(data.error),{status:response.status})
 return data
}
async function initTeam(){
 try{
  if((await teamCall('status')).enabled)loginScreen()
  else {await syncRules();draw()}
 }catch(e){main.textContent='无法连接工作台主机，请重启工作台。'+e.message}
}
function accountFields(){
 return '<label>账号<input name="name" required maxlength="32" autocomplete="off"></label><label>密码<input type="password" name="password" required minlength="10" maxlength="128" autocomplete="off" placeholder="至少 10 个字符"></label><small role="alert"></small>'
}
function loginScreen(){
 main.innerHTML='<form class="panel stack signIn" onsubmit="event.preventDefault();accountAction(this,\'login\')"><h1>明鉴 Adverica · 团队登录</h1><small>使用管理员分配的团队账号</small>'+accountFields()+'<button class="primary">登录</button></form>'
}
async function accountAction(form,op){
 try{
  const result=await teamCall(op,Object.fromEntries(new FormData(form)))
  if(op==='add'){await refreshTeam();memberDialog();return}
  identity=result.user;accessKey=result.token
  modal.close()
  await syncRules();await openTeam(linkedTask());watchTeam();if(linkedLaw())openRules(1,linkedLaw())
 }catch(e){form.querySelector('[role=alert]').textContent=e.message}
}
function memberDialog(){
 dialog('成员与权限','<form class="stack" onsubmit="event.preventDefault();accountAction(this,\'add\')">'+accountFields()+'<label>业务角色<select name="role">'+['市场',...roles].map(role=>'<option>'+role+'</option>').join('')+'</select></label><button class="primary">创建成员</button><small>每人一个独立账号，分配对应岗位。管理员仅管理成员及改派任务。</small></form>'+members.map((u,i)=>'<div class="bar member"><b>'+esc(u.name)+' · '+u.role+'</b>'+(u.role==='管理员'?'':btn(u.active?'停用':'启用','toggleMember('+i+')','outline'))+'</div>').join(''))
}
async function toggleMember(i){
 try{await teamCall('toggle',{name:members[i].name});await refreshTeam();memberDialog()}catch(e){alert(e.message)}
}
async function leaveTeam(){
 if(!confirm('退出后未保存的工作副本会清空，继续吗？'))return
 try{await teamCall('logout')}finally{location.reload()}
}
async function refreshTeam(){
 if(!identity)return
 const result=await teamCall('list')
 applyTeam(result);pendingSync=false
}
async function openTeam(id=''){
 try{
  if(!identity){
   if((await teamCall('status')).enabled)return location.reload()
   return dialog('启用团队协作','<form class="stack" onsubmit="event.preventDefault();accountAction(this,\'setup\')"><h3>创建本机管理员</h3><p>启用后，本机档案需登录访问。管理员创建市场、研发、法规和法务账号，档案按品牌、产品和 SKU 隔离。启用后不自动恢复单人模式，请妥善保存管理员密码。</p>'+accountFields()+'<button class="primary">创建管理员并启用</button></form>')
  }
  await loadIndex()
  if(id&&!taskFor(id)){
   go('team');dialog('无法打开任务','任务不存在，或当前账号没有项目访问权限。请核对登录账号。');return
  }
  if(id){selectedTask=id;onlyMine=false}
  go('team')
 }catch(e){alert(e.message)}
}
function chooseTask(i){selectedTask=tasks[i].id;draw()}
function teamPage(){
 const mine=tasks.filter(t=>handler(t)===identity.name)
 const list=onlyMine?mine:tasks
 const current=list.find(t=>t.id===selectedTask)||list[0]
 selectedTask=current?.id||''
 return `<div class="bar wrap"><div><h1>协作审批</h1><small>${identity.role} · ${esc(identity.name)}　/　<span id="syncState">${connection}</span></small></div><div class="row wrap">
 ${statsButton()}${syncButton()}${btn('项目档案','openProjects()','outline')}${identity.role==='管理员'?(location.protocol==='http:'?btn('通知设置','notificationDialog()','outline')+btn('局域网共享','sharingDialog()','outline'):'')+btn('成员管理','memberDialog()','outline'):''}${btn('刷新任务','openTeam()','outline')}${btn('退出登录','leaveTeam()','outline')}</div></div>
 <div class="compare archives"><article class="panel stack"><div class="seg">${btn('我的待办 '+mine.length,'onlyMine=true;draw()',onlyMine?'on':'')}${btn('全部任务 '+tasks.length,'onlyMine=false;draw()',onlyMine?'':'on')}</div>
 ${list.map(t=>{
  const m=versionFor(t.id)
  return btn('<div class="bar">'+taskPill(t)+'<small>V'+pad(m?.version||0)+'</small></div><h3>'+esc(m?.title||'档案不可用')+'</h3><small>'+esc(m?.sku)+' · '+esc(handler(t)||t.owner)+'</small>','chooseTask('+tasks.indexOf(t)+')','family '+(t===current?'chosen':''))
 }).join('')||'<small>暂无任务</small>'}</article>
 <article class="panel stack">${current&&versionFor(current.id)?taskDetail(current):'<div class="paper"><h2>市场提交 → 研发核证 → 法规复核 → 法务放行</h2><p>管理员先创建四个岗位的账号。市场成员保存审查版本后，在项目档案中选择「提交审查」并分配各节点负责人。</p></div>'}</article></div>`
}
function candidates(role,exclude){
 return members.filter(u=>u.active&&u.role===role&&u.name!==exclude).map(u=>'<option>'+esc(u.name)+'</option>').join('')
}
function submitDialog(i){
 const m=historyRows[i]
 dialog('提交审查 · V'+pad(m.version),'<form class="stack" onsubmit="event.preventDefault();submitTask('+i+',this)"><b>'+esc(projectName(m))+'</b><p>'+esc(m.title)+' · '+m.risks+' 项高危 · '+m.docs+' 份证据</p>'+roles.map(role=>'<label>'+role+'负责人<select required name="reviewers"><option value="">选择成员</option>'+candidates(role)+'</select></label>').join('')+'<label>送审说明<textarea name="note" rows="3" maxlength="1200"></textarea></label><small>仅送审此版本原稿。需放行改写稿时，请先重审改写稿并另存版本。</small><button class="primary">确认送审</button></form>')
}
async function submitTask(i,form){
 const fields=new FormData(form),id=historyRows[i].id
 try{await teamCall('submit',{id,reviewers:fields.getAll('reviewers'),note:fields.get('note')});modal.close();await openTeam(id)}
 catch(e){alert(e.message)}
}
function previousTask(m){
 const visited=new Set()
 while(m?.parent&&!visited.has(m.parent)){
  visited.add(m.parent)
  const base=versionFor(m.parent)
  if(!base||familyKey(m)!==familyKey(base))break
  if(taskFor(base.id))return taskFor(base.id)
  m=base
 }
}
function approvalButtons(m,i){
 if(!identity||!m.reviewed)return ''
 const t=taskFor(m.id)
 if(t)return taskPill(t)+btn('审批记录','openTeam(historyRows['+i+'].id)','accent')+btn('审批报告','approvalReport('+i+')','accent')
 return mayEdit()&&grantFor(m)?.owner===identity.name?btn(previousTask(m)?.stage===-1?'提交复审':'提交审查','submitDialog('+i+')','primary'):''
}
function eventText(t,e){
 return new Date(e.at).toLocaleString('zh-CN')+'　'+e.role+' · '+e.actor+'　'+e.action+(e.target?' → '+e.target:'')+(e.item!=null?'　#'+pad(e.item+1)+'「'+t.claims[e.item]+'」':'')+(e.note?'　'+e.note:'')
}
function taskDetail(t){
 const m=versionFor(t.id),i=historyRows.indexOf(m),active=!!roles[t.stage]
 const mine=handler(t)===identity.name
 const comment=active&&[t.owner,...t.reviewers].includes(identity.name)&&t.claims.length
 const transfer=active&&(identity.role==='管理员'||identity.name===t.owner)&&candidates(roles[t.stage],handler(t))
 const related=(id,label)=>id?btn(label,"openTeam('"+id+"')",'outline'):''
 return `<div class="bar wrap"><h2>${esc(m.title)} · V${pad(m.version)}</h2>${taskPill(t)}</div>
 <small>${esc(projectName(m))}　·　${t.risks} 项高危　·　${m.docs} 份证据</small>
 ${progressUI(t)}${deadlineInfo(t)}<div class="route">${[t.owner,...t.reviewers].map((name,k)=>'<div class="'+(active&&k===t.stage+1?'activeStage':'')+'"><small>'+['市场提交','研发核证','法规复核','法务放行'][k]+'</small><b>'+esc(name)+'</b></div>').join('')}</div>
 <div class="row wrap">${btn('查看送审稿','restoreVersion('+i+')','outline')}${btn('审批报告','approvalReport('+i+')','outline')}${related(t.previous,'查看退回版')}${related(t.next,'查看重提版')}
 ${mine&&t.stage===-1?btn('修改后重审','restoreVersion('+i+',true)','primary'):''}</div>
 ${active&&(comment||mine||transfer)?`<div class="stack actionPanel">${comment?'<label>批注条目<select id="claimItem">'+t.claims.map((q,j)=>'<option value="'+j+'">#'+pad(j+1)+'　'+esc(q)+'</option>').join('')+'</select></label>':''}
 <textarea id="teamNote" rows="3" maxlength="1200" placeholder="填写批注、修改要求或审批依据"></textarea>
 <div class="row wrap">${comment?btn('添加批注',"taskAction('comment')",'outline'):''}
 ${mine?btn('退回修改',"taskAction('return')",'outline')+(t.stage===2?btn('最终放行',"taskAction('release')",'primary'):btn('通过并流转',"taskAction('pass')",'primary')):''}</div>
 ${transfer?'<div class="row"><select aria-label="改派负责人" id="transferTo">'+candidates(roles[t.stage],handler(t))+'</select>'+btn('改派当前任务',"taskAction('assign')",'outline')+'</div>':''}</div>`:''}
 <h3>审批与批注 · ${t.events.length}</h3>${[...t.events].reverse().map(e=>'<div class="teamEvent">'+esc(eventText(t,e))+'</div>').join('')}`
}
async function taskAction(op){
 if(pendingSync){const value=$('#teamNote').value,item=$('#claimItem')?.value;await openTeam(selectedTask);if($('#teamNote')){$('#teamNote').value=value;if(item&&$('#claimItem'))$('#claimItem').value=item}return toast('已同步更新，请核对后再次提交')}
 const t=taskFor(selectedTask),m=versionFor(t.id),note=$('#teamNote').value.trim()
 if(op!=='assign'&&!note)return toast('请填写批注或审批意见')
 if(op==='release'&&!confirm('确认已核对 '+m.title+' V'+pad(m.version)+' 的送审原稿、'+t.risks+' 项高危及相关证据，最终放行此版本？'))return
 try{
  await teamCall(op,{id:t.id,revision:t.events.length,item:Number($('#claimItem')?.value),note,target:$('#transferTo')?.value,confirm:op==='release'})
  await openTeam(t.id)
 }catch(e){alert(e.message)}
}
function approvalLines(m,t){
 const previous=taskFor(t.previous)
 const history=previous?['复审来源　'+previous.id,...previous.events.filter(e=>e.action==='退回修改'||e.action==='逐条批注').map(e=>'前版　'+eventText(previous,e)),'本版记录']:[]
 return ['七　协作审批记录 · '+stageName(t),projectName(m)+'　V'+pad(m.version)+' · '+m.id,'审批仅适用于上述归档原稿，不覆盖改写建议或其他版本。','市场　'+t.owner+'　研发　'+t.reviewers[0]+'　法规　'+t.reviewers[1]+'　法务　'+t.reviewers[2],...history,...t.events.map(e=>eventText(t,e))]
}
function appendApproval(word,lines){
 const files=fflate.unzipSync(word),key='word/document.xml'
 const xml=fflate.strFromU8(files[key])
 const extra=lines.map((line,i)=>'<w:p>'+(i?'':'<w:pPr><w:pageBreakBefore/></w:pPr>')+'<w:r><w:t xml:space="preserve">'+esc(line.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''))+'</w:t></w:r></w:p>').join('')
 files[key]=fflate.strToU8(xml.replace('<w:sectPr>',()=>extra+'<w:sectPr>'))
 return fflate.zipSync(files)
}
async function approvalReport(i){
 const m=historyRows[i]
 try{
  await refreshTeam()
  const t=taskFor(m.id),v=await readVersion(m)
  const lines=approvalLines(m,t),word=appendApproval(v.word,lines)
  const files=fflate.unzipSync(word)
  const doc=new DOMParser().parseFromString(fflate.strFromU8(files['word/document.xml']),'application/xml')
  const body=[...doc.getElementsByTagName('w:p')].map(p=>{
   const rel=p.getElementsByTagName('a:blip')[0]?.getAttribute('r:embed')
   if(!rel)return '<p>'+esc(p.textContent)+'</p>'
   const data=files['word/media/mark'+Number(rel.slice(3))+'.jpg']
   return data?'<img style="max-width:100%" src="data:image/jpeg;base64,'+btoa(fflate.strFromU8(data,true))+'">':''
  }).join('')
  dialog('审批报告 · '+stageName(t),'<div class="row">'+btn('打印 / 存为 PDF','printReport()','outline')+btn('下载审批 Word','downloadApproval()','primary')+'</div><div class="doc report">'+body+'</div>')
  modal.approval={word,name:m.sku+'-V'+pad(m.version)+'-审批报告.docx'}
 }catch(e){alert(e.message)}
}
function downloadApproval(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([modal.approval.word]));a.download=modal.approval.name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
