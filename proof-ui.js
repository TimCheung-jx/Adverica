const proofBadge=k=>'<span class="pill r'+verdictColor[k]+'">'+verdicts[k]+'</span>'
const proofId=d=>'E'+pad(d.id)
const proofDoc=id=>proofState().docs.find(d=>d.id===id)
const proofPage=(d,i)=>'第 '+d.pages[i].page+' 页'+(d.pages[i].text!==d.pages[i].original?' · 已校对':'')
const proofList=()=>run.items.map((it,i)=>({it,i,rows:proofRows(it)})).filter(a=>a.rows.length)
function proofUI(){
 const s=proofState(),list=proofList(),chosen=list.find(a=>a.i===index)||list[0]
 const counts=severity.map(k=>{
  const n=list.filter(a=>a.rows.some(r=>r.status===k)).length
  return n?proofBadge(k).replace('</span>',' '+n+'</span>'):''
 }).join('')
 return `<div class="bar wrap"><div><h1>证据链与资质核验</h1><small>仅在工作台主机处理 · 保存版本后可复用 · 未联网核验真伪或权利状态</small></div>
 <div class="row wrap">${btn(esc(s.product||'设置产品名称')+' · '+esc(s.referenceDate)+' '+I('pencil-line'),'proofSettings()','outline')}
 ${hosted?btn('复用证据','reuseDialog()','outline'):''}<input type="file" multiple hidden id="proofFiles" accept=".pdf,.png,.jpg,.jpeg,.txt" onchange="uploadProof(this.files)">${btn(I('file-check-2')+' 上传材料',"$('#proofFiles').click()",'primary')}</div></div>
 <div class="compare proofGrid"><article class="stack panel"><div class="bar"><h2>佐证材料　${s.docs.length}</h2><small>PDF / JPG / PNG / TXT</small></div>
 <div class="proofShelf">${s.docs.map(d=>btn('<div class="bar"><b class="accent">'+proofId(d)+' · '+docTypes[d.type]+'</b>'+I('chevron-right')+'</div><div class="clip">'+esc(d.name)+'</div><small>'+d.pages.length+' 张 · '+d.fields.length+' 个字段 · '+(d.claims?'指定 '+d.claims.length+' 项':'自动关联')+'</small>', 'proofDetail('+d.id+')','proofFile')).join('')||'<div class="paper"><h2>添加检测报告、备案凭证或专利证书</h2><p>支持多选，每份不超过 25 MB。识别后点击文件，可查看原件、校对文字或指定关联宣称。</p></div>'}</div>
 <small>请核对产品名、有效期及识别值。保存版本可归档原件。</small></article>
 <article class="stack panel"><div class="bar wrap"><h2>宣称比对　${list.length}</h2><div class="row wrap">${counts}</div></div>
 <div class="proofClaims">${list.map(({it,i,rows})=>btn(pad(i+1)+'　'+esc(it.q),'index='+i+';ri=0;if(run.media)pageIndex=current().tile;draw()',i===chosen.i?'primary':'outline')).join('')||'未识别到需要比对的宣称，请人工核对。'}</div>
 ${chosen?proofCompare(chosen):''}</article></div>`
}
function proofCompare({it,i,rows}){
 return `<div class="bar wrap"><div><h2>${esc(it.q)}</h2><small>${esc(run.media?locationText(it):'原文第 '+(run.input.text.slice(0,it.start).split('\n').length)+' 行')} · ${esc(it.hits.map(z=>z.id).join(' / '))}</small></div>${btn('查看原稿 '+I('arrow-up-right'),'pick('+i+')','outline')}</div>
 <div class="proofResults">${rows.map(r=>{
  const d=r.doc&&proofDoc(r.doc)
  return '<div><div class="bar">'+proofBadge(r.status)+(d?btn(proofId(d)+' · '+docTypes[r.kind]+(r.page!=null?' · '+proofPage(d,r.page):'')+' '+I('chevron-right'),'proofDetail('+d.id+','+(r.page??0)+')','accent'):'')+'</div><p>'+esc(r.reason)+'</p>'+(r.raw?'<small>材料摘录　'+esc(r.raw)+'</small>':'')+'</div>'
 }).join('')}</div><small>同一宣称可有多种结果。字段相符只表示局部一致，原规则结论及手工核验事实保持独立。</small>`
}
function proofSettings(){
 const s=proofState()
 dialog('核验信息','<div class="stack"><label>产品全称（留空时需人工确认同款）<input id="pName" maxlength="150" value="'+esc(s.product)+'"></label><label>核验日期<input id="pDate" type="date" value="'+esc(s.referenceDate)+'"></label>'+btn('保存并比对',"saveProofSettings()",'primary')+'</div>')
}
function saveProofSettings(){
 const s=proofState()
 if(!$('#pDate').value)return toast('请填写核验日期')
 s.product=$('#pName').value.trim();s.referenceDate=$('#pDate').value
 run.dirty=true;modal.close();draw()
}
async function uploadProof(files){
 const s=proofState(),errors=[],controller=new AbortController()
 dialog('主机识别中','<p id="pProgress"></p>'+btn('停止识别','modal.close()','outline'))
 const cancel=()=>controller.abort()
 modal.addEventListener('close',cancel)
 try{
  for(const file of files){
   if(!modal.open||controller.signal.aborted)break
   $('#pProgress').textContent=file.name
   try{
    if(file.size>25*1024*1024||!file.size)throw Error('仅支持非空文件，最大 25 MB')
    let pages
    if(/\.txt$/i.test(file.name)){
     if(file.size>1024*1024)throw Error('TXT 限 1 MB')
     pages=[{page:1,text:await file.text()}]
    }else{
     if(location.protocol==='file:')throw Error('请用「启动明鉴」打开以使用主机 OCR')
     const res=await fetch('/api/ocr',{method:'POST',headers:{...teamHeaders(),'Content-Type':'application/octet-stream','X-Mingjian':'1','X-Material':'evidence'},body:file,signal:controller.signal})
     const data=await res.json()
     if(!res.ok)throw Error(data.error||'识别失败')
     pages=data.map(t=>({page:t.page,image:t.image,text:t.lines.map(l=>l.text).join('\n')}))
    }
    if(!modal.open||controller.signal.aborted)break
    for(const p of pages)p.original=p.text
    s.docs.push(extractProof({id:s.next++,name:file.name,file,pages,claims:null,override:''}))
    run.dirty=true
   }catch(e){if(!controller.signal.aborted)errors.push(file.name+'　'+e.message)}
  }
 }finally{
  modal.removeEventListener('close',cancel)
  if(modal.open)modal.close()
  draw()
  if(errors.length)dialog('以下材料未导入',errors.map(e=>'<p>'+esc(e)+'</p>').join(''))
 }
}
function proofDetail(id,page=0){
 const d=proofDoc(id),p=d.pages[page]
 dialog(proofId(d)+' · '+d.name,`<div class="stack proofDetail"><div class="bar wrap"><select aria-label="材料类型" id="pType"><option value="">自动识别 · ${docTypes[extractProof({...d,override:''}).type]}</option>${Object.entries(docTypes).map(([k,v])=>'<option value="'+k+'" '+(d.override===k?'selected':'')+'>'+v+'</option>').join('')}</select>
 <select aria-label="原件页码" onchange="saveProof(${id},${page},Number(this.value))">${d.pages.map((_,i)=>'<option value="'+i+'" '+(i===page?'selected':'')+'>'+proofPage(d,i)+' · 图 '+(i+1)+'</option>').join('')}</select></div>
 <div class="row wrap">${d.fields.filter(f=>f.page===page).map(f=>'<span class="sub" title="'+esc(f.raw)+'">'+f.key+'　<b>'+esc(f.value)+'</b></span>').join('')||'本页未识别到关键字段，请校对。'}</div>
 <details><summary>指定关联宣称 · 默认按类型自动比对</summary>${proofList().map(({it,i})=>'<label><input type="checkbox" name="pClaim" value="'+i+'" '+(d.claims?.includes(i)?'checked':'')+'>'+esc(it.q)+'　'+proofRequirements(it).map(k=>docTypes[k]).join(' / ')+'</label>').join('')}<small>勾选后仅用于选中且类型匹配的宣称，全部取消恢复自动关联。</small></details>
 ${p.image?'<a download="evidence.jpg" href="'+p.image+'"><img alt="原件预览，点击下载本页" src="'+p.image+'"></a>':''}
 <div class="bar"><b>校对文字 · 切页自动保存</b>${btn('恢复识别文本',"$('#pText').value=proofDoc("+id+").pages["+page+"].original",'outline')}</div>
 <textarea rows="8" id="pText">${esc(p.text)}</textarea><div class="bar">${btn('移除材料','removeProof('+id+')','outline')}${btn('保存并比对','saveProof('+id+','+page+')','primary')}</div></div>`)
}
function saveProof(id,page,next){
 const d=proofDoc(id)
 d.pages[page].text=$('#pText').value
 d.override=$('#pType').value
 const ids=[...modal.querySelectorAll('[name=pClaim]:checked')].map(x=>Number(x.value))
 d.claims=ids.length?ids:null
 Object.assign(d,extractProof(d));run.dirty=true;draw()
 if(next!=null)proofDetail(id,next)
 else modal.close()
}
function removeProof(id){
 if(!confirm('移除该材料并重新比对？'))return
 const s=proofState()
 s.docs=s.docs.filter(d=>d.id!==id);run.dirty=true;modal.close();draw()
}
function addProofReport(add){
 const s=proofState()
 add('四　证据链与资质核验',2)
 add('核验日 '+s.referenceDate+'　产品 '+(s.product||'待核实')+'　材料 '+s.docs.length+' 份。仅比对原稿与本次材料，未联网验真。局部相符不代表合规，手工事实与自动结果不一致时须复核。')
 for(const d of s.docs){
  add(proofId(d)+'　'+d.name+' · '+docTypes[d.type]+(d.override?'（手动分类）':'')+' · '+(d.claims?'指定片段 '+d.claims.map(i=>pad(i+1)).join('、'):'自动关联'),3)
  d.pages.forEach((p,i)=>add(proofPage(d,i)+'　'+(d.fields.filter(f=>f.page===i).map(f=>f.key+'＝'+f.value).join('；')||'未提取到关键字段')))
 }
 for(const {it,i,rows} of proofList()){
  add('片段 '+pad(i+1)+'　'+it.q+'　'+(run.media?locationText(it):it.hits.map(z=>z.id).join(' / ')),3)
  for(const r of rows)add('【'+verdicts[r.status]+'】'+(r.doc?proofId(proofDoc(r.doc))+(r.page!=null?' '+proofPage(proofDoc(r.doc),r.page):'')+'　':'')+r.reason+(r.raw?'　摘录「'+r.raw+'」':''))
 }
}
