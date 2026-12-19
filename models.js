// 凭证只在当前页面内存中，禁止将其合并进 run、报告或 MCP 配置。
const hosted=location.protocol==='https:'||location.protocol==='http:'&&location.hostname==='127.0.0.1'
const sessions=providers.map(p=>({model:p.models[0],key:'',workspace:'',ok:false,busy:false,msg:''}))
let selectedProvider=-1
const modelLabel=i=>i<0?'本地规则':providers[i].name+' · '+sessions[i].model
function useModel(i){
 if(i>=0&&(!sessions[i].ok||!hosted))return toast('请先测试当前模型')
 selectedProvider=i;draw();toast(i===-1?'已切回本地规则':'已选用 '+modelLabel(i))
}
function modelPage(){
 return `<div class="bar"><div class="row"><b>明鉴</b>${I('chevron-right')} 模型管理</div><div class="row">${btn('仅用本地规则','useModel(-1)',selectedProvider<0?'hint':'outline')}${btn('返回文案审查 '+I('arrow-right'),"go('input')",'primary')}</div></div><hr>
 <div class="bar"><div><h1>大模型供应商</h1><small>选择模型并测试连接，通过后可用于语义审查和改写。</small></div><span class="hint clip">当前 · ${esc(modelLabel(selectedProvider))}</span></div>
 ${hosted?'':'<div class="hint">当前为离线文件。请双击同目录「启动明鉴.command」，在自动打开的工作台中配置模型。</div>'}
 <div class="providers models">${providers.map((p,i)=>{
  const s=sessions[i],active=i===selectedProvider
  const choices=p.models.includes(s.model)?p.models:[s.model,...p.models]
  return `<article id="model-${i}" class="provider panel stack ${active?'chosen':''}">
  <div class="bar"><div class="row"><h2>${p.name}</h2><span class="dbTag">${active?'审查模型':'模型官方'}</span></div>
  <div class="row"><a href="${p.site}" target="_blank" rel="noopener noreferrer">去官网 ${I('arrow-up-right')}</a>${icon('sliders-horizontal',`modelSettings(${i})`,p.name+' 设置')}</div></div>
  <div class="row"><select class="grow" aria-label="${p.name} 模型" onchange="changeModel(${i},this.value)">${choices.map(x=>`<option ${s.model===x?'selected':''}>${esc(x)}</option>`).join('')}</select><span class="muted">Chat Completions</span></div>
  <div class="row access"><label class="secret grow">${I('key-round')}<input type="password" aria-label="${p.name} API Key" placeholder="输入 API Key" autocomplete="new-password" maxlength="1024" spellcheck="false" ${hosted?'':'disabled'} oninput="keyEdit(${i},this.value)"></label>
  ${btn(I('rotate-cw')+' 测试连接',`testConnection(${i})`,'outline probe')}</div>
  <div class="bar"><span class="modelStatus" role="status"></span>${btn(active?'使用中':'设为审查模型',`useModel(${i})`,'activate')}</div></article>`
 }).join('')}</div>
 <div class="row mcpInfo">${I('lock-keyhole')}<p>密钥仅在本页暂存，刷新后清空。图片审查可选 qwen3-vl-plus 或 glm-5.3-flash。连接测试只验证文本响应。测试会向所选供应商发出简短请求，可能计费。提交审查前另行确认，未选择模型时只执行本地规则。</p></div>`
}
function syncCard(i){
 const s=sessions[i],el=$('#model-'+i)
 if(!el)return
 const status=el.querySelector('.modelStatus')
 status.textContent=s.busy?'正在测试…':s.msg||(s.key?'待测试':'未配置')
 status.className='modelStatus '+(s.ok?'r3':s.msg?'r0':'r4')
 el.querySelector('.probe').disabled=!hosted||s.busy||!s.key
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
function changeModel(i,model){resetSession(i,{model});draw()}
function modelSettings(i){
 const p=providers[i],s=sessions[i]
 dialog(p.name+' · 接口设置',`<div class="stack"><small>供应商固定地址</small><p style="overflow-wrap:anywhere">${p.url}</p>
 <label>模型 ID<input id="customModel" maxlength="100" value="${esc(s.model)}"></label>
 ${p.id==='qwen'?'<label>北京业务空间 ID（选填）<input id="workspace" maxlength="62" value="'+esc(s.workspace)+'" placeholder="留空使用 DashScope 北京公共地址"></label><small>填写后使用该空间的 cn-beijing.maas.aliyuncs.com 域名。</small>':''}
 <p>预设项仅供选择，实际可用模型取决于对应账户。请使用官方通用 API 凭证。</p>
 <div class="bar">${btn('清除密钥',`resetSession(${i},{key:''});modal.close();draw()`,'outline')}${btn('保存设置',`saveModel(${i})`,'primary')}</div><p id="settingError" role="alert"></p></div>`)
}
function saveModel(i){
 const model=$('#customModel').value.trim(),workspace=$('#workspace')?.value.trim()||''
 if(!/^[a-zA-Z0-9._:/-]{1,100}$/.test(model)||workspace&&!/^[a-z0-9][a-z0-9-]{0,61}$/.test(workspace))return $('#settingError').textContent='请检查模型 ID 或业务空间 ID'
 if(model!==sessions[i].model||workspace!==sessions[i].workspace)resetSession(i,{model,workspace})
 modal.close();draw()
}
async function modelRequest(i,task,signal){
 const {model,key,workspace}=sessions[i]
 let response
 try{
  response=await fetch(task?'/api/review':'/api/test',{method:'POST',headers:{...teamHeaders(),'Content-Type':'application/json','X-Mingjian':'1'},body:JSON.stringify({provider:providers[i].id,key,workspace,model,task}),signal})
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
 }catch(e){s.ok=false;s.msg=e.message}
 finally{s.busy=false;syncCard(i)}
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
  const item=existing||{category,unit:'claim',product:result.input.title,start,q,topics:[],facts:factsFor(result.input.profile,normalize(q),[],normalize(result.input.text)),note:'',decision:'',replacement:null}
  item.topics=[...new Set([...item.topics,...extra])]
  item.ai=f
  refreshItem(item)
  if(!item.hits.length){item.hits=item.checks.filter(r=>f.rules.includes(r.id));item.status='REVIEW'}
  if(!existing)result.items.push(item)
 }
 result.items.sort((a,b)=>a.start-b.start)
}
async function intelligentReview(result,i){
 const segments=splitCopy(result.input.text)
 const byStart=new Map(result.items.map(it=>[it.start,it.hits.map(r=>r.id)]))
 const task={ruleVersion:result.ruleVersion,profile:result.input.profile,text:result.input.text,segments:segments.map(({q,start},index)=>({index,q,candidates:byStart.get(start)||[]}))}
 const controller=new AbortController()
 dialog('正在进行语义审查','<p>'+esc(modelLabel(i))+' 正在核对 '+segments.length+' 个片段。取消后保留本地初筛结果。</p><br>'+btn('取消模型请求','modal.close()','outline'))
 const cancel=()=>controller.abort()
 modal.addEventListener('close',cancel,{once:true})
 const label=modelLabel(i)
 try{
  const {findings}=await modelRequest(i,task,controller.signal)
  if(controller.signal.aborted)throw Error('已取消模型请求')
  const combined=structuredClone(result)
  mergeSemantic(combined,segments,findings)
  combined.ai={label,count:findings.length}
  return combined
 }catch(e){
  result.ai={label,error:e.message}
  return result
 }finally{modal.removeEventListener('close',cancel);modal.close()}
}
function modelNotice(){
 if(!run.ai)return ''
 if(run.ai.partial)return '<div class="aiNotice warn">'+esc(run.ai.label)+' · 未完成全图核验，已保留本地结果。'+esc(run.ai.partial)+'</div>'
 return `<div class="aiNotice ${run.ai.error?'warn':''}">${I('bot')} ${esc(run.ai.label)}　${run.ai.error?'仅本地结果 · '+esc(run.ai.error):'语义审查完成 · '+run.ai.count+' 个模型提示，其他片段沿用本地判断'}</div>`
}
