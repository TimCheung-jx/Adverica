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
let batchRows=[]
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
 if(confirm('清空所有批量物料？')){batchRows=[];draw()}
}
function batchPage(){
 const highCnt=batchRows.filter(r=>r.result?.worst==='BLOCK').length
 const doneCnt=batchRows.filter(r=>r.reviewed).length
 const table=batchRows.length
  ?`<div class="panel batchWrap"><table class="batchTable"><thead><tr><th class="colPin">物料 / SKU</th><th>品类</th><th>综合风险</th>${BATCH_COLS.map(c=>`<th>${c.label}</th>`).join('')}<th>核验</th><th>操作</th></tr></thead>
  <tbody>${batchRows.map(r=>`<tr class="${r.reviewed?'isReviewed':''}">
   <td class="colPin"><b>${esc(r.title)}</b><small class="clip" style="max-width:210px" title="${esc(r.text)}">${esc(r.text)}</small></td>
   <td><select aria-label="品类" onchange="changeBatchProfile('${esc(r.id)}',this.value)">${Object.entries(profiles).map(([k,[n]])=>`<option value="${k}" ${r.profile===k?'selected':''}>${k} · ${n}</option>`).join('')}</select></td>
   <td>${pill(r.result?.worst||'CLEAR')}</td>
   ${BATCH_COLS.map(c=>`<td><button type="button" class="cellBtn" onclick="openBatchCell('${esc(r.id)}','${c.id}')">${cellPill(r.result?.buckets?.[c.id]||[])}</button></td>`).join('')}
   <td><label class="inlineCheck" style="justify-content:center"><input type="checkbox" ${r.reviewed?'checked':''} onchange="toggleBatchReviewed('${esc(r.id)}',this.checked)"></label></td>
   <td><div class="row" style="gap:4px">${btn('精审',`openBatchInWorkbench('${esc(r.id)}')`,'outline')}${icon('trash-2',`removeBatchRow('${esc(r.id)}')`,'移除')}</div></td>
  </tr>`).join('')}</tbody></table></div>`
  :`<article class="panel pad stack" style="align-items:center;padding:42px 20px;text-align:center"><h2>多物料矩阵批量审查（Tabular Review）</h2><p class="muted">一行一个 SKU / 海报 / 详情页文案，一列一个合规风险维度。点击任意单元格下钻查看原文定位、法条依据与改写建议。</p><div class="row wrap">${btn('加载 5 条示例物料','loadBatchSamples()','outline')}${btn(I('plus')+' 粘贴批量文案','addBatchDialog()','primary')}</div></article>`
 return `<div class="cHead"><div class="row"><b>明鉴 Adverica</b>${I('chevron-right')} 批量审查</div><div></div>
 <div class="row" style="justify-content:end"><input id="batchImport" type="file" accept=".csv,.txt,text/csv,text/plain" hidden onchange="importBatchFile(this.files[0]);this.value=''">${btn('导入 CSV/TXT',"$('#batchImport').click()",'outline')}${btn(I('download')+' 导出矩阵 CSV','exportBatchCsv()','outline')}${btn(I('plus')+' 批量添加','addBatchDialog()','primary')}</div></div><hr>
 <div class="bar wrap"><div><h1>多物料批量矩阵审查</h1><small>共 ${batchRows.length} 条物料　·　高危 ${highCnt} 条　·　已核验锁定 ${doneCnt} / ${batchRows.length}</small></div>${batchRows.length?`<div class="row">${btn('重置示例','loadBatchSamples()','outline')}${btn('清空列表','clearBatch()','outline')}</div>`:''}</div>
 ${table}`
}
