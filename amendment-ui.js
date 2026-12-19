function compareForm(){
 const fields=['旧版全文','新版全文'].map((name,i)=>`<label>${name}<textarea name="${i?'after':'before'}" required placeholder="第一条　……&#10;第二条　……"></textarea></label>`)
 dialog('比对法规条文',`<form class="stack articlePanel" onsubmit="event.preventDefault();compareLaw(this)">
 <label>法规来源<select name="key">${ruleOptions(Object.fromEntries(Object.entries(book.sources).map(([k,s])=>[k,s.title])),'ad')}</select></label>
 <div class="articlePair">${fields.join('')}</div>
 <p>每条另起一行，保留“第九条”或“第9条”等条号。按条号对照，缺失条号会标为废止候选。条号重排、引用和生效日期请人工核实。</p>
 <label class="row"><input required type="checkbox" name="complete">我已核实两份文本属于所选法规，均为完整版本</label>
 <button class="primary">生成比对并通知复核</button></form>`)
}
async function compareLaw(form){
 const f=new FormData(form),b=form.querySelector('button.primary')
 b.disabled=true
 try{
  const {id}=await teamCall('rules.compare',{key:f.get('key'),before:f.get('before'),after:f.get('after'),complete:f.has('complete')})
  await openRules(1,id)
 }catch(e){alert(e.message)}finally{b.disabled=false}
}
function revisionRow(c,i){
 const count=t=>c.diff.filter(x=>x.kind===t).length
 return `<div class="panel pad bar wrap"><div><b>${esc(book.sources[c.key].title)}</b>
 <small>${lawDate(c.at)} · ${c.vendor} · 新增 ${count('新增')} / 修改 ${count('修改')} / 废止 ${count('废止')} · ${c.projects.length} 个可见版本</small></div>
 <div class="row"><span class="pill ${c.release?'r3':'r1'}">${c.stage} ${c.release||''}</span>${btn('条款比对','lawDetail('+i+')','outline')}</div></div>`
}
function diffText(a,b){
 let i=0,j=0
 while(i<a.length&&a[i]===b[i])i++
 while(j<Math.min(a.length,b.length)-i&&a.at(-1-j)===b.at(-1-j))j++
 return a?esc(a.slice(0,i))+'<mark>'+esc(a.slice(i,a.length-j))+'</mark>'+esc(a.slice(a.length-j)):'—'
}
function proposalRow(p,i){
 return `<details class="planRow"><summary>${p.id} · ${esc(p.name)}　${esc(p.why)}</summary>
 <div class="stack pad"><div class="row wrap"><label>策略<select name="mode${i}">${ruleOptions({apply:'采用',disable:'停用',skip:'不采纳'},p.enabled?'apply':'disable')}</select></label>
 <label>风险处理<select name="action${i}">${ruleOptions(Object.fromEntries(Object.entries(labels).slice(0,4)),p.action)}</select></label>
 <label class="grow">关键词（｜分隔）<input name="hints${i}" value="${esc(p.hints.join('｜'))}" placeholder="新增宣称规则请填写"></label></div>
 <div class="row wrap">${Object.entries(book.categories).map(([k,v])=>`<label class="row"><input type="checkbox" name="cat${i}" value="${k}" ${p.categories.includes(k)?'checked':''}>${v.split(/[（，]/)[0]}</label>`).join('')}</div>
 <label>修订建议<textarea name="remedy${i}">${esc(p.remedy)}</textarea></label></div></details>`
}
function showPatch(list){
 return list.map(r=>`<div class="pad"><b>${r.id} · ${esc(r.name)}</b>　${r.enabled?pill(r.action):'停用'}
 <p>${esc(r.remedy)}</p><small>${esc(r.categories.join(' / '))}　${esc(r.hints.join('、'))}</small></div>`).join('')||'<p>本次不调整规则，不发布新版本。</p>'
}
function revisionDetail(i){
 const c=ruleState.changes[i],s=book.sources[c.key],role=identity?.role
 const stale=c.stage==='待法务审批'&&book.version!==c.base
 const submit=role==='法规'&&(['待法规审批','已退回'].includes(c.stage)||stale)
 const approve=role==='法务'&&c.stage==='待法务审批'&&!stale
 const rows=c.batch?.rows||[],failed=rows.filter(r=>r.status==='失败').length
 const versions=new Map(c.projects.map(p=>[p.id,p.rules]))
 for(const row of rows)if(!versions.has(row.project))versions.set(row.project,[])
 dialog(s.title,`<div class="stack articlePanel"><div class="bar wrap"><span class="pill r2">${c.stage}　${c.release||''}</span><small>${lawDate(c.at)} · ${esc(c.vendor)} · v${c.version}</small><a href="${s.url}" target="_blank" rel="noreferrer">核对原文 ↗</a></div>
 <div class="articlePair muted"><b>旧版条文</b><b>新版条文</b></div>
 ${c.diff.map(d=>`<div class="articleChange"><div class="row wrap"><span class="pill r${d.kind==='新增'?3:d.kind==='废止'?0:1}">${d.kind}</span><b>第${d.no}条${d.changedItems.length?' · 第 '+d.changedItems.join('、')+' 项':''}</b><small>${c.rules.filter(r=>r.numbers.includes(d.no)).map(r=>r.id).join('、')||'无直接引用'}</small></div>
 <div class="articlePair"><p>${diffText(d.old,d.text)}</p><p>${diffText(d.text,d.old)}</p></div></div>`).join('')}
 <p>按条号和可识别的分项匹配。缺条可能由重编号引起，请核对废止依据、替代条款与实施日期。</p>
 <div class="bar wrap"><h2>历史影响与重审 · ${versions.size} 个可见版本</h2>${btn('刷新进度',"openRules(1,'"+c.id+"')",'outline')}</div>
 ${c.failed.length?'<p>影响扫描有 '+c.failed.length+' 份可见档案读取失败。</p>':''}
 ${c.batch?`<div class="bar"><span>${c.batch.status} · 完成 ${rows.filter(r=>r.status==='已重审').length} / ${rows.length} · 失败 ${failed}</span>${failed||c.batch.status==='扫描失败'?btn('重试失败项','revisionAction('+i+",'retry')",'outline'):''}</div>`:''}
 ${[...versions].map(([id,rules])=>{
  const m=versionFor(id),job=rows.find(x=>x.project===id)
  return m?`<div class="bar wrap"><div>${esc(projectName(m))} · V${pad(m.version)}<small>${esc(rules.join('、'))}　${job?.status||''}</small></div><div class="row">${job?.status==='已重审'?btn('重审报告',"rerunReport('"+id+"','"+c.id+"')",'primary'):''}${btn('原审查','modal.close();restoreVersion('+historyRows.indexOf(m)+')','outline')}</div></div>`:''
 }).join('')}
 <hr><h2>规则修订建议</h2>
 ${stale?'<p>生效版本已变化，需法规重新提交。</p>':''}
 ${ruleState.single?'<p>当前为单人模式。启用团队后，由法规和法务分别审批。</p>':''}
 <form id="revision" class="stack rbForm" onsubmit="return false">
 ${submit?'<p>展开逐条调整。新增宣称规则需填写关键词或选择不采纳。提交后法务将核对最终方案。</p>'+c.options.map(proposalRow).join(''):c.patch?showPatch(c.patch):c.options.map(p=>'<div><b>'+p.id+' · '+esc(p.name)+'</b>　'+esc(p.why)+'<p>'+esc(p.remedy)+'</p></div>').join('')}
 ${!c.options.length&&!c.patch?'<p>未匹配当前规则，请核查历史引用及是否需要另行补充规则。</p>':''}
 ${c.audit.map(a=>'<p>'+esc(lawDate(a.at)+' · '+a.role+' · '+a.actor+' · '+a.stage+'　'+a.note)+'</p>').join('')}
 ${submit||approve?'<textarea name="note" placeholder="审批意见及生效依据" maxlength="500"></textarea>':''}
 <div class="row wrap">${submit?btn('法规通过并送法务',"revisionAction("+i+",'submitRevision')",'primary'):approve?btn('退回修改',"revisionAction("+i+",'rejectRevision')",'outline')+btn(c.patch.length?'法务通过并发布重审':'确认无需修订',"revisionAction("+i+",'approveRevision')",'primary'):''}</div></form></div>`)
 if(c.batch&&(c.batch.status==='准备中'||rows.some(r=>r.status==='排队中'))){
  const panel=modal.querySelector('.articlePanel')
  setTimeout(async()=>{
   if(!modal.open||!panel.isConnected)return
   try{
    const state=await teamCall('rules.state'),next=state.changes.find(x=>x.id===c.id)
    if(!next||!modal.open||!panel.isConnected)return
    const top=modal.scrollTop
    ruleState.changes[i]=next
    revisionDetail(i)
    modal.scrollTop=top
   }catch(e){toast(e.message)}
  },1800)
 }
}
async function revisionAction(i,op){
 const c=ruleState.changes[i],f=new FormData($('#revision'))
 const data={id:c.id,rev:c.rev,version:book.version,note:f.get('note')}
 if(op==='submitRevision')data.edits=c.options.map((p,j)=>({id:p.id,skip:f.get('mode'+j)==='skip',enabled:f.get('mode'+j)==='apply',action:f.get('action'+j),categories:f.getAll('cat'+j),remedy:f.get('remedy'+j).trim(),hints:f.get('hints'+j).split(/[｜|]/).map(t=>t.trim()).filter(Boolean)}))
 if(op==='approveRevision'&&c.patch.length&&!confirm('确认发布上述修订并自动批量重审受影响的历史版本？'))return
 try{await teamCall('rules.'+op,data);await openRules(1,c.id)}catch(e){alert(e.message)}
}
async function rerunReport(projectId,change){
 try{
  const {rows}=await teamCall('rules.results',{project:projectId})
  const list=rows.filter(r=>!change||r.change===change)
  dialog('法规重审报告 · '+projectName(versionFor(projectId)),`<div class="stack articlePanel"><p>复用归档文案和 OCR 文本运行本地规则。人工事实、原图语义及证据有效性须另行核实。原审批与报告保持不变。</p>
  ${list.map(({result:r,status,n})=>{
   if(!r)return '<p>R'+n+' · '+status+'</p>'
   const show=items=>items.map(a=>'<div><b>'+esc(a.id+' · '+a.name)+'</b> '+pill(a.status)+'<p>'+esc(a.q)+'</p><small>'+esc(a.remedy)+'</small></div>').join('<hr>')||'无命中'
   return `<h3>v${esc(r.previous)} → v${esc(r.version)} · ${lawDate(r.at)}</h3><div class="articlePair">${[r.before,r.after].map((items,j)=>'<section class="stack"><b>'+(j?'重审':'原审')+' · 高危 '+items.filter(x=>x.status==='BLOCK').length+' 项</b>'+show(items)+'</section>').join('')}</div>`
  }).join('')||'<small>该版本暂无重审记录。</small>'}${change?btn('返回条款比对',"openRules(1,'"+change+"')",'outline'):''}</div>`)
 }catch(e){alert(e.message)}
}
