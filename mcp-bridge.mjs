// Live Streamable HTTP MCP retrieval bridge for ad review.
// Zero-dependency JSON-RPC client supporting laws, standards, admin penalty cases, civil cases, and corporate lookups.
import {randomUUID} from 'node:crypto'

const ENV_TOKENS={
 wk:'WK_TOKEN',
 pkulaw:'PKULAW_TOKEN',
 qcc:'QCC_API_KEY',
 qixin:'QIXIN_API_KEY',
 yuandian:'YUANDIAN_MCP_TOKEN',
 lawyee:'LAWYEE_MCP_TOKEN',
 deli:'DELI_MCP_TOKEN',
 fayan:'FAYAN_MCP_TOKEN',
 jufa:'JUFA_MCP_TOKEN'
}

const TOOL_PATTERNS=[
 {kind:'penalty',label:'行政处罚案例',re:/penalty|punish|admin|enforce|处罚|执法/i},
 {kind:'case',label:'民商事/司法案例',re:/case|court|judgment|litigation|ruling|案例|裁判|诉讼/i},
 {kind:'standard',label:'产品标准',re:/standard|spec|gb\b|qb\b|标准|规范/i},
 {kind:'company',label:'商业调查/知产',re:/company|enterprise|corp|ipr|patent|risk|trademark|企业|工商|知产|专利|风险/i},
 {kind:'law',label:'广告法律法规',re:/law|statute|reg|clause|search|法规|法律|条文|综合|检索/i}
]

function validEndpoint(endpoint){
 let u
 try{u=new URL(String(endpoint||'').trim())}catch{return ''}
 const localHttp=u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)
 if(!(u.protocol==='https:'||localHttp)||u.username||u.password||/[#\s\\]/.test(String(endpoint)))return ''
 return u.href
}

function classifyTool(tool){
 const text=((tool.name||'')+' '+(tool.description||'')).trim()
 for(const p of TOOL_PATTERNS)if(p.re.test(text))return p
 return null
}

function buildArgs(tool,query){
 const props=tool.inputSchema?.properties||{}
 const keys=Object.keys(props)
 if(!keys.length)return {query}
 const args={}
 const qKey=keys.find(k=>/^(query|q|keyword|keywords|text|search|term|content|title|name)$/i.test(k))||keys.find(k=>props[k]?.type==='string')||keys[0]
 args[qKey]=query
 const limitKey=keys.find(k=>/^(limit|top_k|topK|size|pageSize|count|num)$/i.test(k))
 if(limitKey&&props[limitKey]?.type==='integer')args[limitKey]=3
 return args
}

async function readRpcResponse(res,id){
 const isStream=res.headers.get?.('content-type')?.includes('text/event-stream')
 const raw=await res.text()
 if(raw.length>2000000)throw Error('MCP response too large')
 if(!isStream)return JSON.parse(raw)
 for(const block of raw.split(/\r?\n\r?\n/)){
  const data=block.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('\n')
  if(!data)continue
  try{const obj=JSON.parse(data);if(obj.id===id)return obj}catch{}
 }
 throw Error('No matching RPC event')
}

function extractText(result){
 if(!result)return ''
 const raw=result.structuredContent??result.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n')??''
 const text=typeof raw==='string'?raw:JSON.stringify(raw)
 return text.replace(/\s+/g,' ').trim().slice(0,1200)
}

export async function queryMcpServer(server,queries,request=fetch,signal){
 const url=validEndpoint(server.endpoint)
 if(!url)return {ok:false,server:server.name||'MCP',error:'无效的 MCP 服务地址',items:[]}
 const envName=(server.credentialRef&&/^[A-Z][A-Z0-9_]{1,62}$/.test(server.credentialRef)?server.credentialRef:ENV_TOKENS[server.id])||''
 const token=server.token||(envName?process.env[envName]:'')||''
 const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'}
 if(token)headers.Authorization='Bearer '+token
 const timeout=()=>signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000)
 async function rpc(method,params,notify=false){
  const id=notify?undefined:randomUUID()
  const res=await request(url,{method:'POST',redirect:'error',signal:timeout(),headers:{...headers},body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
  if(!res.ok)throw Error('HTTP '+res.status)
  if(notify){await res.body?.cancel?.();return}
  const sid=res.headers.get?.('mcp-session-id')
  if(method==='initialize'&&sid)headers['Mcp-Session-Id']=sid
  const msg=await readRpcResponse(res,id)
  if(msg.error||msg.result?.isError)throw Error(msg.error?.message||'MCP tool error')
  return msg.result
 }
 try{
  const init=await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'adverica',version:'0.2.0'}})
  if(init?.protocolVersion)headers['MCP-Protocol-Version']=init.protocolVersion
  await rpc('notifications/initialized',{},true)
  const listed=await rpc('tools/list',{})
  const safeTools=(listed?.tools||[]).filter(t=>t?.name&&t.annotations?.destructiveHint!==true)
  const items=[]
  const usedKinds=new Set()
  for(const tool of safeTools){
   if(items.length>=4)break
   const cls=classifyTool(tool)
   if(!cls||usedKinds.has(cls.kind))continue
   const query=queries[cls.kind]||queries.law
   if(!query)continue
   try{
    const res=await rpc('tools/call',{name:tool.name,arguments:buildArgs(tool,query)})
    const excerpt=extractText(res)
    if(excerpt&&(!token||!excerpt.includes(token))){
     usedKinds.add(cls.kind)
     items.push({server:server.name||server.id,group:server.group||'法律数据库',tool:tool.name,kind:cls.kind,label:cls.label,query,excerpt})
    }
   }catch{}
  }
  return {ok:true,server:server.name||server.id,items}
 }catch(e){
  return {ok:false,server:server.name||server.id,error:e.message||'MCP 调用失败',items:[]}
 }
}

export async function retrieveMcpContext(task,rules,mcpServers,request=fetch,signal){
 const list=[]
 if(Array.isArray(mcpServers))for(const s of mcpServers)if(s?.endpoint)list.push(s)
 // Auto-include host-configured env-token law MCPs even if user didn't duplicate them in the UI draft
 const seenUrls=new Set(list.map(s=>String(s.endpoint||'').replace(/\/+$/,'')))
 const hostDefaults=[
  {id:'wk',name:'威科先行',group:'法律数据库',endpoint:'https://mcp.wkinfo.com.cn/mcp-servers/integrated/',credentialRef:'WK_TOKEN'},
  {id:'pkulaw',name:'北大法宝',group:'法律数据库',endpoint:'https://apim-gateway.pkulaw.com/mcp-law-search-service',credentialRef:'PKULAW_TOKEN'}
 ]
 for(const d of hostDefaults){
  if(process.env[d.credentialRef]&&!seenUrls.has(d.endpoint.replace(/\/+$/,'')))list.push(d)
 }
 if(!list.length)return {items:[],errors:[],queried:0}
 const ruleNames=rules.slice(0,5).map(r=>r.name).join(' ')
 const cat=task.categoryName||task.profile||'日化产品'
 const snippets=task.segments.slice(0,4).map(s=>s.q).join(' ').slice(0,80)
 const queries={
  law:`${cat} 广告合规 ${ruleNames}`.slice(0,120),
  standard:`${cat} 国家标准 行业标准 标签要求`.slice(0,120),
  penalty:`${cat} 广告 行政处罚 案例 ${snippets}`.slice(0,120),
  case:`${cat} 广告 虚假宣传 民商事 裁判案例`.slice(0,120),
  company:`${task.product||cat} 企业信息 专利 备案`.slice(0,120)
 }
 const results=await Promise.all(list.slice(0,6).map(s=>queryMcpServer(s,queries,request,signal)))
 return {
  queried:results.length,
  items:results.flatMap(r=>r.items),
  errors:results.filter(r=>!r.ok).map(r=>r.server+': '+r.error)
 }
}
