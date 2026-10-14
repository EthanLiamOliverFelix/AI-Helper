import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useMobileLearningStore } from './store'
import { CURRICULUM_MODULES } from '../data/researchCatalog'
import { createLearningRecord } from '../utils/learningRecord'
const storage = vi.hoisted(() => ({ values: new Map<string, any>(), save: vi.fn() }))
vi.mock('../dataCenter', () => ({ getDataCenterValue: (key: string, fallback: any) => storage.values.get(key) ?? fallback, saveDataCenterValue: storage.save }))
const model = vi.hoisted(() => ({ generate: vi.fn() }))
vi.mock('./ai', () => ({ mobileGeneration: model.generate }))
beforeEach(() => { setActivePinia(createPinia()); storage.values.clear(); storage.save.mockReset().mockImplementation(async (key: string, value: any) => { storage.values.set(key, JSON.parse(JSON.stringify(value))) }); model.generate.mockReset() })
describe('mobile learning', () => {
  it('uses the same knowledge IDs and mastery state as desktop records', async () => {
    const store = useMobileLearningStore(), id = CURRICULUM_MODULES[0].groups[0].topics[0].id
    await store.toggleMastered(id)
    expect(store.passed(id)).toBe(true)
    await store.persistForExport()
    const record = createLearningRecord(key => storage.values.get(key))
    expect(record.data['research-workspace'].selfMasteredKnowledge).toEqual([id])
  })
  it('grades actual built-in choice questions offline and preserves attempts', async () => {
    const store = useMobileLearningStore()
    const exercise = store.workspace.exercises.find((item: any) => item.quiz?.kind === 'single')
    await store.submit(exercise, [...exercise.quiz.correct])
    expect(store.workspace.completedExercises).toContain(exercise.id)
    expect(store.workspace.quizAttempts[exercise.id][0].score).toBe(100)
    await store.submit(exercise, [exercise.quiz.options.find((option: any) => !exercise.quiz.correct.includes(option.id)).id])
    expect(store.workspace.completedExercises).not.toContain(exercise.id)
    expect(store.workspace.quizAttempts[exercise.id]).toHaveLength(2)
  })
  it('creates empty plans and adds validated JSON knowledge without filesystem commands', async () => {
    const store = useMobileLearningStore()
    await store.createPlan('卷积学习')
    expect(store.points).toHaveLength(0)
    await store.importPoint(JSON.stringify({ name: '二维卷积', tier: 'function', knowledge: ['局部感受野'], acceptance: ['计算输出尺寸'], sources: [] }), '卷积基础')
    expect(store.selectedPoint?.name).toBe('二维卷积')
    expect(store.card.knowledge).toEqual(['局部感受野'])
    expect(storage.save).toHaveBeenCalledWith('learning-plans', expect.objectContaining({ plans: expect.any(Array) }))
  })
  it('does not save a generated question whose type differs from the requested type', async () => {
    const store = useMobileLearningStore()
    store.lessonId = store.points[0].id
    const original = store.workspace.exercises.length
    model.generate.mockResolvedValue(JSON.stringify({ title: '判断', statement: '题面', quiz: { kind: 'boolean', options: [{ id: 'true', text: '对' }, { id: 'false', text: '错' }], correct: ['true'], explanation: '解释', passScore: 100 } }))
    await expect(store.generate('single', '')).rejects.toThrow('题型')
    expect(store.workspace.exercises).toHaveLength(original)
    expect(store.busy).toBe(false)
  })
  it('leaves state unchanged when saving mastery fails', async () => {
    const store = useMobileLearningStore(), id = store.points[0].id
    storage.save.mockRejectedValueOnce(new Error('disk full'))
    await expect(store.toggleMastered(id)).rejects.toThrow('disk full')
    expect(store.mastered(id)).toBe(false)
  })
  it('includes imported knowledge banks without turning independent practice into required completion', async () => {
    const store = useMobileLearningStore(), sample = store.workspace.exercises.find((item: any) => item.quiz?.kind === 'single')
    const lessonId = store.points[0].id
    const exercise = { ...sample, id: 'bank-question', lessonId, practiceSetId: `knowledge-bank:${lessonId}` }
    store.workspace.exercises.push(exercise)
    expect(store.exercisesFor(lessonId).map(item => item.id)).toContain('bank-question')
    await store.submit(exercise, [...exercise.quiz.correct])
    expect(store.workspace.completedExerciseLessons[exercise.id]).toBe('')
  })
})
