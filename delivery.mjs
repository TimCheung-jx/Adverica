import {createRequire} from 'node:module'
const {createTransport}=createRequire(import.meta.url)('./vendor/nodemailer')
export const channels=['wecom','feishu','mail']
export const email=/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
export function delivery(request=fetch,transport=createTransport){
 const tokens=new Map()
 async function api(url,body,token){
  const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(12000),...(body?{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}:{})})
  if(!response.ok)throw Error('HTTP '+response.status)
  return response.json()
 }
 async function auth(channel,c){
  const cached=tokens.get(channel)
  if(cached?.key===JSON.stringify(c)&&cached.until>Date.now())return cached.value
  const wx=channel==='wecom'
  const result=wx?await api('https://qyapi.weixin.qq.com/cgi-bin/gettoken?'+new URLSearchParams({corpid:c.corp,corpsecret:c.secret})):
   await api('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',{app_id:c.app,app_secret:c.secret})
  const value=wx?result.access_token:result.tenant_access_token
  if(!value)throw Error('应用鉴权失败')
  tokens.set(channel,{key:JSON.stringify(c),value,until:Date.now()+Math.max(0,(result.expires_in||result.expire||600)-120)*1000})
  return value
 }
 return async function send(channel,c,to,title,link){
  const text='明鉴 · '+title
  if(channel==='mail'){
   const client=transport({host:c.host,port:Number(c.port),secure:c.port==='465',requireTLS:true,auth:{user:c.user,pass:c.secret},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,disableFileAccess:true,disableUrlAccess:true})
   try{
    const result=await client.sendMail({from:c.from,to,subject:text,text:text+'\n进入审查任务：'+link,html:'<p>'+text+'</p><a href="'+link+'">进入审查任务</a>'})
    if(!result.accepted?.length)throw Error('邮件未接受')
   }finally{client.close()}
   return
  }
  const token=await auth(channel,c)
  if(channel==='wecom'){
   const r=await api('https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token='+encodeURIComponent(token),{touser:to,agentid:Number(c.agent),msgtype:'textcard',textcard:{title:text,description:'请登录明鉴查看审查任务',url:link,btntxt:'查看任务'}})
   if(r.errcode!==0||r.invaliduser||r.unlicenseduser){tokens.delete(channel);throw Error('企业微信拒收')}
  }else{
   const content={zh_cn:{title:text,content:[[{tag:'a',text:'进入审查任务',href:link}]]}}
   const r=await api('https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=open_id',{receive_id:to,msg_type:'post',content:JSON.stringify(content)},token)
   if(r.code!==0){tokens.delete(channel);throw Error('飞书拒收')}
  }
 }
}
