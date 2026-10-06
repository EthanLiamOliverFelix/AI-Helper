import { ANSWER_ACCEPTANCE_GUIDANCE } from './exerciseVerification'
import type { ResearchLesson } from '../data/researchCurriculum'
import type { ResearchTutorial } from '../data/researchTutorials'
import type { ExerciseTier } from './researchGeneration'
export interface UserKnowledgePoint { lesson: ResearchLesson; tutorial: ResearchTutorial; tier: ExerciseTier; requirement: string; prompt: string }
export interface UserLearningModule { id: string; name: string; points: UserKnowledgePoint[] }
export interface UserLearningPlan { workspacePath?:string; id: string; name: string; requirement: string; prompt: string; modules: UserLearningModule[]; tree: {lessonId:string; prerequisites:string[]}[] }
function text(value:unknown, label:string, max=18000):string { if(typeof value!=='string' || !value.trim() || value.length>max) throw new Error(`${label}缺失或过长。`); return value.trim() }
function array(value:unknown, label:string, max=12):any[] { if(!Array.isArray(value)||value.length>max) throw new Error(`${label}格式不正确。`); return value }
function object(value:any):any { if(!value || typeof value!=='object'||Array.isArray(value)) throw new Error('生成内容必须为对象。'); return value }
export function parseKnowledgePoint(value:unknown, category:string, requirement:string, prompt:string):UserKnowledgePoint {
  const item=object(value), tutorial=object(item.tutorial), summary=object(tutorial.summary)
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
export function parsePlanJson(raw:string):any { if(raw.length>400000)throw new Error('生成内容过长，请缩小学习范围。');return object(JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))) }
export function knowledgeGenerationPrompt(requirement:string, scope:'plan'|'point', name:string):string {
  return `你是科研学习课程设计教师。用户需求：${requirement}。名称：${name}。${scope==='plan'?'设计一个学习计划的模块与小知识点，最多 4 个模块，每模块最多 4 个知识点，按学习顺序组织。':'为用户需要的小知识点生成完整教程。'}教程文案由你根据需求撰写，用户不提供正文。针对缺失知识，不强行绑定 PyTorch Tensor。使用 Python，CPU 与少量合成数据可完成；不下载或安装依赖、不读写外部文件。先解释概念，再给可运行示例、思考题和答案，最后提供简洁总结与一道函数补全例题。例题 starter 只有函数签名、TODO 与必要 import；check 从 solution 导入函数，使用 assert 验证真实返回结果，不给实现答案。tier 按知识选择 function（基础操作）、training（模型或算法训练）、project（复现）。${ANSWER_ACCEPTANCE_GUIDANCE}不自动创建技能树，不虚构论文来源，sources 可为空。公式用普通文本，代码名用反引号。
只返回 JSON。知识点对象为 {"name":"知识点名称","tier":"function|training|project","explanation":"概念概述","objective":"例题要求","hint":"提示","starter":"Python 模板","check":"验证脚本","tutorial":{"sections":[{"title":"章节标题","body":"详细且易读的讲解","example":"示例代码","question":"思考题，可为空","answer":"答案"}],"pitfalls":["易错点"],"summary":{"operations":"主要操作","concepts":"知识点","formula":"公式或核心关系"},"sources":[]}}。
${scope==='plan'?'返回 {"modules":[{"name":"大模块名称","points":[知识点对象]}]}。':'直接返回知识点对象。'}`
}
