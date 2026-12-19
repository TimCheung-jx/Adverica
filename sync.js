let grants=[],messages=[],cursor=0,connection='连接中',pendingSync=false
const grantFor=m=>grants.find(p=>p.k===familyKey(m))
const unread=()=>messages.filter(m=>!m.seen).length
const canShare=m=>identity&&(identity.role==='管理员'||grantFor(m)?.owner===identity.name)
const syncButton=()=>identity?btn('消息 '+unread(),'inboxDialog()',unread()?'primary msgButton':'outline msgButton'):''
function applyTeam(data){
 approvalHours=data.hours;members=data.members;tasks=data.tasks.sort((a,b)=>b.events.at(-1).at-a.events.at(-1).at)
 grants=data.projects;messages=data.messages;cursor=data.cursor
}
function shareDialog(){
 const m=historyRows.find(v=>familyKey(v)===family),g=grantFor(m)
 const auto=new Set(tasks.filter(t=>familyKey(versionFor(t.id)||{})===family).flatMap(t=>[t.owner,...t.reviewers]))
 dialog('项目权限 · '+m.sku,`<form class="stack" onsubmit="event.preventDefault();saveAccess(this)">
 <b>${esc(projectName(m))}</b><input type="hidden" name="id" value="${m.id}">
 ${g.owner?'<small>项目负责人　'+esc(g.owner)+'</small>':'<label>指定市场负责人<select required name="owner">'+members.filter(u=>u.role==='市场'&&u.active).map(u=>'<option>'+esc(u.name)+'</option>').join('')+'</select></label>'}
 <small>管理员及本项目各版本任务参与者自动获得访问权。以下勾选的成员可查看并下载该项目全部版本和证据，不获得额外审批权限。</small>
 <div class="readers">${members.filter(u=>u.active&&u.role!=='管理员'&&u.name!==g.owner).map(u=>'<label><input type="checkbox" value="'+esc(u.name)+'" name="readers" '+(g.readers.includes(u.name)?'checked':'')+'>'+esc(u.name)+' · '+u.role+(auto.has(u.name)?'（已有任务权限）':'')+'</label>').join('')||'暂无可授权成员'}</div>
 <button class="primary">保存项目权限</button></form>`)
}
async function saveAccess(form){
 const fields=new FormData(form)
 try{
  await teamCall('share',{id:fields.get('id'),readers:fields.getAll('readers'),owner:fields.get('owner')})
  await refreshTeam();modal.close();draw();toast('项目权限已更新')
 }catch(e){alert(e.message)}
}
function inboxDialog(){
 dialog('待办消息 · '+unread()+' 条未读','<div class="stack">'+(unread()?btn('全部标为已读','readMessages()','outline'):'')+messages.map(n=>{
  const m=versionFor(n.id)
  return btn('<div class="bar"><b>'+esc(n.title)+'</b><small>'+new Date(n.created).toLocaleString('zh-CN')+'</small></div><p>'+esc(n.law?'查看法规变化':m?projectName(m)+' · V'+pad(m.version):'查看任务')+'</p>',n.law?"modal.close();openRules(1,'"+n.id+"')":"modal.close();openTeam('"+n.id+"')",'messageRow '+(n.seen?'':'newMsg'))
 }).join('')+(messages.length?'':'暂无待办消息')+'</div>')
}
async function readMessages(){
 try{await teamCall('seen',{seq:messages[0].seq});await refreshTeam();inboxDialog();updateIndicators()}
 catch(e){alert(e.message)}
}
function updateIndicators(){
 for(const el of document.querySelectorAll('.msgButton')){
  el.textContent='消息 '+unread();el.className=(unread()?'primary':'outline')+' msgButton'
 }
 const status=$('#syncState')
 if(status)status.textContent=connection+(pendingSync?' · 有更新，提交前请刷新':'')
 document.title=(unread()?'('+unread()+') ':'')+'明鉴 · 广告合规工作台'
}
async function syncChanges(){
 const data=await teamCall('list')
 const revoked=grants.some(old=>!data.projects.some(p=>p.k===old.k))
 if(revoked){
  clearStats()
  if(project.id&&!data.projects.some(p=>p.k===familyKey(project))){
   resetProject();run=null;draft={title:'',profile:'C',text:''};materialFile=null;materialType='text';reportPages=[]
   $('#paper').innerHTML='';view='team'
  }
  modal.close();modal.innerHTML='';modal.approval=null
 }
 const incoming=data.messages.filter(n=>!n.seen&&n.seq>(messages[0]?.seq||0))
 if(incoming.length)toast('收到 '+incoming.length+' 条消息 · '+incoming[0].title)
 messages=data.messages
 if(!revoked&&(modal.open||$('#teamNote')?.value||$('#families')&&document.activeElement?.tagName==='INPUT')){
  pendingSync=true
  return
 }
 const rows=await (await archiveRequest()).json()
 if(!revoked&&(modal.open||$('#teamNote')?.value)){pendingSync=true;return}
 if(data.cursor<cursor)return
 applyTeam(data);setHistory(rows);pendingSync=false
 if(view==='rules'&&revoked){await openRules(ruleTab);return}
 if(view==='stats'){await openStats();return}
 if(view==='team'||view==='projects'){
  if(!historyRows.some(m=>familyKey(m)===family))family=historyRows.length?familyKey(historyRows[0]):''
  draw()
 }
}
async function watchTeam(){
 let last=cursor
 while(identity){
  try{
   const update=await teamCall('watch',{cursor:last})
   connection='实时同步'
   if(update.cursor!==last||pendingSync)await syncChanges()
   last=update.cursor
   updateIndicators()
  }catch(e){
   if(e.status===401){location.reload();return}
   connection='连接中断，正在重连';updateIndicators()
   await new Promise(resolve=>setTimeout(resolve,2500))
  }
 }
}
function progressUI(t){
 const completed=t.events.filter(e=>['研发核证通过','法规复核通过','法务最终放行'].includes(e.action)).length
 const last=t.events.at(-1)
 return '<div class="bar wrap"><b>'+completed+' / 3 个审批节点通过</b><small>'+esc(handler(t)?'当前负责人 · '+handler(t):stageName(t))+'　更新于 '+new Date(last.at).toLocaleString('zh-CN')+'</small></div><progress aria-label="审批进度" max="3" value="'+completed+'"></progress>'
}
async function sharingDialog(op='status'){
 if(op==='stop'&&!confirm('停止共享将断开局域网用户，未保存的内容可能丢失。继续吗？'))return
 try{
  const {addresses,publicInfo}=await teamCall(op,{ip:$('#lanIP')?.value},'/api/sharing')
  const body=publicInfo?`<span class="pill r3">共享中 · 仅同一子网</span><label>团队登录地址<input readonly value="${esc(publicInfo.url)}" onclick="this.select()"></label>
   <small>向同事提供地址和公钥证书。请通过可信渠道核对 SHA-256 指纹，并由设备管理员按内部要求配置信任。</small>
   <code style="overflow-wrap:anywhere">${esc(publicInfo.fingerprint)}</code>
   <a download="mingjian.crt" href="data:application/pkix-cert;charset=utf-8,${encodeURIComponent(publicInfo.cert)}">下载主机公钥证书</a>
   <small>保持本机服务运行。关闭服务或重启后需重新开启共享。</small>${btn('停止共享',"sharingDialog('stop')",'outline')}`:
   `<p>仅向所选内网地址所在子网开放 HTTPS 8443。成员登录后按项目权限访问，OCR、归档与模型转发由本机处理。</p>${addresses.length?'<label>主机地址<select id="lanIP">'+addresses.map(ip=>'<option>'+esc(ip)+'</option>').join('')+'</select></label>'+btn('开启局域网共享',"sharingDialog('start')",'primary'):'未检测到可用内网地址，请连接局域网。'}`
  dialog('局域网共享','<div class="stack">'+body+'</div>')
 }catch(e){alert(e.message)}
}
