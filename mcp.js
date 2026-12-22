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
  info:'预留企业主体、工商信息和股权关系核查。',
  services:[['启信慧眼综合 MCP','https://mcp.qixin.com/mcp',['Bearer Token','API Key']]]},
 {id:'yuandian',name:'元典（华宇元典）',group:'法律数据库',docs:'https://open.chineselaw.com/',ref:'YUANDIAN_MCP_TOKEN',
  info:'提供法律法规、案例文书、企业信息、证券合规、幻觉校验等 5 类 MCP 服务，已接入 Kimi 等产品。',
  services:[['综合法律 MCP','https://open.chineselaw.com/mcp',['Bearer Token']]]},
 {id:'lawyee',name:'法意（北大法意）',group:'法律数据库',docs:'https://www.lawyee.com/',ref:'LAWYEE_MCP_TOKEN',
  info:'又称“中国法律资源库”，提供法规、法院案例、行政执法案例、检察文书等 21 项法律服务。',services:[]},
 {id:'deli',name:'得理（得理法搜）',group:'法律数据库',docs:'https://open.delilegal.com/',ref:'DELI_MCP_TOKEN',
  info:'提供法规检索、类案检索，已上架腾讯 WorkBuddy、千问办公。',
  services:[['综合法律 MCP','https://platform.delilegal.com/api/v1/mcp',['Bearer Token']]]},
 {id:'fayan',name:'法研（法研普惠）',group:'法律数据库',docs:'https://www.fyopen.com/',ref:'FAYAN_MCP_TOKEN',
  info:'提供法律法规检索，已入驻腾讯 WorkBuddy。',
  services:[['法律法规检索 MCP','https://api.cjbdi.com:8443/354347/mcp_law_service',['Bearer Token','API Key']]]},
 {id:'jufa',name:'聚法案例',group:'法律数据库',docs:'https://www.jufaai.com/agent',ref:'JUFA_MCP_TOKEN',
  info:'提供司法案例、法律法规、检察文书、合同模板、招投标等数据。',
  services:[['law','法律法规'],['case','司法案例'],['penalty','行政处罚'],['company','企业信息'],['patent','专利信息'],['trademark','商标信息'],['dishonest','失信信息'],['court','开庭公告'],['jcws','检察文书'],['contract','合同模板'],['tender','招投标'],['auction','司法拍卖']].map(([key,label])=>[label,'https://www.jufaai.com/mcp/'+key,['Bearer Token']])}
]
const MCP_PREFS_KEY='mingjian-mcp-prefs'
const connections=new Map()
let mcpGroup='全部'
function saveMcpPrefs(){
 try{
  const list=suppliers.filter(s=>connections.has(s.id)).map(s=>{
   const {token,connected,toolCount,toolNames,connectError,...safe}=connections.get(s.id)
   return {id:s.id,name:s.name,group:s.group,custom:!!s.custom,...safe}
  })
  localStorage.setItem(MCP_PREFS_KEY,JSON.stringify(list))
 }catch{}
}
async function hydrateMcpKeychain(){
 try{
  const list=JSON.parse(localStorage.getItem(MCP_PREFS_KEY)||'[]')
  if(!Array.isArray(list))return
  for(const p of list){
   if(!p?.id||!p.endpoint)continue
   let s=suppliers.find(x=>x.id===p.id)
   if(!s&&p.custom){s={id:p.id,name:p.name||p.id,group:p.group||'法律数据库',custom:true,info:'自定义远程 MCP 服务。',services:[]};suppliers.push(s)}
   if(!s)continue
   const res=await secretApi('get','mcp:'+p.id)
   connections.set(p.id,{service:p.service||'自定义入口',transport:'streamableHttp',endpoint:p.endpoint,auth:p.auth||'Bearer Token',credentialRef:p.credentialRef||null,activeForReview:p.activeForReview!==false,disabledTools:Array.isArray(p.disabledTools)?p.disabledTools:[],token:res?.value||''})
  }
 }catch{}
}
function activeMcpServers(){
 const out=[]
 for(const s of suppliers){
  const c=connections.get(s.id)
  if(c?.endpoint&&c.activeForReview!==false)out.push({id:s.id,name:s.name,group:s.group,endpoint:c.endpoint,credentialRef:c.credentialRef||'',token:c.token||'',disabledTools:Array.isArray(c.disabledTools)?c.disabledTools:[]})
 }
 return out
}
function mcpPage(){
 const filters=['全部','法律数据库','商业调查']
 return `<div class="cHead">
 <div class="row"><b>明鉴 Adverica</b>${I('chevron-right')} 数据源管理</div>
 <div class="seg">${filters.map(g=>btn(g,`mcpGroup='${g}';draw()`,mcpGroup===g?'on':'')).join('')}</div>
 <div class="row" style="justify-content:end">${btn('返回工作台',run?"go('review')":"go('input')",'outline')}<input id="mcpImport" type="file" accept=".json,application/json" hidden onchange="importMcp(this.files[0]);this.value=''">${btn('导入配置',"$('#mcpImport').click()",'outline')}${btn(I('download')+' 导出配置','exportMcp()','primary')}</div></div><hr>
 <div class="bar"><div><h1>外部集成（MCP）</h1><small>已连接 ${[...connections.values()].filter(c=>c.connected).length} / ${connections.size} 项　·　大模型审查时自动调用已接入服务检索法规、标准与案例</small></div>${btn(I('plus')+' 添加自定义服务','configureMcp(-1)','outline')}</div>
 <div class="providers">${suppliers.map((s,i)=>mcpGroup==='全部'||s.group===mcpGroup?providerCard(s,i):'').join('')}</div>
 <div class="row mcpInfo">${I('lock-keyhole')}<div><b>实时连接与密钥安全说明</b><p>填入服务地址与 API Key 后会自动握手测试连接；API Key 仅保存在当前页面内存中，导出 JSON 时会自动剔除密钥。也可留空改用主机环境变量。</p></div></div>`
}
function providerCard(s,i){
 const c=connections.get(s.id)
 const known=s.services.length>0
 const text=c?(c.token?'已填入 API Key · 自动连接':c.auth==='OAuth'?'OAuth · 等待授权':'环境变量 · '+c.credentialRef):known?'设置授权方式或填入 API Key':'填写服务地址与 API Key'
 const st=c?.connected?'已连接 · '+(c.toolCount||0)+' 个工具':c?.connectError?'连接失败':c?'待测试':'未配置'
 const cls=c?.connected?'r3':c?.connectError?'r0':c?'r2':'r4'
 return `<article class="panel provider stack"><div class="bar"><div class="row"><h2>${esc(s.name)}</h2><span class="dbTag">${s.group}</span></div><div class="row">
 ${s.docs?`<a href="${s.docs}" target="_blank" rel="noopener noreferrer">去官网 ${I('arrow-up-right')}</a>`:''}
 ${icon('sliders-horizontal',`configureMcp(${i})`,s.name+' 设置')}</div></div>
 <p>${esc(s.info)}</p>
 <div class="row access">${btn(I('key-round')+'<span class="clip">'+esc(text)+'</span>',`configureMcp(${i})`,'grow outline',s.name+' 配置')}${icon('rotate-cw',`lintMcp(${i})`,s.name+' 测试连接','outline')}</div>
 <div class="bar"><span class="muted">${c?esc(c.service)+' · '+c.auth:known?'Streamable HTTP':'点击配置填入服务地址'}</span><span id="state-${i}" role="status" class="pill ${cls}">${st}</span></div>
 ${c?.connected&&c.toolNames?.length?`<details style="margin:2px 0 0;padding:8px 10px"><summary class="muted">已发现工具（${c.toolNames.filter(n=>!(c.disabledTools||[]).includes(n)).length}/${c.toolCount} 启用）</summary><div class="stack" style="gap:4px;margin-top:8px">${c.toolNames.map(n=>`<label class="inlineCheck" style="font-weight:400;font-size:12px"><input type="checkbox" ${!(c.disabledTools||[]).includes(n)?'checked':''} onchange="toggleMcpTool('${esc(s.id)}','${esc(n)}',this.checked)"> ${esc(n)}</label>`).join('')}${c.toolCount>c.toolNames.length?'<small>仅展示前 '+c.toolNames.length+' 个工具</small>':''}</div></details>`:''}
 ${hosted&&i<2?btn('法规监测配置','openRules(1,null,'+i+')','outline'):''}</article>`
}
function configureMcp(i){
 const s=suppliers[i],c=connections.get(s?.id),manual=!s?.services.length
 const custom=!s||s.custom
 dialog(s?'配置 '+s.name:'添加自定义服务',`<form id="mcpForm" class="stack" autocomplete="off">
 ${custom?`<label>服务名称<input id="dbName" required maxlength="36" value="${esc(s?.name)}" placeholder="供应商或内部数据源"></label><label>分类<select id="dbGroup">${['法律数据库','商业调查'].map(g=>`<option ${(s?.group||mcpGroup)===g?'selected':''}>${g}</option>`).join('')}</select></label>`:''}
 ${manual?'<p>请向供应商确认远程 MCP 地址和鉴权方式。仅支持 Streamable HTTP 草稿。</p>':`<label>服务范围<select id="dbService">${s.services.map(([name,url],j)=>`<option value="${j}" ${url===c?.endpoint?'selected':''}>${name}</option>`).join('')}</select></label>`}
 <label>服务地址<input id="dbUrl" type="url" maxlength="400" required ${manual?'':'readonly'} value="${esc(c?.endpoint)}" placeholder="https://…/mcp"></label>
 <label>鉴权方式<select id="dbAuth"></select></label>
 <label id="dbRefLabel">环境变量名（可选）<input id="dbRef" maxlength="64" spellcheck="false" value="${esc(c?.credentialRef||s?.ref||'MCP_API_KEY')}"></label>
 <label id="dbTokenLabel">MCP API Key / Token（仅内存保存，保存后自动连接）<input id="dbToken" type="password" maxlength="512" autocomplete="new-password" spellcheck="false" value="${esc(c?.token||'')}" placeholder="填入真实 API Key / Token 即可自动连接"></label>
 <label class="inlineCheck"><input id="dbAuto" type="checkbox" ${c?.activeForReview!==false?'checked':''}> 大模型审查时自动通过此 MCP 检索法规、标准与案例</label>
 <p id="authInfo"></p><p id="dbError" role="alert" style="color:#be123c"></p>
 <div class="bar"><div>${c||s?.custom?btn(s.custom?'删除服务':'清除配置',`removeMcp(${i})`,'outline'):''}</div>
 <div class="row">${btn('取消','modal.close()','outline')}<button class="primary" type="submit">保存配置</button></div></div></form>`)
 const auth=$('#dbAuth')
 function updateAuth(){
  const oauth=auth.value==='OAuth'
  $('#dbRefLabel').hidden=oauth
  $('#dbRef').disabled=oauth
  $('#authInfo').textContent=oauth?'仅记录授权方式。接入后须在供应商页面完成授权。':'直接在上方「MCP API Key / Token」填入真实密钥即可自动连接使用（仅存内存，导出文件自动剔除）。也可留空改用上方环境变量名。'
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
  const cfg={service:manual?'自定义入口':s.services[$('#dbService').selectedIndex][0],transport:'streamableHttp',endpoint:$('#dbUrl').value.trim(),auth:auth.value,credentialRef:auth.value==='OAuth'?null:$('#dbRef').value.trim(),token:auth.value==='OAuth'?'':$('#dbToken').value.trim(),activeForReview:$('#dbAuto').checked,disabledTools:c?.disabledTools||[]}
  const problem=invalidMcp(cfg)
  if(problem)return error(problem)
  const id=s?.id||'custom-'+Date.now()
  if(custom){
   const item={id,name,group,custom:true,info:'自定义远程 MCP 服务，接入前请核对地址及授权范围。',services:[]}
   if(s)suppliers[i]=item;else suppliers.push(item)
  }
  connections.set(id,cfg)
  saveMcpPrefs()
  if(hosted&&typeof keychainReady!=='undefined'&&keychainReady){
   if(cfg.token)secretApi('set','mcp:'+id,cfg.token)
   else secretApi('delete','mcp:'+id)
  }
  if(mcpGroup!=='全部')mcpGroup=group
  modal.close();draw()
  const idx=suppliers.findIndex(x=>x.id===id)
  if(hosted&&idx>=0)lintMcp(idx)
  else toast('配置已保存')
 }
}
function invalidMcp(c){
 if(!c)return '请先设置服务地址和鉴权方式'
 let url
 try{url=new URL(c.endpoint)}catch{return '请填写完整的 HTTPS 或本机 HTTP 服务地址'}
 const localHttp=url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)
 if(!(url.protocol==='https:'||localHttp)||url.username||url.password||/[#\s\\]/.test(c.endpoint))return '仅支持无账号和片段的 HTTPS 地址（或本机 localhost/127.0.0.1 HTTP）'
 if(c.auth!=='OAuth'&&!/^[A-Z][A-Z0-9_]{1,62}$/.test(c.credentialRef))return '请使用大写字母、数字和下划线组成的环境变量名'
 return ''
}
function toggleMcpTool(id,name,enabled){
 const c=connections.get(id)
 if(!c)return
 const set=new Set(Array.isArray(c.disabledTools)?c.disabledTools:[])
 if(enabled)set.delete(name);else set.add(name)
 c.disabledTools=[...set]
 saveMcpPrefs()
 draw()
}
function removeMcp(i){
 const s=suppliers[i]
 if(!confirm('确定移除「'+s.name+'」的本页配置？'))return
 connections.delete(s.id)
 saveMcpPrefs()
 if(typeof secretApi==='function')secretApi('delete','mcp:'+s.id)
 if(s.custom)suppliers.splice(i,1)
 modal.close();draw()
}
async function lintMcp(i){
 const s=suppliers[i],c=connections.get(s.id),problem=invalidMcp(c)
 const status=$('#state-'+i)
 if(problem){if(status){status.className='pill r1';status.textContent='待配置'}return toast(problem)}
 if(!hosted){if(status){status.className='pill r3';status.textContent='格式通过 · 离线'}return toast('格式有效；离线模式无法发起连接')}
 if(status){status.className='pill r2';status.textContent='正在连接…'}
 try{
  const res=await fetch('/api/mcp-test',{method:'POST',headers:{...teamHeaders(),'Content-Type':'application/json','X-Mingjian':'1'},body:JSON.stringify({server:{id:s.id,name:s.name,group:s.group,endpoint:c.endpoint,credentialRef:c.credentialRef,token:c.token||''}})})
  const data=await res.json()
  c.connected=data.ok===true
  c.toolCount=data.tools||0
  c.toolNames=Array.isArray(data.toolNames)?data.toolNames:[]
  c.connectError=data.ok?'':(data.error||'连接失败')
  if(view==='mcp')draw()
  else if(status){
   status.className='pill '+(data.ok?'r3':'r0')
   status.textContent=data.ok?'已连接 · '+c.toolCount+' 个工具':'连接失败'
  }
  toast(data.ok?'已连接 '+s.name+'（'+c.toolCount+' 个工具，'+data.ms+'ms）':(s.name+' 连接失败：'+c.connectError))
 }catch(e){
  c.connected=false;c.connectError=e.message
  if(status){status.className='pill r0';status.textContent='连接失败'}
  toast('无法访问主机 MCP 测试接口')
 }
}
function exportMcp(){
 if(!connections.size)return toast('请先配置至少一个数据源')
 const providers=suppliers.filter(s=>connections.has(s.id)).map(s=>{
  const {token,activeForReview,connected,toolCount,toolNames,disabledTools,connectError,...safe}=connections.get(s.id)
  return {id:s.id,name:s.name,category:s.group,enabled:false,...safe}
 })
 const config={schema:'mingjian.mcp-draft.v1',providers}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)],{type:'application/json'}))
 a.download='明鉴-MCP配置草稿.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
async function importMcp(file){
 if(!file)return
 if(file.size>2*1024*1024)return toast('配置文件过大（限 2 MB）')
 let data
 try{data=JSON.parse(await file.text())}catch{return toast('无法解析 JSON 文件')}
 if(data?.schema!=='mingjian.mcp-draft.v1'||!Array.isArray(data.providers))return toast('不是有效的 mingjian.mcp-draft.v1 配置草稿')
 let ok=0,skip=0
 for(const p of data.providers){
  if(!p||typeof p.name!=='string'||!p.name.trim()){skip++;continue}
  const auth=['OAuth','Bearer Token','API Key'].includes(p.auth)?p.auth:'Bearer Token'
  const cfg={service:String(p.service||'自定义入口').slice(0,40),transport:'streamableHttp',endpoint:String(p.endpoint||'').trim(),auth,credentialRef:auth==='OAuth'?null:String(p.credentialRef||'').trim()}
  if(invalidMcp(cfg)){skip++;continue}
  let target=suppliers.find(s=>s.id===p.id||s.name===p.name)
  if(!target){
   const group=p.category==='商业调查'?'商业调查':'法律数据库'
   const id=typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(p.id)?p.id:'custom-'+Date.now()+'-'+ok
   target={id,name:p.name.trim().slice(0,36),group,custom:true,info:'导入的自定义远程 MCP 服务，接入前请核对地址及授权范围。',services:[]}
   suppliers.push(target)
  }
  connections.set(target.id,cfg)
  ok++
 }
 draw()
 toast(ok?'已导入 '+ok+' 项配置草稿'+(skip?'（跳过 '+skip+' 项无效记录）':''):'未找到有效配置项')
}
