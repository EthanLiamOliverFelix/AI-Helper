import { describe, expect, it } from 'vitest'
import { createLearningRecord, parseLearningRecord, learningRecordSummary } from './learningRecord'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { RESEARCH_TUTORIALS } from '../data/researchTutorials'
import { foundationExercises } from '../data/foundationLessons'
import { MVP_EXERCISES } from '../data/mvpLessons'

function fixture() {
  const lesson = TENSOR_LESSONS[0]
  return createLearningRecord(key => key === 'learning-plans' ? { plans: [{ id: 'user-plan:test', name: '学习', workspacePath: 'C:/private', modules: [{ id: 'module:test', name: '基础', points: [{ lesson, tutorial: RESEARCH_TUTORIALS[lesson.id] }] }], tree: [] }] } : undefined)
}
describe('portable learning records', () => {
  it('round trips plans and built-in progress without desktop paths or credentials', () => {
    const record = fixture()
    record.data['research-workspace'].selfMasteredKnowledge = [TENSOR_LESSONS[0].id]
    record.data['research-learning'].files = { test: { path: 'C:/source.py' } }
    const restored = parseLearningRecord(JSON.stringify(record))
    expect(restored.data['research-learning'].files).toEqual({})
    expect(restored.data['learning-plans'].plans[0].workspacePath).toBeUndefined()
    expect(learningRecordSummary(restored)).toEqual({ plans: 1, knowledge: 1, exercises: 0, mastered: 1 })
    expect(Object.keys(restored.data)).not.toContain('ai-config')
  })
  it('rejects invalid JSON, unsupported versions and incomplete imports before any write', () => {
    expect(() => parseLearningRecord('{')).toThrow('JSON')
    const record = fixture()
    expect(() => parseLearningRecord(JSON.stringify({ ...record, version: 2 }))).toThrow('版本')
    delete (record.data as any)['research-workspace']
    expect(() => parseLearningRecord(JSON.stringify(record))).toThrow('缺少')
  })
  it('rejects additional settings, duplicate IDs and circular module directories', () => {
    const record = fixture()
    expect(() => parseLearningRecord(JSON.stringify({ ...record, data: { ...record.data, 'ai-config': {} } }))).toThrow('不支持')
    const plan = record.data['learning-plans'].plans[0]
    plan.modules[0].parentId = plan.modules[0].id
    expect(() => parseLearningRecord(JSON.stringify(record))).toThrow('循环')
    delete plan.modules[0].parentId
    plan.modules.push(plan.modules[0])
    expect(() => parseLearningRecord(JSON.stringify(record))).toThrow('重复')
  })
  it('keeps answers, completion mapping and mastery together', () => {
    const record = fixture(), workspace = record.data['research-workspace']
    workspace.quizAttempts = { question: [{ answer: ['A'], score: 100, passed: true, createdAt: 1 }] }
    workspace.completedExercises = ['question']; workspace.completedExerciseLessons = { question: 'lesson' }
    expect(parseLearningRecord(JSON.stringify(record)).data['research-workspace']).toEqual(workspace)
    workspace.quizAttempts.question[0].score = 101
    expect(() => parseLearningRecord(JSON.stringify(record))).toThrow('分数')
  })
  it('accepts the actual built-in exercise catalog without dropping quizzes', () => {
    const record = fixture()
    record.data['research-workspace'].exercises = [...new Map([...foundationExercises(), ...MVP_EXERCISES].map(exercise => [exercise.id, exercise])).values()]
    const restored = parseLearningRecord(JSON.stringify(record))
    expect(restored.data['research-workspace'].exercises).toEqual(record.data['research-workspace'].exercises)
  })
})
