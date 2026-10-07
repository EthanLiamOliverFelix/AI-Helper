import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { useAiStore } from './aiStore'

const fixtures = vi.hoisted(() => ({ plans: {} as any, workspace: {} as any, editor: {} as any, invoke: vi.fn() }))
vi.mock('./problemStore', () => ({ useProblemStore: () => fixtures.editor }))
vi.mock('./learningPlanStore', () => ({ useLearningPlanStore: () => fixtures.plans }))
vi.mock('./researchWorkspaceStore', () => ({ useResearchWorkspaceStore: () => fixtures.workspace }))
vi.mock('../dataCenter', () => ({ getDataCenterValue: (_key: string, fallback: unknown) => fallback, saveDataCenterValue: vi.fn() }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: fixtures.invoke, Channel: class { onmessage: unknown } }))

beforeEach(() => {
  setActivePinia(createPinia())
  fixtures.invoke.mockReset().mockResolvedValue({ text: '逐步提示' })
  fixtures.plans = reactive({ selectedCatalog: undefined, allLessons: [
    { id: 'custom-a', name: '二维卷积', category: 'CNN', explanation: '滑动窗口', objective: '计算尺寸' },
    { id: 'custom-b', name: '池化', category: 'CNN', explanation: '降采样', objective: '比较池化结果' },
  ], practiceNodes: [], pointFor: () => undefined })
  fixtures.workspace = reactive({ selectedPracticeNodeId: 'custom-a', selectedExerciseId: '', practicePage: 'detail', data: { exercises: [
    { id: 'q1', lessonId: 'custom-a', title: '计算输出尺寸', statement: '给定步长，计算尺寸', requirements: [], acceptance: ['结果正确'], quiz: { kind: 'single', options: [{ id: 'a', text: '3' }, { id: 'b', text: '5' }], correct: ['a'], explanation: '隐藏解析' }, tests: '隐藏测试', starter: '隐藏模板' },
    { id: 'q2', lessonId: 'custom-a', title: '实现卷积', statement: '补全卷积函数', requirements: ['返回张量'], path: 'F:/demo/solution.py' },
  ] } })
  fixtures.editor = reactive({ contextFileName: 'other.py', draftPath: 'F:/other.py', currentLanguage: 'python', currentCode: 'unrelated code', runResult: { stdout: 'old result' } })
})

describe('AI mentor current context', () => {
  it('tracks knowledge and question selections without including answers or unrelated files', () => {
    const ai = useAiStore()
    expect(ai.currentContext.label).toBe('二维卷积')
    expect(ai.currentContext.data.task).toBeUndefined()
    fixtures.workspace.selectedExerciseId = 'q1'
    expect(ai.currentContext.label).toBe('二维卷积 · 计算输出尺寸')
    const context = JSON.parse(ai.buildContext())
    expect(context.task.options).toHaveLength(2)
    expect(context.task.correct).toBeUndefined()
    expect(context.task.tests).toBeUndefined()
    expect(context.task.explanation).toBeUndefined()
    expect(context.userCode).toBeUndefined()
    fixtures.workspace.selectedExerciseId = 'q2'
    expect(ai.currentContext.data.task?.title).toBe('实现卷积')
    fixtures.workspace.selectedPracticeNodeId = 'custom-b'
    expect(ai.currentContext.label).toBe('池化')
    expect(ai.currentContext.data.task).toBeUndefined()
  })

  it('uses builtin knowledge cards and excludes the old task on the generation screen', () => {
    const ai = useAiStore()
    fixtures.plans.selectedCatalog = { topic: { id: 'C00-g01-01', name: '文件' }, module: { name: '工具' }, group: { name: '路径' } }
    expect(ai.currentContext.label).toBe('文件')
    expect(ai.currentContext.data.skill?.knowledge.length).toBeGreaterThan(0)
    fixtures.plans.selectedCatalog = undefined
    fixtures.workspace.selectedExerciseId = 'q1'
    fixtures.workspace.practicePage = 'generate'
    expect(ai.currentContext.label).toBe('二维卷积')
    expect(ai.currentContext.data.task).toBeUndefined()
  })

  it('includes code only for the selected coding exercise, or standalone file context', () => {
    const ai = useAiStore()
    fixtures.workspace.selectedExerciseId = 'q2'
    fixtures.editor.draftPath = 'f:\\demo\\solution.py'
    fixtures.editor.contextFileName = 'solution.py'
    expect(ai.currentContext.data.userCode).toBe('unrelated code')
    fixtures.workspace.selectedPracticeNodeId = ''
    expect(ai.currentContext.label).toBe('solution.py')
    expect(ai.currentContext.data.skill).toBeUndefined()
  })

  it('sends the latest selection and isolates question history while preserving visible messages', async () => {
    const ai = useAiStore()
    fixtures.workspace.selectedExerciseId = 'q1'
    ai.draft = '解释第一题'
    await ai.send()
    fixtures.workspace.selectedExerciseId = 'q2'
    ai.draft = '解释第二题'
    await ai.send()
    const second = fixtures.invoke.mock.calls[1]![1]
    expect(JSON.parse(second.context).task.id).toBe('q2')
    expect(second.messages).toEqual([{ role: 'user', content: '解释第二题' }])
    expect(ai.messages).toHaveLength(4)
    expect(ai.messages[0]?.contextLabel).toBe('二维卷积 · 计算输出尺寸')
    fixtures.workspace.selectedExerciseId = 'q1'
    ai.draft = '接着解释'
    await ai.send()
    expect(fixtures.invoke.mock.calls[2]![1].messages).toHaveLength(3)
  })

  it('keeps an in-flight reply attached to its original question after switching', async () => {
    let finish!: (value: { text: string }) => void
    fixtures.invoke.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const ai = useAiStore()
    fixtures.workspace.selectedExerciseId = 'q1'
    ai.draft = '提示'
    const pending = ai.send()
    fixtures.workspace.selectedExerciseId = 'q2'
    expect(ai.currentContext.label).toBe('二维卷积 · 实现卷积')
    finish({ text: '第一题的提示' })
    await pending
    expect(ai.messages[1]?.contextLabel).toBe('二维卷积 · 计算输出尺寸')
    expect(ai.messages[1]?.content).toBe('第一题的提示')
  })
})
