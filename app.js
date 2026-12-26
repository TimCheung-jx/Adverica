const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const I=k=>icons[k]||''
const btn=(s,fn,c='',title='')=>`<button type="button" class="${c}" onclick="${fn}" title="${esc(title)}" ${title?'aria-label="'+esc(title)+'"':''}>${s}</button>`
const icon=(k,fn,t,c='')=>btn(I(k),fn,c,t)
const pill=z=>`<span class="pill r${({BLOCK:0,PROOF:1,REVIEW:2,TIP:2,EXEMPT:3,SATISFIED:3,SKIP:4,CLEAR:4})[z]}">${labels[z]}</span>`
const clause=r=>r.references.map(({source,clause})=>({title:book.sources[source].title+' · '+(/^\d/.test(clause)?'第'+clause+'条':clause),url:book.sources[source].url}))
const links=r=>clause(r).map(a=>`<a href="${a.url}" rel="noopener noreferrer" target="_blank">${esc(a.title)} ${I('arrow-up-right')}</a>`).join('<br>')
const units={sku:'产品',label:'包装',claim:'宣称'}
const bases={direct:'条款要求',screen:'内部初筛',policy:'企业风控'}
const pad=n=>String(n).padStart(2,'0')
const sample=profile=>({profile,title:profiles[profile][1],text:profiles[profile][2]})
let draft=sample('C'),run=null,view='input',index=0,ri=0,summary=false,timer,railCollapsed=window.innerWidth<=1100
const current=()=>run.items[index]
const pending=z=>['BLOCK','REVIEW','PROOF','TIP'].includes(z.result)
function toggleRail(){railCollapsed=!railCollapsed;document.body.classList.toggle('rail-min',railCollapsed);const t=$('.railToggle');if(t){t.innerHTML=I(railCollapsed?'chevron-right':'chevron-left');const lbl=railCollapsed?'展开侧边栏':'收起侧边栏';t.title=lbl;t.setAttribute('aria-label',lbl)}}
function toast(s){$('#notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',2800)}
function dialog(title,body){
 modal.innerHTML='<div class="bar dialogHead"><h2>'+esc(title)+'</h2>'+icon('x','modal.close()','关闭')+'</div>'+body
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function go(v){
 if(!run&&v!=='rules'&&v!=='stats'&&v!=='team'&&v!=='projects'&&v!=='input'&&v!=='mcp'&&v!=='models'&&v!=='batch'&&v!=='experience')return toast('请先输入文案并开始审查')
 view=v;draw();window.scrollTo(0,0)
}
function draw(){
 document.body.classList.toggle('rail-min',railCollapsed)
 const field=run?.input??draft
 const workbenchActive=['input','review','proof','edit'].includes(view)
 const item=(ic,label,fn,title,on=false,extra='')=>`<button type="button" class="railItem ${on?'on':''}" onclick="${fn}" title="${esc(title)}" aria-label="${esc(title)}">${ic}<span class="railLabel">${esc(label)}</span>${extra}</button>`
 const group=(name,items)=>`<div class="railGroup"><div class="railTitle">${name}</div>${items}</div>`
 const steps=[['input','文案输入'],['review','宣称核验'],['proof','证据核验'],['edit','改写稿']]
 main.innerHTML=`<aside class="rail stack" aria-label="主导航">
 <div class="railHead"><span class="railBrand"><span class="logo">${I('shield-check')}</span><span class="railLabel"><b>明鉴</b><small class="railSub">Adverica</small></span></span>${icon(railCollapsed?'chevron-right':'chevron-left','toggleRail()',railCollapsed?'展开侧边栏':'收起侧边栏','railToggle')}</div>
 ${group('工作台',item(I('scan-text'),'审查工作台',`go(${workbenchActive?`'${view}'`:(run?"'review'":"'input'")})`,'审查工作台',workbenchActive)+item(I('list-checks'),'批量审查',"go('batch')",'多物料批量矩阵审查',view==='batch')+(hosted?item(I('list-checks'),'协作审批','openTeam()','协作审批',view==='team')+item(I('folder-open'),'项目档案','openProjects()','项目管理',view==='projects')+item(statsIcon,'审查看板','openStats()','审查数据看板',view==='stats'):''))}
 ${group('合规资产',item(I('book-open'),hosted?'规则管理':'规则库',hosted?'openRules()':'library()',hosted?'规则管理':'规则库',view==='rules')+item(I('sparkles'),'经验库',"go('experience')",'过审经验库',view==='experience')+item(I('file-check-2'),'导出报告','report()','审查报告'))}
 ${group('系统设置',item(I('bot'),'大模型配置',"go('models')",'大模型供应商',view==='models')+item(I('plug'),'外部集成',"go('mcp')",'MCP 接口',view==='mcp'))}
 <div class="grow"></div>${themeToggle()}${langToggle()}<hr>
 <div class="railGroup railFoot">${item(I('circle-help'),'审查说明','help()','审查说明')}${item(I('trash-2'),'清空本次','clearAll()','清空本次审查')}</div></aside>
 <div class="cGrid stack">${view==='rules'?rulesPage():view==='stats'?statsPage():view==='team'?teamPage():view==='projects'?projectPage():view==='models'?modelPage():view==='mcp'?mcpPage():view==='batch'?batchPage():view==='experience'?experiencePage():`<div class="cHead"><div class="row" style="min-width:0"><span class="microMeta">PLAYBOOK v${esc(book.version)}</span><span class="clip cTitle">${view==='input'?'广告合规工作台':esc(field.title)}</span></div>
 <div class="seg">${steps.map(([v,t])=>btn(t,`go('${v}')`,v===view?'on':'')).join('')}</div>
 <div class="row" style="justify-content:end">${btn(I('search')+' <kbd>⌘K</kbd>','openCmdk()','cmdkTrigger','命令面板')}${view==='input'?modeButton()+btn(I('plug')+' MCP',"go('mcp')",'outline'):btn(I('shield-check')+' 审计','showAuditTrail()','outline','AI/MCP 审计轨迹')+btn(I('list-checks')+' 清单','checklist()','outline','产品与包装核验清单')}${view==='input'?'':btn(I('download')+' 导出报告','report()','primary')}</div></div><hr>
 ${hosted?projectBar():''}
 ${view==='input'?inputUI():view==='review'?modelNotice()+reviewUI():view==='proof'?proofUI():editUI()}`}
 <div class="bar muted"><span>© 2026 Tim Cheung · MITNC-1.0</span>${btn('规则初筛，发布前请人工核验 '+I('circle-help'),'help()','muted')}</div></div>`
 if(view==='models')mountModels()
 for(const el of main.querySelectorAll('.materialTabs button,.cHead .seg button,.flow button'))el.setAttribute('aria-pressed',el.classList.contains('on'))
 for(const el of main.querySelectorAll('.rail button'))el.dataset.tip=el.title
 if(view==='input'&&materialFile?.type.startsWith('image/')&&$('.drop')){
  const img=new Image(),url=URL.createObjectURL(materialFile)
  img.alt='待审物料预览'
  img.onload=img.onerror=()=>URL.revokeObjectURL(url)
  img.src=url;$('.drop .bigIcon').replaceWith(img)
 }
 if(view==='review'&&run.media)centerBox()
 const selectedTab=$('.tabs .on')
 if(selectedTab)selectedTab.parentNode.scrollLeft=selectedTab.offsetLeft-selectedTab.parentNode.firstElementChild.offsetLeft
 const active=$('.flow .on')
 if(active){const parent=active.parentNode;parent.scrollLeft=active.offsetLeft-parent.offsetLeft-parent.clientWidth/2+active.clientWidth/2}
 applyI18n()
}
function inputUI(){
 return `<div class="bar wrap intakeHead"><h1>广告与包装审查</h1>${materialTabs()}${run?btn('返回上次结果 '+I('arrow-right'),"go('review')",'outline'):''}</div>
 <div class="inputs">
 ${materialType!=='text'?fileInput():`<article class="panel stack"><div class="bar"><h2 class="row"><span class="bigIcon">${I('file-pen-line')}</span>广告原文</h2>${btn(I('trash-2')+' 清空文案','emptyText()','clearCopy')}</div>
 <textarea id="copy" aria-label="广告原文" placeholder="粘贴广告正文及相关角标、数据来源……" maxlength="6000" oninput="draft.text=this.value;counter()">${esc(draft.text)}</textarea>
 <div class="bar"><span class="muted" id="count">${draft.text.length} / 6000</span><span class="muted"><kbd>${navigator.platform.includes('Mac')?'⌘':'Ctrl'}</kbd> + <kbd>Enter</kbd> 开始审查</span></div><hr>
 <div class="samples row"><span class="muted">试用示例</span>${[['F','洗衣液'],['H','洗洁精'],['C','洗发露'],['T','牙膏'],['TK','儿童牙膏']].map(([p,n])=>btn(n,`loadSample('${p}')`,draft.text===profiles[p][2]?'on':'')).join('')}</div></article>`}
 <article class="panel stack"><h2 class="row"><span class="bigIcon">${I('settings-2')}</span>审查设置</h2>
 <label>项目名称<input id="title" maxlength="70" value="${esc(draft.title)}" placeholder="选填，留空时按品类命名" oninput="draft.title=this.value"></label>
 <label>产品属性<select id="profile" onchange="draft.profile=this.value;counter()">${Object.entries(profiles).map(([p,[n]])=>`<option value="${p}" ${draft.profile===p?'selected':''}>${n}</option>`).join('')}</select></label>
 <div class="preview" id="scope">${scopeUI()}</div>
 <p class="sub">按单个产品审查。洗涤与家清默认按普通清洁用途处理，消毒用途请单独选择。</p>
 <div class="foot stack">${btn(I('scan-text')+' 开始审查','start()','primary wide large')}<small class="row">${I('lock-keyhole')} ${selectedProvider<0?'规则初筛 · 不调用外部模型':'智能审查 · 确认后发送至 '+providers[selectedProvider].name}</small></div></article></div>`
}
function scopeUI(){
 const rules=book.rules.filter(r=>r.enabled!==false&&r.categories.includes(draft.profile[0]))
 return `<div class="bar"><b>适用规则</b><strong>${rules.length} 条</strong></div><div class="scopeCounts">${Object.entries(units).map(([k,v])=>`<div><span>${v}${k==='claim'?'初筛':'核验'}</span><b>${rules.filter(r=>r.unit===k).length}</b></div>`).join('')}</div>`

}
function counter(){
 if(!$('#count')){$('#scope').innerHTML=scopeUI();return}
 $('#count').textContent=draft.text.length+' / 6000';$('#scope').innerHTML=scopeUI()
 document.querySelectorAll('.samples .on').forEach(b=>b.classList.remove('on'))
}
function loadSample(p){
 if(draft.text.trim()&&!Object.values(profiles).some(a=>a[2]===draft.text)&&!confirm('替换当前输入的文案和项目名称？'))return
 draft=sample(p);draw()
}
function emptyText(){
 const field=$('#copy')
 if(!field.value)return
 if(!confirm('清空广告文案？项目名称和产品属性将保留。'))return
 draft.text=field.value=''
 counter();field.focus()
}
function clearAll(){
 if(!confirm('清空当前输入、审查记录和改写稿？'))return
 resetProject();materialType='text';materialFile=null;reportPages=[];run=null;draft={profile:'C',text:'',title:''};$('#paper').innerHTML='';modal.innerHTML='';go('input')
}
let starting=false
async function start(){
 if(starting)return
 const button=$('.inputs .primary')
 starting=true
 if(button){button.disabled=true;button.setAttribute('aria-busy','true')}
 try{await beginReview()}finally{
  starting=false
  if(button){button.disabled=false;button.removeAttribute('aria-busy')}
 }
}
async function beginReview(){
 if(materialType!=='text')return startMaterial()
 if(!draft.text.trim()||!/[\p{L}\p{N}]/u.test(draft.text)){toast('请先输入有效的广告文案');$('#copy')?.focus();return}
 if(draft.text.length>6000)return toast('单次文案请控制在 6000 字符以内')
 const input={...draft,title:draft.title.trim()||profiles[draft.profile][0]+'文案审查'}
 const i=selectedProvider
 if(!await syncRules())return
 if(!rechecking&&run?.ruleVersion===book.version&&selectedProvider<0&&run&&!run.media&&!run.ai&&JSON.stringify(input)===JSON.stringify(run.input))return go('review')
 if(run&&run.dirty&&!confirm('新审查会替换当前复核记录，请先导出需要保留的报告。继续吗？'))return
 const base=analyze(input)
 finishReview(base)
 if(typeof logAudit==='function')logAudit('启动本地规则审查',`${profiles[input.profile][0]} · 规则库 v${book.version} · 命中 ${run.items.length} 片段`)
 index=ri=0;summary=false;go('review')
 if(i>=0)intelligentReview(run,i)
}
function pick(i,j=0){if(run.media)pageIndex=run.items[i].tile;index=i;ri=j;summary=false;go('review')}
function highlight(it){
 const {text}=run.input,a=it.start,b=a+it.q.length
 return (a>48?'…':'')+esc(text.slice(Math.max(0,a-48),a))+'<mark>'+esc(it.q)+'</mark>'+esc(text.slice(b,b+48))+(text.length>b+48?'…':'')
}
function reviewUI(){
 const items=run.items, n=items.length,sel=current()
 const done=items.filter(it=>it.decision).length
 const next=items.findIndex((_,j)=>!items[(index+1+j)%n].decision)
 const title=`<div class="bar wrap"><div><h1>${run.media?formats[run.media.type]:'宣称'}核验</h1><small>${profiles[run.input.profile][0]}　·　${n} 个匹配片段　·　${items.filter(i=>i.status==='BLOCK').length} 项高危　·　已处理 ${done} / ${n}</small></div>
 <div class="row wrap">${n?(next<0?'<span class="pill r3">已全部处理</span>':btn('下一未处理 '+I('arrow-right'),'pick('+((index+1+next)%n)+')','outline')):''}<div class="seg">${btn('审查摘要','summary=true;draw()',summary?'on':'')}${btn('证据对照','summary=false;draw()',!summary?'on':'')}</div>
 ${n&&!summary?icon('chevron-left',`pick(${(index+n-1)%n})`,'上一项','outline')+icon('chevron-right',`pick(${(index+1)%n})`,'下一项','outline'):''}</div></div>`
 if(run.media&&(!n||(!summary&&pageIndex!==sel?.tile)))return mediaSummary()
 if(!n)return title+'<article class="panel pad stack"><h2>未命中已配置的宣称主题</h2><p>请核对产品分类、隐含语义与下方原文。未命中不表示合规，仍需人工核验。</p><div class="paper context">'+esc(run.input.text)+'</div><div class="row">'+btn('核验产品信息','checklist()','outline')+btn('编辑文案',"go('input')",'primary')+'</div></article>'
 if(summary)return title+'<article class="panel pad stack"><h2>按原文顺序核对</h2>'+items.map((it,i)=>btn(pill(it.status)+'<b>'+esc(it.q)+'</b><span>'+it.hits.length+' 条检查　'+(it.decision||'待处理')+'</span>'+I('chevron-right'),`pick(${i})`,'listrow')).join('')+'</article>'
 const z=sel.hits[ri]||sel.hits[0]
 const code=sel.status==='BLOCK'?0:sel.status==='PROOF'?1:2
 const proofStatus=run.proofs?.docs.length&&topProof(proofRows(sel))
 const chosen=sel.proposed??sel.replacement??suggestion(sel)
 return title+`<div class="flow">${items.map((it,i)=>btn('<div class="bar">'+pill(it.status)+'<span class="muted">'+pad(i+1)+'</span></div><h3>'+esc(it.q)+'</h3><small>'+esc(it.decision||it.hits[0].name)+'</small>',`pick(${i})`,(i===index?'on ':'')+(it.decision?'resolved':''))).join('')}</div>
 <div class="compare r${code} ${run.media?'imageReview':''}">${run.media?artwork():`<article class="stack panel"><div class="bar"><h2 class="row">${I('scan-text')} 广告原文</h2>${btn('查看全文 '+I('zoom-in'),'fullText()','outline')}</div>
 <div class="paper"><small>片段 ${pad(index+1)}　/　第 ${run.input.text.slice(0,sel.start).split('\n').length} 行</small><h1><mark>${esc(sel.q)}</mark></h1><div class="context">${highlight(sel)}</div></div>
 <div class="bar muted"><span>按原稿定位 · 修改后请重新审查</span>${btn('编辑原稿 '+I('arrow-up-right'),"go('input')")}</div></article>`}
 <article class="stack panel"><div class="bar"><h2 class="row">${I('file-check-2')} 审查依据</h2>${sel.visual?btn('核验清单','checklist()','outline'):btn((hours(sel)!==null?'核对时长':'核验事实')+' '+I('list-checks'),'verify()','outline')}</div>
 ${run.media?`<div class="hint blurb">${esc(sel.q)} · ${sel.visual?'画面提示，须人工复核':'OCR 识别'}</div>`: ''}<div class="paper"><div class="bar"><small>${z.id}　·　${bases[z.basis]}</small>${pill(z.result)}</div><h2 style="margin:10px 0">${z.name}</h2>${sel.hours!=null?'<b class="accent">宣称 '+hours(sel)+' 小时 · 报告支持 '+sel.hours+' 小时</b>':''}<p>${z.remedy}</p>${links(z)}${proofStatus?btn(proofBadge(proofStatus)+' 查看证据链 '+I('chevron-right'),"go('proof')","outline"):''}<p>核验材料　${z.evidence.join('、')}</p></div>
 <div class="tabs">${sel.hits.map((r,i)=>btn(r.id+' '+r.name,`pick(${index},${i})`,r===z?'on':'')).join('')}</div></article>${run.media?'':'<span class="bridge">'+I('arrow-left-right')+'</span>'}</div>
 <section class="panel pad stack rewrite">${sel.ai?'<div class="aiNotice"><b>模型提示 · '+sel.ai.rules.join(' / ')+'</b>　'+esc(sel.ai.reason)+'</div>':''}<div class="bar"><h2 class="row">${I('sparkles')} ${sel.ai?'模型改写建议':'本地改写建议'}</h2><span class="muted">${sel.visual?'画面整改意见，不改动原文件':'按整段替换，可直接编辑　·　需核实产品实际功效'}</span></div>
 <div class="row"><input class="grow" aria-label="改写建议" id="rewrite" maxlength="6000" value="${esc(chosen)}" placeholder="建议删除此片段，或输入替代表述" oninput="current().proposed=this.value">${icon('refresh-cw','alternate()','换一句','outline')}${icon('copy',"copyValue($('#rewrite').value)",'复制建议','outline')}</div>
 <div class="bar"><span class="sub clip">${esc(sel.decision||'尚未处理')}　${esc(sel.note)}</span><div class="row wrap">${btn(I('pencil-line')+' 复核意见','note()','outline')}${btn(I('sparkles')+' 沉淀为经验','promoteToExperience()','outline')}${sel.decision?btn('撤销处理',"decideItem('')",'outline'):btn('忽略误报',"decideItem('已忽略')",'outline')}${btn('确认风险',"decideItem('已确认')",'outline')}${btn(I('check')+' 采纳改写',"decideItem('已采纳')",'primary')}${btn('看改写稿 '+I('arrow-right'),"go('edit')")}</div></div></section>`
}
function fullText(){
 const it=current(),t=run.input.text
 dialog('原文定位','<div class="context">'+esc(t.slice(0,it.start))+'<mark>'+esc(it.q)+'</mark>'+esc(t.slice(it.start+it.q.length))+'</div>')
 modal.querySelector('mark').scrollIntoView({block:'center'})
}
function alternate(){
 const it=current()
 it.alt=!it.alt;it.proposed=suggestion(it,it.alt)
 $('#rewrite').value=it.proposed
 if(!it.proposed)toast('建议删除此片段，或手动输入替代表述')
}
function decideItem(s){
 const it=current(),v=$('#rewrite').value.trim()
 if(s==='已采纳'&&!v&&!confirm('采纳后将删除整个选中片段，是否继续？'))return
 it.decision=s;it.replacement=s==='已采纳'?v:null;if(s==='已采纳')it.proposed=v;run.dirty=true
 if(typeof logAudit==='function')logAudit(s||'撤销处理',`「${it.q}」`+(s==='已采纳'&&v?' → '+v.slice(0,60):''))
 draw()
 toast(s==='已采纳'?'已更新改写稿，原文风险保留':s||'已撤销处理')
}
function note(){
 dialog('复核意见','<textarea id="memo" maxlength="1200" rows="5">'+esc(current().note)+'</textarea>'+btn('保存意见',"current().note=$('#memo').value;run.dirty=true;if(typeof logAudit==='function')logAudit('保存复核意见','「'+current().q+'」'+current().note.slice(0,60));modal.close();draw()",'primary'))
}
function editUI(){
 const out=revised(run)
 return `<div class="bar"><div><h1>改写稿</h1><small>${run.media?'仅生成文字，未修改图片或 PDF。':''}已采纳 ${run.items.filter(i=>i.replacement!==null).length} 处修改，未采纳的片段保留原文。</small></div>${btn('返回核验',"go('review')",'outline')}</div><div class="compare">
 <article class="panel stack"><h2>审查原稿</h2><div class="context paper" style="max-height:none">${esc(run.input.text)}</div></article>
 <article class="panel stack"><h2 class="accent">已采纳版本</h2><div class="context paper" style="max-height:none">${esc(out)||'全文已删除'}</div><div class="bar">${btn(I('copy')+' 复制全文','copyValue(revised(run))','outline')}${btn('编辑并重新审查 '+I('arrow-right'),'rerun()','primary')}</div></article></div>${run.items.filter(i=>i.visual&&i.replacement!==null).map(i=>'<p>画面整改 · '+esc(locationText(i))+'　'+esc(i.replacement||'删除该元素')+'</p>').join('')}<p>报告记录原稿的审查结果。替换文字仍需重新审查，重新审查前可先导出当前版本。</p>`
}
function rerun(){rechecking=true;materialType='text';draft={...run.input,text:revised(run)};go('input');$('#copy').focus()}
async function copyValue(v){
 try{await navigator.clipboard.writeText(v);toast('已复制')}catch{dialog('复制文本','<textarea rows="5" readonly>'+esc(v)+'</textarea>');modal.querySelector('textarea').select()}
}
function fields(list){
 return [...new Set(list.flatMap(r=>[...r.when,...r.satisfied_if,...r.exempt_if].flat().map(k=>k.replace(/^!/,''))))]
}
function form(list,facts){
 return fields(list).map(k=>`<label class="fact">${esc(k)}<select data-fact="${esc(k)}">${[[null,'未知'],[true,'是'],[false,'否']].map(([value,s])=>`<option value="${value}" ${(facts[k]??null)===value?'selected':''}>${s}</option>`).join('')}</select></label>`).join('')
}
function readFacts(f){
 for(const el of modal.querySelectorAll('[data-fact]'))f[el.dataset.fact]=JSON.parse(el.value)
}
function hours(it){
 const values=normalize(it.q).match(/\d+(?:\.\d+)?(?:小时|h)(?![a-z])/gi)||[]
 return values.length===1&&it.topics.includes('quantified')?parseFloat(values[0]):null
}
function durationUI(it){
 const duration=hours(it)
 if(duration===null)return ''
 return '<div class="paper" style="margin:12px 0;min-height:auto"><label>同款、同条件报告可支持的最长时长（小时）<input id="duration" type="number" min="0" step="any" placeholder="选填，广告宣称 '+duration+' 小时" value="'+(it.hours??'')+'"></label><p>填写即确认报告可比，系统按小时核对 G006 / G007。时长相符仍需核对其余指标。清空可解除对照。</p></div>'
}
function verify(){
 const it=current()
 dialog('核验事实 · 当前片段',`<div class="hint blurb">${esc(it.q)}</div><p style="margin:12px 0">基于原文或实际证据填写。未取得材料时保留未知，明确不符才选否。修改仅影响当前片段，保存后重新计算。</p>${durationUI(it)}${form(it.checks,it.facts)}<label>证据记录 / 复核意见<textarea id="memo" rows="2" maxlength="1200">${esc(it.note)}</textarea></label><hr>${btn('保存并重新判断','saveFacts()','primary wide')}`)
}
function saveFacts(){
 if(!sameRules())return
 const it=current(),el=$('#duration')
 if(el&&!el.reportValidity())return
 readFacts(it.facts);it.note=$('#memo').value
 if(el){
   const prev=it.hours,limit=el.value===''?null:Number(el.value)
   it.hours=limit
   if(limit!==null){
    it.facts['已取得可比证据']=true
    if(limit<hours(it)){
     it.facts['宣称与证据不存在实质冲突']=false
     it.facts['同款同条件且覆盖完整宣称']=false
    }else if(prev!=null&&prev<hours(it)){
     it.facts['宣称与证据不存在实质冲突']=null
     it.facts['同款同条件且覆盖完整宣称']=null
    }
   }else if(prev!=null){
    for(const k of ['已取得可比证据','宣称与证据不存在实质冲突','同款同条件且覆盖完整宣称'])it.facts[k]=null
   }
 }
 refreshItem(it);it.decision='';it.replacement=null;ri=0;run.dirty=true;modal.close()
 if(!it.hits.length){it.hits=it.checks.filter(r=>r.id!=='G003');it.status='SKIP'}
 draw()
}
function checklist(){
 const list=[...run.sku,...run.label]
 dialog('产品与包装核验清单',`<p>当前类别共 ${list.length} 条。包装仅在勾选后纳入报告。未见完整包装时，保留未知。</p>
 <label class="fact">一并核对包装<input type="checkbox" id="pack" style="width:auto" ${run.pack?'checked':''} ${run.label.length?'':'disabled'} onchange="$('#labelFields').hidden=!this.checked"></label>
 <h3>产品信息</h3>${form(run.sku,run.facts)}<div id="labelFields" ${run.pack?'':'hidden'}><h3>包装及标注</h3>${packHints()}${form(run.label,run.facts)}</div>
 ${btn('保存并查看核验结果','saveChecklist()','primary wide')}`)
}
function saveChecklist(){
 if(!sameRules())return
 readFacts(run.facts);run.pack=$('#pack').checked;run.dirty=true
 const c=run.input.profile[0]
 run.sku=checkUnit(c,'sku',[],run.facts)
 if(run.pack)run.label=checkUnit(c,'label',[],run.facts)
 dialog('核验结果',btn('调整事实','checklist()','outline')+checks().map(ruleDetail).join(''))
}
function checks(){return [...run.sku,...(run.pack?run.label:[])]}
function ruleDetail(r){
 const format=expr=>expr.map(g=>g.map(x=>x.replace(/^!/,'非 · ')).join(' 且 ')).join(' 或 ')
 return `<details><summary>${r.result?pill(r.result):''}　${r.id}　${r.name} <span class="muted">· ${units[r.unit]} · ${bases[r.basis]}</span></summary>
 <p>${r.remedy}</p><p>核验材料　${r.evidence.join('、')}</p>${[['适用条件',r.when],['满足条件',r.satisfied_if],['例外',r.exempt_if]].map(([n,e])=>format(e)?'<p>'+n+'　'+esc(format(e))+'</p>':'').join('')}${links(r)}</details>`
}
function library(){
 dialog('Playbook · '+book.rules.length+' 条规则','<div class="row"><input id="find" placeholder="搜索编号、主题、关键词或条款" oninput="filterRules()"><select id="cat" aria-label="筛选类别" onchange="filterRules()"><option value="">全部品类</option>'+Object.entries(book.categories).map(([c,n])=>'<option value="'+c+'">'+n.split('（')[0]+'</option>').join('')+'</select></div><div id="matches"></div>')
 filterRules()
}
function filterRules(){
 const q=$('#find').value.trim().toLowerCase(),c=$('#cat').value
 const list=book.rules.filter(r=>(!c||r.categories.includes(c))&&JSON.stringify([r,clause(r)]).toLowerCase().includes(q))
 $('#matches').innerHTML='<small>匹配 '+list.length+' 条　·　点击展开依据与例外</small>'+list.map(ruleDetail).join('')
}
function help(){
 dialog('审查说明',`<div class="stack"><p>默认本地处理。测试连接会调用厂商接口。选用模型后，经确认才向该厂商发送正文、类别、片段及适用规则。密钥仅暂存在页面内存中，由工作台主机服务转发。刷新后清空。使用模型须遵守企业数据政策，报告请妥善保管。</p>
 <h3>图片和包装</h3><p>主机 OCR 识别中英文，画框按文字行或模型估计区域定位。视觉模式会发送逐页渲染图和 OCR 片段，可能包含图片中的全部机密信息。请检查重叠切片、脚注和漏识字。脸部、商标、图形及包装标识均需人工复核。</p><h3>自动检查范围</h3><p>按标点拆分片段，由本地关键词和模式匹配召回主题，再用 Playbook 判断。仅匹配到的主题进入明细。机器无法独立验证检测报告、隐含语义或注册状态，可能漏报或误报。所有结果供人工复核。</p>
 <p>产品和包装另填清单。产品属性变动请重新选择并审查，清单事实不会跨片段覆盖宣称。事实变更后请重新确认当前片段。规则中“未知”不能自动豁免。</p>
 <h3>版本提醒</h3>${book.watch.map(w=>'<p>'+w.effective_from+'　'+book.sources[w.source].title+'　'+w.note+'</p>').join('')}<p>主机版可在规则管理配置法规监测。到达对应实施日后须专项复核。</p><hr><p class="muted">© 2026 Tim Cheung · MIT + NO CLAUDE License (MITNC-1.0).</p></div>`)
}
document.addEventListener('keydown',e=>{if(!modal.open&&view==='input'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();start()}})
window.addEventListener('beforeunload',e=>{
 const hasUnsavedDraft=draft.text.trim()&&!Object.values(profiles).some(a=>a[2]===draft.text)
 if(run?.dirty||hasUnsavedDraft){e.preventDefault();e.returnValue=''}
})
const THEME_KEY='mingjian-theme'
let theme=(()=>{try{return localStorage.getItem(THEME_KEY)==='dark'?'dark':'light'}catch{return 'light'}})()
function applyTheme(){document.documentElement.dataset.theme=theme}
function setTheme(next){
 theme=next==='dark'?'dark':'light'
 try{localStorage.setItem(THEME_KEY,theme)}catch{}
 applyTheme();draw()
}
function themeToggle(){
 return `<div class="themeSwitch" role="group" aria-label="Theme"><button type="button" class="${theme==='light'?'on':''}" onclick="setTheme('light')">浅色</button><button type="button" class="${theme==='dark'?'on':''}" onclick="setTheme('dark')">暗色</button></div>`
}
applyTheme()
if(hosted)initTeam();else draw()
