import { describe, expect, it } from 'vitest'
import { CURRICULUM_MODULES, curriculumEntry } from './researchCatalog'
import { knowledgeCardFor } from './knowledgeCards'
import { LEARNING_OUTCOMES } from './learningOutcomes'

describe('model names and advanced project routes', () => {
 it('keeps stable IDs while exposing common model names to title search', () => {
  for (const [id, term] of [['E01-15','RNN'],['E01-16','LSTM'],['E01-26','FFN'],['E01-35','SFT'],['C06-g01-09','MLP']]) {
   expect(curriculumEntry(id)?.topic.name).toContain(term)
   expect(knowledgeCardFor(id)?.name).toBe(curriculumEntry(id)?.topic.name)
  }
 })
 it('connects detection foundations to a YOLO project without replacing existing topics', () => {
  expect(curriculumEntry('E02-19')?.topic.name).toBe('NMS')
  const group = CURRICULUM_MODULES.find(m => m.id === 'E02')!.groups.find(g => g.id === 'E02-yolo')!
  expect(group.topics).toHaveLength(4)
  expect(knowledgeCardFor('E02-YOLO-04')?.acceptance.join('')).toContain('独立测试')
 })
 it('offers VLA as a separate advanced route with honest offline and closed-loop boundaries', () => {
  const module = CURRICULUM_MODULES.find(m => m.id === 'E13')!
  expect(module.stage).toBe('extension')
  expect(module.groups.flatMap(g => g.topics).every(t => t.kind === 'advanced')).toBe(true)
  expect(knowledgeCardFor('E13-01')?.knowledge.join('')).toContain('前置')
  expect(knowledgeCardFor('E13-07')?.acceptance.join('')).toContain('不冒称完成闭环验收')
  expect(LEARNING_OUTCOMES.E13.practice).toContain('未做真机验证')
 })
})
