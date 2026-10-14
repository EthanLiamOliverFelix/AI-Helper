import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { RESEARCH_TUTORIALS } from '../data/researchTutorials'
import { catalogExercisePrompt, defaultExerciseTier, exercisePrompt, parseExercise, parseTrainingPlan, requestResearchGeneration, trainingPrompt } from './researchGeneration'
import { knowledgeLayers } from './researchTopology'
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), config: { isConfigured: true, endpoint: 'https://example.test/v1', apiKey: 'test-key', model: 'test-model', protocol: 'chat_completions', saveConfig: vi.fn() } }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }))
vi.mock('../stores/aiStore', () => ({ useAiStore: () => mocks.config }))
const exercise = { title: '创建零张量', statement: '实现 make_zeros 返回指定形状的零张量。', requirements: ['make_zeros(rows, cols) -> float32 CPU Tensor'], starter: 'import torch\ndef make_zeros(rows, cols):\n    # TODO\n    raise NotImplementedError()', tests: 'from solution import make_zeros\nassert make_zeros(2, 3).shape == (2, 3)', hints: ['查看 torch.zeros'] }
beforeEach(() => { mocks.invoke.mockReset(); mocks.config.isConfigured = true })
describe('research generation contract', () => {
  it('uses mastery goals rather than fixing every exercise to the tutorial example', () => {
    const prompt = exercisePrompt(TENSOR_LESSONS[0], 'fill', '组合已学操作', 'function', undefined, 'learned', [{ name:'Shape 与维度变换', objective:'保持元素数量并改变形状' }])
    expect(prompt).toContain('阅读下面的教程知识摘要，提取本节应掌握的能力')
    expect(prompt).not.toContain(`练习检验目标：${TENSOR_LESSONS[0].objective}`)
    expect(prompt).not.toContain(`知识点掌握目标：${TENSOR_LESSONS[0].objective}`)
    expect(prompt).toContain('Shape 与维度变换')
    expect(prompt).not.toContain('保持元素数量并改变形状')
    expect(prompt).toContain('每道题的验收标准仍须具体、可判断')
    expect(prompt).toContain('不限定教程例题中的形状、数值、类型或实现接口')
    expect(prompt).toContain('不同函数或子任务各自成段')
    expect(prompt).not.toContain('2 至 4 句')
    expect(prompt).not.toContain('不下载数据')
    expect(exercisePrompt(TENSOR_LESSONS[0], 'fill', '核心操作')).toContain('不把尚未学习的知识设为验收目标')
  })
  it('uses capability goals for every lesson including user-created knowledge points',()=>{
    for(const lesson of [...TENSOR_LESSONS,{...TENSOR_LESSONS[0],id:'custom',name:'时间序列窗口',objective:'创建固定长度为 7 的窗口'}]){
      const prompt=exercisePrompt(lesson,'fill','')
      expect(prompt).toContain(lesson.name)
      expect(prompt).not.toContain(`知识点掌握目标：${lesson.objective}`)
      expect(prompt).toContain('自主决定具体练习目标')
    }
  })
  it('chooses task scale by knowledge point and constrains each generated structure', () => {
    expect(defaultExerciseTier(TENSOR_LESSONS[0])).toBe('function')
    expect(defaultExerciseTier({id:'cnn',name:'CNN 图像分类'})).toBe('training')
    expect(defaultExerciseTier({id:'paper',name:'论文复现'})).toBe('project')
    const simple = parseExercise(JSON.stringify({...exercise,tier:'project',observations:['冗余观察']}), 'tensor-create','fill','function')
    expect(simple.tier).toBe('function')
    expect(simple.requirements).toEqual([])
    expect(simple.observations).toEqual([])
    const training = parseExercise(JSON.stringify({...exercise,observations:['冗余观察']}), 'tensor-create','blank','training')
    expect(training.requirements).toEqual(exercise.requirements)
    expect(training.observations).toEqual([])
    expect(exercisePrompt(TENSOR_LESSONS[0],'fill','核心操作','function')).toContain('以题目描述为主')
    expect(exercisePrompt(TENSOR_LESSONS[0],'blank','建立基线','training')).toContain('步骤引导放 hints')
    expect(exercisePrompt(TENSOR_LESSONS[0],'blank','复现','project')).toContain('完整结构')
  })
  it('accepts fenced JSON and preserves TODO without treating a response as executed', () => {
    const result = parseExercise(`\`\`\`json\n${JSON.stringify(exercise)}\n\`\`\``, 'tensor-create', 'fill')
    expect(result).toMatchObject({ lessonId: 'tensor-create', mode: 'fill', starter: exercise.starter, tests: exercise.tests })
    expect(result.path).toBeUndefined()
  })
  it.each(['function', 'training', 'project'] as const)('keeps %s task statements concise and routes all help to hints in both prompts', tier => {
    const prompts = [exercisePrompt(TENSOR_LESSONS[0], 'fill', '', tier), catalogExercisePrompt('数组', 'NumPy', '创建', tier, '', 'current', [])]
    for (const prompt of prompts) {
      expect(prompt).toContain('题面保持精简')
      expect(prompt).toContain('statement 和 requirements 不得透露解题思路')
      expect(prompt).toContain('帮助内容全部写入 hints 数组')
    }
  })
  it('relocates mistakenly embedded hints in generated code tasks without losing constraints', () => {
    const result = parseExercise(JSON.stringify({ ...exercise, statement: '返回指定形状的零张量。\n约束：\n只使用 CPU。\n\n**易错点：**\n必须指定设备。', tier: 'function' }), 'tensor-create', 'fill', 'function')
    expect(result.statement).toContain('只使用 CPU')
    expect(result.statement).not.toContain('必须指定设备')
    expect(result.hints.join('\n')).toContain('必须指定设备')
  })
  it('accepts observational scripts or experiments without a script', () => {
    expect(parseExercise(JSON.stringify({ ...exercise, tests: 'print(123)' }), 'tensor-create', 'fill').tests).toBe('print(123)')
    expect(parseExercise(JSON.stringify({ ...exercise, tests: undefined, observations: ['解释形状变化'] }), 'tensor-create', 'fill')).toMatchObject({ tests: '', observations: ['解释形状变化'] })
  })
  it('requires assertions for explicitly automatic verification', () => {
    expect(() => parseExercise(JSON.stringify({...exercise,verification:'auto',tests:'print(42)'}), 'tensor-create', 'fill')).toThrow('验证脚本')
    expect(parseExercise(JSON.stringify({...exercise,verification:'auto'}), 'tensor-create', 'fill').verification).toBe('auto')
    expect(parseExercise(JSON.stringify({...exercise,verification:'self',tests:''}), 'tensor-create', 'fill').verification).toBe('self')
  })
  it('creates an actually blank starter for independent implementation', () => {
    expect(parseExercise(JSON.stringify(exercise), 'tensor-create', 'blank').starter).toBe('')
  })
  it.each([
    ['not JSON', /JSON/],
    [JSON.stringify({ ...exercise, starter: 'print(123)' }), /TODO/],
    [JSON.stringify({ ...exercise, requirements: [null] }), /requirements/],
  ])('rejects unusable responses: %s', (text, message) => expect(() => parseExercise(text, 'tensor-create', 'fill')).toThrow(message))
  it('bases both prompts on the corresponding tutorial and explicit file interfaces', () => {
    for (const lesson of TENSOR_LESSONS) {
      expect(RESEARCH_TUTORIALS[lesson.id].sections.length).toBeGreaterThanOrEqual(2)
      const prompt = exercisePrompt(lesson, 'blank', '控制变量与对比')
      expect(prompt).not.toContain(RESEARCH_TUTORIALS[lesson.id].sections[0].body)
      expect(prompt).toContain(RESEARCH_TUTORIALS[lesson.id].summary.operations)
      expect(prompt).toContain('控制变量')
      expect(prompt).toContain('verification=auto')
      expect(prompt).toContain('verification=self')
      expect(prompt).toContain('空字符串')
    }
  })
  it('uses the configured tutor transport, without sending editor code or chat history', async () => {
    mocks.invoke.mockResolvedValue({ text: JSON.stringify(exercise) })
    expect(await requestResearchGeneration('出题')).toContain('创建零张量')
    expect(mocks.invoke).toHaveBeenCalledWith('ai_chat', expect.objectContaining({ endpoint: mocks.config.endpoint, apiKey: 'test-key', model: 'test-model', protocol: 'chat_completions', messages: [{ role: 'user', content: '出题' }], previousResponseId: null, requestTimeoutSeconds:600 }))
  })
  it('reports configuration and network failures without fabricated output', async () => {
    mocks.config.isConfigured = false
    await expect(requestResearchGeneration('出题')).rejects.toThrow('导师模型')
    expect(mocks.invoke).not.toHaveBeenCalled()
    mocks.config.isConfigured = true
    mocks.invoke.mockRejectedValue(new Error('network unavailable'))
    await expect(requestResearchGeneration('出题')).rejects.toThrow('network unavailable')
  })
  it('requires a complete multi-stage plan and includes resource constraints in prompts', () => {
    const stage = { title: 'baseline', goal: '建立基线', tasks: ['划分数据'], check: '记录验证指标' }
    const result = parseTrainingPlan(JSON.stringify({ title: 'CNN 训练', dataset: '公开数据', metric: 'accuracy', budget: 'CPU 1 小时', stages: [stage, stage] }), 'vision')
    expect(result.stages).toHaveLength(2)
    expect(() => parseTrainingPlan('{"stages":[]}', 'vision')).toThrow('阶段')
    expect(trainingPrompt({ name: 'CNN', summary: '卷积分类' }, '识别图像', 'CPU', '3小时')).toContain('CPU')
  })
})
describe('knowledge dependency layers', () => {
  it('orders prerequisites before dependents, including branches', () => {
    expect(knowledgeLayers([{ id: 'c', prerequisites: ['a', 'b'] }, { id: 'b', prerequisites: [] }, { id: 'a', prerequisites: [] }]).map(layer => layer.map(node => node.id))).toEqual([['b', 'a'], ['c']])
    expect(knowledgeLayers(TENSOR_LESSONS).flat().map(node => node.id)).toEqual(TENSOR_LESSONS.map(node => node.id))
  })
  it('rejects broken dependencies and cycles', () => {
    expect(() => knowledgeLayers([{ id: 'a', prerequisites: ['missing'] }])).toThrow('不存在')
    expect(() => knowledgeLayers([{ id: 'a', prerequisites: ['b'] }, { id: 'b', prerequisites: ['a'] }])).toThrow('循环')
  })
})

it('requests target-specific acceptance feedback while keeping runtime tracebacks', () => {
  const prompt = exercisePrompt(TENSOR_LESSONS[0], 'fill', '基础')
  expect(prompt).toContain('预期值、实际值')
  expect(prompt).toContain('未返回张量')
  expect(prompt).toContain('保留原始 traceback')
  expect(prompt).toContain('assert not failures')
})
