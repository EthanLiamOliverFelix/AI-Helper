import { beforeEach, describe, expect, it, vi } from 'vitest'
import { acceptHMRUpdate, createPinia, defineStore, getActivePinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { useAiStore } from './aiStore'
import { saveDataCenterValue } from '../dataCenter'

const fixtures = vi.hoisted(() => ({ plans: {} as any, workspace: {} as any, editor: {} as any, savedConfig: undefined as any, savedHistory: undefined as any, invoke: vi.fn() }))
vi.mock('./problemStore', () => ({ useProblemStore: () => fixtures.editor }))
vi.mock('./learningPlanStore', () => ({ useLearningPlanStore: () => fixtures.plans }))
vi.mock('./researchWorkspaceStore', () => ({ useResearchWorkspaceStore: () => fixtures.workspace }))
vi.mock('../dataCenter', () => ({ getDataCenterValue: (key: string, fallback: unknown) => (key === 'mentor-history' ? fixtures.savedHistory : fixtures.savedConfig) ?? fallback, saveDataCenterValue: vi.fn().mockResolvedValue(undefined) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: fixtures.invoke, Channel: class { onmessage: unknown } }))

beforeEach(() => {
  setActivePinia(createPinia())
  fixtures.savedConfig = undefined
  fixtures.savedHistory = undefined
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
  it('persists and restores independent supplements for all mentor functions', async () => {
    const ai = useAiStore()
    ai.mentorFunctionSupplements = { question: '先分析约束', code: '使用 Python', concept: '用类比解释概念' }
    await ai.saveConfig()
    const calls = vi.mocked(saveDataCenterValue).mock.calls
    fixtures.savedConfig = calls[calls.length - 1]![1]
    setActivePinia(createPinia())
    const restored = useAiStore()
    expect(restored.mentorFunctionSupplements).toEqual(ai.mentorFunctionSupplements)
  })
  it('migrates the old shared prompt without resurrecting a cleared supplement', async () => {
    fixtures.savedConfig = { customMentorPrompt: '用中文讲解', mentorFunctionSupplements: { code: '' } }
    const ai = useAiStore()
    expect(ai.mentorFunctionSupplements).toEqual({ question: '用中文讲解', code: '', concept: '用中文讲解' })
    await ai.saveConfig()
    const calls = vi.mocked(saveDataCenterValue).mock.calls
    expect(calls[calls.length - 1]![1]).not.toHaveProperty('customMentorPrompt')
  })
  it('sends all functional supplements together with automatic routing and no answer restriction', async () => {
    const ai = useAiStore()
    ai.mentorFunctionSupplements = { question: ' 分步分析 ', code: ' 使用 Python ', concept: ' 用生活中的例子解释 ' }
    ai.draft = '解释当前概念'
    await ai.send()
    const request = fixtures.invoke.mock.calls[0]![1]
    expect(request.assistanceLevel).toBe('functional')
    const context = JSON.parse(request.context)
    expect(context.mentorFunctionSupplements).toEqual({ question: '分步分析', code: '使用 Python', concept: '用生活中的例子解释' })
    expect(context.instruction).not.toContain('不直接给出完整答案')
    ai.mentorFunctionSupplements.concept = ''
    expect(JSON.parse(ai.buildContext()).mentorFunctionSupplements.concept).toBeUndefined()
  })
  it('sends a selected quotation with the question and clears only the draft attachment', async () => {
    const ai=useAiStore()
    ai.draft='能举例吗？'
    ai.draftQuote={text:'权重共享',sourceLabel:'二维卷积',sourceMessage:'原回复',context:'{}'}
    await ai.send()
    expect(fixtures.invoke.mock.calls[0]![1].messages[0].content).toContain('> 权重共享')
    expect(ai.messages[0]?.content).toContain('能举例吗？')
    expect(ai.draftQuote).toBeNull()
  })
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

  it('sends the latest selection while retaining the current conversation history', async () => {
    const ai = useAiStore()
    fixtures.workspace.selectedExerciseId = 'q1'
    ai.draft = '解释第一题'
    await ai.send()
    fixtures.workspace.selectedExerciseId = 'q2'
    ai.draft = '解释第二题'
    await ai.send()
    const second = fixtures.invoke.mock.calls[1]![1]
    expect(JSON.parse(second.context).task.id).toBe('q2')
    expect(second.messages).toHaveLength(3)
    expect(second.messages[2]).toEqual({ role: 'user', content: '解释第二题' })
    expect(ai.messages).toHaveLength(4)
    expect(ai.messages[0]?.contextLabel).toBe('二维卷积 · 计算输出尺寸')
    fixtures.workspace.selectedExerciseId = 'q1'
    ai.draft = '接着解释'
    await ai.send()
    expect(fixtures.invoke.mock.calls[2]![1].messages).toHaveLength(5)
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
  it('restores saved conversations and continues with their earlier messages', async () => {
    const ai = useAiStore()
    ai.draft = '第一问'
    await ai.send()
    expect(ai.activeConversation?.title).toBe('二维卷积')
    const writes = vi.mocked(saveDataCenterValue).mock.calls.filter(([key]) => key === 'mentor-history')
    fixtures.savedHistory = JSON.parse(JSON.stringify(writes[writes.length - 1]![1]))
    setActivePinia(createPinia())
    const restored = useAiStore()
    expect(restored.messages).toHaveLength(2)
    restored.draft = '继续'
    await restored.send()
    expect(fixtures.invoke.mock.calls[1]![1].messages).toHaveLength(3)
  })
  it('connects the delete action to a previously running store after a hot update while preserving its history',async()=>{
    const legacy=defineStore('ai',{state:()=>({
      conversations:[{id:'legacy',title:'旧记录',createdAt:1,updatedAt:1,messages:[]}],
      activeConversationId:'legacy',messages:[],draft:'',draftQuote:null,error:null,
    })})
    const running=legacy()
    expect((running as any).deleteConversation).toBeUndefined()
    const hot={data:{pinia:getActivePinia()},invalidate:vi.fn()} as any
    acceptHMRUpdate(legacy,hot)({useAiStore})
    const updated=running as unknown as ReturnType<typeof useAiStore>
    expect(updated.conversations[0]?.title).toBe('旧记录')
    expect(typeof updated.deleteConversation).toBe('function')
    expect(await updated.deleteConversation('legacy')).toBe(true)
    expect(updated.conversations).toEqual([])
    expect(vi.mocked(saveDataCenterValue)).toHaveBeenCalledWith('mentor-history',{conversations:[],activeId:''})
  })
  it('deletes one historical conversation persistently without removing its independent branch',async()=>{
    const ai=useAiStore();ai.draft='第一问';await ai.send()
    const original=ai.activeConversationId
    ai.branchConversation(1,'history');const branch=ai.activeConversationId
    const content=JSON.stringify(ai.messages)
    expect(await ai.deleteConversation(original)).toBe(true)
    expect(ai.activeConversationId).toBe(branch)
    expect(JSON.stringify(ai.messages)).toBe(content)
    const writes=vi.mocked(saveDataCenterValue).mock.calls.filter(([key])=>key==='mentor-history')
    fixtures.savedHistory=JSON.parse(JSON.stringify(writes[writes.length-1]![1]))
    setActivePinia(createPinia());const restored=useAiStore()
    expect(restored.conversations.map(item=>item.id)).toEqual([branch])
    expect(await restored.deleteConversation(branch)).toBe(true)
    expect(restored.activeConversationId).toBe('');expect(restored.messages).toEqual([])
    expect(await restored.deleteConversation('unknown')).toBe(false)
  })
  it('switches to remaining history when deleting the current record and restores it if saving fails',async()=>{
    const ai=useAiStore();ai.newConversation();const original=ai.activeConversationId
    ai.newConversation();const current=ai.activeConversationId
    await ai.deleteConversation(current)
    expect(ai.activeConversationId).toBe(original)
    // Flush any earlier writes before injecting this deletion's persistence failure.
    vi.mocked(saveDataCenterValue).mockRejectedValueOnce(new Error('磁盘写入失败'))
    expect(await ai.deleteConversation(original)).toBe(false)
    expect(ai.activeConversationId).toBe(original)
    expect(ai.conversations).toHaveLength(1)
    expect(ai.error).toContain('删除聊天记录失败')
    expect(ai.isDeletingConversation).toBe(false)
  })
  it('blocks record deletion while a reply is streaming',async()=>{
    const ai=useAiStore();ai.newConversation();const id=ai.activeConversationId
    ai.isSending=true
    expect(await ai.deleteConversation(id)).toBe(false)
    expect(ai.error).toContain('回复正在生成')
    expect(ai.conversations.some(item=>item.id===id)).toBe(true)
    ai.isSending=false
  })
  it('forks only through the selected reply and clears only the active branch', async () => {
    const ai = useAiStore()
    ai.draft = '第一問'
    await ai.send()
    const originalId = ai.activeConversationId
    ai.draft = '第二問'
    await ai.send()
    ai.branchConversation(1, 'history')
    expect(ai.messages).toHaveLength(2)
    expect(ai.activeConversation?.parentId).toBe(originalId)
    ai.messages[1]!.content = '分支修改'
    expect(ai.conversations.find(item => item.id === originalId)?.messages[1]?.content).toBe('逐步提示')
    ai.clear()
    expect(ai.messages).toHaveLength(0)
    ai.openConversation(originalId)
    expect(ai.messages).toHaveLength(4)
    ai.branchConversation(1, 'reply')
    expect(ai.messages).toHaveLength(1)
    expect(ai.messages[0]?.role).toBe('assistant')
    ai.draft = '解释这一段'
    await ai.send()
    expect(fixtures.invoke.mock.calls[2]![1].messages).toEqual([{ role: 'assistant', content: '逐步提示' }, { role: 'user', content: '解释这一段' }])
  })
  it('extracts a title from the first question when no knowledge point is open', async () => {
    fixtures.workspace.selectedPracticeNodeId = ''
    fixtures.invoke.mockImplementation((command: string) => Promise.resolve({ text: command === 'ai_chat' ? '梯度下降原理' : '回答' }))
    const ai = useAiStore()
    ai.draft = '梯度下降是怎么工作的？'
    await ai.send()
    await Promise.resolve()
    expect(ai.activeConversation?.title).toBe('梯度下降原理')
    expect(fixtures.invoke.mock.calls.find(([command]) => command === 'ai_chat')?.[1].messages[0].content).toContain('梯度下降是怎么工作的？')
  })
})
