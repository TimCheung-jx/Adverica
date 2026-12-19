// Node.js 22+。输入为确认过的语义主题和事实，不从字符串猜测法律事实。
import book from './daily-chem.cn.json' with {type:'json'}

function matches(groups, facts) {
  let unknown = false
  for (const group of groups) {
    const values = group.map(atom => {
      const neg = atom.startsWith('!')
      const key = neg ? atom.slice(1) : atom
      const value = Object.hasOwn(facts,key) ? facts[key] : null
      return value == null ? null : neg ? !value : value
    })
    if (values.includes(false)) continue
    if (!values.includes(null)) return true
    unknown = true
  }
  return unknown ? null : false
}

export function decide(rule, facts) {
  const applies = matches(rule.when, facts)
  if (applies !== true) return applies === false ? 'SKIP' : 'REVIEW'
  const exempt = matches(rule.exempt_if, facts)
  if (exempt) return 'EXEMPT'
  const supported = matches(rule.satisfied_if, facts)
  if (supported) return 'SATISFIED'
  return exempt === null || supported === null ? 'REVIEW' : rule.action
}

export function evaluate({category,unit,topics,facts},source=book) {
  if (typeof category !== 'string' || !Object.hasOwn(source.categories, category)
    || !['claim','sku','label'].includes(unit) || !Array.isArray(topics)
    || !facts || typeof facts !== 'object' || Array.isArray(facts)
    || Object.values(facts).some(v => v !== null && typeof v !== 'boolean'))
    throw new TypeError('请按 contract.input 提供枚举和布尔事实')
  const pool = source.rules.filter(r => r.categories.includes(category) && r.unit === unit)
  if (!pool.length || topics.some(t => t === '*' || !pool.some(r => r.topic === t)))
    throw new RangeError('主题或单元超出支持范围，需人工复核')
  const selected = new Set(topics.flatMap(t => [t, ...(source.implies[category]?.[t] ?? [])]))
  return pool.filter(r => r.enabled !== false && (r.topic === '*' || selected.has(r.topic)))
    .map(r => ({id:r.id, name:r.name, result:decide(r,facts)}))
}
