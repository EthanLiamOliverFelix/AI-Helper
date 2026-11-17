import {describe,it,expect} from 'vitest'
import {CURRICULUM_MODULES,CURRICULUM_TOPICS} from './researchCatalog'
import {KNOWLEDGE_CARDS,KNOWLEDGE_SOURCES,knowledgeCardFor,knowledgeCardContext} from './knowledgeCards'
import {TENSOR_LESSONS} from './researchCurriculum'
describe('knowledge card coverage and learning boundaries',()=>{
 it('covers every stable topic with authored focus, observable acceptance and valid reading references',()=>{
  expect(Object.keys(KNOWLEDGE_CARDS).sort()).toEqual(CURRICULUM_TOPICS.map(topic=>topic.id).sort())
  for(const module of CURRICULUM_MODULES)for(const chapter of module.groups)for(const topic of chapter.topics){
   const card=knowledgeCardFor(topic.id)!
   expect(card).toMatchObject({id:topic.id,name:topic.name,moduleId:module.id,chapterId:chapter.id,status:'outline-v1'})
   expect(card.knowledge.length).toBeGreaterThan(0);expect(card.acceptance[0].length).toBeGreaterThan(10)
   expect(card.knowledge.join('')).not.toBe(`理解「${topic.name}」的核心概念`)
   expect(card.sourceIds.length).toBeGreaterThan(0)
   for(const id of card.sourceIds){const source=KNOWLEDGE_SOURCES[id];expect(new URL(source.url).protocol).toBe('https:');expect(source.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)}
  }
 })
 it('disambiguates Python functions and mathematical functions, including sample meanings',()=>{
  const byName=(module:string,name:string)=>Object.values(KNOWLEDGE_CARDS).find(card=>card.moduleId===module&&card.name===name)!
  expect(byName('C01','函数').acceptance[0]).toContain('调用')
  expect(byName('C02','函数').knowledge.join('')).toContain('映射')
  expect(byName('C02','样本').knowledge.join('')).toContain('总体')
  expect(byName('C03','样本').knowledge.join('')).toContain('主体')
 })
 it('retains old Tensor nodes with broad capability goals and never claims to read link contents',()=>{
  for(const lesson of TENSOR_LESSONS){const card=knowledgeCardFor(lesson.id)!;expect(card.id).toBe(lesson.id);expect(card.knowledge.length).toBeGreaterThan(0)}
  const context=JSON.parse(knowledgeCardContext('tensor-create')!)
  expect(context.knowledge.join('')).toContain('dtype')
  expect(context.competencies.join('')).not.toContain('(2, 3)')
  expect(context.boundary).toContain('不能声称已经读取')
  expect(knowledgeCardFor('user-created-unknown')).toBeUndefined()
 })
 it('routes random and specialist topics to detail pages rather than unrelated chapter catalogs',()=>{
  const byName=(module:string,name:string)=>Object.values(KNOWLEDGE_CARDS).find(card=>card.moduleId===module&&card.name===name)!
  expect(byName('C00','随机数').sourceIds).toEqual(['py-random','np-random'])
  expect(KNOWLEDGE_SOURCES['py-random'].url).toContain('/library/random.html')
  expect(byName('C04','计算图').sourceIds).toContain('torch-grad')
  for(const card of Object.values(KNOWLEDGE_CARDS))for(const id of card.sourceIds){
   const url=new URL(KNOWLEDGE_SOURCES[id].url)
   expect(url.pathname).not.toBe('/')
   expect(KNOWLEDGE_SOURCES[id].url).not.toBe('https://docs.python.org/zh-cn/3/tutorial/')
   expect(KNOWLEDGE_SOURCES[id].url).not.toBe('https://git-scm.com/book/zh/v2')
  }
 })
})
