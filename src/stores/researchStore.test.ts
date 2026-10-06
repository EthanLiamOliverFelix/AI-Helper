import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { normalizeResearchProgress, useResearchStore } from './researchStore'
import { RESEARCH_MODULES, TENSOR_LESSONS } from '../data/researchCurriculum'
import { SKILL_LEARNING_ORDER } from '../data/skillTree'
import type { DraftFileInfo } from '../types'

const storage = vi.hoisted(() => ({ value: {}, save: vi.fn() }))
vi.mock('../dataCenter', () => ({
  getDataCenterValue: () => storage.value,
  saveDataCenterValue: async (key: string, value: unknown) => { storage.save(key, value); storage.value = JSON.parse(JSON.stringify(value)) },
}))
beforeEach(() => { storage.value = {}; storage.save.mockReset(); setActivePinia(createPinia()) })

describe('research learning curriculum and persistence', () => {
  it('opens only one module and validates all lesson dependencies', () => {
    expect(RESEARCH_MODULES.filter(module => module.available).map(module => module.id)).toEqual(['tensor'])
    expect(SKILL_LEARNING_ORDER).toHaveLength(6)
    const visited = new Set<string>()
    for (const lesson of SKILL_LEARNING_ORDER) {
      expect(lesson.prerequisites.every(id => visited.has(id))).toBe(true)
      visited.add(lesson.id)
    }
  })
  it('keeps old ACM progress out of research self-review counts', () => {
    expect(normalizeResearchProgress({ started: ['sorting', 'tensor-create', 'tensor-create'], reviewed: ['complexity'] })).toMatchObject({ started: ['tensor-create'], reviewed: [] })
  })
  it('restores the exercise file and self-review after a new store instance', async () => {
    const file = { path: 'F:/learning/tensor_create.py', language: 'python', platform: 'local', problemId: 'local_1', createdAt: 1, unbound: true, statementMarkdown: '' } as DraftFileInfo
    const store = useResearchStore()
    await store.recordFile('tensor-create', file)
    await store.toggleReviewed('tensor-create')
    expect(storage.save).toHaveBeenLastCalledWith('research-learning', expect.objectContaining({ reviewed: ['tensor-create'] }))
    setActivePinia(createPinia())
    const restored = useResearchStore()
    expect(restored.progress.files['tensor-create'].path).toBe(file.path)
    expect(restored.progress.reviewed).toEqual(['tensor-create'])
    await restored.toggleReviewed('tensor-create')
    expect(restored.progress.reviewed).toEqual([])
  })
  it('keeps exercise links aligned when a workspace folder moves or is removed', async () => {
    const store = useResearchStore()
    const file = { path: 'F:/learning/tensor_create.py', language: 'python', platform: 'local', problemId: 'local_1', createdAt: 1, unbound: true, statementMarkdown: '' } as DraftFileInfo
    await store.recordFile('tensor-create', file)
    await store.workspacePathChanged('F:/learning', 'F:/research')
    expect(store.progress.files['tensor-create'].path).toBe('F:/research/tensor_create.py')
    await store.workspacePathRemoved('F:/research')
    expect(store.progress.files['tensor-create']).toBeUndefined()
    expect(store.progress.started).toContain('tensor-create')
  })
  it('contains runnable exercise skeletons rather than OJ recommendations', () => {
    for (const lesson of TENSOR_LESSONS) {
      expect(lesson.starter).toContain('import torch')
      expect(lesson.starter).not.toContain('assert ')
      expect(lesson.check).toContain('assert ')
      expect(lesson.check).toContain('from solution import')
      expect(lesson.starter).toContain('NotImplementedError')
    }
  })
})
