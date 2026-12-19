const statsIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="M3 3v18h18M8 16v-5m5 5V5m5 11V8"/></svg>'
const statsButton=()=>btn(statsIcon+' 数据看板','openStats()','outline')
const statColors=['#e95b76','#ecaa42','#7369dc','#55b5b2']
let statsData=[],statsAt=0,statFilter={},period='month',groupKey='brand',confirmedOnly=false,statLinks=[],statsRequest=0
function clearStats(){
 statsRequest++;statsData=[];statLinks=[];statFilter={}
 if(view==='stats')main.innerHTML=''
}
async function loadStats(){
 const request=++statsRequest
 const records=await (await archiveRequest('/stats')).json()
 await refreshTeam()
 if(request!==statsRequest)return false
 setHistory(records)
 statsAt=Date.now()
 statsData=statsRows(records,tasks,statsAt,approvalHours)
 return true
}
async function openStats(){
 try{
  if(!await loadStats())return
  if(view==='stats')draw()
  else go('stats')
 }catch(e){toast(e.message)}
}
function statsFilterUI(){
 const selects=Object.entries(dimensions).map(([key,label])=>{
  const values=key==='department'?departments:[...new Set(statsData.map(r=>r[key]))].sort((a,b)=>a.localeCompare(b,'zh'))
  return '<select aria-label="'+label+'" name="'+key+'"><option value="">全部'+label+'</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(statFilter[key]===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'
 }).join('')
 return `<form class="statsFilters panel" onchange="applyStatsFilter(this)" onsubmit="return false">${selects}<div class="row"><input type="date" name="from" aria-label="开始日期" value="${statFilter.from||''}"> 至 <input type="date" name="to" aria-label="结束日期" value="${statFilter.to||''}"></div>${btn('重置','statFilter={};draw()','accent')}</form>`
}
function applyStatsFilter(form){
 const f=Object.fromEntries(new FormData(form))
 if(f.from&&f.to&&f.from>f.to){toast('开始日期不能晚于结束日期');draw();return}
 statFilter=f;draw()
}
function statAction(name,rows,focus){
 const i=statLinks.push({name,rows,focus})-1
 return 'showProjects('+i+')'
}
function metricTiles(rows,s){
 const closed=rows.filter(r=>r.flow.end!=null)
 const cards=[
  ['审查版本',s.count,new Set(rows.map(familyKey)).size+' 个项目 · '+s.active+' 个审批中',rows],
  ['高危片段',s.risk[0],rows.filter(r=>r.risks[0]).length+' 个版本涉及高危',rows.filter(r=>r.risks[0])],
  ['审批通过率',percentage(s.rate),s.passed+' 通过 · '+s.returned+' 退回',closed],
  ['平均审批时长',hoursText(s.avg),'基于 '+s.closed+' 个已办结版本',closed],
  ['超时版本',s.over,'当前仍超时 '+s.late+' 个',rows.filter(r=>r.flow.over)]]
 return '<div class="statTiles">'+cards.map(([name,value,note,subset])=>btn('<div class="bar">'+name+I('arrow-up-right')+'</div><strong>'+value+'</strong><small>'+note+'</small>',statAction(name,subset),'panel statTile')).join('')+'</div>'
}
function statTrend(rows){
 const parts=breakdown(rows,period),peak=Math.max(1,...parts.map(p=>p.rows.length))
 const bars=parts.map(p=>{
  const high=p.rows.filter(r=>r.risks[0]).length
  return btn('<div class="columnSpace"><div style="height:'+p.rows.length/peak*100+'%"><b>'+p.rows.length+'</b><i style="height:'+high/p.rows.length*100+'%"></i></div></div><small>'+p.name.slice(2)+'</small>',statAction(p.name,p.rows),'trendBar',p.name+' · '+p.rows.length+' 版 · 高危 '+high+' 版')
 }).join('')
 return `<section class="panel pad"><div class="bar"><h2>审查数量趋势</h2><div class="seg">${btn('按日',"period='day';draw()",period==='day'?'on':'')}${btn('按月',"period='month';draw()",period==='month'?'on':'')}</div></div>
 <small>归档时间 · 仅显示有审查的时段　<span class="purpleDot">●</span> 全部版本　<span class="roseDot">●</span> 含高危版本</small><div class="trendBars ${period}">${bars||'暂无记录'}</div></section>`
}
function riskChart(rows,s){
 const total=s.risk.reduce((a,b)=>a+b,0)
 let start=0
 const stops=s.risk.map((n,i)=>{
  const prev=start;start+=100*n/(total||1)
  return statColors[i]+' '+prev+'% '+start+'%'
 })
 return `<section class="panel pad"><div class="bar"><h2>风险分布</h2><small>按片段计数</small></div><div class="riskBody"><div class="riskRing" style="background:${total?'conic-gradient('+stops.join(',')+')':'#eef0f7'}"><div><strong>${total}</strong><small>风险片段</small></div></div>
 <div class="grow">${s.risk.map((n,i)=>btn('<span style="color:'+statColors[i]+'">●</span><span class="grow">'+riskNames[i]+'</span><b>'+n+'</b><small>'+percentage(total?n/total:null)+'</small>',statAction(riskNames[i],rows.filter(r=>r.risks[i]),r=>r.fragments.find(f=>f.status===riskLevels[i]&&f.decision!=='已忽略')?.i),'legendRow')).join('')}</div></div></section>`
}
function claimChart(rows){
 const list=frequentClaims(rows,confirmedOnly)
 return `<section class="panel pad"><div class="bar wrap"><h2>高频风险宣称</h2><div class="seg">${btn('高危及确认','confirmedOnly=false;draw()',!confirmedOnly?'on':'')}${btn('仅人工确认','confirmedOnly=true;draw()',confirmedOnly?'on':'')}</div></div><small>按涉及版本数排序 · 点击查看原稿</small><div class="statScroll">${list.map(c=>btn('<span class="clip">'+esc(c.name)+'</span><span class="statTrack"><i style="width:'+100*c.rows.length/list[0].rows.length+'%"></i></span><b>'+c.rows.length+' 版</b>',statAction(c.name,c.rows,r=>r.flags.find(f=>claimKey(f.q)===claimKey(c.name)&&(!confirmedOnly||f.decision==='已确认'))?.i),'rankLine',c.name+' · '+c.count+' 次')).join('')||'<p>未发现符合条件的宣称</p>'}</div></section>`
}
function groupChart(rows){
 const groups=breakdown(rows,groupKey).filter(g=>groupKey!=='department'||!statFilter.department||g.name===statFilter.department)
 return `<section class="panel pad"><div class="bar wrap"><h2>分组表现</h2><div class="seg">${Object.entries(dimensions).map(([k,v])=>btn(v,"groupKey='"+k+"';draw()",groupKey===k?'on':'')).join('')}</div></div>
 <div class="statScroll"><div class="groupLine muted"><span>${dimensions[groupKey]}</span><span>版本数</span><span>通过率</span><span>平均时长</span><span>超时</span></div>${groups.map(g=>{
  const s=totals(g.rows)
  return btn('<b class="clip">'+esc(g.name)+'</b><span>'+s.count+'</span><span>'+percentage(s.rate)+'</span><span>'+hoursText(s.avg)+'</span><span>'+s.over+'</span>',statAction(g.name,g.rows),'groupLine',g.name)
 }).join('')}</div></section>`
}
function statsPage(){
 const rows=filterStats(statsData,statFilter),s=totals(rows)
 const missing=rows.filter(r=>!r.fragments).length
 statLinks=[]
 return `<div class="stack stats"><div class="bar wrap"><div><h1>审查数据看板</h1><small>${chinaTime(statsAt)} · 北京时间 · 仅统计可访问的归档版本</small></div>
 <div class="row wrap">${btn('项目档案','openProjects()','outline')}${identity?taskButton():''}${btn('统计口径','statsHelp()','outline')}${icon('refresh-cw','openStats()','刷新看板','outline')}${btn(I('download')+' 导出 Excel','exportStats()','primary')}</div></div>
 ${statsFilterUI()}${missing?'<p class="late">'+missing+' 个版本无法读取片段，风险及宣称统计不完整。</p>':''}
 ${metricTiles(rows,s)}
 ${rows.length?`<div class="statGrid">${statTrend(rows)}${riskChart(rows,s)}${groupChart(rows)}${claimChart(rows)}</div>`:'<section class="panel pad"><h2>没有符合条件的审查版本</h2><p>请调整筛选条件或在完成审查后保存版本。草稿不计入统计。</p></section>'}
 <small>点击指标、图表或分组可下钻。高频风险宣称属于审查线索，需要人工核实。部门按参与流程统计，同一版本可能涉及多个部门。</small></div>`
}
function statsHelp(){
 dialog('统计口径',aggregateNotes.map(n=>'<p class="pad">'+esc(n)+'</p>').join(''))
}
function showProjects(i){
 const g=statLinks[i]
 dialog(g.name+' · '+g.rows.length+' 个版本','<div class="stack drill">'+g.rows.map(r=>{
  const idx=historyRows.findIndex(m=>m.id===r.id)
  const focus=g.focus?.(r)??0
  const details=flowState(r.flow)+(r.flow.over?' · 超时':'')+' · '+hoursText(elapsedHours(r.flow))
  return '<div class="bar member wrap"><div><b>'+esc(projectName(r))+'</b><small>'+esc(r.title)+' · V'+pad(r.version)+' · '+r.day+'</small><small>'+details+' · 高危 '+(r.fragments?r.risks[0]:'未读取')+'</small></div><div class="row">'+(taskFor(r.id)?btn('审批记录','modal.close();openTeam(historyRows['+idx+'].id)','accent'):'')+btn('打开审查','modal.close();restoreVersion('+idx+',false,'+focus+')','outline')+'</div></div>'
 }).join('')+'</div>'+(g.rows.length?'':'没有对应版本'))
}
