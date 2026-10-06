vi.mock('./tutorialKnowledgeStore',()=>({useTutorialKnowledgeStore:()=>({status:{},records:{},cachedFor:vi.fn(async()=>undefined),ensure:vi.fn(async()=>({concepts:['核心概念'],operations:['移除均值'],formulas:[],algorithms:[],conditions:[],pitfalls:[],prerequisites:[],competencies:['掌握本节操作']}))})}))
import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useLearningPlanStore, BUILTIN_PLAN_ID } from './learningPlanStore'
import { useResearchStore } from './researchStore'
import { useResearchWorkspaceStore } from './researchWorkspaceStore'
import { parsePlanResponse, parseKnowledgePoint, knowledgeGenerationPrompt } from '../utils/learningPlanGeneration'
import { practiceNodeLocked } from '../data/researchPracticeTree'
import ResearchNavigator from '../components/ResearchNavigator.vue'
import ResearchPracticeWorkspace from '../components/ResearchPracticeWorkspace.vue'
import LearningPanel from '../components/LearningPanel.vue'
import LearningPlanManager from '../components/LearningPlanManager.vue'
const mock=vi.hoisted(()=>({values:{} as Record<string,any>,invoke:vi.fn(),save:vi.fn(),generate:vi.fn()}))
vi.mock('dompurify',()=>({default:{sanitize:(html:string)=>html}}))
vi.mock('@tauri-apps/api/core',()=>({invoke:mock.invoke}))
vi.mock('../dataCenter',()=>({getDataCenterValue:(key:string,fallback:any)=>mock.values[key]??fallback,saveDataCenterValue:async(key:string,value:any)=>{await mock.save(key,value);mock.values[key]=JSON.parse(JSON.stringify(value))}}))
vi.mock('../utils/researchGeneration',async original=>({...await original<typeof import('../utils/researchGeneration')>(),requestResearchGeneration:mock.generate}))
vi.mock('../stores/workbenchStore',()=>({useWorkbenchStore:()=>({})}))
vi.mock('../stores/aiStore',()=>({useAiStore:()=>({isConfigured:false})}))
vi.mock('../stores/noteStore',()=>({useNoteStore:()=>({})}))
const point={name:'均值归一化',tier:'function',explanation:'把数据减去均值。',objective:'实现 normalize(x)。',hint:'先计算均值。',starter:'def normalize(x):\n    # TODO\n    raise NotImplementedError',check:'from solution import normalize\nassert normalize([1, 3]) == [-1, 1]',tutorial:{sections:[{title:'移除均值',body:'数据减去均值。',example:'print(sum([1, 3])/2)',question:'均值是多少？',answer:'2'}],pitfalls:['保留输入长度'],sources:[],summary:{operations:'减去均值',concepts:'中心化',formula:'y=x−mean(x)'}}}
beforeEach(()=>{mock.invoke.mockReset();mock.invoke.mockResolvedValue('F:/study/学习计划工作区/时间序列计划');mock.values={};mock.save.mockReset();mock.generate.mockReset();setActivePinia(createPinia())})
async function create(){const store=useLearningPlanStore(),plan=parsePlanResponse(JSON.stringify({modules:[{name:'数据处理',points:[point]}]}),'时间序列计划','我要学习时间序列','custom prompt');await store.addPlan(plan);return {store,plan,id:plan.modules[0].points[0].lesson.id}}
it('persists paired tutorials and question-list identities without creating a skill tree',async()=>{
  const {store,plan,id}=await create()
  expect(plan.tree).toEqual([])
  expect(store.selectedPlan?.workspacePath).toBe('F:/study/学习计划工作区/时间序列计划')
  expect(mock.values['workspace-active-root']).toBe('F:/study/学习计划工作区/时间序列计划')
  expect(mock.invoke).toHaveBeenCalledWith('create_learning_plan_workspace',{planId:plan.id,name:'时间序列计划'})
  expect(store.tutorialFor(id)?.sections[0].title).toBe('移除均值')
  expect(store.pathFor(id)).toHaveLength(4)
  expect(store.practiceNodes.find(node=>node.id===id)?.kind).toBe('lesson')
  const research=useResearchStore();research.selectedId=id
  expect(research.selectedLesson.name).toBe('均值归一化')
  for(const practice of [false,true]){const html=await renderToString(createSSRApp(ResearchNavigator,{practice}));expect(html).toContain('时间序列计划');expect(html).toContain('数据处理');expect(html).toContain('均值归一化');expect(html).not.toContain('PyTorch: Tensor 基础')}
  const tutorial=await renderToString(createSSRApp(LearningPanel));expect(tutorial).toContain('移除均值');expect(tutorial).not.toContain('TENSOR 基础')
  const map=await renderToString(createSSRApp(ResearchPracticeWorkspace));expect(map).toContain('尚未添加知识树');expect(map).not.toContain('Tensor 创建与类型')
  setActivePinia(createPinia());expect(useLearningPlanStore().pointFor(id)?.plan.name).toBe('时间序列计划')
})
it('rejects modifications to the recommended plan and supports manual custom modules',async()=>{
  const store=useLearningPlanStore()
  await expect(store.addModule(BUILTIN_PLAN_ID,'test')).rejects.toThrow('推荐计划只读')
  await expect(store.setTreeNode(BUILTIN_PLAN_ID,'tensor-create',[])).rejects.toThrow('推荐计划只读')
  const {plan}=await create(),moduleId=await store.addModule(plan.id,'模型训练')
  await store.addPoint(plan.id,moduleId,parseKnowledgePoint({...point,name:'新知识点'},'模型训练','用户需求','提示词'))
  expect(store.selectedPlan?.modules[1].points[0].requirement).toBe('用户需求')
  expect(store.selectedPlan?.tree).toEqual([])
})
it('reuses completion counts, generation and dependency skipping for custom points',async()=>{
  const {store,plan,id}=await create(),workspace=useResearchWorkspaceStore()
  const moduleId=plan.modules[0].id,second=parseKnowledgePoint({...point,name:'后续知识'},'数据处理','','')
  await store.addPoint(plan.id,moduleId,second)
  await store.setTreeNode(plan.id,second.lesson.id,[id])
  const node=()=>store.practiceNodes.find(node=>node.id===second.lesson.id)!
  expect(practiceNodeLocked(node(),workspace.passedLessons,workspace.passedNodes,workspace.data.skippedNodes)).toBe(true)
  await workspace.setNodeSkipped(id,true)
  expect(practiceNodeLocked(node(),workspace.passedLessons,workspace.passedNodes,workspace.data.skippedNodes)).toBe(false)
  await expect(store.setTreeNode(plan.id,id,[second.lesson.id])).rejects.toThrow('循环')
  let n=0;mock.generate.mockImplementation(()=>JSON.stringify({title:`练习${Math.ceil(++n/2)}`,statement:'实现 normalize。',starter:point.starter,tests:point.check,verification:'auto',acceptance:['返回结果保留输入长度并移除均值'],requirements:[],observations:[],hints:['减去均值']}))
  await workspace.ensureInitialExercises(id)
  const exercises=workspace.data.exercises.filter(item=>item.lessonId===id)
  expect(exercises).toHaveLength(3)
  expect(mock.generate.mock.calls[0][0]).toContain('移除均值')
  for(const exercise of exercises)await workspace.setExerciseCompleted(exercise.id,true)
  expect(workspace.passedLessons).toContain(id)
  expect(store.selectedPlan?.tree).toHaveLength(1)
  workspace.selectedPracticeNodeId=id;useResearchStore().selectedId=id
  expect(await renderToString(createSSRApp(ResearchPracticeWorkspace))).toContain('练习1')
})
it('validates generated content and retains editable requirement prompts',async()=>{
  expect(knowledgeGenerationPrompt('我要学习回归','plan','回归计划')).toContain('用户需求：我要学习回归')
  expect(knowledgeGenerationPrompt('目标','point','回归')).toContain('不自动创建技能树')
  expect(()=>parsePlanResponse('{invalid}','name','','')).toThrow()
  expect(()=>parseKnowledgePoint({...point,check:'print(1)'},'module','','')).toThrow('验证脚本')
  expect(()=>parseKnowledgePoint({...point,tutorial:{...point.tutorial,sections:[{title:'a',body:'b',question:'question'}]}},'module','','')).toThrow('配套答案')
  const {store}=await create();store.manager={kind:'point',moduleId:store.selectedPlan!.modules[0].id}
  const html=await renderToString(createSSRApp(LearningPlanManager))
  expect(html).toContain('我想学习什么');expect(html).toContain('调整 AI 生成提示词');expect(html).toContain('教程生成提示词')
})

it('does not expose partially generated plans when validation or persistence fails',async()=>{
  const store=useLearningPlanStore()
  expect(()=>parsePlanResponse(JSON.stringify({modules:[{name:'a',points:[point,{...point,check:''}]}]}),'name','','')).toThrow()
  expect(store.plans).toHaveLength(0)
  const plan=parsePlanResponse(JSON.stringify({modules:[{name:'a',points:[point]}]}),'name','','')
  mock.save.mockRejectedValueOnce(new Error('保存失败'))
  await expect(store.addPlan(plan)).rejects.toThrow('保存失败')
  expect(store.plans).toHaveLength(0)
  expect(store.selectedPlanId).toBe(BUILTIN_PLAN_ID)
})
