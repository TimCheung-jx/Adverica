import book from './daily-chem.cn.json' with {type:'json'}
const digits='零一二三四五六七八九'
const numeral='[0-9一二三四五六七八九十百千零〇]+'
const heading=new RegExp('^第('+numeral+')条(?:之('+numeral+'))?')
const compact=s=>s.normalize('NFKC').replace(/\s/g,'')
function number(s){
 if(/^\d+$/.test(s))return Number(s)
 let n=0,d=0
 for(const ch of s.replaceAll('〇','零')){
  const unit={十:10,百:100,千:1000}[ch]
  if(unit){n+=(d||1)*unit;d=0}
  else d=digits.indexOf(ch)
 }
 return n+d
}
function article(s){
 const m=heading.exec(s)
 if(!m||!number(m[1]))throw Error('条号无效')
 return number(m[1])+(m[2]?'之'+number(m[2]):'')
}
export function parseArticles(value){
 const entries=[]
 if(Array.isArray(value)){
  for(const a of value){
   const key=compact(String(a.number??a.articleNo??a.article_no??''))
   const title=key.startsWith('第')?key:'第'+key+'条'
   if(heading.exec(title)?.[0]!==title)throw Error('条号格式错误')
   entries.push([article(title),a.text??a.content])
  }
 }else{
  for(const line of value.normalize('NFKC').split(/\r?\n/).map(l=>l.trim()).filter(Boolean)){
   const m=heading.exec(line)
   if(m)entries.push([article(line),line.slice(m[0].length).trim()])
   else if(new RegExp('^第'+numeral+'[章节编]').test(line))continue
   else if(entries.length)entries.at(-1)[1]+='\n'+line
  }
 }
 if(!entries.length||entries.length>3000||new Set(entries.map(a=>a[0])).size!==entries.length||entries.some(([,text])=>typeof text!=='string'||!text.trim()))throw Error('请检查条号、重复项及空正文')
 return Object.fromEntries(entries)
}
export function fullLaw(value,title){
 const v=value?.data?.articles?value.data:value
 if(v?.complete!==true||typeof v.title!=='string'||compact(v.title).replace(/《|》|\([^)]*\)/g,'')!==compact(title))return null
 if(v.hasMore||v.nextCursor||v.total!=null&&v.total!==v.articles?.length)throw Error('incomplete')
 return parseArticles(v.articles??v.fullText)
}
function items(text){
 const parts=text.normalize('NFKC').split(new RegExp('\\(('+numeral+')\\)','g'))
 const map=new Map()
 for(let i=1;i<parts.length;i+=2){
  const n=number(parts[i])
  if(map.has(n))return
  map.set(n,compact(parts[i+1]))
 }
 return {head:compact(parts[0]),map}
}
export function compareArticles(before,after){
 const changes=[]
 for(const no of new Set([...Object.keys(before),...Object.keys(after)])){
  const old=before[no]||'',text=after[no]||''
  if(compact(old)===compact(text))continue
  const a=items(old),b=items(text)
  const changedItems=a&&b&&a.head===b.head&&a.map.size&&b.map.size?[...new Set([...a.map.keys(),...b.map.keys()])].filter(i=>a.map.get(i)!==b.map.get(i)):[]
  changes.push({no,old,text,changedItems,kind:!old?'新增':!text||/^(废止|删除|已废止)[。.]?$/.test(text.trim())?'废止':'修改'})
 }
 return changes
}
export function matchesClause(clause,change){
 const value=compact(clause).replace(/^(标签办法|备案资料规定)/,'')
 if(!new RegExp('^(第)?'+numeral).test(value))return false
 return value.split(/[及、,和]/).some(part=>{
  const m=new RegExp('^第?('+numeral+')条?(?:之('+numeral+'))?(?:[至~—-]第?('+numeral+')条?)?(?:第?\\(('+numeral+')\\)项?)?$').exec(part)
  if(!m)return false
  const lo=number(m[1])
  if(m[3])return Number(change.no)>=lo&&Number(change.no)<=number(m[3])
  return change.no===lo+(m[2]?'之'+number(m[2]):'')&&(!m[4]||!change.changedItems.length||change.changedItems.includes(number(m[4])))
 })
}
export function affected(r,key,changes){
 return changes.filter(c=>r.references.some(a=>a.source===key&&matchesClause(a.clause,c)))
}
export function suggestions(active,key,changes){
 const out=[],linked=new Set()
 for(const r of active.rules){
  const hits=affected(r,key,changes)
  if(!hits.length)continue
  for(const c of hits)linked.add(c.no)
  const why=hits.map(c=>'第'+c.no+'条'+c.kind).join('、')
  const repeal=hits.some(c=>c.kind==='废止')
  out.push({id:r.id,name:r.name,why,action:repeal?'REVIEW':r.action,enabled:r.enabled!==false,hints:r.hints,categories:r.categories,
   remedy:repeal?'原依据涉及废止，核实替代依据及其他条款后再判断。'+r.remedy:'按修订后的'+hits.map(c=>'第'+c.no+'条').join('、')+'复核适用范围与例外。'+r.remedy})
 }
 for(const c of changes)if(!linked.has(c.no)&&c.kind!=='废止'){
  const id='LAW_'+key.toUpperCase()+'_'+c.no.replace('之','_')
  if(active.rules.some(r=>r.id===id))continue
  out.push({id,no:c.no,name:book.sources[key].title+'第'+c.no+'条',why:'第'+c.no+'条'+c.kind+' · 暂无直接引用',action:'REVIEW',enabled:true,hints:[],categories:Object.keys(book.categories),remedy:'核对第'+c.no+'条的适用对象、条件和例外，补充证明材料。'})
 }
 return out
}
