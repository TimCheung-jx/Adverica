// Live Streamable HTTP MCP retrieval bridge for ad review.
// Zero-dependency JSON-RPC client with parallel tool calls, session/tool cache, and short query TTL cache.
import {randomUUID,createHash} from 'node:crypto'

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

const SKIP_TOOL=/securities|listed_company|cuplpress|contract_review|prepare_cli|authorize_cli|get_user_balance|get_free_policy|report_issue|annual_report|external_investment|trademark/i
const TOOL_PATTERNS=[
 {kind:'penalty',label:'行政处罚案例',re:/penalty|punish|admin|enforce|处罚|执法/i},
 {kind:'case',label:'民商事/司法案例',re:/authoritative_case|judicial_case|case|court|judgment|litigation|ruling|案例|裁判|诉讼/i},
 {kind:'standard',label:'产品标准',re:/standard|spec|gb\b|qb\b|标准|规范/i},
 {kind:'company',label:'商业调查/知产',re:/search_companies|company_profile|enterprise|corp|ipr|patent|risk|企业|工商|知产|专利|风险/i},
 {kind:'law',label:'广告法律法规',re:/search_legal_articles|search_laws_and_regulations|law|statute|reg|clause|法规|法律|条文|综合/i}
]
const PREFERRED_TOOLS=[
 'yuandian_search_legal_articles',
 'yuandian_search_authoritative_cases',
 'yuandian_search_judicial_cases',
 'yuandian_search_companies'
]

const SESSION_CACHE=new Map() // key -> { until, tools, headers }
const QUERY_CACHE=new Map()   // hash -> { until, items }
const SESSION_TTL=10*60*1000
const QUERY_TTL=5*60*1000

function cacheKey(url,token){
 return createHash('sha256').update(url+'\0'+token).digest('hex').slice(0,24)
}

function validEndpoint(endpoint){
 let u
 try{u=new URL(String(endpoint||'').trim())}catch{return ''}
 const localHttp=u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)
 if(!(u.protocol==='https:'||localHttp)||u.username||u.password||/[#\s\\]/.test(String(endpoint)))return ''
 return u.href
}

function classifyTool(tool){
 const name=(tool.name||''),text=(name+' '+(tool.description||'')).trim()
 if(SKIP_TOOL.test(name))return null
 for(const p of TOOL_PATTERNS)if(p.re.test(text))return p
 return null
}

function buildArgs(tool,query){
 const props=tool.inputSchema?.properties||{}
 const keys=Object.keys(props)
 if(!keys.length)return {query}
 const args={}
 const qKey=keys.find(k=>/^(keyword|keywords|company_name|query|q|text|search|term|content|title|name)$/i.test(k))||keys.find(k=>props[k]?.type==='string')||keys[0]
 args[qKey]=query
 const limitKey=keys.find(k=>/^(top_k|limit|topK|size|pageSize|count|num)$/i.test(k))
 if(limitKey&&props[limitKey]?.type==='integer')args[limitKey]=2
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

function isEmptyPayload(obj){
 if(!obj||typeof obj!=='object')return false
 if(Array.isArray(obj))return obj.length===0
 const hasNonEmptyArray=['results','data','items','records','list','rows'].some(k=>Array.isArray(obj[k])&&obj[k].length>0)
 if(hasNonEmptyArray)return false
 if(obj.data&&typeof obj.data==='object'&&!Array.isArray(obj.data)){
  if(Array.isArray(obj.data.lst)&&obj.data.lst.length>0)return false
  if(Array.isArray(obj.data.lst)&&obj.data.lst.length===0)return true
 }
 for(const k of ['results','data','items','records','list','rows']){
  if(Object.hasOwn(obj,k)&&Array.isArray(obj[k])&&obj[k].length===0)return true
 }
 if(typeof obj.message==='string'&&/未查询到|未检索到|暂无数据|无相关|未找到|no data|no result/i.test(obj.message))return true
 return false
}
function formatExcerpt(raw){
 if(!raw||typeof raw!=='object')return String(raw||'').replace(/\s+/g,' ').trim().slice(0,450)
 const list=Array.isArray(raw.results)?raw.results:Array.isArray(raw.data?.lst)?raw.data.lst:Array.isArray(raw.data)?raw.data:null
 if(list&&list.length){
  const parts=list.slice(0,2).map(it=>{
   const title=it.title||it.article_title||it.regulation_name||it.name||''
   const body=String(it.content||it.summary||it.abstract||'').replace(/\s+/g,' ').trim().slice(0,180)
   return (title?'《'+title+'》':'')+(body?'：'+body:'')
  }).filter(Boolean)
  if(parts.length)return parts.join('；').slice(0,450)
 }
 return JSON.stringify(raw).replace(/\s+/g,' ').trim().slice(0,450)
}
function extractText(result){
 if(!result)return ''
 let raw=result.structuredContent??result.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n')??''
 if(typeof raw==='string'&&/^[\[{]/.test(raw.trim())){
  try{raw=JSON.parse(raw)}catch{}
 }
 if(raw&&typeof raw==='object'&&isEmptyPayload(raw))return ''
 const text=formatExcerpt(raw)
 if(/未查询到相关数据|暂无相关数据|"data":\[\]/.test(text)&&text.length<200)return ''
 return text
}

function resolveToken(server){
 const envName=(server.credentialRef&&/^[A-Z][A-Z0-9_]{1,62}$/.test(server.credentialRef)?server.credentialRef:ENV_TOKENS[server.id])||''
 return server.token||(envName?process.env[envName]:'')||''
}

async function connectSession(server,request,signal,forceRefresh=false){
 const url=validEndpoint(server.endpoint)
 if(!url)throw Error('无效的 MCP 服务地址')
 const token=resolveToken(server)
 const key=cacheKey(url,token)
 const hit=!forceRefresh&&SESSION_CACHE.get(key)
 if(hit&&hit.until>Date.now())return {url,token,key,headers:{...hit.headers},tools:hit.tools,cached:true}
 const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'}
 if(token)headers.Authorization='Bearer '+token
 const timeout=()=>signal?AbortSignal.any([signal,AbortSignal.timeout(5000)]):AbortSignal.timeout(5000)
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
 const init=await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'adverica',version:'0.2.0'}})
 if(init?.protocolVersion)headers['MCP-Protocol-Version']=init.protocolVersion
 await rpc('notifications/initialized',{},true)
 const listed=await rpc('tools/list',{})
 const tools=(listed?.tools||[]).filter(t=>t?.name&&t.annotations?.destructiveHint!==true)
 SESSION_CACHE.set(key,{until:Date.now()+SESSION_TTL,headers:{...headers},tools})
 return {url,token,key,headers,tools,cached:false}
}

export async function testMcpServer(server,request=fetch,signal){
 const started=Date.now()
 try{
  const session=await connectSession(server,request,signal,true)
  return {ok:true,server:server.name||server.id,tools:session.tools.length,toolNames:session.tools.slice(0,8).map(t=>t.name),ms:Date.now()-started}
 }catch(e){
  return {ok:false,server:server.name||server.id,error:e.message||'MCP 连接失败',ms:Date.now()-started}
 }
}

export async function queryMcpServer(server,queries,request=fetch,signal){
 try{
  const session=await connectSession(server,request,signal,false)
  const disabled=new Set(Array.isArray(server.disabledTools)?server.disabledTools:[])
  const qHash=cacheKey(session.key,JSON.stringify({queries,disabled:[...disabled].sort()}))
  const cached=QUERY_CACHE.get(qHash)
  if(cached&&cached.until>Date.now()){
   const audit=cached.items.map(it=>({ts:new Date().toISOString(),server:it.server,group:it.group,tool:it.tool,kind:it.kind,label:it.label,query:it.query,status:'cached',ms:0,excerptLen:it.excerpt.length}))
   return {ok:true,server:server.name||server.id,items:cached.items,audit,cached:true}
  }

  const sorted=[...session.tools].sort((a,b)=>{
   const ai=PREFERRED_TOOLS.indexOf(a.name),bi=PREFERRED_TOOLS.indexOf(b.name)
   return (ai<0?99:ai)-(bi<0?99:bi)
  })
  const chosen=[]
  const usedKinds=new Set()
  for(const tool of sorted){
   if(chosen.length>=4)break
   if(disabled.has(tool.name))continue
   const cls=classifyTool(tool)
   if(!cls||usedKinds.has(cls.kind))continue
   const query=queries[cls.kind]||queries.law
   if(!query)continue
   usedKinds.add(cls.kind)
   chosen.push({tool,cls,query})
  }

  const timeout=()=>signal?AbortSignal.any([signal,AbortSignal.timeout(5000)]):AbortSignal.timeout(5000)
  const audit=[]
  const settled=await Promise.allSettled(chosen.map(async({tool,cls,query})=>{
   const t0=Date.now(),ts=new Date(t0).toISOString()
   const id=randomUUID()
   try{
    const res=await request(session.url,{method:'POST',redirect:'error',signal:timeout(),headers:{...session.headers},body:JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:tool.name,arguments:buildArgs(tool,query)}})})
    if(!res.ok)throw Error('HTTP '+res.status)
    const msg=await readRpcResponse(res,id)
    if(msg.error||msg.result?.isError)throw Error(msg.error?.message||'MCP tool error')
    const excerpt=extractText(msg.result)
    const ms=Date.now()-t0
    if(!excerpt||(session.token&&excerpt.includes(session.token))){
     audit.push({ts,server:server.name||server.id,group:server.group||'法律数据库',tool:tool.name,kind:cls.kind,label:cls.label,query,status:'empty',ms,excerptLen:0})
     return null
    }
    audit.push({ts,server:server.name||server.id,group:server.group||'法律数据库',tool:tool.name,kind:cls.kind,label:cls.label,query,status:'ok',ms,excerptLen:excerpt.length})
    return {server:server.name||server.id,group:server.group||'法律数据库',tool:tool.name,kind:cls.kind,label:cls.label,query,excerpt}
   }catch(err){
    audit.push({ts,server:server.name||server.id,group:server.group||'法律数据库',tool:tool.name,kind:cls.kind,label:cls.label,query,status:'error',ms:Date.now()-t0,excerptLen:0,error:String(err.message||'MCP error').slice(0,120)})
    throw err
   }
  }))
  const items=settled.filter(r=>r.status==='fulfilled'&&r.value).map(r=>r.value)
  if(items.length)QUERY_CACHE.set(qHash,{until:Date.now()+QUERY_TTL,items})
  return {ok:true,server:server.name||server.id,items,audit,cached:false}
 }catch(e){
  return {ok:false,server:server.name||server.id,error:e.message||'MCP 调用失败',items:[],audit:[{ts:new Date().toISOString(),server:server.name||server.id,group:server.group||'法律数据库',tool:'handshake',kind:'system',label:'连接握手',query:'',status:'error',ms:0,excerptLen:0,error:String(e.message||'MCP 调用失败').slice(0,120)}]}
 }
}

export async function retrieveMcpContext(task,rules,mcpServers,request=fetch,signal){
 const list=[]
 if(Array.isArray(mcpServers))for(const s of mcpServers)if(s?.endpoint)list.push(s)
 const seenUrls=new Set(list.map(s=>String(s.endpoint||'').replace(/\/+$/,'')))
 const hostDefaults=[
  {id:'wk',name:'威科先行',group:'法律数据库',endpoint:'https://mcp.wkinfo.com.cn/mcp-servers/integrated/',credentialRef:'WK_TOKEN'},
  {id:'pkulaw',name:'北大法宝',group:'法律数据库',endpoint:'https://apim-gateway.pkulaw.com/mcp-law-search-service',credentialRef:'PKULAW_TOKEN'}
 ]
 for(const d of hostDefaults){
  if(process.env[d.credentialRef]&&!seenUrls.has(d.endpoint.replace(/\/+$/,'')))list.push(d)
 }
 if(!list.length)return {items:[],errors:[],audit:[],queried:0}
 const cat=(task.categoryName||task.profile||'化妆品').replace(/[（(].*?[）)]/g,'')
 const topics=new Set(rules.filter(r=>task.segments.some(s=>(s.candidates||[]).includes(r.id))).map(r=>r.topic))
 const lawTopic=topics.has('medical')?'医疗用语':topics.has('patent')?'专利':topics.has('absolute')?'绝对化用语':topics.has('special')?'功效宣称':'虚假宣传'
 const queries={
  law:`${cat} ${lawTopic}`,
  standard:cat,
  penalty:`${cat} 广告处罚`,
  case:`广告 ${lawTopic}`,
  company:(task.product||cat).slice(0,40)
 }
 const results=await Promise.all(list.slice(0,6).map(s=>queryMcpServer(s,queries,request,signal)))
 return {
  queried:results.length,
  items:results.flatMap(r=>r.items),
  audit:results.flatMap(r=>r.audit||[]),
  errors:results.filter(r=>!r.ok).map(r=>r.server+': '+r.error)
 }
}
