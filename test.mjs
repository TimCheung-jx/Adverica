import book from './daily-chem.cn.json' with {type:'json'}
import {evaluate,decide} from './evaluate.mjs'
import assert from 'node:assert/strict'
const rules=book.rules
assert.equal(new Set(rules.map(r=>r.id)).size,rules.length)
let tests=0
function check(a,b){assert.deepEqual(a,b);tests++}
for(const s of Object.values(book.sources))check(new URL(s.url).hostname.endsWith('.gov.cn'),true)
for(const r of rules){
  assert.ok(r.name&&r.evidence.length&&r.remedy&&r.references.length&&book.contract.actions[r.action])
  for(const c of r.categories)assert.ok(book.categories[c])
  for(const ref of r.references)assert.ok(book.sources[ref.source]&&ref.clause)
  const input={category:r.categories[0],unit:r.unit,topics:r.topic==='*'?[]:[r.topic],facts:{}}
  check(evaluate(input).some(z=>z.id===r.id),true)
  const f={}
  function set(group,v){for(const k of group){assert.ok(k&&!/[;&|]/.test(k));f[k.replace(/^!/,'')]=k.startsWith('!')?!v:v}}
  for(const g of [...r.exempt_if,...r.satisfied_if])set(g,false)
  set(r.when[0],true)
  check(decide(r,f),r.action)
  for(const g of r.satisfied_if){set(g,true);check(decide(r,f),'SATISFIED');set(g,false)}
  for(const g of r.exempt_if){set(g,true);check(decide(r,f),'EXEMPT');set(g,false)}
  if(r.when[0].length){for (const g of r.when) set(g,false);check(decide(r,f),'SKIP')}
  if(r.when[0].length||r.exempt_if.length||r.satisfied_if.length)check(decide(r,{}),'REVIEW')
}
let res=evaluate(book.example)
for(const [k,v] of Object.entries(book.example.expected))check(res.find(r=>r.id===k).result,v)
const test=(id,f,v)=>check(decide(rules.find(r=>r.id===id),f),v)
test('G004',{'属于广告':true,'仅同品牌或同企业自比':true,'无误导且不贬低他人':true,'事实可证':true},'EXEMPT')
test('G004',{'属于广告':true,'仅同品牌或同企业自比':true,'事实可证':null},'REVIEW')
test('T004',{'整品仅宣称清洁':true},'EXEMPT')
test('T006',{'通过添加氟化物防龋':true,'含氟量达到适用检验项目要求':true},'EXEMPT')
test('T007',{'同备案人':false,'对应人体评价有效':false,'通过添加氟化物防龋':true},'PROOF')
test('C006',{'属于新功效':false,'本项仅靠简单物理作用':true,'标签明确仅具有物理作用':true},'EXEMPT')
test('C002',{'确属第十六条特殊功效':true,'特殊注册有效且覆盖本项功效':false},'BLOCK')
test('W001',{'已确认仅普通清洁用途':true,'确属消毒用途宣称':false},'SKIP')
test('H003',{'确为A类且用途覆盖该食品':false},'BLOCK')
test('F007',{'洗衣凝珠':true,'已标儿童不可触及及防误食警示':null},'REVIEW')
console.log(tests,res)
