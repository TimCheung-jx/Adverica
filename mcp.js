// 草稿只在本页保留。法律库监测独立使用主机凭据。
const suppliers=[
 {id:'wk',name:'威科先行',group:'法律数据库',docs:'https://mcp.wkinfo.com.cn/docs',
  info:'检索法律法规和裁判案例，识别文案中的法律引用。',ref:'WK_TOKEN',
  services:['integrated','law','case','citation'].map((key,i)=>[ ['综合检索','法规检索','案例检索','引用验证'][i], 'https://mcp.wkinfo.com.cn/mcp-servers/'+key+'/',['OAuth','Bearer Token']])},
 {id:'pkulaw',name:'北大法宝',group:'法律数据库',docs:'https://mcp.pkulaw.com/docs?doc=mcp-integration',
  info:'按语义或关键词查找法规条文与相似裁判案例。',ref:'PKULAW_TOKEN',
  services:['law-search-service','law','case-search-service','case'].map((key,i)=>[['法规语义检索','法规关键词检索','案例语义检索','案例关键词检索'][i],'https://apim-gateway.pkulaw.com/mcp-'+key,['Bearer Token']])},
 {id:'qcc',name:'企查查',group:'商业调查',docs:'https://agent.qcc.com/docs',
  info:'核对企业登记信息、经营风险与知识产权归属。',ref:'QCC_API_KEY',
  services:['unified','company','risk','ipr'].map((key,i)=>[['统一入口','企业基座','风控大脑','知产引擎'][i],'https://agent.qcc.com/mcp/'+key+'/stream',[i?'API Key':'OAuth']])},
 {id:'qixin',name:'启信宝',group:'商业调查',docs:'https://www.qixin.com/',ref:'QIXIN_API_KEY',
  info:'预留企业主体、工商信息和股权关系核查。',services:[]}
]
const connections=new Map()
let mcpGroup='全部'
function mcpPage(){
 const filters=['全部','法律数据库','商业调查']
 return `<div class="cHead">
 <div class="row"><b>明鉴</b>${I('chevron-right')} 数据源管理</div>
 <div class="seg">${filters.map(g=>btn(g,`mcpGroup='${g}';draw()`,mcpGroup===g?'on':'')).join('')}</div>
 <div class="row" style="justify-content:end">${btn('返回工作台',run?"go('review')":"go('input')",'outline')}${btn(I('download')+' 导出配置','exportMcp()','primary')}</div></div><hr>
 <div class="bar"><div><h1>MCP 接口</h1><small>配置草稿　·　${connections.size} 项已配置　·　草稿不联网</small></div>${btn(I('plus')+' 添加自定义服务','configureMcp(-1)','outline')}</div>
 <div class="providers">${suppliers.map((s,i)=>mcpGroup==='全部'||s.group===mcpGroup?providerCard(s,i):'').join('')}</div>
 <div class="row mcpInfo">${I('lock-keyhole')}<div><b>仅检查草稿配置</b><p>不验证账号、不调用供应商，也不发送审查文案。配置仅在本页保留，刷新前可导出。请勿输入真实密钥。</p></div></div>`
}
function providerCard(s,i){
 const c=connections.get(s.id)
 const known=s.services.length>0
 const text=c?(c.auth==='OAuth'?'OAuth · 等待授权':'环境变量 · '+c.credentialRef):known?'设置授权方式或凭证引用':'填写待接入的服务地址'
 return `<article class="panel provider stack"><div class="bar"><div class="row"><h2>${esc(s.name)}</h2><span class="dbTag">${s.group}</span></div><div class="row">
 ${s.docs?`<a href="${s.docs}" target="_blank" rel="noopener noreferrer">去官网 ${I('arrow-up-right')}</a>`:''}
 ${icon('sliders-horizontal',`configureMcp(${i})`,s.name+' 设置')}</div></div>
 <p>${esc(s.info)}</p>
 <div class="row access">${btn(I('key-round')+'<span class="clip">'+esc(text)+'</span>',`configureMcp(${i})`,'grow outline',s.name+' 配置')}${icon('rotate-cw',`lintMcp(${i})`,s.name+' 检查配置','outline')}</div>
 <div class="bar"><span class="muted">${c?esc(c.service)+' · '+c.auth:known?'Streamable HTTP':'暂无已核实的服务地址'}</span><span id="state-${i}" role="status" class="pill ${c?'r2':'r4'}">${c?'已配置 · 未连接':'未配置'}</span></div>${hosted&&i<2?btn('法规监测配置','openRules(1,null,'+i+')','outline'):''}</article>`
}
function configureMcp(i){
 const s=suppliers[i],c=connections.get(s?.id),manual=!s?.services.length
 const custom=!s||s.custom
 dialog(s?'配置 '+s.name:'添加自定义服务',`<form id="mcpForm" class="stack" autocomplete="off">
 ${custom?`<label>服务名称<input id="dbName" required maxlength="36" value="${esc(s?.name)}" placeholder="供应商或内部数据源"></label><label>分类<select id="dbGroup">${['法律数据库','商业调查'].map(g=>`<option ${(s?.group||mcpGroup)===g?'selected':''}>${g}</option>`).join('')}</select></label>`:''}
 ${manual?'<p>请向供应商确认远程 MCP 地址和鉴权方式。仅支持 Streamable HTTP 草稿。</p>':`<label>服务范围<select id="dbService">${s.services.map(([name,url],j)=>`<option value="${j}" ${url===c?.endpoint?'selected':''}>${name}</option>`).join('')}</select></label>`}
 <label>服务地址<input id="dbUrl" type="url" maxlength="400" required ${manual?'':'readonly'} value="${esc(c?.endpoint)}" placeholder="https://…/mcp"></label>
 <label>鉴权方式<select id="dbAuth"></select></label>
 <label id="dbRefLabel">凭证环境变量名<input id="dbRef" maxlength="64" spellcheck="false" value="${esc(c?.credentialRef||s?.ref||'MCP_API_KEY')}"></label>
 <p id="authInfo"></p><p id="dbError" role="alert" style="color:#be123c"></p>
 <div class="bar"><div>${c||s?.custom?btn(s.custom?'删除服务':'清除配置',`removeMcp(${i})`,'outline'):''}</div>
 <div class="row">${btn('取消','modal.close()','outline')}<button class="primary" type="submit">保存配置</button></div></div></form>`)
 const auth=$('#dbAuth')
 function updateAuth(){
  const oauth=auth.value==='OAuth'
  $('#dbRefLabel').hidden=oauth
  $('#dbRef').disabled=oauth
  $('#authInfo').textContent=oauth?'仅记录授权方式。接入后须在供应商页面完成授权。':'只填写环境变量名，如 PKULAW_TOKEN。不要填写真实密钥、账号或带凭证的地址。'
 }
 function resetService(){
  let methods=['Bearer Token','API Key','OAuth']
  if(!manual){
   const [,url,types]=s.services[$('#dbService').selectedIndex]
   $('#dbUrl').value=url;methods=types
  }
  auth.innerHTML=methods.map(m=>`<option ${c?.auth===m?'selected':''}>${m}</option>`).join('')
  updateAuth()
 }
 resetService()
 auth.onchange=updateAuth
 if(!manual)$('#dbService').onchange=resetService
 $('#mcpForm').onsubmit=e=>{
  e.preventDefault()
  const error=msg=>$('#dbError').textContent=msg
  const name=custom?$('#dbName').value.trim():s.name
  if(!name||suppliers.some((item,j)=>i!==j&&item.name===name))return error('请填写不重复的服务名称。')
  const group=custom?$('#dbGroup').value:s.group
  const cfg={service:manual?'自定义入口':s.services[$('#dbService').selectedIndex][0],transport:'streamableHttp',endpoint:$('#dbUrl').value.trim(),auth:auth.value,credentialRef:auth.value==='OAuth'?null:$('#dbRef').value.trim()}
  const problem=invalidMcp(cfg)
  if(problem)return error(problem)
  const id=s?.id||'custom-'+Date.now()
  if(custom){
   const item={id,name,group,custom:true,info:'自定义远程 MCP 服务，接入前请核对地址及授权范围。',services:[]}
   if(s)suppliers[i]=item;else suppliers.push(item)
  }
  connections.set(id,cfg)
  if(mcpGroup!=='全部')mcpGroup=group
  modal.close();draw();toast('配置已保留在本页，尚未联网')
 }
}
function invalidMcp(c){
 if(!c)return '请先设置服务地址和鉴权方式'
 let url
 try{url=new URL(c.endpoint)}catch{return '请填写完整的 HTTPS 服务地址'}
 if(!/^https:\/\//i.test(c.endpoint)||url.protocol!=='https:'||url.username||url.password||/[?#\s\\]/.test(c.endpoint))return '仅支持无账号、查询参数和片段的 HTTPS 地址'
 if(c.auth!=='OAuth'&&!/^[A-Z][A-Z0-9_]{1,54}_(KEY|TOKEN|SECRET)$/.test(c.credentialRef))return '请使用大写变量名，结尾为 _KEY、_TOKEN 或 _SECRET'
 return ''
}
function removeMcp(i){
 const s=suppliers[i]
 if(!confirm('确定移除「'+s.name+'」的本页配置？'))return
 connections.delete(s.id)
 if(s.custom)suppliers.splice(i,1)
 modal.close();draw()
}
function lintMcp(i){
 const c=connections.get(suppliers[i].id),problem=invalidMcp(c)
 const status=$('#state-'+i)
 status.className='pill '+(problem?'r1':'r3')
 status.textContent=problem?'待配置':'格式通过 · 未连接'
 toast(problem||'配置格式有效，未发起连接或验证凭证')
}
function exportMcp(){
 if(!connections.size)return toast('请先配置至少一个数据源')
 const providers=suppliers.filter(s=>connections.has(s.id)).map(s=>({id:s.id,name:s.name,category:s.group,enabled:false,...connections.get(s.id)}))
 const config={schema:'mingjian.mcp-draft.v1',providers}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)],{type:'application/json'}))
 a.download='明鉴-MCP配置草稿.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
