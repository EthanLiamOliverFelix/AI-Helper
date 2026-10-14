import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createPinia, setActivePinia } from 'pinia'
import LearningPanel from './LearningPanel.vue'
import ResearchPracticeWorkspace from './ResearchPracticeWorkspace.vue'
import ResearchNavigator from './ResearchNavigator.vue'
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
    expect(practice).toContain('从一道练习开始')
    expect(practice).toContain('生成新题目')
    expect(practice).not.toContain('role="tab"')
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
  it('puts exercises and generation in one node workspace while the sidebar only navigates knowledge', async () => {
    const workspace=useResearchWorkspaceStore()
    const exercise=await workspace.addGeneratedExercise(JSON.stringify({title:'类型观察',statement:'观察 dtype',requirements:['观察结果'],hints:['查看 dtype'],starter:'',tests:''}),'tensor-create','blank')
    workspace.selectedPracticeNodeId='tensor-create';workspace.selectedExerciseId=exercise.id
    const detail=await renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(detail).toContain('当前知识点题目目录')
    expect(detail).toContain('创建练习代码')
    expect(detail).toContain('本节目标')
    const directory=await renderToString(createSSRApp(ResearchNavigator,{practice:true}))
    expect(directory).not.toContain('类型观察')
    expect(directory).not.toContain('批量管理')
    expect(directory).not.toContain('添加知识点')
    expect(directory).not.toContain('基础知识加练')
    workspace.practicePage='generate'
    const generator=await renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(generator).toContain('返回题目')
    expect(generator).toContain('练习目标与补充要求')
    expect(generator).not.toContain('创建练习代码')
    expect(generator).toContain('编码题')
    expect(workspace.data.exercises.filter(item=>item.id===exercise.id)).toHaveLength(1)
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
  it('displays current-list completion without turning deleted questions into visible completion', async () => {
    const workspace=useResearchWorkspaceStore()
    const exercises=[]
    for(let i=0;i<3;i++)exercises.push(await workspace.addGeneratedExercise(JSON.stringify({title:`练习${i}`,statement:'观察形状',requirements:['观察结果'],hints:['查看 dtype'],starter:'',tests:''}),'tensor-create','blank'))
    workspace.selectedPracticeNodeId='tensor-create'
    await workspace.setExerciseCompleted(exercises[0].id,true)
    const view=()=>renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(await view()).toContain('aria-label="已完成"')
    await workspace.removeExercise(exercises[0].id)
    expect(await view()).not.toContain('aria-label="已完成"')
    expect(await view()).not.toContain('练习0')
    expect(workspace.completedCount('tensor-create')).toBe(1)
    expect(workspace.passedLessons).not.toContain('tensor-create')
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
  it('replaces the skill tree with curriculum capability summaries while preserving saved training stages', async () => {
    const workspace = useResearchWorkspaceStore()
    const overview=await renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(overview).toContain('学习情况概览')
    expect(overview).toContain('总体学习概况')
    expect(overview).toContain('建议最终实践')
    for(const module of CURRICULUM_MODULES)expect(overview).toContain(module.name)
    expect(overview).not.toContain('知识点技能树')
    expect(overview).not.toContain('AI 分析学习概况')
    workspace.selectedPracticeNodeId = 'project-vision'
    workspace.data.skippedNodes = ['cnn-network', 'deep-learning']
    await workspace.addPlan({ id: 'plan', moduleId: 'vision', title: 'CNN 小规模实验', dataset: '公开数据', metric: 'accuracy', budget: 'CPU', stages: [{ title: '建立基线', goal: '训练模型', tasks: ['划分数据'], check: '记录结果' }] } as TrainingPlan)
    const html = await renderToString(createSSRApp(ResearchPracticeWorkspace))
    expect(html).toContain('CNN 小规模实验')
    expect(html).toContain('建立基线')
    expect(html).toContain('保存到笔记')
  })
})

