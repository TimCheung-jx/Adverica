// 只有显式保存的工作副本进入档案，模型会话和 API Key 留在页面内。
let project={},historyRows=[],family='',projectReturn='input',rechecking=false,carryProof=false
const familyKey=m=>JSON.stringify([m.brand,m.product,m.sku])
const projectName=m=>[m.brand,m.product,m.sku].join(' / ')
const savedTime=m=>new Date(m.created).toLocaleString('zh-CN',{hour12:false})
const versionLabel=m=>'V'+pad(m.version)+' · '+m.title+' · '+savedTime(m)
const rawFilename=(file,id)=>id+'.'+(file.name.match(/\.(pdf|png|jpe?g|txt)$/i)?.[1]||'bin')
function resetProject(){project={};rechecking=carryProof=false}
function finishReview(next){
 const previous=run
 run=next
 if(carryProof&&previous?.proofs?.docs.length)copyProofs(previous.proofs.docs)
 rechecking=carryProof=false
}
function projectBar(){
 return '<div class="bar wrap projectBar"><div class="row">'+btn(I('folder-open')+' 项目档案','openProjects()','outline')+taskButton()+syncButton()+'<span class="clip">'+esc(project.brand?projectName(project):'尚未建档')+'</span><small>'+(project.version?'基于 V'+pad(project.version):'')+'</small></div><div class="row">'+
 (view==='input'&&rechecking&&run?.proofs?.docs.length?'<label><input type="checkbox" onchange="carryProof=this.checked" '+(carryProof?'checked':'')+'> 复用上版证据并重新匹配</label>':'')+
 (mayEdit()?(view!=='input'?btn('修改后重审','editVersion()','outline'):'')+btn(view==='input'?'保存草稿':'保存版本','saveDialog()','outline'):'<small>仅市场可保存版本</small>')+'</div></div>'
}
function editVersion(){
 draft={...run.input}
 materialType=run.media?.type||'text';materialFile=run.media?.file||null
 if(run.media)draft.text=''
 rechecking=true;carryProof=false;go('input')
}
function saveDialog(){
 const input=view==='input'?draft:run.input
 if(view==='input'&&(materialType==='text'?!input.text.trim():!materialFile))return toast('请先填写文案或选择物料')
 const fields=[['brand','品牌',project.brand],['product','产品全称',project.product||run?.proofs?.product||input.title],['sku','SKU',project.sku],['note','版本说明（选填）','']]
 dialog(view==='input'?'保存输入草稿':'保存审查版本','<form class="stack" onsubmit="event.preventDefault();saveVersion(this)">'+fields.map(([k,label,value])=>'<label>'+label+'<input name="'+k+'" maxlength="100" '+(k==='note'?'':'required')+' value="'+esc(value)+'"></label>').join('')+'<small>相同品牌、产品和 SKU 归入同一档案。'+(view==='input'?'仅保存输入，不含审查结果。':'包含原稿、证据原件、核验结果和 Word 报告。')+'主机明文保存，每次新增独立版本。</small><p role="status"></p><button class="primary">确认保存</button></form>')
}
async function archiveRequest(path='',body,meta){
 const headers={...teamHeaders(),'X-Mingjian':'1','Content-Type':'application/octet-stream'}
 if(meta)headers['X-Project']=encodeURIComponent(JSON.stringify(meta))
 const response=await fetch('/api/archive'+path,{method:'POST',headers,body})
 if(!response.ok)throw Error((await response.json()).error)
 return response
}
async function loadIndex(){
 setHistory(await (await archiveRequest()).json())
 await refreshTeam()
}
function setHistory(rows){
 historyRows=rows
 const counts=new Map()
 for(const m of [...historyRows].reverse()){
  const key=familyKey(m)
  m.version=(counts.get(key)||0)+1;counts.set(key,m.version)
 }
}
async function saveVersion(form){
 const meta=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
 const notice=form.querySelector('p'),button=form.querySelector('button')
 if(!meta.brand||!meta.product||!meta.sku){notice.textContent='请填写品牌、产品和 SKU';return}
 const result=view==='input'?null:run,input=result?.input||draft
 const type=result?result.media?.type||'text':materialType
 const file=result?result.media?.file:type==='text'?null:materialFile
 const docs=result?.proofs?.docs||[]
 Object.assign(meta,{title:input.title.trim()||file?.name||meta.product,type,reviewed:!!result,risks:result?.items.filter(x=>x.status==='BLOCK').length||0,docs:docs.length,parent:project.id||null,playbook:result?.ruleVersion||(result?initialRules.version:book.version)})
 button.disabled=true;notice.textContent='正在整理原件与报告…'
 const prevent=e=>e.preventDefault()
 modal.addEventListener('cancel',prevent);modal.querySelector('.dialogHead button').disabled=true
 try{
  const files={}
  if(result)files['report.docx']=[wordBytes(await annotatedPages(),meta),{level:0}]
  if(file)files[rawFilename(file,'source')]=[new Uint8Array(await file.arrayBuffer()),{level:0}]
  for(const d of docs)files[rawFilename(d.file,'E'+d.id)]=[new Uint8Array(await d.file.arrayBuffer()),{level:0}]
  const snapshot={meta,input,result,filename:file?.name,proofResults:result?proofList().flatMap(a=>a.rows.map(r=>a.it.q+' · '+verdicts[r.status]+' · '+r.reason)):[]}
  files['review.json']=fflate.strToU8(JSON.stringify(snapshot,(key,v)=>key==='file'?undefined:v))
  const bytes=fflate.zipSync(files,{level:1})
  if(bytes.length>256*1024*1024)throw Error('版本超过 256 MB，请拆分材料')
  const entry=await (await archiveRequest('/save',bytes,meta)).json()
  if(result)result.dirty=false
  project=entry
  try{await loadIndex();project=historyRows.find(m=>m.id===entry.id)||entry}
  catch{modal.close();draw();toast('已保存，重新打开档案可刷新列表');return}
  modal.close();draw();toast('已保存至本地档案 · V'+pad(project.version))
 }catch(e){notice.textContent=e.message||'保存失败';button.disabled=false;modal.querySelector('.dialogHead button').disabled=false}
 finally{modal.removeEventListener('cancel',prevent)}
}
async function readVersion(m){
 const bytes=new Uint8Array(await (await archiveRequest('/'+m.id)).arrayBuffer())
 const files=fflate.unzipSync(bytes)
 const snapshot=JSON.parse(fflate.strFromU8(files['review.json']))
 function original(name,key){
  const data=files[rawFilename({name},key)]
  if(!data)throw Error('未找到归档原件')
  return new File([data],name)
 }
 if(snapshot.filename)snapshot.file=original(snapshot.filename,'source')
 if(snapshot.result?.media)snapshot.result.media.file=snapshot.file
 for(const d of snapshot.result?.proofs?.docs||[])d.file=original(d.name,'E'+d.id)
 return {...snapshot,bytes,word:files['report.docx']}
}
async function openProjects(){
 try{
  await loadIndex()
  if(view!=='projects')projectReturn=view
  family=project.brand&&historyRows.some(m=>familyKey(m)===familyKey(project))?familyKey(project):historyRows.length?familyKey(historyRows[0]):''
  go('projects')
 }catch(e){toast(e.message)}
}
function projectPage(){
 const groups=[...new Set(historyRows.map(familyKey))]
 return `<div class="bar wrap"><div><h1>项目档案</h1><small>主机保存 · ${groups.length} 个 SKU · ${historyRows.length} 个版本</small></div><div class="row">${btn('返回工作台','go(projectReturn)','outline')}${statsButton()}${taskButton()}${syncButton()}${mayEdit()?btn('新建项目','newProject()','primary'):''}</div></div>
 <div class="compare archives"><article class="panel stack"><h2>品牌与产品</h2><input placeholder="搜索品牌、产品、SKU" aria-label="搜索档案" oninput="filterProjects(this.value)">
 <div class="stack" id="families">${groups.map(key=>{
  const i=historyRows.findIndex(m=>familyKey(m)===key),m=historyRows[i]
  return btn('<div class="bar"><small>'+esc(m.brand)+'</small><small>'+m.version+' 版</small></div><h3>'+esc(m.product)+'</h3><small>SKU　'+esc(m.sku)+'</small>','selectFamily('+i+')','family '+(key===family?'chosen':''))
 }).join('')||'<small>保存草稿或审查版本后可在这里查找。</small>'}</div></article>
 <article class="stack panel" id="timeline">${timeline()}</article></div>`
}
function filterProjects(value){
 const term=value.trim().toLowerCase()
 for(const el of document.querySelectorAll('#families button'))el.hidden=!el.textContent.toLowerCase().includes(term)
 const first=$('#families button:not([hidden])')
 if(first)first.click()
 else $('#timeline').textContent='没有匹配的项目'
}
function selectFamily(i){
 family=familyKey(historyRows[i])
 for(const el of document.querySelectorAll('#families button'))el.classList.toggle('chosen',el.getAttribute('onclick')==='selectFamily('+i+')')
 $('#timeline').innerHTML=timeline()
}
function timeline(){
 const rows=historyRows.filter(m=>familyKey(m)===family)
 if(!rows.length)return '<div class="paper"><h2>开始第一份审查</h2><p>新建项目后填写文案或上传包装稿。选择「保存草稿」可留待以后继续，审查后选择「保存版本」归档报告和证据。</p></div>'
 return '<div class="bar wrap"><h2>'+esc(projectName(rows[0]))+'</h2>'+(canShare(rows[0])?btn('项目权限','shareDialog()','outline'):'')+btn(I('arrow-left-right')+' 对比所选版本','compareVersions()','primary')+'</div><small>勾选两个版本对比 · 打开后修改仅影响工作副本</small>'+rows.map((m,j)=>{
  const i=historyRows.indexOf(m)
  return `<div class="historyItem stack"><div class="bar wrap"><label><input type="checkbox" name="versions" value="${i}" ${j<2?'checked':''}> <b class="accent">V${pad(m.version)}</b>　${esc(m.title)}</label><small>${savedTime(m)}</small></div>
  <div class="row wrap"><span class="pill r2">${esc(formats[m.type]||'广告文案')}</span>${m.reviewed?'<span class="pill r'+(m.risks?0:3)+'">'+m.risks+' 项高危</span><small>'+m.docs+' 份证据</small>':'<small>未审查草稿</small>'}<small>${esc(m.note)}</small></div>
  <div class="row wrap">${btn(m.reviewed?'打开审查':'继续草稿','restoreVersion('+i+')','outline')}${m.reviewed?(mayEdit()?btn('修改后重审','restoreVersion('+i+',true)','outline'):'')+btn('历史报告','archiveDownload('+i+',true)','accent')+btn('法规重审',"rerunReport('"+m.id+"')",'accent'):''}${btn('下载归档包','archiveDownload('+i+')','accent')}${approvalButtons(m,i)}</div></div>`
 }).join('')
}
function replaceWorkspace(){
 return !run&&!draft.text&&!materialFile||confirm('将替换工作区未保存内容，已归档版本不受影响。继续吗？')
}
function newProject(){
 dialog('新建项目','<form class="stack" onsubmit="event.preventDefault();createProject(this)"><label>品牌<input name="brand" required maxlength="100"></label><label>产品全称<input name="product" required maxlength="100"></label><label>SKU<input name="sku" required maxlength="100"></label><small>保存首份草稿或审查版本后写入本地档案。</small><button class="primary">进入工作台</button></form>')
}
function createProject(form){
 const meta=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
 if(!meta.brand||!meta.product||!meta.sku)return toast('请填写完整的建档信息')
 if(!replaceWorkspace())return
 modal.close()
 resetProject();project=meta;run=null;materialFile=null;materialType='text';draft={title:meta.product.slice(0,70),text:'',profile:'C'}
 reportPages=[];$('#paper').innerHTML='';go('input')
}
async function restoreVersion(i,edit=false,focus=0){
 if(!replaceWorkspace())return
 const m=historyRows[i]
 try{
  const v=await readVersion(m)
  project=m;run=v.result;draft={...v.input};materialType=m.type;materialFile=v.file||null
  if(run){run.dirty=false;run.ruleVersion??=m.playbook||initialRules.version}
  if(run?.media)draft.text=''
  rechecking=carryProof=summary=false;index=focus;ri=0;pageIndex=run?.items[index]?.tile||0;magnify=1;showBoxes=true
  reportPages=[];$('#paper').innerHTML=''
  if(edit)editVersion()
  else go(run?'review':'input')
 }catch(e){toast('读取版本失败 · '+e.message)}
}
async function archiveDownload(i,word=false){
 try{
  const m=historyRows[i],v=await readVersion(m)
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([word?v.word:v.bytes]))
  a.download=m.sku+'-V'+pad(m.version)+(word?'-审查报告.docx':'.zip')
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch(e){toast(e.message)}
}
function copyProofs(docs){
 const s=proofState()
 for(const d of docs){
  const pages=d.pages.map(p=>({...p}))
  s.docs.push(extractProof({id:s.next++,name:d.name,file:d.file,override:d.override,pages,claims:null}))
 }
 run.dirty=true
}
async function reuseDialog(){
 try{
  await loadIndex()
  const available=historyRows.filter(m=>m.docs>0)
  if(!available.length)return dialog('复用证据','尚无带证据的历史版本。请先在证据核验页上传材料并保存版本。')
  const options=available.map(m=>'<option value="'+historyRows.indexOf(m)+'" '+(m.id===project.id?'selected':'')+'>'+esc(projectName(m)+' · '+versionLabel(m))+'</option>').join('')
  dialog('复用证据','<div class="stack"><select aria-label="来源版本" onchange="listProofs()" id="sourceVersion">'+options+'</select><div id="sourceDocs" class="stack"></div><small>保留原件和校对文字，按当前宣称重新匹配。请确认同款及有效期。</small>'+btn('复用所选材料','reuseSelected()','primary')+'</div>')
  await listProofs()
 }catch(e){toast(e.message)}
}
async function listProofs(){
 const field=$('#sourceVersion'),i=field.value,target=$('#sourceDocs')
 target.innerHTML='正在读取材料…';target.docs=null
 try{
  const v=await readVersion(historyRows[i])
  if(field.value!==i)return
  target.docs=v.result.proofs.docs
  target.innerHTML=target.docs.map((d,j)=>'<label><input type="checkbox" value="'+j+'"> '+esc(docTypes[d.type]+' · '+d.name)+'<small>　'+esc(fieldValues(d,'产品').join('、'))+'</small></label>').join('')
 }catch(e){target.textContent=e.message}
}
function reuseSelected(){
 const target=$('#sourceDocs')
 const docs=[...target.querySelectorAll('input:checked')].map(el=>target.docs[el.value])
 if(!docs.length)return toast('请选择要复用的材料')
 if(project.brand&&familyKey(project)!==familyKey(historyRows[$('#sourceVersion').value])&&!confirm('材料来自其他 SKU，请确认适用性后继续。'))return
 copyProofs(docs);modal.close();draw();toast('已重新匹配 '+docs.length+' 份材料')
}
function compareData(v){
 const r=v.result
 const lines=t=>t.split(/(?<=[，。！？；,;!?\n])/).map(x=>x.trim()).filter(Boolean)
 const docs=r?.proofs?.docs||[]
 return [
  [v.meta.type==='text'?'原文':'物料与 OCR',v.filename?[v.filename,...lines(r?.input.text||'')]:lines(v.input.text)],
  ['审查结果',r?r.items.map(it=>it.q+' · '+labels[it.status]+' · '+it.hits.map(h=>h.id).join('/')+' '+(it.decision||'待处理')+' '+it.note):['未审查']],
  ['证据材料',docs.map(d=>d.name+' · '+d.fields.map(f=>f.key+' '+f.value).join(' / '))],
  ['证据比对',v.proofResults||[]],
  ['改写稿',r?lines(revised(r)):[]]
 ]
}
function diffSide(v,other,side){
 const rows=compareData(v),opposite=compareData(other)
 const images=v.result?.media?.tiles.map(t=>'<img alt="物料预览" src="'+t.image+'">').join('')||''
 return '<article class="stack"><h2>'+esc(v.meta.title)+'</h2>'+images+rows.map(([name,items],i)=>{
  const pool=new Map()
  for(const s of opposite[i][1])pool.set(s,(pool.get(s)||0)+1)
  return '<div><b>'+name+'</b><p>'+(items.map(s=>{
   const exists=pool.get(s)>0
   if(exists)pool.set(s,pool.get(s)-1)
   return exists?esc(s):'<mark class="'+side+'">'+esc(s)+'</mark>'
  }).join(i===0||i===3?'':'<br>')||'—')+'</p></div>'
 }).join('')+'</article>'
}
async function compareVersions(){
 const selected=[...document.querySelectorAll('[name=versions]:checked')].map(x=>historyRows[x.value]).reverse()
 if(selected.length!==2)return toast('请勾选两个版本')
 try{
  const [a,b]=await Promise.all(selected.map(readVersion))
  if(view!=='projects')return
  dialog('版本对比 · '+selected[0].sku,'<div class="compare historyDiff">'+[a,b].map((v,i)=>'<div><p><mark class="'+(i?'added':'removed')+'">V'+pad(selected[i].version)+(i?' 新增':' 移除')+'</mark>　'+savedTime(selected[i])+'</p>'+diffSide(v,i?a:b,i?'added':'removed')+'</div>').join('')+'</div>')
 }catch(e){toast(e.message)}
}
