// #aos7 Security & Governance: Full AI / MCP / human-decision audit trail (strictly secret-free).
function auditActor(){
 return (typeof currentUser!=='undefined'&&currentUser?.name)?currentUser.name:'本地审查员'
}
function ensureAudit(target=run){
 if(!target)return null
 if(!target.audit){
  target.audit={ruleVersion:target.ruleVersion||book.version,createdAt:new Date().toISOString(),ai:null,mcpCalls:[],events:[]}
 }
 return target.audit
}
function logAudit(action,detail='',target=run){
 const a=ensureAudit(target)
 if(!a)return
 a.events.push({ts:new Date().toISOString(),actor:auditActor(),action,detail:String(detail||'').slice(0,240)})
 if(a.events.length>300)a.events.splice(0,a.events.length-300)
}
function recordServerAudit(target,serverAudit){
 const a=ensureAudit(target)
 if(!a||!serverAudit)return
 a.ai={provider:serverAudit.provider||'',model:serverAudit.model||'',ruleVersion:serverAudit.ruleVersion||a.ruleVersion,startedAt:serverAudit.startedAt||'',finishedAt:serverAudit.finishedAt||'',ms:serverAudit.ms||0,experienceCount:serverAudit.experienceCount||0,promptChars:serverAudit.promptChars||0,outputChars:serverAudit.outputChars||0,finishReason:serverAudit.finishReason||'stop'}
 a.mcpCalls=Array.isArray(serverAudit.mcpCalls)?serverAudit.mcpCalls:[]
 logAudit('AI 语义审查完成',`${a.ai.provider} · ${a.ai.model}（${(a.ai.ms/1000).toFixed(1)}s，MCP ${a.mcpCalls.length} 次，经验 ${a.ai.experienceCount} 条）`,target)
}
function fmtTs(iso){
 if(!iso)return ''
 const d=new Date(iso)
 return Number.isNaN(d.getTime())?iso:d.toTimeString().slice(0,8)
}
function auditStatusPill(st){
 const map={ok:['r3','命中'],empty:['r4','空结果已过滤'],cached:['r2','缓存命中'],error:['r0','失败']}
 const [cls,label]=map[st]||['r4',st||'未知']
 return `<span class="pill ${cls}">${label}</span>`
}
function showAuditTrail(){
 if(!run)return toast('请先完成一次审查')
 const a=ensureAudit(run)
 const mcpRows=a.mcpCalls.length
  ?`<table class="auditTable"><thead><tr><th>服务商 / 工具</th><th>检索词</th><th>状态</th><th>耗时</th><th>字符</th></tr></thead><tbody>${a.mcpCalls.map(c=>`<tr><td><b>${esc(c.server)}</b><br><small>${esc(c.tool)}</small></td><td>${esc(c.query||'—')}</td><td>${auditStatusPill(c.status)}${c.error?`<small class="late">${esc(c.error)}</small>`:''}</td><td>${c.ms||0}ms</td><td>${c.excerptLen||0}</td></tr>`).join('')}</tbody></table>`
  :'<p class="muted">本次未发起外部 MCP 工具调用。</p>'
 const aiSummary=a.ai
  ?`<div class="auditStats"><div><span>辅助模型</span><b>${esc(a.ai.provider+' · '+a.ai.model)}</b></div><div><span>规则版本</span><b>v${esc(a.ai.ruleVersion)}</b></div><div><span>总耗时</span><b>${(a.ai.ms/1000).toFixed(1)}s</b></div><div><span>MCP 调用</span><b>${a.mcpCalls.length} 次</b></div><div><span>经验注入</span><b>${a.ai.experienceCount||0} 条</b></div><div><span>输入/输出</span><b>${a.ai.promptChars}/${a.ai.outputChars}</b></div></div>`
  :`<div class="auditStats"><div><span>执行模式</span><b>仅本地规则初筛</b></div><div><span>规则版本</span><b>v${esc(a.ruleVersion)}</b></div><div><span>人工决策</span><b>${run.items.filter(i=>i.decision).length} / ${run.items.length}</b></div><div><span>经验注入</span><b>0 条</b></div></div>`
 const evRows=a.events.length
  ?`<div class="auditTimeline">${[...a.events].reverse().map(ev=>`<div class="auditEv"><span class="muted">${fmtTs(ev.ts)}</span><b>${esc(ev.action)}</b><span class="dbTag">${esc(ev.actor)}</span><span class="grow clip" title="${esc(ev.detail)}">${esc(ev.detail)}</span></div>`).join('')}</div>`
  :'<p class="muted">暂无操作事件。</p>'
 dialog('AI / MCP 审计轨迹',`<div class="stack auditModal">
  <div class="bar wrap"><p class="muted">记录每次模型调用、MCP 检索、规则版本与人工复核决策；不含 API Key / Token 或原始鉴权头。</p><span class="microMeta">AUDIT · v${esc(a.ruleVersion)} · ${a.events.length} EVENTS</span></div>
  ${aiSummary}
  <h3>外部 MCP 工具调用明细</h3>${mcpRows}
  <h3>审查与人工决策时间线</h3>${evRows}
  <label class="inlineCheck"><input type="checkbox" ${run.includeAudit?'checked':''} onchange="run.includeAudit=this.checked"> 导出审查报告时附入审计轨迹附录</label>
  <div class="bar"><span class="muted">共 ${a.events.length} 条审计事件</span><div class="row">${btn(I('download')+' 导出审计 JSON','exportAuditJson()','outline')}${btn('关闭','modal.close()','primary')}</div></div>
 </div>`)
}
function exportAuditJson(){
 if(!run)return
 const a=ensureAudit(run)
 const payload={schema:'adverica.audit.v1',project:run.input.title,category:run.input.profile,ruleVersion:a.ruleVersion,exportedAt:new Date().toISOString(),ai:a.ai,mcpCalls:a.mcpCalls,events:a.events,decisions:run.items.map(it=>({q:it.q,status:it.status,decision:it.decision||'',replacement:it.replacement,note:it.note||''}))}
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
 link.download=run.input.title.replace(/[\\/:*?"<>|]/g,'_')+'-审计轨迹.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
function auditReportLines(isEn){
 if(!run?.includeAudit)return []
 const a=ensureAudit(run),lines=[]
 lines.push({text:isEn?'6. Appendix: AI & MCP Audit Trail':'六、附录：AI / MCP 审计轨迹',level:2})
 if(a.ai){
  lines.push({text:(isEn?'Model: ':'辅助模型：')+a.ai.provider+' · '+a.ai.model+(isEn?' | Playbook: v':' | 规则版本：v')+a.ai.ruleVersion+(isEn?' | Elapsed: ':' | 耗时：')+(a.ai.ms/1000).toFixed(1)+'s'+(isEn?' | Experience Injected: ':' | 注入经验：')+(a.ai.experienceCount||0),level:0})
 }else{
  lines.push({text:(isEn?'Mode: Local Playbook Only | Playbook: v':'执行模式：仅本地规则初筛 | 规则版本：v')+(a.ai?.ruleVersion||a.ruleVersion),level:0})
 }
 if(a.mcpCalls.length){
  for(const c of a.mcpCalls){
   const stMap={ok:isEn?'HIT':'命中',empty:isEn?'EMPTY':'空结果已过滤',cached:isEn?'CACHED':'缓存',error:isEn?'ERROR':'失败'}
   lines.push({text:'• [MCP] '+c.server+' / '+c.tool+' | '+(isEn?'q=':'检索词=')+(c.query||'-')+' | '+(stMap[c.status]||c.status)+' | '+(c.ms||0)+'ms',level:0})
  }
 }else{
  lines.push({text:isEn?'No external MCP tool calls were executed.':'本次未发起外部 MCP 工具调用。',level:0})
 }
 for(const ev of a.events.slice(-15)){
  lines.push({text:'• '+fmtTs(ev.ts)+' ['+ev.actor+'] '+ev.action+(ev.detail?' — '+ev.detail:''),level:0})
 }
 return lines
}
