const fs=require('fs'), read=p=>fs.readFileSync(p,'utf8')
const lib=read('fflate.js')
const rules=JSON.parse(read('daily-chem.cn.json'))
const runtime=read('evaluate.mjs').replace(/^import book.*$/m,'').replaceAll('export function','function')
const js=['"use strict";','const book='+JSON.stringify(rules),'const icons='+read('icons.json'),runtime,read('engine.js').replace('export function','function'),'const {ruleMap,labels,order,profiles,extra,normalize,detect,factsFor,checkUnit,refreshItem,splitCopy,analyze,suggestion,revised}=createEngine(book,evaluate,decide)',read('audit-ui.js'),read('memory.js'),read('tabular.js'),read('command-palette.js'),read('report.js'),read('mcp.js'),'const providers='+read('providers.json'),read('models.js'),read('material.js'),read('evidence.js'),read('proof-ui.js'),read('projects.js'),read('sync.js'),read('notifications.js'),read('collaboration.js'),read('metrics.js'),read('stats-xlsx.js'),read('dashboard.js'),read('rules-ui.js'),read('amendment-ui.js'),read('i18n.js'),read('app.js')].join('\n')
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'"><title>明鉴 Adverica · 广告合规工作台</title>
<style>${read('style.css')}</style>
<body class="C"><main></main><dialog></dialog><div id="notice" role="status"></div><div id="paper" class="report"></div>
<script>${lib}</script>
<script>${js.replaceAll('</script','<\\/script')}</script></body></html>
<!--Copyright (c) 2026 Tim Cheung · MIT + NO CLAUDE License (MITNC-1.0)\n${read('LICENSE-lucide')}\n${read('LICENSE-fflate')}-->`
fs.writeFileSync('明鉴-广告审查工作台.html',html)
