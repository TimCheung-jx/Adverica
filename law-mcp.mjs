import {fullLaw} from './clauses.mjs'
import {randomUUID,createHash} from 'node:crypto'
import book from './daily-chem.cn.json' with {type:'json'}

const endpoints={
 wk:['https://mcp.wkinfo.com.cn/mcp-servers/law/','WK_TOKEN'],
 pkulaw:['https://apim-gateway.pkulaw.com/mcp-law','PKULAW_TOKEN']
}
export const connectedKeys=()=>Object.keys(endpoints).filter(k=>process.env[endpoints[k][1]])
export function validateMonitor(c,check){
 check(Object.hasOwn(endpoints,c.vendor)&&/^[\w.-]{1,128}$/.test(c.tool)&&typeof c.tool==='string','请选择法规检索工具')
 check(c.args&&typeof c.args==='object'&&!Array.isArray(c.args)&&JSON.stringify(c.args).includes('{{title}}')&&JSON.stringify(c.args).length<4000,'参数需含 {{title}} 占位符')
 check(Array.isArray(c.sources)&&c.sources.length&&c.sources.length<=22&&c.sources.every(k=>typeof k==='string'&&Object.hasOwn(book.sources,k)),'请选择监测法规')
 check([1,6,24].includes(c.hours),'检查周期无效')
 return {vendor:c.vendor,tool:c.tool,args:c.args,sources:[...new Set(c.sources)],hours:c.hours}
}
async function readRPC(res,id){
 const stream=res.headers.get('content-type')?.includes('text/event-stream')
 const decoder=new TextDecoder()
 let text='',size=0
 for await(const chunk of res.body){
  size+=chunk.length
  if(size>2000000)throw Error('limit')
  text+=decoder.decode(chunk,{stream:true})
  if(!stream)continue
  const blocks=text.split(/\r?\n\r?\n/)
  text=blocks.pop()
  for(const block of blocks){
   const data=block.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5)).join('\n')
   if(data){const obj=JSON.parse(data);if(obj.id===id)return obj}
  }
 }
 return JSON.parse(text+decoder.decode())
}
export async function openMcp(vendor,request,check){
 check(connectedKeys().includes(vendor),'主机未配置该法律库的环境变量')
 const [url,key]=endpoints[vendor],token=process.env[key]
 const headers={Authorization:'Bearer '+token,Accept:'application/json, text/event-stream','Content-Type':'application/json'}
 async function rpc(method,params,notify=false){
  const id=notify?undefined:randomUUID()
  const res=await request(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{...headers},body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
  if(!res.ok)throw Error('HTTP '+res.status)
  if(notify){await res.body?.cancel();return}
  if(method==='initialize'&&res.headers.get('mcp-session-id'))headers['Mcp-Session-Id']=res.headers.get('mcp-session-id')
  const msg=await readRPC(res,id)
  if(msg.id!==id||msg.error||!msg.result||msg.result.isError||JSON.stringify(msg.result).includes(token))throw Error('RPC')
  return msg.result
 }
 const init=await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'mingjian',version:'1.0'}})
 if(!/^\d{4}-\d{2}-\d{2}$/.test(init.protocolVersion))throw Error('protocol')
 headers['MCP-Protocol-Version']=init.protocolVersion
 await rpc('notifications/initialized',{},true)
 const tools=[]
 let cursor,pages=0
 do{
  const page=await rpc('tools/list',{cursor})
  tools.push(...page.tools.filter(t=>t.annotations?.destructiveHint!==true&&/^[\w.-]{1,128}$/.test(t.name)).map(({name,inputSchema})=>({name,inputSchema})))
  cursor=page.nextCursor
 }while(cursor&&++pages<8)
 return {tools,async search(c,source){
  if(!tools.some(t=>t.name===c.tool))throw Error('tool')
  const title=book.sources[source].title.replace(/（.*?）/g,'')
  const args=JSON.parse(JSON.stringify(c.args),(_,v)=>typeof v==='string'?v.replaceAll('{{title}}',title):v)
  const result=await rpc('tools/call',{name:c.tool,arguments:args})
  let value=result.structuredContent??result.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n')
  if(typeof value==='string'&&/^[\[{]/.test(value.trim())){try{value=JSON.parse(value)}catch{}}
  const text=normalize(value)
  if(!text.includes(title)||text.length>500000)throw Error('no match')
  return {text,articles:fullLaw(value,title)}
 }}
}
function normalize(v){
 if(Array.isArray(v))return v.map(normalize).sort().join('\n')
 if(v&&typeof v==='object')return Object.keys(v).sort().filter(k=>! /^(requestId|traceId|score|timestamp|elapsed|took|request_id)$/i.test(k)).map(k=>k+' '+normalize(v[k])).join('\n')
 return String(v??'').replace(/\s+/g,' ').trim()
}
export const digest=s=>createHash('sha256').update(s).digest('hex')
