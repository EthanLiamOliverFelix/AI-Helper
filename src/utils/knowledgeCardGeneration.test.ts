import {describe,expect,it} from 'vitest'
import {knowledgeCardPrompt,parseGeneratedKnowledgeCard,parseKnowledgePoint,KNOWLEDGE_CARD_TEMPLATE} from './learningPlanGeneration'

describe('knowledge card generation follows the current request',()=>{
 it.each([['矩阵乘法','用 NumPy 验证矩阵乘法'],['随机种子','掌握实验复现'],['文件路径','理解相对路径与绝对路径']])('binds %s without a fixed convolution example',(name,requirement)=>{
  const prompt=knowledgeCardPrompt(name,requirement)
  expect(prompt).toContain(JSON.stringify({name,requirement}))
  expect(prompt).not.toContain('二维卷积')
  expect(prompt).not.toContain('卷积核')
  expect(prompt).toContain('逐字等于')
 })
 it('keeps the current request after customized instructions containing an older topic',()=>{
  const prompt=knowledgeCardPrompt('随机种子','学习复现','旧提示词：二维卷积；用简洁清单表达')
  expect(prompt).toContain('不得替代下方本次学习目标')
  expect(prompt).toContain('用简洁清单表达')
  expect(prompt.endsWith(JSON.stringify({name:'随机种子',requirement:'学习复现'}))).toBe(true)
 })
 it('rejects a response that copies the old example rather than silently saving it',()=>{
  const raw=JSON.stringify({name:'二维卷积',tier:'function',knowledge:['卷积核'],acceptance:['计算输出尺寸'],sources:[]})
  expect(()=>parseGeneratedKnowledgeCard(raw,'矩阵乘法','数学','矩阵运算','prompt')).toThrow('未保存')
 })
 it('accepts and retains a card for the requested topic',()=>{
  const raw=JSON.stringify({name:'矩阵乘法',tier:'function',knowledge:['内积与形状约束'],acceptance:['验证乘法结果与输出形状'],sources:[]})
  const point=parseGeneratedKnowledgeCard(raw,'矩阵乘法','数学','矩阵运算','prompt')
  expect(point.lesson.name).toBe('矩阵乘法')
  expect(point.card?.knowledge).toEqual(['内积与形状约束'])
  expect(point.requirement).toBe('矩阵运算')
 })
 it('cannot save the untouched manual JSON template as a real knowledge point',()=>{
  expect(()=>parseKnowledgePoint(KNOWLEDGE_CARD_TEMPLATE,'数学','','')).toThrow('知识点名称')
 })
})
