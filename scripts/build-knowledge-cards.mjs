import fs from 'node:fs'
import path from 'node:path'
import {installReadingSources,detailSourceIds} from './knowledge-reading-routes.mjs'
const root=path.resolve(import.meta.dirname,'..')
const catalog=fs.readFileSync(path.join(root,'src/data/researchCatalog.ts'),'utf8')
const modules=JSON.parse(catalog.split('export const CURRICULUM_MODULES: CurriculumModule[] = ')[1].split('export const CURRICULUM_TOPICS')[0].trim())
const dictionaries={}
for(const section of ['foundation','experiments','extensions']){
 const entries=new Map()
 for(const line of fs.readFileSync(path.join(root,`src/data/knowledgeCards.${section}.txt`),'utf8').split(/\r?\n/)){
  if(!line.trim()||line.startsWith('#'))continue
  const fields=line.split('|').map(item=>item.trim())
  if(fields.length!==3||fields.some(item=>!item))throw Error(`Invalid row: ${line}`)
  const [name,focus,acceptance]=fields
  entries.set(name,[...(entries.get(name)??[]),{focus,acceptance}])
 }
 dictionaries[section]=entries
}
const missing=[]
for(const module of modules)for(const group of module.groups)for(const topic of group.topics){
 if(!Object.values(dictionaries).some(entries=>entries.has(topic.name)))missing.push(`${topic.id} ${topic.name}`)
}
if(missing.length)throw Error(`Missing authored cards:\n${missing.join('\n')}`)
console.log(`Authored text covers ${modules.reduce((n,m)=>n+m.groups.reduce((n,g)=>n+g.topics.length,0),0)} topics.`)
const sources=JSON.parse(fs.readFileSync(path.join(root,'src/data/knowledgeCardSources.json'),'utf8'))
installReadingSources(sources)
const practice=new Map()
const labels={'编码':'手写代码','库':'库调用','工具':'实际操作','概念':'概念解释'}
for(const row of fs.readFileSync(path.join(root,'docs/AI科研基础主线-原子知识点实践标记-v1.md'),'utf8').split(/\r?\n/)){
 const fields=row.split('|').map(item=>item.trim())
 if(/^C0[012]-/.test(fields[1]??''))practice.set(fields[1],[...fields[3].matchAll(/【(编码|库|工具|概念)】/g)].map(match=>labels[match[1]]))
}
const sourceIds=detailSourceIds
const cards={}
for(const module of modules)for(const group of module.groups)for(const topic of group.topics){
 const priorities=module.id.startsWith('E')?['extensions','experiments','foundation']:Number(module.id.slice(1))>=5?['experiments','foundation','extensions']:['foundation','experiments','extensions']
 const matches=priorities.map(section=>dictionaries[section].get(topic.name)).find(Boolean)
 const offset=module.id==='C02'&&['函数','集合'].includes(topic.name)||module.id==='C03'&&topic.name==='样本'?1:0
 const text=matches[offset]??matches[0]
 const learning=text.focus.split('；').map(item=>item.trim()).filter(Boolean)
 const modes=practice.get(topic.id)??(module.id==='C09'?['阅读复盘']:['概念解释',...(['C03','C04'].includes(module.id)?['库调用']:['小型实验'])])
 cards[topic.id]={id:topic.id,name:topic.name,moduleId:module.id,chapterId:group.id,status:'outline-v1',knowledge:learning,acceptance:[text.acceptance],practice:modes,sourceIds:sourceIds(module,group,topic),readingHint:`以下链接直达相关详情章节、文档或实验；优先查看「${topic.name}」的定义与例子，部分章节覆盖多个知识点，无需通读整套课程。`}
 for(const sourceId of cards[topic.id].sourceIds)if(!sources[sourceId]||!sources[sourceId].url.startsWith('https://'))throw Error(`Invalid source ${sourceId}`)
}
fs.writeFileSync(path.join(root,'src/data/knowledgeCards.json'),JSON.stringify(cards,null,2)+'\n')
fs.writeFileSync(path.join(root,'src/data/knowledgeCardSources.json'),JSON.stringify(sources,null,2)+'\n')
const lines=['# 知识点卡片与验收清单 v1','','范围：C00—C09、E01—E12，共 '+Object.keys(cards).length+' 个原子知识点。沿用原 ID，不展开为教程，不新增固定题或自动判分规则。','','学习要点与验收表现为本项目编写的首版清单；推荐资料直达相关详情章节、文档、原论文或实验，部分章节覆盖多个知识点，并非每一项都有单独的页面。链接在 2026-10-06 核验，部分为英文且面向有基础读者；按关键词查阅即可。实际编码题由模型另行制定具体输入、输出、边界和检查脚本。实际工具操作暂用操作证据与解释，不在本版本新增脚本检测。','','维护：修改 src/data/knowledgeCards.*.txt 与 knowledgeCardSources.json 后，运行 node scripts/build-knowledge-cards.mjs 同步数据和本清单。详情资料及章节匹配在 scripts/knowledge-reading-routes.mjs 维护；该脚本中的同名资料会覆盖 sources JSON。已有卡片是学习范围，不是已掌握认证。','']
for(const module of modules){
 lines.push(`## ${module.id} · ${module.name}`,'')
 for(const group of module.groups){
  lines.push(`### ${group.name}`,'')
  lines.push('','| 编号 / 知识点 | 学习要点 | 验收表现 | 动手方式 | 详情资料 |','| --- | --- | --- | --- | --- |')
  for(const topic of group.topics){const card=cards[topic.id];lines.push(`| ${topic.id} · ${topic.name} | ${card.knowledge.join('；')} | ${card.acceptance.join('；')} | ${card.practice.join('、')} | ${card.sourceIds.map(id=>`[${sources[id].title}](${sources[id].url})`).join('；')} |`)}
  lines.push('')
 }
}
fs.writeFileSync(path.join(root,'docs/知识点卡片与验收清单-v1.md'),lines.join('\n')+'\n')
console.log('Built knowledgeCards.json and docs/知识点卡片与验收清单-v1.md')
