const formats={poster:'宣传海报',pack:'包装设计稿',long:'电商长图'}
let materialType='text',materialFile=null,pageIndex=0,magnify=1,showBoxes=true
function materialTabs(){
 return '<div class="seg materialTabs">'+Object.entries({text:'广告文案',...formats}).map(([key,label])=>btn(I(({text:"file-text",poster:"scan-text",pack:"layers",long:"clipboard-list"})[key])+" "+label,`materialType='${key}';draw()`,materialType===key?'on':'')).join('')+'</div>'
}
function fileInput(){
 return `<article class="panel stack"><div class="bar"><h2 class="row">${I('scan-text')} ${formats[materialType]}</h2>${materialFile?btn('移除文件','materialFile=null;draw()','outline'):''}</div>
 <input type="file" id="upload" accept=".jpg,.jpeg,.png,.pdf" hidden onchange="loadMaterial(this.files[0])">
 <button class="drop" onclick="$('#upload').click()" ondragover="event.preventDefault()" ondrop="event.preventDefault();loadMaterial(event.dataTransfer.files[0])">
 <span class="bigIcon">${I('folder-open')}</span><strong>${esc(materialFile?.name||'拖入文件或点击选择')}</strong>
 <span>${materialFile?(materialFile.size/1048576).toFixed(2)+' MB · 点击替换':'PNG、JPEG 或 PDF　·　最大 25 MB'}</span></button>
 <p>${materialType==='pack'?'逐页渲染 PDF，并按四个方向识别中英文。包装必标项将进入核验清单。':'长图自动重叠切片，按原图位置关联风险。'} 支持未加密 PDF，最多 20 页。</p>
 <div class="hint">${!hosted?'请用「启动明鉴.command」打开工作台主机服务。':selectedProvider<0?'主机 Vision OCR + Playbook。需要识别图形暗示时，请选用视觉模型。':'将先在主机识字，确认后再逐图调用 '+esc(modelLabel(selectedProvider))+'。请核对模型支持图片输入。'}</div></article>`
}
function loadMaterial(file){
 if(!file)return
 materialFile=null
 if(!/\.(png|jpe?g|pdf)$/i.test(file.name)||!file.size||file.size>25*1024*1024){draw();return toast('请上传 25 MB 以内的 PNG、JPEG 或 PDF')}
 materialFile=file
 draft.title=file.name.replace(/\.[^.]+$/,'').slice(0,70)
 draw()
}
function tileLabel(t,i){
 return '第 '+t.page+' 页'+(t.height!==t.sourceHeight?' · 切片 '+(i+1):'')
}
function locationText(it){
 const t=run.media.tiles[it.tile]
 const [x,y,w,h]=it.box
 return tileLabel(t,it.tile)+'　'+(it.visual?'模型估框':'OCR 行框')+'　左上 '+Math.round(t.width*x)+', '+Math.round(t.offset+t.height*y)+'　尺寸 '+Math.round(w*t.width)+' × '+Math.round(h*t.height)+' px'
}
function assembleMaterial(input,media){
 let text=''
 const spans=[]
 for(const [tile,t] of media.tiles.entries()){
  t.segments=[]
  for(const line of t.lines){
   const offset=text.length
   for(const seg of splitCopy(line.text)){
    const slot={...seg,start:seg.start+offset,box:line.box,tile,confidence:line.confidence,angle:line.angle}
    t.segments.push(slot);spans.push(slot)
   }
   text+=line.text+'\n'
  }
 }
 if(text.length>80000||spans.length>6000)throw Error('识别文本过长，请分批上传')
 const base=analyze({...input,text})
 base.media=media
 base.pack=media.type==='pack'&&base.label.length>0
 const locations=new Map(spans.map(s=>[s.start,s]))
 for(const it of base.items){
  Object.assign(it,locations.get(it.start))
  if(base.pack){
   it.facts['属于牙膏标签内容']=true
   refreshItem(it)
  }
 }
 return base
}
function attachVision(base,tile,findings){
 const t=base.media.tiles[tile]
 const textFindings=findings.filter(f=>!f.region)
 mergeSemantic(base,t.segments,textFindings)
 const items=new Map(base.items.map(it=>[it.start,it]))
 for(const f of textFindings){
  const loc=t.segments[f.index]
  const it=items.get(loc.start)
  Object.assign(it,loc)
  if(base.pack&&it.category==='T'&&it.topics.includes('medical')){
   it.facts['属于牙膏标签内容']=true
   refreshItem(it)
  }
 }
 for(const f of findings.filter(f=>f.region)){
  const hits=f.rules.map(id=>({...ruleMap[id],result:'REVIEW'}))
  base.items.push({q:f.description,visual:true,box:f.region,tile,ai:f,hits,checks:hits,status:'REVIEW',decision:'',note:'',replacement:null,facts:{}})
 }
}
async function startMaterial(){
 if(!hosted)return toast('请通过启动明鉴.command 使用主机 OCR')
 if(!await syncRules())return
 if(!materialFile)return toast('请先选择物料文件')
 if(run?.dirty&&!confirm('新审查将替换已有复核记录，继续吗？'))return
 const provider=selectedProvider,controller=new AbortController()
 const cancel=()=>controller.abort()
 dialog('正在识别物料','<p id="progress">主机正在渲染和识别文字。首次加载 Swift 或多页包装可能需要几分钟。</p><br>'+btn('取消','modal.close()','outline'))
 modal.addEventListener('close',cancel,{once:true})
 try{
  const res=await fetch('/api/ocr',{method:'POST',headers:{...teamHeaders(),'Content-Type':'application/octet-stream','X-Mingjian':'1','X-Material':materialType},body:materialFile,signal:controller.signal})
  const tiles=await res.json()
  if(!res.ok)throw Error(tiles.error||'识别失败')
  const media={file:materialFile,type:materialType,name:materialFile.name,tiles,failures:[]}
  const base=assembleMaterial({profile:draft.profile,title:draft.title.trim()||materialFile.name},media)
  if(controller.signal.aborted||!modal.open)return
  if(base.pack&&base.facts['属于儿童产品']&&base.input.profile[0]==='C'){
   for(const it of base.items){
    if(/食品级|可食用/.test(it.q)&&!/不可食用|非食品级/.test(it.q)){
     it.packageFlag=true;refreshItem(it)
    }
   }
  }
  base.items.sort((a,b)=>a.tile-b.tile||a.box[1]-b.box[1]||a.box[0]-b.box[0])
  modal.removeEventListener('close',cancel);modal.close()
  finishReview(base);index=ri=0;summary=false;magnify=1;showBoxes=true;pageIndex=base.items[0]?.tile??0
  go('review')
  if(provider>=0)runVisionInBackground(base,provider)
 }catch(e){
  if(!controller.signal.aborted)toast(e.message||'无法读取物料')
  modal.removeEventListener('close',cancel);modal.close()
 }
}
async function runVisionInBackground(base,provider){
 cancelAiReview()
 const controller=new AbortController()
 aiController=controller
 const started=Date.now(),label=modelLabel(provider),tiles=base.media.tiles,media=base.media
 base.ai={label,pending:true,stageText:`视觉模型核验 0 / ${tiles.length}`,started}
 if(run===base)draw()
 aiTick=setInterval(()=>{
  if(run!==base||!run.ai?.pending){stopAiTick();return}
  const el=$('#aiElapsed')
  if(el)el.textContent=aiElapsedText((Date.now()-started)/1000)
 },1000)
 let count=0
 try{
  for(const [tile,t] of tiles.entries()){
   if(controller.signal.aborted||run!==base)return
   base.ai.stageText=`视觉模型核验 ${tile+1} / ${tiles.length} · ${tileLabel(t,tile)}`
   const stEl=$('#aiStage');if(stEl)stEl.textContent=base.ai.stageText
   const task={ruleVersion:base.ruleVersion,profile:base.input.profile,text:'',pack:base.pack,image:t.image,segments:t.segments.map(({q,box},index)=>({index,q,box}))}
   try{
    const {findings}=await modelRequest(provider,task,controller.signal)
    if(controller.signal.aborted||run!==base)return
    attachVision(base,tile,findings);count+=findings.length
    base.items.sort((a,b)=>a.tile-b.tile||a.box[1]-b.box[1]||a.box[0]-b.box[0])
    if(run===base)draw()
   }catch(e){
    if(controller.signal.aborted||run!==base)return
    media.failures.push(tileLabel(t,tile)+'：'+e.message)
    if(tile===0&&tiles.length>1){media.failures.push('首张调用失败，其余图未发送');break}
   }
  }
  stopAiTick()
  const elapsed=((Date.now()-started)/1000).toFixed(1)
  base.ai={label,count,elapsed,partial:media.failures.join('；')}
  if(run===base){draw();toast('视觉模型核验完成（'+elapsed+'s）')}
 }catch(e){
  if(run!==base)return
  stopAiTick()
  base.ai={label,error:controller.signal.aborted?'已取消视觉核验，保留本地 OCR 结果':e.message}
  draw()
 }finally{stopAiTick();if(aiController===controller)aiController=null}
}
const riskColor={BLOCK:'#de3757',PROOF:'#c47902',REVIEW:'#5747e9',TIP:'#2877da',SATISFIED:'#11865e',EXEMPT:'#11865e'}
function boxColor(it){return riskColor[it.status]||'#687286'}
function tileBoxes(tile){
 const grouped=new Map()
 run.items.forEach((it,i)=>{
  if(it.tile!==tile)return
  const key=it.box.join(',')
  if(!grouped.has(key))grouped.set(key,[])
  grouped.get(key).push(i)
 })
 return [...grouped.values()]
}
function boxUI(ids){
 const active=ids.includes(index),i=active?index:ids[0],it=run.items[i]
 const [x,y,w,h]=it.box
 return `<button class="bound ${active?'focus':''}" style="--mark:${boxColor(it)};left:${100*x}%;top:${100*y}%;width:${100*w}%;height:${100*h}%" title="${esc(ids.map(j=>run.items[j].q).join(' · '))}" onclick="pick(${active?ids[(ids.indexOf(i)+1)%ids.length]:i})"><span>${ids.map(j=>j+1).join('/')}</span></button>`
}
function changeTile(i){
 const first=run.items.findIndex(it=>it.tile===i)
 if(first>=0)return pick(first)
 pageIndex=i;draw()
}
function artwork(){
 const tiles=run.media.tiles,t=tiles[pageIndex]
 const options=tiles.map((v,i)=>`<option value="${i}" ${i===pageIndex?'selected':''}>${tileLabel(v,i)} · ${run.items.filter(it=>it.tile===i).length} 项</option>`).join('')
 return `<article class="panel stack artPanel"><div class="bar"><h2 class="row">${I('scan-text')} 物料定位</h2>
 <select aria-label="切换页或切片" onchange="changeTile(+this.value)">${options}</select></div>
 <div class="viewerWrap"><div class="viewer"><div class="frame" style="width:${Math.round(magnify*100)}%;aspect-ratio:${t.width}/${t.height}"><img alt="物料预览" src="${t.image}">${showBoxes?tileBoxes(pageIndex).map(boxUI).join(''):''}</div></div>
 <div class="viewerHud" role="toolbar" aria-label="画布工具">${btn('全图','fitArt()','hudBtn')}${btn('−','zoomArt(-0.25)','hudBtn','缩小')}${btn(Math.round(magnify*100)+'%','magnify=1;draw()','hudBtn','恢复大小')}${btn('+','zoomArt(0.25)','hudBtn','放大')}<span class="hudSep"></span>${btn(showBoxes?'隐藏标框':'显示标框','showBoxes=!showBoxes;draw()','hudBtn')}${btn('OCR 文字','tileText()','hudBtn')}</div></div>
 <small>${esc(run.media.name)} · ${t.lines.length} 行　${t.lines.length?'':'未识别文字，请人工核对'}${current()?.tile===pageIndex?esc(locationText(current())):'本页无已定位风险'}</small></article>`
}
function fitArt(){
 const t=run.media.tiles[pageIndex],v=$('.viewer')
 magnify=Math.min(1,v.clientHeight*t.width/(v.clientWidth*t.height))
 draw()
}
function zoomArt(delta){magnify=Math.min(4,Math.max(.5,magnify+delta));draw()}
function centerBox(){
 const area=$('.viewer'),mark=$('.bound.focus')
 if(!mark)return
 area.scrollTop=mark.offsetTop+mark.offsetHeight/2-area.clientHeight/2
 area.scrollLeft=mark.offsetLeft+mark.offsetWidth/2-area.clientWidth/2
}
function tileText(){
 const t=run.media.tiles[pageIndex]
 dialog(tileLabel(t,pageIndex)+' · OCR 文字',t.lines.map(l=>'<p class="ocrRow">'+esc(l.text)+'<small>方向 '+l.angle+'° · 置信度 '+Math.round(l.confidence*100)+'%</small></p>').join('')||'没有识别到文本，请人工查看原图。')
}
function mediaSummary(){
 const m=run.media
 return `<div class="bar"><h1>${formats[m.type]}核验</h1>${btn('核验产品与包装','checklist()','primary')}</div><div class="compare">${artwork()}<article class="panel stack"><h2>当前页面未匹配到具体风险</h2>${run.items.length?btn('返回已定位风险','pick(index)','outline'):''}<p>共 ${m.tiles.length} 张预览。请逐页检查 OCR 文字、图形和角标。未命中不表示合规。</p></article></div>`
}
// 与页面复用同一组行框。按切片生成报告图片，不把未标注页重复打包。
async function annotatedPages(){
 if(!run.media)return []
 const pages=[]
 for(const [tile,t] of run.media.tiles.entries()){
  const boxes=tileBoxes(tile)
  if(!boxes.length)continue
  const img=new Image()
  img.src=t.image;await img.decode()
  const canvas=document.createElement('canvas')
  const ratio=Math.min(1,1550/Math.max(t.width,t.height))
  const w=canvas.width=Math.round(t.width*ratio),h=canvas.height=Math.round(t.height*ratio)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0,w,h)
  const font=Math.max(14,Math.round(w/48))
  ctx.lineWidth=Math.max(2,w/500)
  ctx.font='bold '+font+'px sans-serif'
  for(const ids of boxes){
   const it=run.items[ids[0]]
   const [x,y,bw,bh]=it.box
   const label=ids.map(i=>i+1).join('/')
   const tw=ctx.measureText(label).width+8
   const left=Math.max(0,x*w-tw),top=Math.max(0,Math.min(y*h,h-font-6))
   ctx.fillStyle=ctx.strokeStyle=boxColor(it)
   ctx.strokeRect(x*w,y*h,bw*w,bh*h)
   ctx.fillRect(left,top,tw,font+6)
   ctx.fillStyle='white';ctx.fillText(label,left+4,top+font+1)
  }
  pages.push({caption:tileLabel(t,tile)+' · 标注编号对应宣称核验序号',url:canvas.toDataURL('image/jpeg',0.86),w,h})
 }
 return pages
}
function wordMedia(pages){
 const files={},rel=[],body=[]
 for(const [i,page] of pages.entries()){
  const n=i+1, name='media/mark'+n+'.jpg'
  files['word/'+name]=Uint8Array.from(atob(page.url.split(',')[1]),c=>c.charCodeAt(0))
  rel.push(`<Relationship Id="pic${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${name}"/>`)
  const ratio=Math.min(5550000/page.w,7150000/page.h)
  const dim=`cx="${Math.round(page.w*ratio)}" cy="${Math.round(page.h*ratio)}"`
  body.push(`<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:t>${esc(page.caption)}</w:t></w:r></w:p>
  <w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <wp:extent ${dim}/><wp:docPr id="${n}" name="Mark ${n}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="mark${n}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="pic${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${dim}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>
  </wp:inline></w:drawing></w:r></w:p>`)
 }
 if(rel.length)files['word/_rels/document.xml.rels']=fflate.strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rel.join('')+'</Relationships>')
 return {files,body:body.join('')}
}

const packagingFields=[
 ['净含量','P002 C031 T023',/净含量|净重|net\s*(wt|content)/i],
 ['执行标准','C029 T021 H006',/执行标准|产品标准|(?:GB|QB)\s*\/?T?\s*\d{3}/i],
 ['生产主体','P006 H005 C026 C027 T016 T017 T019',/生产商|生产企业|委托方|受托方|厂名|厂址|备案人|注册人|生产地址/],
 ['成分表','C030 C021 T022',/成[份分]|配料表/],
 ['其他微量成分','C022',/其他微量成[份分]/],
 ['使用期限','P007 H007 C032 T024',/保质期|使用期限|限期使用|有效期|失效日期/],
 ['使用说明','C033 T026',/使用方法|使用说明|用法/],
 ['生产许可','T020 C028',/生产许可|妆\d{6}/],
 ['特证编号','C025',/国妆特|特殊化妆品注册/],
 ['安全警示','C034 T025 P008 H006',/警告|警示|注意|请勿|不可吞|禁止|误食/],
 ['监护与防误食','F007 C017 T012',/成人监护|远离儿童|儿童接触不到|谨防吞咽|不能食用/],
 ['食品用洗涤剂类别','H002',/[AB]类/i]
]
function fieldEvidence(){
 if(!run.media||!run.pack)return []
 return packagingFields.flatMap(([name,ids,pattern])=>{
  const relevant=run.label.filter(r=>ids.split(' ').includes(r.id)&&r.result!=='SKIP')
  if(!relevant.length)return []
  const matches=[]
  run.media.tiles.forEach((t,i)=>t.lines.forEach(line=>{
   if(pattern.test(normalize(line.text)))matches.push(tileLabel(t,i)+' · '+line.text)
  }))
  return [name+'（'+relevant.map(r=>r.id).join(' / ')+'）　'+(matches.slice(0,3).join('；')||'未识别到提示词，需核对原稿')]
 })
}
function packHints(){
 const list=fieldEvidence()
 return list.length?'<details open><summary>包装字段线索 · 仅供对照</summary><p>依关键词提取，未检出不代表缺失。请核对对应页面后再填事实。</p>'+list.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':''
}
