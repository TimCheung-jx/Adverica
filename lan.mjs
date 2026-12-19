import {networkInterfaces} from 'node:os'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,writeFileSync,chmodSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {X509Certificate} from 'node:crypto'
import {BlockList} from 'node:net'

export function privateAddress(ip){
 return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
}
export function certificate(root,ip){
 const dir=join(root,'tls')
 mkdirSync(dir,{recursive:true,mode:0o700})
 const certPath=join(dir,ip+'.crt'),keyPath=join(dir,ip+'.key')
 if(!existsSync(certPath)){
  const conf=join(dir,ip+'.conf')
  writeFileSync(conf,`[req]
distinguished_name=dn
prompt=no
x509_extensions=ext
[dn]
CN=${ip}
[ext]
subjectAltName=IP:${ip}
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
`)
  execFileSync('openssl',['req','-x509','-newkey','rsa:3072','-nodes','-sha256','-days','365','-config',conf,'-keyout',keyPath,'-out',certPath],{stdio:'pipe'})
  chmodSync(keyPath,0o600)
 }
 const cert=readFileSync(certPath),key=readFileSync(keyPath)
 const leaf=new X509Certificate(cert)
 if(!leaf.checkIP(ip)||Date.parse(leaf.validTo)<=Date.now())throw Error('证书过期或地址不符，请更新主机证书')
 return {cert,key,certPath,fingerprint:leaf.fingerprint256}
}
function interfaces(){
 return Object.values(networkInterfaces()).flat().filter(x=>x.family==='IPv4'&&!x.internal&&privateAddress(x.address))
}
export function lanOptions(root,address=process.env.MINGJIAN_IP){
 const candidates=interfaces()
 const selected=address?candidates.find(x=>x.address===address):candidates.length===1?candidates[0]:null
 if(!selected)throw Error('请指定主机局域网地址 MINGJIAN_IP。可用地址：'+candidates.map(x=>x.address).join('、'))
 const ip=selected.address,allowed=new BlockList()
 allowed.addSubnet(ip,Number(selected.cidr.split('/')[1]))
 return {ip,port:8443,accept:remote=>privateAddress(remote)&&allowed.check(remote),...certificate(root,ip)}
}

export function sharing(root,start){
 let remote,publicInfo
 function stop(){
  if(remote){remote.close();remote.closeAllConnections();remote=null;publicInfo=null}
 }
 async function manage(req,reply){
  try{
   const parts=[];let size=0
   for await(const part of req){size+=part.length;if(size>1024)throw Error('请求过大');parts.push(part)}
   const {op,ip}=JSON.parse(Buffer.concat(parts).toString())
   if(op==='stop')stop()
   if(op==='start'&&!remote){
    const config=lanOptions(root,ip)
    const srv=start(config)
    remote=srv
    await new Promise((resolve,reject)=>{srv.once('listening',resolve);srv.once('error',reject)})
    publicInfo={url:'https://'+config.ip+':'+config.port+'/',cert:config.cert.toString(),fingerprint:config.fingerprint}
   }
   reply(200,{addresses:interfaces().map(x=>x.address),publicInfo})
  }catch(e){
   if(remote&&!remote.listening){remote.close();remote=null}
   reply(400,{error:e.code==='EADDRINUSE'?'8443 端口已占用，请先关闭其他局域网实例。':'无法启动共享，请检查内网地址及 OpenSSL。'})
  }
 }
 return {manage,stop}
}
