function statSheets(rows){
 const header=['版本数','通过','退回','进行中','通过率','平均小时','曾超时','当前超时',...riskNames]
 const summary=parts=>{
  const s=totals(parts)
  return [s.count,s.passed,s.returned,s.active,s.rate,s.avg,s.over,s.late,...s.risk]
 }
 const filters=Object.entries(dimensions).map(([k,label])=>label+'＝'+(statFilter[k]||'全部')).join('　')
 const info=[['筛选与统计口径','说明'],['生成时间',chinaTime(statsAt)+' 北京时间'],['权限范围',identity?.name||'本机单人模式'],['筛选条件',filters],['归档日期',(statFilter.from||'不限')+' 至 '+(statFilter.to||'不限')],['当前节点时限',approvalHours+' 小时'],['片段读取失败',rows.filter(r=>!r.fragments).length+' 版'],...aggregateNotes.map((n,i)=>['口径 '+(i+1),n])]
 const sheets=[['统计总览',[['范围',...header],['当前筛选',...summary(rows)]]]]
 for(const [key,name] of Object.entries({...dimensions,month:'月份',day:'日期'})){
  const groups=breakdown(rows,key).filter(g=>key!=='department'||!statFilter.department||g.name===statFilter.department)
  sheets.push([name+'统计',[[name,...header],...groups.map(g=>[g.name,...summary(g.rows)])]])
 }
 const base=['品牌','产品','SKU','标题','版本','归档时间']
 const version=r=>[r.brand,r.product,r.sku,r.title,'V'+pad(r.version),chinaTime(r.created)]
 sheets.push(['高频风险宣称',[['宣称','涉及版本数','出现次数','人工确认次数'],...frequentClaims(rows,confirmedOnly).map(c=>[c.name,c.rows.length,c.count,c.confirmed])]])
 info.push(['高频榜',confirmedOnly?'仅人工确认':'高危及人工确认'])
 sheets.push(['项目明细',[[...base,'审批状态','审批小时','曾超时','当前超时',...riskNames,'版本ID'],...rows.map(r=>[...version(r),flowState(r.flow),elapsedHours(r.flow),r.flow.over?'是':'否',r.flow.late?'是':'否',...(r.fragments?r.risks:[null,null,null,null]),r.id])]])
 sheets.push(['审批节点',[[...base,'部门','开始时间','结束时间','节点状态','审批小时','曾超时','当前超时','版本ID'],...rows.flatMap(r=>r.nodes.flatMap((n,i)=>{
  const dep=departments[i+1]
  if(statFilter.department&&statFilter.department!=='市场'&&dep!==statFilter.department)return []
  return [[...version(r),dep,chinaTime(n.start),n.end==null?'':chinaTime(n.end),flowState(n),elapsedHours(n),n.over?'是':'否',n.late?'是':'否',r.id]]
 }))]])
 sheets.push(['风险明细',[[...base,'片段序号','宣称','风险等级','处理决定','版本ID'],...rows.flatMap(r=>(r.fragments||[]).filter(i=>i.decision!=='已忽略'&&(riskLevels.includes(i.status)||i.decision==='已确认')).map(i=>[...version(r),i.i+1,i.q,labels[i.status]||i.status,i.decision||'未处理',r.id]))]])
 sheets.push(['统计口径',info])
 return sheets
}
// Inline strings keep imported advertising text literal, including leading "=".
function statsWorkbook(sheets){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships'
 const type='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const files={}
 const put=(name,xml)=>files[name]=fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+xml)
 const cellText=v=>esc(String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').slice(0,32767))
 const col=i=>String.fromCharCode(65+i)
 const each=fn=>sheets.map(([name],i)=>fn(name,i+1)).join('')
 put('[Content_Types].xml',`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/>${each((_,n)=>'<Override PartName="/xl/worksheets/sheet'+n+'.xml" ContentType="'+type+'worksheet+xml"/>')}</Types>`)
 put('_rels/.rels',`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`)
 put('xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${each((name,n)=>'<sheet name="'+name+'" sheetId="'+n+'" r:id="rId'+n+'"/>')}</sheets></workbook>`)
 put('xl/_rels/workbook.xml.rels',`<Relationships xmlns="${pkg}"><Relationship Id="styles" Type="${rel}/styles" Target="styles.xml"/>${each((_,n)=>'<Relationship Id="rId'+n+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+n+'.xml"/>')}</Relationships>`)
 put('xl/styles.xml',`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="等线"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="等线"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5147DA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFill="1" applyFont="1"/><xf xfId="0" numFmtId="10" applyNumberFormat="1"/><xf xfId="0" numFmtId="2" applyNumberFormat="1"/><xf xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
 sheets.forEach(([name,rows],i)=>{
  if(rows.length>1048576)throw Error('明细超过 Excel 行数限制，请缩小日期范围')
  const headers=rows[0]
  const widths=headers.map(k=>k==='说明'?104:k==='宣称'?52:k==='版本ID'?42:/时间|标题|产品|品牌|SKU|口径/.test(k)?26:16)
  const columns=widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')
  const body=rows.map((row,y)=>'<row r="'+(y+1)+'" ht="'+(name==='统计口径'?44:24)+'" customHeight="1">'+row.map((v,x)=>{
   if(v==null)return ''
   const ref=col(x)+(y+1)
   if(typeof v==='number')return '<c r="'+ref+'" s="'+(headers[x]==='通过率'?2:headers[x].endsWith('小时')?3:0)+'"><v>'+v+'</v></c>'
   return '<c r="'+ref+'" s="'+(!y?1:name==='统计口径'?4:0)+'" t="inlineStr"><is><t xml:space="preserve">'+cellText(v)+'</t></is></c>'
  }).join('')+'</row>').join('')
  put('xl/worksheets/sheet'+(i+1)+'.xml',`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:${col(headers.length-1)}${rows.length}"/></worksheet>`)
 })
 return fflate.zipSync(files)
}
async function exportStats(){
 try{
  if(!await loadStats()||view!=='stats')return
  draw()
  const bytes=statsWorkbook(statSheets(filterStats(statsData,statFilter)))
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  link.download='明鉴-审查统计-'+chinaDay(statsAt)+'.xlsx'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }catch(e){toast(e.message)}
}
