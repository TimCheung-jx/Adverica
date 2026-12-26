// Global ⌘K / Ctrl+K command palette: fast navigation, Playbook rule lookup & quick actions.
let cmdkOpen=false,cmdkQuery='',cmdkActive=0,cmdkItems=[]
function openCmdk(initial=''){
 cmdkOpen=true;cmdkQuery=initial;cmdkActive=0
 renderCmdk()
 const input=$('#cmdkInput')
 if(input){input.focus();input.select()}
}
function closeCmdk(){
 cmdkOpen=false
 const el=$('#cmdkOverlay')
 if(el)el.remove()
}
function buildCmdkItems(q){
 const term=q.trim().toLowerCase()
 const out=[]
 const nav=[
  {group:'导航',title:'审查工作台',sub:'文案 / 海报 / 包装合规初筛',icon:'scan-text',run:()=>go(run?'review':'input')},
  {group:'导航',title:'批量审查（Tabular Review）',sub:'多物料矩阵批量初筛',icon:'list-checks',run:()=>go('batch')},
  ...(hosted?[
   {group:'导航',title:'协作审批',sub:'四岗审批流与催办',icon:'list-checks',run:()=>openTeam()},
   {group:'导航',title:'项目档案',sub:'品牌 / SKU 不可变版本',icon:'folder-open',run:()=>openProjects()},
   {group:'导航',title:'审查看板',sub:'合规统计与 Excel 导出',icon:'clipboard-list',run:()=>openStats()}
  ]:[]),
  {group:'导航',title:hosted?'规则管理':'规则库',sub:'Playbook '+book.rules.length+' 条规则',icon:'book-open',run:()=>hosted?openRules():library()},
  {group:'导航',title:'过审经验库',sub:'品牌 / 品类历史定案口径',icon:'sparkles',run:()=>go('experience')},
  {group:'导航',title:'大模型配置',sub:'管理 10 家 AI 供应商与 Keychain',icon:'bot',run:()=>go('models')},
  {group:'导航',title:'外部集成（MCP）',sub:'配置法律与工商 MCP 连接器',icon:'plug',run:()=>go('mcp')}
 ]
 const actions=[
  {group:'操作',title:'导出审查报告',sub:'预览 / 打印 PDF / Word (.docx)',icon:'file-check-2',run:()=>report()},
  {group:'操作',title:'查看 AI / MCP 审计轨迹',sub:'调用记录、耗时与人工决策时间线',icon:'shield-check',run:()=>showAuditTrail()},
  {group:'操作',title:'加载批量示例物料',sub:'导入 5 条日化示例 SKU 进入矩阵审查',icon:'plus',run:()=>{go('batch');loadBatchSamples()}},
  {group:'操作',title:'切换界面语言（中 / EN）',sub:lang==='en'?'Switch to Simplified Chinese':'Switch UI to English',icon:'refresh-cw',run:()=>setLang(lang==='en'?'zh':'en')},
  {group:'操作',title:'切换浅色 / 暗色主题',sub:theme==='dark'?'Switch to Light Mode':'Switch to Neo-Dark Mode',icon:'sliders-horizontal',run:()=>setTheme(theme==='dark'?'light':'dark')}
 ]
 for(const item of [...nav,...actions]){
  if(!term||(item.title+' '+item.sub+' '+item.group).toLowerCase().includes(term))out.push(item)
 }
 // Search Playbook rules (show top 8 when typing, or top 4 when empty)
 const ruleHits=book.rules.filter(r=>!term||(r.id+' '+r.name+' '+r.remedy+' '+(r.keywords||[]).join(' ')).toLowerCase().includes(term))
 for(const r of ruleHits.slice(0,term?8:4)){
  out.push({group:'Playbook 规则',title:r.id+' · '+r.name,sub:r.remedy.slice(0,60),icon:'book-open',run:()=>dialog(r.id+' · '+r.name,ruleDetail(r))})
 }
 // Search Experience Library
 if(typeof experiences!=='undefined'&&experiences.length){
  const expHits=experiences.filter(e=>!term||(e.brand+' '+e.q+' '+e.note+' '+e.replacement).toLowerCase().includes(term))
  for(const e of expHits.slice(0,term?5:3)){
   out.push({group:'过审经验',title:'「'+e.q+'」',sub:(e.brand||'通用')+' · '+e.decision,icon:'sparkles',run:()=>{go('experience');openExperienceEditor(e.id)}})
  }
 }
 return out.slice(0,22)
}
function runCmdk(idx){
 const item=cmdkItems[idx]
 if(!item)return
 closeCmdk()
 item.run()
}
function renderCmdk(){
 cmdkItems=buildCmdkItems(cmdkQuery)
 if(cmdkActive>=cmdkItems.length)cmdkActive=0
 let el=$('#cmdkOverlay')
 if(!el){
  el=document.createElement('div')
  el.id='cmdkOverlay';el.className='cmdkOverlay'
  el.onclick=e=>{if(e.target===el)closeCmdk()}
  document.body.appendChild(el)
 }
 let html='',lastGroup=''
 cmdkItems.forEach((it,i)=>{
  if(it.group!==lastGroup){lastGroup=it.group;html+=`<div class="cmdkGroup">${esc(it.group)}</div>`}
  html+=`<button type="button" class="cmdkItem ${i===cmdkActive?'on':''}" onmouseenter="cmdkActive=${i};syncCmdkActive()" onclick="runCmdk(${i})">${I(it.icon)||I('search')}<span class="grow"><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></span><span class="cmdkEnter">↵</span></button>`
 })
 if(!html)html='<div class="cmdkEmpty">未找到匹配的页面、规则或经验</div>'
 const existed=$('#cmdkInput')
 el.innerHTML=`<div class="cmdkBox" role="dialog" aria-label="命令面板">
  <div class="cmdkHead">${I('search')}<input id="cmdkInput" autocomplete="off" spellcheck="false" placeholder="跳转页面、检索规则（如 G004、药妆）或执行操作…" value="${esc(cmdkQuery)}" oninput="cmdkQuery=this.value;cmdkActive=0;renderCmdkList()"><kbd>ESC</kbd></div>
  <div class="cmdkList" id="cmdkList">${html}</div>
  <div class="cmdkFoot"><span><kbd>↑</kbd><kbd>↓</kbd> 导航　<kbd>↵</kbd> 执行　<kbd>ESC</kbd> 关闭</span><span class="microMeta">PLAYBOOK v${esc(book.version)} · ${book.rules.length} RULES</span></div>
 </div>`
 if(existed){const inp=$('#cmdkInput');inp.focus();inp.setSelectionRange(cmdkQuery.length,cmdkQuery.length)}
}
function renderCmdkList(){
 cmdkItems=buildCmdkItems(cmdkQuery)
 if(cmdkActive>=cmdkItems.length)cmdkActive=0
 const list=$('#cmdkList');if(!list)return
 let html='',lastGroup=''
 cmdkItems.forEach((it,i)=>{
  if(it.group!==lastGroup){lastGroup=it.group;html+=`<div class="cmdkGroup">${esc(it.group)}</div>`}
  html+=`<button type="button" class="cmdkItem ${i===cmdkActive?'on':''}" onmouseenter="cmdkActive=${i};syncCmdkActive()" onclick="runCmdk(${i})">${I(it.icon)||I('search')}<span class="grow"><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></span><span class="cmdkEnter">↵</span></button>`
 })
 list.innerHTML=html||'<div class="cmdkEmpty">未找到匹配的页面、规则或经验</div>'
}
function syncCmdkActive(){
 document.querySelectorAll('.cmdkItem').forEach((b,i)=>b.classList.toggle('on',i===cmdkActive))
}
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
  e.preventDefault()
  if(cmdkOpen)closeCmdk();else openCmdk()
  return
 }
 if(!cmdkOpen)return
 if(e.key==='Escape'){e.preventDefault();closeCmdk()}
 else if(e.key==='ArrowDown'){e.preventDefault();if(cmdkItems.length){cmdkActive=(cmdkActive+1)%cmdkItems.length;syncCmdkActive();document.querySelectorAll('.cmdkItem')[cmdkActive]?.scrollIntoView({block:'nearest'})}}
 else if(e.key==='ArrowUp'){e.preventDefault();if(cmdkItems.length){cmdkActive=(cmdkActive-1+cmdkItems.length)%cmdkItems.length;syncCmdkActive();document.querySelectorAll('.cmdkItem')[cmdkActive]?.scrollIntoView({block:'nearest'})}}
 else if(e.key==='Enter'){e.preventDefault();runCmdk(cmdkActive)}
})
