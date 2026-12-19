let approvalHours=24
function linkedTask(){
 return location.hash.match(/^#task=([a-f0-9-]{36})$/)?.[1]||''
}
window.addEventListener('hashchange',()=>{
 if(identity&&linkedLaw())return openRules(1,linkedLaw())
 if(identity&&linkedTask()){
  modal.close()
  openTeam(linkedTask())
 }
})
function deadlineInfo(t){
 if(!roles[t.stage])return ''
 const start=t.events.findLast(e=>!['手动催办','逐条批注'].includes(e.action)).at
 const due=start+approvalHours*3600000,late=Date.now()>=due
 const canUrge=identity.role==='管理员'||identity.name===t.owner
 return '<div class="bar wrap"><small class="'+(late?'late':'')+'">'+(late?'已超时':'本节点截止')+' · '+new Date(due).toLocaleString('zh-CN')+(t.reminded?'　已自动催办':'')+'</small>'+(canUrge?btn('催办负责人','urgeTask()','outline'):'')+'</div>'
}
async function urgeTask(){
 const t=taskFor(selectedTask)
 if(!confirm('确定催办 '+handler(t)+'？将发送站内消息，并通过已启用且绑定的渠道推送。'))return
 try{
  await teamCall('urge',{id:t.id,revision:t.events.length})
  await openTeam(t.id);toast('已发送站内催办，外部渠道按配置排队投递')
 }catch(e){alert(e.message)}
}
const channelLabels={wecom:'企业微信',feishu:'飞书',mail:'邮件'}
const channelFields={wecom:{corp:'企业 ID · CorpID',agent:'应用 AgentId'},feishu:{app:'应用 App ID'},mail:{host:'SMTP 服务器',port:'端口',user:'登录用户名',from:'发件邮箱'}}
function channelBox(k,c){
 const fields=Object.entries(channelFields[k]).map(([f,label])=>'<label>'+label+(f==='port'?'<select name="mail-port"><option>465</option><option '+(c.port==='587'?'selected':'')+'>587</option></select>':'<input name="'+k+'-'+f+'" value="'+esc(c[f])+'" autocomplete="off">')+'</label>').join('')
 return `<section class="channelCard stack"><div class="bar"><h3>${channelLabels[k]}</h3><label class="inlineCheck"><input name="${k}-on" type="checkbox" ${c.on?'checked':''}>启用</label></div>
 ${fields}<label>${k==='mail'?'密码或授权码':'应用 Secret'}<input type="password" autocomplete="new-password" name="${k}-secret" placeholder="${c.saved?'已保存 · 留空沿用':'未配置'}"></label>
 ${c.saved?'<label class="inlineCheck"><input name="'+k+'-clear" type="checkbox">清除已存凭据</label>':''}
 <small>${k==='mail'?'465 使用 TLS，587 强制 STARTTLS':'自建应用 · 发送个人消息'}</small></section>`
}
async function notificationDialog(){
 try{
  const {config:c,logs}=await teamCall('notifications')
  const recipients=members.filter(u=>u.role!=='管理员')
  const addresses=recipients.map((u,i)=>{
   const a=c.contacts.find(item=>item.name===u.name)
   return '<div class="binding"><b>'+esc(u.name)+'<small> · '+u.role+'</small></b>'+Object.keys(channelLabels).map(k=>'<input aria-label="'+esc(u.name)+' '+channelLabels[k]+'" name="'+i+'-'+k+'" value="'+esc(a?.[k])+'" placeholder="不推送">').join('')+'</div>'
  }).join('')
  dialog('通知与催办',`<div class="stack notifyPanel">
   <div class="seg">${['渠道配置','成员绑定','投递记录'].map((s,i)=>btn(s,'notifyTab('+i+')',i===0?'on':'')).join('')}</div>
   <form id="alertForm" class="stack">
   <div class="stack noticePage"><div class="bar wrap"><label class="grow">工作台 HTTPS 地址<input name="base" value="${esc(c.base)}" placeholder="填写局域网共享页面的登录地址"></label>
   <label>每节点时限（小时）<input type="number" name="hours" value="${c.hours}" min="1" max="720" required></label></div>
   <small>自分配或改派起按自然小时计算。每个在审节点超时后自动催办一次，批注不重置时限。</small>
   <div class="channels">${Object.keys(channelLabels).map(k=>channelBox(k,c[k])).join('')}</div>
   <small>凭据保存在主机数据库，不写入报告。更换账号或服务器需重填密钥。禁用渠道后可勾选清除凭据。</small></div>
   <div class="noticePage" hidden><p>仅向已绑定的当前负责人发送对应渠道的私信，退回和放行通知市场提交人。留空保留站内消息。</p>
   <div class="binding"><b>工作台成员</b><b>企业微信 UserID</b><b>飞书 Open ID</b><b>邮箱</b></div>${addresses||'请先创建业务成员。'}</div>
   <div class="noticePage" hidden><small>最近 40 条 · 已投递表示通道已接受。失败后最多重试两次，已流转的旧待办会取消。</small>
   ${logs.map(l=>'<div class="bar member"><span>'+esc(l.recipient)+' · '+channelLabels[l.channel]+'　'+esc(l.title)+'</span><small>'+new Date(l.created).toLocaleString('zh-CN')+'　'+l.tries+' 次　'+esc(l.status)+'</small></div>').join('')||'<p>还没有外部投递记录。</p>'}</div>
   <div class="bar wrap"><small role="alert">启用并保存后，新事件将自动推送。消息不含原稿和证据。</small><button class="primary">保存设置</button></div></form></div>`)
  $('#alertForm').onsubmit=async event=>{
   event.preventDefault()
   const form=event.currentTarget,fd=new FormData(form)
   const config={base:fd.get('base').trim(),hours:fd.get('hours'),contacts:recipients.map(u=>({name:u.name}))}
   for(const k of Object.keys(channelLabels)){
    const values={on:fd.has(k+'-on'),clear:fd.has(k+'-clear')}
    for(const f of [...Object.keys(channelFields[k]),'secret'])values[f]=fd.get(k+'-'+f)
    config[k]=values
    config.contacts.forEach((a,i)=>a[k]=fd.get(i+'-'+k))
   }
   try{
    await teamCall('saveNotifications',{config})
    modal.close();await openTeam();toast('通知与时限设置已保存')
   }catch(e){form.querySelector('[role=alert]').textContent=e.message}
  }
 }catch(e){alert(e.message)}
}
function notifyTab(i){
 modal.querySelectorAll('.noticePage').forEach((p,j)=>p.hidden=i!==j)
 modal.querySelectorAll('.seg button').forEach((b,j)=>b.classList.toggle('on',i===j))
 $('#alertForm .bar:last-child').hidden=i===2
}
