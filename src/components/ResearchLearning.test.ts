import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createPinia, setActivePinia } from 'pinia'
import LearningPanel from './LearningPanel.vue'
import ResearchPracticeWorkspace from './ResearchPracticeWorkspace.vue'
import ResearchNavigator from './ResearchNavigator.vue'
import ResearchKnowledgeMap from './ResearchKnowledgeMap.vue'
import { useResearchStore } from '../stores/researchStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { CURRICULUM_MODULES, CURRICULUM_TOPICS, TENSOR_LESSON_CHAPTERS } from '../data/researchCatalog'
import { RESEARCH_TUTORIALS } from '../data/researchTutorials'
import type { GeneratedExercise, TrainingPlan } from '../utils/researchGeneration'
// SSR has no DOM; browser sanitization is covered by the real rendered preview.
vi.mock('dompurify', () => ({ default: { sanitize: (html: string) => html } }))
vi.mock('../dataCenter', () => ({ getDataCenterValue: (_key: string, fallback: unknown) => fallback, saveDataCenterValue: vi.fn() }))
vi.mock('../stores/workbenchStore', () => ({ useWorkbenchStore: () => ({}) }))
vi.mock('../stores/aiStore', () => ({ useAiStore: () => ({ isConfigured: false }) }))
vi.mock('../stores/noteStore', () => ({ useNoteStore: () => ({}) }))
beforeEach(() => setActivePinia(createPinia()))
async function render(practice = false) { return renderToString(createSSRApp(LearningPanel, { practice })) }
describe('research tutorial and training views', () => {
  it('shows the same complete names-only curriculum in tutorial and practice directories', async () => {
    expect(CURRICULUM_TOPICS).toHaveLength(880)
    expect(CURRICULUM_MODULES.every(module=>module.groups.length>1&&module.groups.every(group=>group.name!==module.name&&group.topics.length>0))).toBe(true)
    const tensor=CURRICULUM_MODULES.find(module=>module.id==='C04')!
    for (const lesson of TENSOR_LESSONS) expect(tensor.groups.some(group=>group.id===TENSOR_LESSON_CHAPTERS[lesson.id])).toBe(true)
    expect(CURRICULUM_MODULES.filter(item=>item.stage==='common')).toHaveLength(10)
    expect(CURRICULUM_MODULES.filter(item=>item.stage==='extension')).toHaveLength(12)
    expect(CURRICULUM_MODULES.filter(item=>item.stage==='extension').flatMap(item=>item.groups.flatMap(group=>group.topics))).toHaveLength(338)
    expect(new Set(CURRICULUM_TOPICS.map(item=>item.id)).size).toBe(CURRICULUM_TOPICS.length)
    for (const practice of [false,true]) {
      const html=await renderToString(createSSRApp(ResearchNavigator,{practice}))
      for (const name of ['基础通用知识','拓展方向','矩阵','对角化','参数','统计量','最大似然估计','单步加噪','反向更新','客户端漂移']) expect(html).toContain(name)
      expect(html).toContain('查找课程知识点')
    }
  })
  it('opens planned points without legacy lesson content, exercise actions, or completion credit', async () => {
    const plans=useLearningPlanStore(),workspace=useResearchWorkspaceStore()
    plans.selectCatalog('E04-05')
    const html=await render()
    expect(html).toContain('单步加噪')
    expect(html).toContain('教程待编写')
    expect(html).not.toContain('课后例题')
    expect(html).not.toContain('记录学习笔记')
    const practice=await renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(practice).toContain('题单待编写')
    expect(practice).not.toContain('生成新练习')
    expect(plans.allLessons.map(item=>item.id)).toEqual(TENSOR_LESSONS.map(item=>item.id))
    const existingIds=workspace.data.exercises.map(item=>item.id)
    await workspace.ensureInitialExercises('E04-05')
    expect(workspace.data.exercises.map(item=>item.id)).toEqual(existingIds)
    expect(workspace.initialGeneration['E04-05']).toBeUndefined()
  })
  it('clears planned selection when returning to a real lesson or switching plans', async () => {
    const plans=useLearningPlanStore(),research=useResearchStore()
    plans.selectCatalog('E04-05')
    research.selectedId='tensor-shape'
    expect(plans.selectedCatalog).toBeUndefined()
    plans.selectCatalog('E04-05')
    plans.selectedPlanId='user-plan:test'
    expect(plans.selectedCatalog).toBeUndefined()
    plans.selectCatalog('E01-01')
    expect(plans.selectedCatalog).toBeUndefined()
  })
  it('renders experiment steps with one UI marker and a separate objective section', async () => {
    const workspace = useResearchWorkspaceStore()
    const exercise = await workspace.addGeneratedExercise(JSON.stringify({ title:'观察实验', statement:'观察 `x.shape`', requirements:['1. 1. 阅读教程', '2. 对比数值'], hints:['- 查看结果'], starter:'', tests:'', observations:['• 记录现象'] }), 'tensor-create', 'blank')
    workspace.selectedExerciseId = exercise.id
    const html = await render(true)
    expect(html).toContain('项目目标')
    expect(html).toContain('experiment-steps')
    expect(html).toMatch(/<code[^>]*>x\.shape<\/code>/)
    expect(html).not.toContain('1. 1. 阅读教程')
    expect(html).not.toContain('2. 对比数值')
    expect(html).toContain('阅读教程')
    expect(workspace.data.exercises.find(item => item.id === exercise.id)?.requirements[0]).toBe('1. 1. 阅读教程')
  })
  it('keeps the generator on a secondary page and exercises in the nested directory', async () => {
    const workspace = useResearchWorkspaceStore()
    const payload = { title: '类型观察', statement: '观察 dtype', requirements: ['打印类型'], hints: ['查看 dtype'], starter: '', tests: '', observations: [] }
    const exercise = await workspace.addGeneratedExercise(JSON.stringify(payload), 'tensor-create', 'blank')
    workspace.selectedPracticeNodeId = 'tensor-create'
    workspace.selectedExerciseId = exercise.id
    const detail = await render(true)
    expect(detail).toContain('创建练习代码')
    expect(detail).not.toContain('调整生成要求')
    expect(detail).not.toContain('exercise-list') // no horizontal question picker
    workspace.practicePage = 'generate'
    const generator = await render(true)
    expect(generator).toContain('调整生成要求')
    expect(generator).toContain('一键生成练习')
    expect(generator).not.toContain('练习检验目标')
    expect(generator).toContain('不填写也能自动出题')
    expect(generator).not.toContain('创建练习代码')
    workspace.practicePage = 'detail'
    useLearningPlanStore().selectCatalog('C04-g01-15')
    const directory = await renderToString(createSSRApp(ResearchNavigator, { practice: true }))
    expect(directory).toContain('已有练习')
    expect(directory).not.toContain('Tensor 与基础训练操作')
    expect(directory.indexOf('C04 · PyTorch 与 Tensor 基础')).toBeLessThan(directory.indexOf('设备与张量创建'))
    expect(directory).not.toContain('Tensor 创建与类型')
    expect(directory).toContain('类型观察')
    await workspace.setExerciseCompleted(exercise.id, true)
    const completedDirectory = await renderToString(createSSRApp(ResearchNavigator, { practice:true }))
    expect(completedDirectory).toContain('aria-label="已完成"')
    await workspace.setExerciseCompleted(exercise.id, false)
    expect(await renderToString(createSSRApp(ResearchNavigator, {practice:true}))).not.toContain('aria-label="已完成"')
    expect(directory).toContain('批量管理')
    expect(directory).not.toContain('example-badge')
    expect(directory).not.toContain('exercise-number')
    expect(directory).not.toContain('codicon-gripper')
    expect(directory).not.toContain('教程例题')
  })
  it('renders every lesson as tutorial reading with an example and project entry at the end', async () => {
    const research = useResearchStore()
    useResearchWorkspaceStore().data.skippedNodes = TENSOR_LESSONS.map(lesson => lesson.id)
    for (const lesson of TENSOR_LESSONS) {
      research.selectedId = lesson.id
      const html = await render()
      expect(html).toContain(lesson.name)
      expect(html).toContain('学习路径 · 概念教程')
      expect(html).toContain('课后例题')
      expect(html.indexOf('课后例题')).toBeGreaterThan(html.indexOf('延伸阅读与内容来源'))
      expect(html.indexOf('本节总结')).toBeGreaterThan(html.indexOf('课后例题'))
      expect(html.indexOf('更多练习')).toBeGreaterThan(html.indexOf('本节总结'))
      expect(html).toContain('例题与总结分隔')
      expect(html).not.toContain('技能树项目练习')
      expect(html).toContain(RESEARCH_TUTORIALS[lesson.id].summary.operations.split('`')[0])
      expect(html).toContain('练习本节知识点')
      expect(html).toContain('tutorial-example-editor')
      expect(html).not.toContain('打开例题代码')
      expect(html).not.toContain('按前置知识解锁，允许显式跳过')
      expect(html).not.toContain('把教程中的概念用到代码里')
      expect(html).not.toContain('拓展练习 · AI 设计实验')
      expect(html).toContain(RESEARCH_TUTORIALS[lesson.id].sections[0].title)
      expect(html).not.toContain('函数填空')
      expect(await render(true)).not.toContain('回看概念教程')
    }
  })
  it('renders only the sections needed by the chosen task tier', async () => {
    const workspace = useResearchWorkspaceStore()
    const payload = {title:'分层任务',statement:'明确需求',requirements:['训练模型'],observations:['比较结果'],hints:['提示'],starter:'',tests:''}
    for (const tier of ['function','training','project'] as const) {
      const item = await workspace.addGeneratedExercise(JSON.stringify(payload),'tensor-create','blank',tier)
      workspace.selectedExerciseId = item.id
      const html = await render(true)
      expect(html.includes('experiment-steps')).toBe(tier !== 'function')
      expect(html.includes('观察与解释')).toBe(tier === 'project')
      expect(html).toContain(tier === 'function' ? '题目描述' : tier === 'training' ? '训练目标' : '项目目标')
    }
    workspace.practicePage = 'generate'
    const form = await render(true)
    expect(form).toContain('自动选择 · 函数补全')
    expect(form).toContain('模型训练')
    expect(form).toContain('项目复现')
  })
  it('uses automatic completion for verifiable exercises and self confirmation for open tasks', async () => {
    const workspace = useResearchWorkspaceStore()
    const exercise = await workspace.addGeneratedExercise(JSON.stringify({title:'检查张量',statement:'创建张量',requirements:['返回张量'],hints:['使用 ones'],starter:'',tests:'assert True',verification:'auto'}), 'tensor-create', 'blank')
    workspace.selectedExerciseId = exercise.id
    expect(await render(true)).not.toContain('自评确认')
    expect(await render(true)).toContain('检查答案')
    workspace.data.exercises.find(item => item.id === exercise.id)!.verification = 'self'
    expect(await render(true)).toContain('自评确认')
  })
  it('separates current question-list progress from cumulative knowledge-point credit', async () => {
    const workspace = useResearchWorkspaceStore()
    const payload = { statement:'观察张量', requirements:['观察形状'], hints:['查看 shape'], starter:'', tests:'', observations:[] }
    const exercises = []
    for (let i=0; i<5; i++) exercises.push(await workspace.addGeneratedExercise(JSON.stringify({...payload,title:`练习${i}`}), 'tensor-create', 'blank'))
    await workspace.setExerciseCompleted(exercises[0].id, true)
    await workspace.setNodeSkipped('tensor-create', true)
    workspace.selectedPracticeNodeId = 'tensor-create'
    useLearningPlanStore().selectCatalog('C04-g01-15')
    const directory = () => renderToString(createSSRApp(ResearchNavigator, {practice:true}))
    const map = () => renderToString(createSSRApp(ResearchKnowledgeMap))
    expect(await directory()).toContain('>1/7</small>')
    expect(await map()).toContain('仍需练习 2 题')
    await workspace.removeExercise(exercises[0].id)
    expect(await directory()).toContain('>0/6</small>')
    expect(await map()).toContain('仍需练习 2 题')
    await workspace.setExerciseCompleted(exercises[1].id, true)
    await workspace.setExerciseCompleted(exercises[2].id, true)
    expect(await directory()).toContain('>2/6</small>')
    expect(await map()).toContain('仍需练习 0 题')
    expect(workspace.passedLessons).toContain('tensor-create')
  })
  it('only lists generated exercises belonging to the current knowledge point', async () => {
    const workspace = useResearchWorkspaceStore()
    await workspace.addExercise({ id: 'one', lessonId: 'tensor-create', title: '本节新题', mode: 'blank' } as GeneratedExercise)
    await workspace.addExercise({ id: 'two', lessonId: 'tensor-step', title: '其他节点题' } as GeneratedExercise)
    workspace.selectedExerciseId = 'one'
    const html = await render(true)
    expect(html).toContain('本节新题')
    expect(html).not.toContain('其他节点题')
  })
  it('does not open an example as a practice statement even with a stale saved selection', async () => {
    const workspace = useResearchWorkspaceStore()
    workspace.selectedExerciseId = 'builtin:tensor-create'
    const html = await render(true)
    expect(html).not.toContain('教程例题')
    expect(html).not.toContain('experiment-steps')
    expect(html).toContain('这个知识点还没有练习')
  })
  it('renders knowledge dependencies and saved training stages in their own views', async () => {
    const workspace = useResearchWorkspaceStore()
    expect(await renderToString(createSSRApp(ResearchPracticeWorkspace))).toContain('CNN 图像分类大项目')
    workspace.selectedPracticeNodeId = 'project-vision'
    workspace.data.skippedNodes = ['cnn-network', 'deep-learning']
    await workspace.addPlan({ id: 'plan', moduleId: 'vision', title: 'CNN 小规模实验', dataset: '公开数据', metric: 'accuracy', budget: 'CPU', stages: [{ title: '建立基线', goal: '训练模型', tasks: ['划分数据'], check: '记录结果' }] } as TrainingPlan)
    const html = await renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(html).toContain('CNN 小规模实验')
    expect(html).toContain('建立基线')
    expect(html).toContain('保存到笔记')
  })
})

