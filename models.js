// API Key 仅存内存或（用户勾选时）存入 macOS 系统钥匙串，禁止写入 localStorage、run、报告或导出文件。
const MODEL_PREFS_KEY='mingjian-model-prefs'
const hosted=location.protocol==='https:'||location.protocol==='http:'&&location.hostname==='127.0.0.1'
let keychainReady=false
async function secretApi(op,account,value){
 if(!hosted)return null
 try{
  const res=await fetch('/api/secrets',{method:'POST',headers:{...teamHeaders(),'Content-Type':'application/json','X-Mingjian':'1'},body:JSON.stringify({op,account,value})})
  if(!res.ok)return null
  return await res.json()
 }catch{return null}
}
const savedPrefs=(()=>{try{return JSON.parse(localStorage.getItem(MODEL_PREFS_KEY)||'{}')||{}}catch{return {}}})()
const sessions=providers.map(p=>{
 const pref=savedPrefs.sessions?.[p.id]||{}
 return {model:typeof pref.model==='string'&&pref.model?pref.model:p.models[0],key:'',workspace:typeof pref.workspace==='string'?pref.workspace:'',baseUrl:typeof pref.baseUrl==='string'?pref.baseUrl:'',ok:false,busy:false,msg:'',fromKeychain:false}
})
function saveModelPrefs(){
 try{
  const out={}
  providers.forEach((p,i)=>{out[p.id]={model:sessions[i].model,workspace:sessions[i].workspace,baseUrl:sessions[i].baseUrl}})
  localStorage.setItem(MODEL_PREFS_KEY,JSON.stringify({sessions:out}))
 }catch{}
}
let selectedProvider=-1
async function hydrateKeychain(){
 const st=await secretApi('status')
 if(!st?.available)return
 keychainReady=true
 for(const [i,p] of providers.entries()){
  if(sessions[i].key)continue
  const res=await secretApi('get','llm:'+p.id)
  if(res?.value){sessions[i].key=res.value;sessions[i].fromKeychain=true;sessions[i].msg='已从钥匙串载入'}
 }
 if(typeof hydrateMcpKeychain==='function')await hydrateMcpKeychain()
 if(view==='models'||view==='mcp')draw()
}
if(hosted)setTimeout(hydrateKeychain,80)
const modelLabel=i=>i<0?'本地规则':providers[i].name+' · '+sessions[i].model
function useModel(i){
 if(i>=0&&(!sessions[i].ok||!hosted))return toast('请先测试当前模型')
 selectedProvider=i;draw();toast(i===-1?'已切回本地规则':'已选用 '+modelLabel(i))
}
function modelPage(){
 return `<div class="bar"><div class="row"><b>明鉴 Adverica</b>${I('chevron-right')} 模型管理</div><div class="row">${btn('仅用本地规则','useModel(-1)',selectedProvider<0?'hint':'outline')}${btn('返回文案审查 '+I('arrow-right'),"go('input')",'primary')}</div></div><hr>
 <div class="bar"><div><h1>大模型供应商</h1><small>选择模型并测试连接，通过后可用于语义审查和改写。</small></div><span class="hint clip">当前 · ${esc(modelLabel(selectedProvider))}</span></div>
 ${hosted?'':'<div class="hint">当前为离线文件。请双击同目录「启动明鉴.command」，在自动打开的工作台中配置模型。</div>'}
 <div class="providers models">${providers.map((p,i)=>{
  const s=sessions[i],active=i===selectedProvider
  const choices=p.models.includes(s.model)?p.models:[s.model,...p.models]
  return `<article id="model-${i}" class="provider panel stack ${active?'chosen':''}">
  <div class="bar"><div class="row"><h2>${p.name}</h2><span class="dbTag">${active?'审查模型':p.custom?'OpenAI 兼容':'模型官方'}</span></div>
  <div class="row">${p.site?`<a href="${p.site}" target="_blank" rel="noopener noreferrer">去官网 ${I('arrow-up-right')}</a>`:''}${icon('sliders-horizontal',`modelSettings(${i})`,p.name+' 设置')}</div></div>
  <div class="row"><select class="grow" aria-label="${p.name} 模型" onchange="changeModel(${i},this.value)">${choices.map(x=>`<option ${s.model===x?'selected':''}>${esc(x)}</option>`).join('')}</select><span class="muted">Chat Completions</span></div>
  ${p.custom?`<small class="clip" style="margin:-4px 0 0">${esc(s.baseUrl||'点击右上角设置按钮填写 Base URL（支持 Ollama / vLLM / 代理）')}</small>`:''}
  <div class="row access"><label class="secret grow">${I('key-round')}<input type="password" aria-label="${p.name} API Key" placeholder="输入 API Key" autocomplete="new-password" maxlength="1024" spellcheck="false" ${hosted?'':'disabled'} oninput="keyEdit(${i},this.value)"></label>
  ${btn(I('rotate-cw')+' 测试连接',`testConnection(${i})`,'outline probe')}</div>
  <div class="bar"><span class="modelStatus" role="status"></span>${btn(active?'使用中':'设为审查模型',`useModel(${i})`,'activate')}</div></article>`
 }).join('')}</div>
 <div class="row mcpInfo">${I('lock-keyhole')}<p>密钥仅在本页暂存，刷新后清空。图片审查可选 qwen3-vl-plus 或 glm-5.3-flash。连接测试只验证文本响应。测试会向所选供应商发出简短请求，可能计费。提交审查前另行确认，未选择模型时只执行本地规则。</p></div>`
}
function syncCard(i){
 const s=sessions[i],p=providers[i],el=$('#model-'+i)
 if(!el)return
 const status=el.querySelector('.modelStatus')
 status.textContent=s.busy?'正在测试…':s.msg||(p.custom&&!s.baseUrl?'待配置地址':s.key?'待测试':'未配置')
 status.className='modelStatus '+(s.ok?'r3':s.msg?'r0':'r4')
 el.querySelector('.probe').disabled=!hosted||s.busy||!s.key||(p.custom&&!s.baseUrl)
 el.querySelector('.activate').disabled=!s.ok||selectedProvider===i
}
function mountModels(){
 sessions.forEach((s,i)=>{$('#model-'+i+' input').value=s.key;syncCard(i)})
}
function resetSession(i,fields){
 if(i===selectedProvider)selectedProvider=-1
 sessions[i]={...sessions[i],...fields,ok:false,busy:false,msg:''}
}
function keyEdit(i,value){
 const active=i===selectedProvider
 resetSession(i,{key:value.trim()})
 if(active){
  draw();const input=$('#model-'+i+' input');input.focus();toast('密钥已修改，请重新测试并选择')
 }else syncCard(i)
}
function changeModel(i,model){resetSession(i,{model});saveModelPrefs();draw()}
function modelSettings(i){
 const p=providers[i],s=sessions[i]
 dialog(p.name+' · 接口设置',`<div class="stack">${p.custom?'<label>Base URL<input id="customBaseUrl" type="url" maxlength="300" value="'+esc(s.baseUrl)+'" placeholder="https://api.example.com/v1 或 http://127.0.0.1:11434/v1"></label><small>支持 OpenAI 兼容接口（如 Ollama、vLLM、LM Studio、企业网关、代理中转）。仅填写基础路径即可，会自动拼接 /chat/completions。</small>':`<small>供应商固定地址</small><p style="overflow-wrap:anywhere">${p.url}</p>`}
 <label>模型 ID<input id="customModel" maxlength="100" value="${esc(s.model)}"></label>
 ${p.id==='qwen'?'<label>北京业务空间 ID（选填）<input id="workspace" maxlength="62" value="'+esc(s.workspace)+'" placeholder="留空使用 DashScope 北京公共地址"></label><small>填写后使用该空间的 cn-beijing.maas.aliyuncs.com 域名。</small>':''}
 <p>非敏感设置（模型 ID、Base URL、业务空间 ID）会自动记住；${keychainReady?'测试通过的 API Key 会安全保存至 macOS 系统钥匙串（加密存储），重启应用无需重填。':'API Key 仅保留在当前页面内存中。'}</p>
 <div class="bar">${btn('清除密钥',`resetSession(${i},{key:'',fromKeychain:false});secretApi('delete','llm:${p.id}');modal.close();draw()`,'outline')}${btn('保存设置',`saveModel(${i})`,'primary')}</div><p id="settingError" role="alert"></p></div>`)
}
function saveModel(i){
 const p=providers[i],model=$('#customModel').value.trim(),workspace=$('#workspace')?.value.trim()||'',baseUrl=$('#customBaseUrl')?.value.trim()||''
 if(!/^[a-zA-Z0-9._:/-]{1,100}$/.test(model)||workspace&&!/^[a-z0-9][a-z0-9-]{0,61}$/.test(workspace))return $('#settingError').textContent='请检查模型 ID 或业务空间 ID'
 if(p.custom){
  let u
  try{u=new URL(baseUrl)}catch{}
  const localHttp=u?.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)
  if(!u||!(u.protocol==='https:'||localHttp)||u.username||u.password||u.search||u.hash)return $('#settingError').textContent='请填写有效的 HTTPS Base URL（或本机 localhost/127.0.0.1 HTTP 地址）'
 }
 if(model!==sessions[i].model||workspace!==sessions[i].workspace||baseUrl!==sessions[i].baseUrl)resetSession(i,{model,workspace,baseUrl})
 saveModelPrefs()
 modal.close();draw()
}
async function modelRequest(i,task,signal){
 const {model,key,workspace,baseUrl}=sessions[i]
 const mcpServers=task&&typeof activeMcpServers==='function'?activeMcpServers():[]
 let response
 try{
  response=await fetch(task?'/api/review':'/api/test',{method:'POST',headers:{...teamHeaders(),'Content-Type':'application/json','X-Mingjian':'1'},body:JSON.stringify({provider:providers[i].id,key,workspace,baseUrl,model,task,mcpServers}),signal})
 }catch{throw Error(signal?.aborted?'已取消模型请求':'无法访问工作台主机服务，请重新启动明鉴')}
 const data=await response.json()
 if(!response.ok)throw Error(data.error||'请求失败')
 return data
}
async function testConnection(i){
 const s=sessions[i]
 if(!hosted||s.busy||!s.key)return
 s.busy=true;s.msg='';syncCard(i)
 const start=Date.now()
 try{
  const data=await modelRequest(i)
  s.ok=data.ok===true
  s.msg=s.ok?'连接通过 · '+((Date.now()-start)/1000).toFixed(1)+' 秒':'响应无法识别'
  if(s.ok){
   selectedProvider=i
   if(keychainReady)secretApi('set','llm:'+providers[i].id,s.key)
   toast('已自动设为默认审查模型 · '+modelLabel(i)+(keychainReady?'（密钥已存钥匙串）':''))
  }
 }catch(e){s.ok=false;s.msg=e.message}
 finally{s.busy=false;syncCard(i);if(s.ok)draw()}
}
function modeButton(){
 return btn(I('bot')+'<span class="clip">'+esc(selectedProvider<0?'配置大模型':modelLabel(selectedProvider))+'</span>',"go('models')",'outline modeButton')
}
function mergeSemantic(result,segments,findings){
 const category=result.input.profile[0]
 const positions=new Map(result.items.map(it=>[it.start,it]))
 for(const f of findings){
  const {start,q}=segments[f.index]
  const existing=positions.get(start)
  const extra=f.rules.map(id=>ruleMap[id].topic)
  // 模型补充的主题不用于自动证明事实，也不能抹除本地命中。
  const item=existing||{category,unit:'claim',product:result.input.title,start,q,topics:[],facts:factsFor(result.input.profile,normalize(q),extra,normalize(result.input.text)),note:'',decision:'',replacement:null}
  item.topics=[...new Set([...item.topics,...extra])]
  item.ai=f
  refreshItem(item)
  if(!item.hits.length){item.hits=item.checks.filter(r=>f.rules.includes(r.id));item.status='REVIEW'}
  if(!existing)result.items.push(item)
 }
 result.items.sort((a,b)=>a.start-b.start)
}
let aiController=null,aiTick=null
function stopAiTick(){if(aiTick){clearInterval(aiTick);aiTick=null}}
function cancelAiReview(){stopAiTick();if(aiController){aiController.abort();aiController=null}}
function aiElapsedText(sec){
 const s=Math.max(0,Math.floor(sec))
 return s>=15?`已耗时 ${s}s · 上游响应较慢，可继续浏览或点取消`:`已耗时 ${s}s`
}
async function intelligentReview(result,i){
 cancelAiReview()
 const segments=splitCopy(result.input.text)
 const byStart=new Map(result.items.map(it=>[it.start,it.hits.map(r=>r.id)]))
 const brand=(typeof project!=='undefined'&&project?.brand)||''
 const experience=typeof relevantExperience==='function'?relevantExperience(result.input.profile,brand):[]
 const task={ruleVersion:result.ruleVersion,profile:result.input.profile,product:result.input.title,text:result.input.text,experience,segments:segments.map(({q,start},index)=>({index,q,candidates:byStart.get(start)||[]}))}
 const controller=new AbortController()
 aiController=controller
 const label=modelLabel(i)
 const mcpCount=typeof activeMcpServers==='function'?activeMcpServers().length:0
 const started=Date.now()
 result.ai={label,pending:true,mcpCount,started,expCount:experience.length}
 if(typeof logAudit==='function')logAudit('发起 AI 语义审查',`${label}（MCP ${mcpCount} 项，注入经验 ${experience.length} 条）`,result)
 const target=run
 if(target)draw()
 aiTick=setInterval(()=>{
  if(run!==target||!run.ai?.pending){stopAiTick();return}
  const el=$('#aiElapsed')
  if(el)el.textContent=aiElapsedText((Date.now()-started)/1000)
 },1000)
 try{
  const {findings,summary,suggestions,cases,mcpRefs,mcpErrors,mcpQueried,audit}=await modelRequest(i,task,controller.signal)
  if(controller.signal.aborted||run!==target)return result
  stopAiTick()
  const elapsed=((Date.now()-started)/1000).toFixed(1)
  mergeSemantic(result,segments,findings)
  result.ai={label,count:findings.length,elapsed,summary:summary||'',suggestions:suggestions||[],cases:cases||[],mcpRefs:mcpRefs||[],mcpErrors:mcpErrors||[],mcpQueried:mcpQueried||0,expCount:experience.length}
  if(typeof recordServerAudit==='function')recordServerAudit(result,audit)
  if(run===target){draw();toast('AI 语义审查与总结已更新（'+elapsed+'s）')}
  return result
 }catch(e){
  if(run!==target)return result
  stopAiTick()
  const msg=controller.signal.aborted?'已取消语义审查，保留本地初筛结果':e.message
  if(typeof logAudit==='function')logAudit(controller.signal.aborted?'取消 AI 审查':'AI 审查失败',msg,result)
  result.ai={label,error:msg}
  draw()
  return result
 }finally{stopAiTick();if(aiController===controller)aiController=null}
}
function showMcpDetails(){
 const refs=run?.ai?.mcpRefs||[],errs=run?.ai?.mcpErrors||[]
 const body=refs.length
  ?refs.map(r=>`<details open><summary><b>${esc(r.server)}</b> · ${esc(r.label)} <span class="muted">(${esc(r.tool)})</span></summary><p><b>检索词：</b>${esc(r.query)}</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.excerpt)}</p></details>`).join('')
  :'<p>本次 MCP 未返回有效数据（可能返回了空结果 <code>data: []</code> 或无匹配条文）。</p>'
 const errHtml=errs.length?`<hr><h3 style="margin-top:10px">连接/调用失败项</h3>${errs.map(e=>'<p class="late">'+esc(e)+'</p>').join('')}`:''
 dialog('MCP 实时检索明细',body+errHtml)
}
function modelNotice(){
 if(!run.ai)return ''
 if(run.ai.pending){
  const sec=(Date.now()-(run.ai.started||Date.now()))/1000
  const stage=run.ai.stageText||(run.ai.mcpCount?'检索 MCP 资料并生成法律总结':'后台语义分析并生成法律总结')
  return `<div class="aiNotice live bar" role="status"><span class="aiSpin" aria-hidden="true"></span><span class="grow"><b>${esc(run.ai.label)}</b>　<span id="aiStage">${esc(stage)}</span>　<span class="muted" id="aiElapsed">${aiElapsedText(sec)}</span></span>${btn('取消','cancelAiReview()','outline')}<i class="aiBar" aria-hidden="true"></i></div>`
 }
 if(run.ai.partial)return '<div class="aiNotice warn">'+esc(run.ai.label)+' · 未完成全图核验，已保留本地结果。'+esc(run.ai.partial)+'</div>'
 const mcpBadge=run.ai.mcpQueried?`　·　MCP 检索 ${run.ai.mcpRefs?.length||0} 条实时资料${run.ai.mcpErrors?.length?'（'+run.ai.mcpErrors.length+' 项失败）':''}`:'　·　未连接在线 MCP（仅引用本地规则库）'
 const detailBtn=run.ai.mcpQueried?' '+btn('查看检索明细','showMcpDetails()','accent'):''
 const expBadge=run.ai.expCount?`　·　已注入 ${run.ai.expCount} 条过审经验`:''
 const auditBtn=typeof showAuditTrail==='function'?' '+btn('审计轨迹','showAuditTrail()','outline'):''
 const timeBadge=run.ai.elapsed?`　·　耗时 ${run.ai.elapsed}s`:''
 return `<div class="aiNotice bar ${run.ai.error?'warn':'done'}">${I('bot')}<span class="grow"> ${esc(run.ai.label)}　${run.ai.error?'仅本地结果 · '+esc(run.ai.error):'语义审查完成 · '+run.ai.count+' 个模型提示'+timeBadge+mcpBadge+expBadge}</span>${detailBtn}${auditBtn}</div>`
}
