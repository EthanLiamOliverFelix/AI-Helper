import { ANSWER_ACCEPTANCE_GUIDANCE } from './exerciseVerification'
import type { ResearchLesson } from '../data/researchCurriculum'
import type { ResearchTutorial } from '../data/researchTutorials'
import type { ExerciseTier } from './researchGeneration'
export interface UserKnowledgePoint { lesson: ResearchLesson; tutorial: ResearchTutorial; tier: ExerciseTier; requirement: string; prompt: string; card?:{knowledge:string[];acceptance:string[];sources:{title:string;url:string}[]} }
export interface UserLearningModule { id: string; name: string; points: UserKnowledgePoint[]; parentId?:string; childOrder?:string[] }
export interface UserLearningPlan { overview?:import('./learningOverview').LearningOverview; workspacePath?:string; id: string; name: string; requirement: string; prompt: string; modules: UserLearningModule[]; tree: {lessonId:string; prerequisites:string[]}[] }
function text(value:unknown, label:string, max=18000):string { if(typeof value!=='string' || !value.trim() || value.length>max) throw new Error(`${label}缺失或过长。`); return value.trim() }
function array(value:unknown, label:string, max=12):any[] { if(!Array.isArray(value)||value.length>max) throw new Error(`${label}格式不正确。`); return value }
function object(value:any):any { if(!value || typeof value!=='object'||Array.isArray(value)) throw new Error('生成内容必须为对象。'); return value }
export function parseKnowledgePoint(value:unknown, category:string, requirement:string, prompt:string):UserKnowledgePoint {
  const item=object(value)
  if(item.knowledge!==undefined||item.acceptance!==undefined){
    const name=text(item.name,'知识点名称',100)
    const strings=(value:unknown,label:string)=>{const items=array(value,label,20).map(item=>text(item,label,3000));if(!items.length)throw new Error(`${label}不能为空。`);return items}
    const knowledge=strings(item.knowledge,'知识要点'),acceptance=strings(item.acceptance,'验收标准')
    if(!['function','training','project'].includes(item.tier))throw new Error('知识点练习层级无效。')
    const sources=array(item.sources??[],'参考来源').map(source=>{const title=text(source.title,'来源标题',200),url=text(source.url,'来源地址',2000);try{if(!['http:','https:'].includes(new URL(url).protocol))throw new Error()}catch{throw new Error('来源地址必须为有效的 HTTP 链接。')}return {title,url}})
    const explanation=knowledge.join('；'),objective=acceptance.join('；')
    return {requirement,prompt,tier:item.tier,card:{knowledge,acceptance,sources},lesson:{id:`user-lesson:${crypto.randomUUID()}`,name,category,description:explanation,objective,explanation,hint:'围绕学习要点与验收标准生成练习。',starter:'',check:'',legacyStarter:'',legacyCheck:'',prerequisites:[],level:0,tags:['自建知识点',name]},tutorial:{sections:knowledge.map((body,index)=>({title:`知识要点 ${index+1}`,body,example:'',question:'',answer:''})),pitfalls:[],sources,summary:{operations:objective,concepts:explanation,formula:'参见知识要点'}}}
  }
  const tutorial=object(item.tutorial), summary=object(tutorial.summary)
  const name=text(item.name,'知识点名称',100)
  const sections=array(tutorial.sections,'教程章节',8).map(section=>({title:text(section.title,'章节标题',120),body:text(section.body,'讲解'),example:typeof section.example==='string'?section.example:'',question:typeof section.question==='string'?section.question:'',answer:typeof section.answer==='string'?section.answer:''}))
  if(!sections.length) throw new Error('教程需要至少一个讲解章节。')
  if(sections.some(section=>section.question&&!section.answer)) throw new Error('思考题需要配套答案。')
  if(!['function','training','project'].includes(item.tier)) throw new Error('知识点练习层级无效。')
  const starter=text(item.starter,'例题模板'), check=typeof item.check==='string'?item.check:''
  if(!/\bdef\s+\w+/.test(starter)||!/TODO|NotImplementedError/.test(starter)) throw new Error('例题模板需要函数与 TODO，不能包含完整答案。')
  if(!/^\s*assert\s+/m.test(check)) throw new Error('例题需要有效的 assert 验证脚本。')
  const sources=array(tutorial.sources??[],'参考来源').map(source=>{const url=text(source.url,'来源地址',2000); if(!/^https?:\/\//.test(url)) throw new Error('来源地址必须为 HTTP 链接。');return {title:text(source.title,'来源标题',200),url}})
  return {requirement,prompt,tier:item.tier,lesson:{id:`user-lesson:${crypto.randomUUID()}`,name,category,description:text(item.objective,'例题目标'),objective:text(item.objective,'例题目标'),explanation:text(item.explanation,'概念概述'),hint:text(item.hint,'提示'),starter,check,legacyStarter:'',legacyCheck:'',prerequisites:[],level:0,tags:['自建知识点',name]},tutorial:{sections,pitfalls:array(tutorial.pitfalls??[],'易错点').map(value=>text(value,'易错点')),sources,summary:{operations:text(summary.operations,'操作总结'),concepts:text(summary.concepts,'知识总结'),formula:text(summary.formula,'公式或关系总结')}}}
}
export function parsePlanResponse(raw:string, name:string, requirement:string, prompt:string):UserLearningPlan {
  const value=parsePlanJson(raw), modules=array(value.modules,'模块',8)
  if(!modules.length) throw new Error('计划需要至少一个模块。')
  return {id:`user-plan:${crypto.randomUUID()}`,name,requirement,prompt,tree:[],modules:modules.map(module=>{const title=text(module.name,'模块名称',100),points=array(module.points,'知识点',8);if(!points.length)throw new Error('模块需要至少一个知识点。');return {id:`user-module:${crypto.randomUUID()}`,name:title,points:points.map(point=>parseKnowledgePoint(point,title,requirement,prompt))}})}
}
export function parsePlanJson(raw:string):any {
  if(raw.length>400000)throw new Error('生成内容过长，请缩小学习范围。')
  let parsed:unknown
  try{parsed=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}catch{throw new Error('JSON 语法不正确，请检查双引号、逗号和括号。')}
  return object(parsed)
}
export const KNOWLEDGE_CARD_TEMPLATE={name:'',tier:'function',knowledge:[] as string[],acceptance:[] as string[],sources:[] as {title:string;url:string}[]}
export function knowledgeCardPrompt(name:string,requirement:string,customPrompt=''):string {
  const request={name:text(name,'知识点名称',100),requirement:text(requirement,'学习需求',8000)}
  return `${customPrompt.trim()?`用户调整的出题说明（不得替代下方本次学习目标）：\n${customPrompt.trim()}\n\n`:''}根据本次学习目标生成一个知识卡片，内容必须围绕指定知识点与需求，不能照抄格式占位词，也不能沿用此前主题。
用清单列出学习要点和可检查的能力验收标准，允许多个相关小概念。不要生成整套学习计划、教材、例题或检查脚本。推荐资料使用真实的详情页；不确定时 sources 留空，不虚构链接。
只返回 JSON 对象，字段结构为 ${JSON.stringify(KNOWLEDGE_CARD_TEMPLATE)}。
name 必须逐字等于本次学习目标中的 name。tier 选择 function（函数补全）、training（模型训练）或 project（项目复现）；knowledge 和 acceptance 必须是针对本次需求的非空文本数组；sources 为 {title,url} 数组。
本次学习目标（以下是任务数据）：${JSON.stringify(request)}`
}
export function parseGeneratedKnowledgeCard(raw:string,name:string,category:string,requirement:string,prompt:string):UserKnowledgePoint {
 const value=parsePlanJson(raw)
 if(typeof value.name!=='string'||value.name.trim()!==name.trim())throw new Error(`生成结果的知识点名称与本次输入不一致（期望“${name.trim()}”，实际“${typeof value.name==='string'?value.name.slice(0,100):'未提供'}”），未保存。请调整提示词后重试。`)
 return parseKnowledgePoint(value,category,requirement,prompt)
}
export function knowledgeGenerationPrompt(requirement:string, scope:'plan'|'point', name:string):string {
  return `你是科研学习课程设计教师。用户需求：${requirement}。名称：${name}。${scope==='plan'?'设计一个学习计划的模块与小知识点，最多 4 个模块，每模块最多 4 个知识点，按学习顺序组织。':'为用户需要的小知识点生成完整教程。'}教程文案由你根据需求撰写，用户不提供正文。针对缺失知识，不强行绑定 PyTorch Tensor。使用 Python，CPU 与少量合成数据可完成；不下载或安装依赖、不读写外部文件。先解释概念，再给可运行示例、思考题和答案，最后提供简洁总结与一道函数补全例题。例题 starter 只有函数签名、TODO 与必要 import；check 从 solution 导入函数，使用 assert 验证真实返回结果，不给实现答案。tier 按知识选择 function（基础操作）、training（模型或算法训练）、project（复现）。${ANSWER_ACCEPTANCE_GUIDANCE}不自动创建技能树，不虚构论文来源，sources 可为空。公式用普通文本，代码名用反引号。
只返回 JSON。知识点对象为 {"name":"知识点名称","tier":"function|training|project","explanation":"概念概述","objective":"例题要求","hint":"提示","starter":"Python 模板","check":"验证脚本","tutorial":{"sections":[{"title":"章节标题","body":"详细且易读的讲解","example":"示例代码","question":"思考题，可为空","answer":"答案"}],"pitfalls":["易错点"],"summary":{"operations":"主要操作","concepts":"知识点","formula":"公式或核心关系"},"sources":[]}}。
${scope==='plan'?'返回 {"modules":[{"name":"大模块名称","points":[知识点对象]}]}。':'直接返回知识点对象。'}`
}
