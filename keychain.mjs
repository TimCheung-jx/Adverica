// Zero-dependency macOS Keychain wrapper using /usr/bin/security via execFileSync (no shell interpolation).
import {execFileSync} from 'node:child_process'

const SERVICE='com.timcheung.adverica'
const VALID_ACCOUNT=/^[a-z0-9:._-]{1,64}$/

export function keychainAvailable(){
 return process.platform==='darwin'
}

function checkAccount(account){
 if(typeof account!=='string'||!VALID_ACCOUNT.test(account))throw Error('无效的钥匙串标识')
 return account
}

export function getKeychainSecret(account){
 if(!keychainAvailable())return ''
 const acct=checkAccount(account)
 try{
  return execFileSync('/usr/bin/security',['find-generic-password','-s',SERVICE,'-a',acct,'-w'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
 }catch{
  return ''
 }
}

export function setKeychainSecret(account,value){
 if(!keychainAvailable())throw Error('仅 macOS 支持系统钥匙串')
 const acct=checkAccount(account)
 if(typeof value!=='string'||!value||value.length>1024||/[\r\n\0]/.test(value))throw Error('密钥格式无效')
 execFileSync('/usr/bin/security',['add-generic-password','-U','-s',SERVICE,'-a',acct,'-w',value],{stdio:['ignore','ignore','ignore']})
 return true
}

export function deleteKeychainSecret(account){
 if(!keychainAvailable())return false
 const acct=checkAccount(account)
 try{
  execFileSync('/usr/bin/security',['delete-generic-password','-s',SERVICE,'-a',acct],{stdio:['ignore','ignore','ignore']})
  return true
 }catch{
  return false
 }
}
