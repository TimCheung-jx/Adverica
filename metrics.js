const departments=['市场','研发','法规','法务']
const riskLevels=['BLOCK','PROOF','REVIEW','TIP']
const riskNames=['高危必改','需补证','待核验','建议优化']
const dimensions={brand:'品牌',product:'产品',sku:'SKU',department:'部门'}
const hourMs=3600000
const chinaTime=ms=>new Date(ms+8*hourMs).toISOString().slice(0,19).replace('T',' ')
const chinaDay=ms=>chinaTime(ms).slice(0,10)
const percentage=x=>x==null?'—':(x*100).toFixed(1)+'%'
const hoursText=x=>x==null?'—':x>0&&x<0.01?'<0.01 h':Number(x.toFixed(2))+' h'
const aggregateNotes=[
 '按北京时间归档日期筛选。每份已保存的审查版本计一次，复审另计，未审草稿不计。',
 '审批通过率＝放行÷（放行＋退回）。平均用时从提交至本版放行或退回，按自然小时计算。进行中与未送审不进入分母。',
 '部门按流程岗位归属。市场统计已提交版本的全流程，研发、法规、法务仅统计实际到达的节点，按该节点通过或退回计结果和时长。各部门不可相加。',
 '超时按版本去重。任一节点达到时限即计入，改派重置计时但保留此前超时。当前在审使用现行时限，历史按分配时限，旧记录缺少时限时按当前设置估算。',
 '风险按宣称片段最高风险等级计数，排除已忽略、豁免和已满足项。高频榜统计高危或人工确认风险的文字宣称，合并空白及全半角差异，按涉及版本数排序，不作违法认定。'
]
function approvalPath(task,now,hours){
 if(!task)return []
 const nodes=[]
 let node
 for(const e of task.events){
  if(['提交审查','提交复审'].includes(e.action)){
   node={start:e.at,assigned:e.at,hours:e.hours}
   nodes.push(node)
  }else if(node&&e.action.startsWith('改派')){
   if(e.at-node.assigned>=(node.hours||hours)*hourMs)node.over=true
   node.assigned=e.at;node.hours=e.hours
  }else if(node&&['研发核证通过','法规复核通过','法务最终放行','退回修改'].includes(e.action)){
   node.end=e.at;node.outcome=e.action==='退回修改'?'退回':'通过'
   if(e.at-node.assigned>=(node.hours||hours)*hourMs)node.over=true
   if(node.outcome==='通过'&&nodes.length<3){
    node={start:e.at,assigned:e.at,hours:e.hours};nodes.push(node)
   }else node=null
  }
 }
 if(node){
  node.late=now-node.assigned>=hours*hourMs
  node.over=!!(node.over||node.late||task.reminded)
 }
 return nodes
}
function statsRows(history,taskList,now,hours){
 const lookup=new Map(taskList.map(t=>[t.id,t]))
 return history.filter(m=>m.reviewed).map(m=>{
  const task=lookup.get(m.id),nodes=approvalPath(task,now,hours)
  const end=nodes.at(-1)?.end
  const overall={start:nodes[0]?.start,end,outcome:task?.stage===3?'通过':task?.stage===-1?'退回':null,over:nodes.some(n=>n.over),late:nodes.some(n=>n.late)}
  const items=(m.fragments||[]).filter(i=>i.decision!=='已忽略')
  const risks=riskLevels.map(code=>items.filter(i=>i.status===code).length)
  const flags=items.filter(i=>!i.visual&&i.q&&(i.status==='BLOCK'||i.decision==='已确认'))
  return {...m,day:chinaDay(m.created),nodes,overall,risks,flags,flow:overall}
 })
}
function inDepartment(rows,department){
 if(!department)return rows
 const i=departments.indexOf(department)-1
 return rows.filter(r=>i<0?r.nodes.length:r.nodes[i]).map(r=>({...r,flow:i<0?r.overall:r.nodes[i]}))
}
function filterStats(rows,f){
 return inDepartment(rows.filter(r=>['brand','product','sku'].every(k=>!f[k]||f[k]===r[k])&&(!f.from||r.day>=f.from)&&(!f.to||r.day<=f.to)),f.department)
}
const elapsedHours=flow=>flow.end==null?null:(flow.end-flow.start)/hourMs
const flowState=flow=>flow.outcome||(flow.start==null?'未送审':'进行中')
function totals(rows){
 const done=rows.filter(r=>r.flow.end!=null)
 const passed=done.filter(r=>r.flow.outcome==='通过').length
 const risk=riskLevels.map((_,i)=>rows.reduce((a,r)=>a+r.risks[i],0))
 return {count:rows.length,passed,returned:done.length-passed,closed:done.length,
  active:rows.filter(r=>flowState(r.flow)==='进行中').length,
  rate:done.length?passed/done.length:null,
  avg:done.length?done.reduce((a,r)=>a+elapsedHours(r.flow),0)/done.length:null,
  over:rows.filter(r=>r.flow.over).length,late:rows.filter(r=>r.flow.late).length,risk}
}
function breakdown(rows,key){
 if(key==='department')return departments.map(name=>({name,rows:inDepartment(rows,name)})).filter(g=>g.rows.length)
 const groups=new Map()
 for(const r of rows){
  const name=key==='month'?r.day.slice(0,7):r[key]
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push(r)
 }
 const parts=Array.from(groups,([name,rows])=>({name,rows}))
 return parts.sort((a,b)=>['day','month'].includes(key)?a.name.localeCompare(b.name):b.rows.length-a.rows.length||a.name.localeCompare(b.name,'zh'))
}
const claimKey=q=>q.normalize('NFKC').replace(/\s/g,'')
function frequentClaims(rows,confirmed=false){
 const claims=new Map()
 for(const r of rows){
  const seen=new Set()
  for(const item of r.flags){
   if(confirmed&&item.decision!=='已确认')continue
   const key=claimKey(item.q)
   if(!key)continue
   if(!claims.has(key))claims.set(key,{name:item.q,rows:[],count:0,confirmed:0})
   const c=claims.get(key)
   c.count++;if(item.decision==='已确认')c.confirmed++
   if(!seen.has(key)){seen.add(key);c.rows.push(r)}
  }
 }
 return [...claims.values()].sort((a,b)=>b.rows.length-a.rows.length||b.count-a.count)
}
