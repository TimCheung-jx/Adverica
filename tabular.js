// #aos5 Legal Capabilities: Tabular Batch Review (multi-SKU compliance matrix).
const BATCH_COLS=[
 {id:'abs',label:'绝对化 / 虚假',rules:['G004','G020','G021','G022','G023']},
 {id:'med',label:'医疗 / 药妆',rules:['G012','C004','C035','D004','T002']},
 {id:'proof',label:'量化 / 专利',rules:['G005','G006','G007','G008','G009','G010']},
 {id:'special',label:'特殊功效 / 儿童',rules:['C002','C003','C015','T010','T011','G014','G024']},
 {id:'other',label:'其他风险',rules:[]}
]
const BATCH_SAMPLES=[
 {title:'森屿净澈洗发露-详情首屏',profile:'C',text:'专研去屑配方，72小时持续控油*，全网第一回购率，98%用户认可，国家专利技术，药妆级温和舒缓。'},
 {title:'植萃美白淡斑精华-海报',profile:'C',text:'7天见效，彻底祛斑美白，医学护肤干细胞焕活，假一赔十，无效全额退款。'},
 {title:'护龈亮白牙膏-直播话术',profile:'T',text:'修复牙釉质，根治牙龈出血，消炎杀菌，同行都是垃圾，原价199元现价39元。'},
 {title:'儿童草莓牙膏-包装主视觉',profile:'TK',text:'食品级配方可食用，强效美白抗敏感，6岁以下宝宝适用。'},
 {title:'浓缩酵素洗衣液-电商长图',profile:'F',text:'1瓶顶3瓶，除菌率99.9%，病毒灭活，温和无磷无荧光剂，婴幼儿衣物适用。'}
]
let batchRows=[],batchFilter='ALL',batchSearch='',batchSelected=new Set()
function evalBatchRow(row){
 const res=analyze({profile:row.profile,title:row.title,text:row.text})
 const buckets={abs:[],med:[],proof:[],special:[],other:[]}
 const known=new Set(BATCH_COLS.flatMap(c=>c.rules))
 for(const it of res.items){
  for(const r of it.hits){
   const col=BATCH_COLS.find(c=>c.rules.includes(r.id))
   const key=col?col.id:'other'
   if(!known.has(r.id)||col)buckets[key].push({item:it,rule:r})
  }
 }
 let worst='CLEAR'
 if(res.items.some(i=>i.status==='BLOCK'))worst='BLOCK'
 else if(res.items.some(i=>i.status==='PROOF'))worst='PROOF'
 else if(res.items.some(i=>i.status==='REVIEW'||i.status==='TIP'))worst='REVIEW'
 row.result={res,buckets,worst,hitsCount:res.items.reduce((n,i)=>n+i.hits.length,0)}
}
function loadBatchSamples(){
 batchSelected.clear()
 batchRows=BATCH_SAMPLES.map((s,i)=>({id:'b-'+Date.now()+'-'+i,title:s.title,profile:s.profile,text:s.text,reviewed:false,result:null}))
 batchRows.forEach(evalBatchRow)
 draw()
 toast('已载入 5 条日化示例物料并完成矩阵初筛')
}
function addBatchDialog(){
 dialog('批量添加待审物料',`<form id="batchAddForm" class="stack">
  <p class="muted">每行一条物料文案。支持纯文案，或 <code>物料名,品类代码,文案</code>（品类代码：C/CS/CK/T/TK/F/H/D）。</p>
  <label>默认品类<select id="batchDefProf">${Object.entries(profiles).map(([k,[n]])=>`<option value="${k}">${k} · ${n}</option>`).join('')}</select></label>
  <label>粘贴多条文案<textarea id="batchLines" rows="7" placeholder="示例海报1,C,7天见效，全网第一控油洗发露&#10;示例海报2,TK,食品级儿童牙膏，强效美白"></textarea></label>
  <div class="bar"><span class="muted">自动执行本地 Playbook 初筛</span><div class="row">${btn('取消','modal.close()','outline')}<button class="primary" type="submit">加入并审查</button></div></div>
 </form>`)
 $('#batchAddForm').onsubmit=e=>{
  e.preventDefault()
  const def=$('#batchDefProf').value
  const lines=$('#batchLines').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  if(!lines.length)return toast('请先粘贴至少一行文案')
  let added=0
  for(const raw of lines){
   const m=raw.match(/^([^,，]{1,40})[,，](C|CS|CK|T|TK|F|H|D)[,，](.+)$/)
   const title=m?m[1].trim():'物料 '+(batchRows.length+1)
   const profile=m?m[2]:def
   const text=m?m[3].trim():raw
   if(!text)continue
   const row={id:'b-'+Date.now()+'-'+added,title,profile,text:text.slice(0,6000),reviewed:false,result:null}
   evalBatchRow(row);batchRows.push(row);added++
  }
  modal.close();draw();toast('已添加并审查 '+added+' 条物料')
 }
}
async function importBatchFile(file){
 if(!file)return
 if(file.size>2*1024*1024)return toast('文件过大（限 2 MB）')
 const txt=(await file.text()).replace(/^\uFEFF/,'')
 const lines=txt.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
 let added=0
 for(const [idx,raw] of lines.entries()){
  if(idx===0&&/^(title|物料|品名|名称)/i.test(raw))continue
  const cols=raw.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(s=>s.replace(/^"|"$/g,'').replace(/""/g,'"').trim())
  let title,profile='C',text
  if(cols.length>=3&&profiles[cols[1]]){title=cols[0];profile=cols[1];text=cols.slice(2).join(',')}
  else if(cols.length>=2){title=cols[0];text=cols.slice(1).join(',')}
  else{title='物料 '+(batchRows.length+1);text=raw}
  if(!text)continue
  const row={id:'b-'+Date.now()+'-'+idx,title:title.slice(0,60),profile,text:text.slice(0,6000),reviewed:false,result:null}
  evalBatchRow(row);batchRows.push(row);added++
 }
 draw();toast('已导入并审查 '+added+' 条物料')
}
function changeBatchProfile(id,profile){
 const row=batchRows.find(r=>r.id===id)
 if(!row)return
 row.profile=profile;evalBatchRow(row);draw()
}
function toggleBatchReviewed(id,checked){
 const row=batchRows.find(r=>r.id===id)
 if(!row)return
 row.reviewed=checked;draw()
}
function removeBatchRow(id){
 batchRows=batchRows.filter(r=>r.id!==id);draw()
}
function openBatchCell(id,colId){
 const row=batchRows.find(r=>r.id===id),col=BATCH_COLS.find(c=>c.id===colId)
 if(!row||!col)return
 const entries=row.result?.buckets?.[colId]||[]
 const body=entries.length
  ?entries.map(({item,rule})=>`<details open><summary>${pill(rule.result)}　${rule.id} ${esc(rule.name)}</summary>
   <p><b>命中原文：</b><mark>${esc(item.q)}</mark></p>
   <p><b>整改建议：</b>${esc(rule.remedy)}</p>
   ${suggestion(item)?`<p><b>参考改写：</b>${esc(suggestion(item))}</p>`:''}
   ${links(rule)}</details>`).join('')
  :'<p class="muted">该维度未命中风险规则。</p>'
 dialog(row.title+' · '+col.label,`<div class="stack"><div class="paper context" style="max-height:110px">${esc(row.text)}</div>${body}<div class="bar"><span></span><div class="row">${btn('在单稿工作台精审',`modal.close();openBatchInWorkbench('${esc(row.id)}')`,'primary')}${btn('关闭','modal.close()','outline')}</div></div></div>`)
}
function openBatchInWorkbench(id){
 const row=batchRows.find(r=>r.id===id)
 if(!row)return
 materialType='text'
 draft={profile:row.profile,title:row.title,text:row.text}
 const base=analyze({...draft})
 finishReview(base)
 index=ri=0;summary=false;go('review')
}
function exportBatchCsv(){
 if(!batchRows.length)return toast('请先添加待审物料')
 const q=s=>'"'+String(s??'').replaceAll('"','""')+'"'
 const header=['物料名称','品类','风险等级','已核验',...BATCH_COLS.map(c=>c.label),'文案原文']
 const lines=[header.map(q).join(',')]
 for(const r of batchRows){
  const res=r.result
  const cells=BATCH_COLS.map(c=>{
   const arr=res?.buckets?.[c.id]||[]
   return arr.length?arr.map(x=>x.rule.id+':'+x.item.q).join(' | '):'—'
  })
  lines.push([r.title,profiles[r.profile][0],labels[res?.worst||'CLEAR'],r.reviewed?'是':'否',...cells,r.text].map(q).join(','))
 }
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
 link.download='明鉴-批量矩阵审查结果.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
function cellPill(entries){
 if(!entries.length)return '<span class="muted">—</span>'
 const hasBlock=entries.some(e=>e.rule.result==='BLOCK')
 const hasProof=entries.some(e=>e.rule.result==='PROOF')
 const cls=hasBlock?'r0':hasProof?'r1':'r2'
 return `<span class="pill ${cls}">${entries.length} 项</span>`
}
function clearBatch(){
 if(confirm('清空所有批量物料？')){batchRows=[];batchSelected.clear();draw()}
}
function filteredBatchRows(){
 const q=batchSearch.trim().toLowerCase()
 return batchRows.filter(r=>{
  if(batchFilter==='BLOCK'&&r.result?.worst!=='BLOCK')return false
  if(batchFilter==='PROOF'&&r.result?.worst!=='PROOF')return false
  if(batchFilter==='REVIEW'&&r.result?.worst!=='REVIEW')return false
  if(batchFilter==='DONE'&&!r.reviewed)return false
  if(batchFilter==='TODO'&&r.reviewed)return false
  if(q&&!(r.title+' '+r.text+' '+(profiles[r.profile]?.[0]||'')).toLowerCase().includes(q))return false
  return true
 })
}
function onBatchSearch(el){
 const pos=el.selectionStart||el.value.length
 batchSearch=el.value
 draw()
 const next=$('.batchSearchInput')
 if(next){next.focus();next.setSelectionRange(pos,pos)}
}
function toggleBatchSelect(id,checked){
 if(checked)batchSelected.add(id);else batchSelected.delete(id)
 draw()
}
function toggleBatchSelectAll(checked){
 const rows=filteredBatchRows()
 if(checked)rows.forEach(r=>batchSelected.add(r.id))
 else rows.forEach(r=>batchSelected.delete(r.id))
 draw()
}
function bulkMarkReviewed(val){
 for(const r of batchRows)if(batchSelected.has(r.id))r.reviewed=val
 toast((val?'已标记核验 ':'已取消核验 ')+batchSelected.size+' 条')
 batchSelected.clear();draw()
}
function bulkChangeProfile(prof){
 if(!prof||!profiles[prof])return
 for(const r of batchRows)if(batchSelected.has(r.id)){r.profile=prof;evalBatchRow(r)}
 toast('已批量更新 '+batchSelected.size+' 条品类并重筛')
 batchSelected.clear();draw()
}
function bulkRemoveBatch(){
 if(!confirm('确定移除已选中的 '+batchSelected.size+' 条物料？'))return
 batchRows=batchRows.filter(r=>!batchSelected.has(r.id))
 batchSelected.clear();draw()
}
function exportSelectedBatchCsv(){
 const saved=batchRows
 batchRows=saved.filter(r=>batchSelected.has(r.id))
 try{exportBatchCsv()}finally{batchRows=saved}
}
function batchPage(){
 const total=batchRows.length
 const blockCnt=batchRows.filter(r=>r.result?.worst==='BLOCK').length
 const proofCnt=batchRows.filter(r=>r.result?.worst==='PROOF').length
 const revCnt=batchRows.filter(r=>r.result?.worst==='REVIEW').length
 const clearCnt=Math.max(0,total-blockCnt-proofCnt-revCnt)
 const doneCnt=batchRows.filter(r=>r.reviewed).length
 const shown=filteredBatchRows()
 const allShownSelected=shown.length>0&&shown.every(r=>batchSelected.has(r.id))
 const riskStrip=total?`<div class="riskStrip" role="img" aria-label="风险分布">
  ${blockCnt?`<i class="segBlock" style="width:${100*blockCnt/total}%" title="高危 ${blockCnt}"></i>`:''}
  ${proofCnt?`<i class="segProof" style="width:${100*proofCnt/total}%" title="需补证 ${proofCnt}"></i>`:''}
  ${revCnt?`<i class="segReview" style="width:${100*revCnt/total}%" title="待核验 ${revCnt}"></i>`:''}
  ${clearCnt?`<i class="segClear" style="width:${100*clearCnt/total}%" title="未命中 ${clearCnt}"></i>`:''}
 </div>`:''
 const filterBar=total?`<div class="bar wrap batchToolbar">
  <div class="seg filterPills">${[['ALL','全部 '+total],['BLOCK','高危 '+blockCnt],['PROOF','补证 '+proofCnt],['REVIEW','待核 '+revCnt],['TODO','未核验 '+(total-doneCnt)],['DONE','已锁定 '+doneCnt]].map(([k,lbl])=>btn(lbl,`batchFilter='${k}';draw()`,batchFilter===k?'on':'')).join('')}</div>
  <input class="batchSearchInput" placeholder="搜索物料名、关键词或品类…" value="${esc(batchSearch)}" oninput="onBatchSearch(this)">
 </div>`:''
 const colTotals=BATCH_COLS.map(c=>shown.reduce((n,r)=>n+(r.result?.buckets?.[c.id]?.length||0),0))
 const table=total
  ?`<div class="panel batchWrap"><table class="batchTable"><thead><tr><th class="colCheck"><input type="checkbox" aria-label="全选" ${allShownSelected?'checked':''} onchange="toggleBatchSelectAll(this.checked)"></th><th class="colPin">物料 / SKU</th><th>品类</th><th>综合风险</th>${BATCH_COLS.map(c=>`<th>${c.label}</th>`).join('')}<th>核验</th><th>操作</th></tr></thead>
  <tbody>${shown.length?shown.map(r=>`<tr class="${r.reviewed?'isReviewed':''} ${batchSelected.has(r.id)?'isSelected':''}">
   <td class="colCheck"><input type="checkbox" aria-label="选择 ${esc(r.title)}" ${batchSelected.has(r.id)?'checked':''} onchange="toggleBatchSelect('${esc(r.id)}',this.checked)"></td>
   <td class="colPin"><b>${esc(r.title)}</b><small class="clip" style="max-width:210px" title="${esc(r.text)}">${esc(r.text)}</small></td>
   <td><select aria-label="品类" onchange="changeBatchProfile('${esc(r.id)}',this.value)">${Object.entries(profiles).map(([k,[n]])=>`<option value="${k}" ${r.profile===k?'selected':''}>${k} · ${n}</option>`).join('')}</select></td>
   <td>${pill(r.result?.worst||'CLEAR')}</td>
   ${BATCH_COLS.map(c=>`<td><button type="button" class="cellBtn" onclick="openBatchCell('${esc(r.id)}','${c.id}')">${cellPill(r.result?.buckets?.[c.id]||[])}</button></td>`).join('')}
   <td><label class="inlineCheck" style="justify-content:center"><input type="checkbox" ${r.reviewed?'checked':''} onchange="toggleBatchReviewed('${esc(r.id)}',this.checked)"></label></td>
   <td><div class="row" style="gap:4px">${btn('精审',`openBatchInWorkbench('${esc(r.id)}')`,'outline')}${icon('trash-2',`removeBatchRow('${esc(r.id)}')`,'移除')}</div></td>
  </tr>`).join(''):`<tr><td colspan="${BATCH_COLS.length+6}" class="muted" style="text-align:center;padding:28px">无符合当前筛选条件的物料</td></tr>`}</tbody>
  <tfoot><tr><td></td><td class="colPin"><b>合计 ${shown.length} 条物料</b></td><td class="muted">${shown.length} SKU</td><td class="muted">${shown.filter(r=>r.result?.worst==='BLOCK').length} 高危</td>${colTotals.map(t=>`<td class="muted" style="text-align:center">${t||'—'}</td>`).join('')}<td class="muted" style="text-align:center">${shown.filter(r=>r.reviewed).length}/${shown.length}</td><td></td></tr></tfoot></table></div>`
  :`<article class="panel pad stack emptyState"><h2>多物料矩阵批量审查</h2><p class="dualCopy"><b>一行一个 SKU / 海报</b>，一列一个合规风险维度。点击任意命中格下钻原文定位与法条依据，全程约 30 秒即可完成整批初筛。</p><div class="row wrap">${btn(I('plus')+' 粘贴批量文案','addBatchDialog()','primary')}${btn('加载 5 条示例物料','loadBatchSamples()','outline')}</div></article>`
 const bulkBar=batchSelected.size?`<div class="bulkBar" role="region" aria-label="批量操作"><span>已选 <b>${batchSelected.size}</b> 条</span>
  ${btn('标为已核验','bulkMarkReviewed(true)','bulkBtn')}${btn('取消核验','bulkMarkReviewed(false)','bulkBtn')}
  <select class="bulkSel" aria-label="批量修改品类" onchange="bulkChangeProfile(this.value);this.value=''"><option value="">批量改品类…</option>${Object.entries(profiles).map(([k,[n]])=>`<option value="${k}">${k} · ${n}</option>`).join('')}</select>
  ${btn('导出所选','exportSelectedBatchCsv()','bulkBtn')}${btn('删除','bulkRemoveBatch()','bulkBtn danger')}
  ${icon('x','batchSelected.clear();draw()','取消选择','bulkBtn')}</div>`:''
 return `<div class="cHead"><div class="row"><span class="microMeta">TABULAR · ${total} SKUs</span><b>批量审查</b></div><div></div>
 <div class="row" style="justify-content:end"><input id="batchImport" type="file" accept=".csv,.txt,text/csv,text/plain" hidden onchange="importBatchFile(this.files[0]);this.value=''">${btn('导入 CSV/TXT',"$('#batchImport').click()",'outline')}${btn(I('download')+' 导出矩阵 CSV','exportBatchCsv()','outline')}${btn(I('plus')+' 批量添加','addBatchDialog()','primary')}</div></div><hr>
 <div class="bar wrap"><div><h1>多物料批量矩阵审查</h1><small>共 ${total} 条物料　·　高危 ${blockCnt} 条　·　已核验锁定 ${doneCnt} / ${total}</small></div>${total?`<div class="row">${btn('重置示例','loadBatchSamples()','outline')}${btn('清空列表','clearBatch()','outline')}</div>`:''}</div>
 ${riskStrip}${filterBar}${table}${bulkBar}`
}
