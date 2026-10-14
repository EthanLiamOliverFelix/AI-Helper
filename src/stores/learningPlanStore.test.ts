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
import { customOverviewSnapshot, parseLearningOverview } from '../utils/learningOverview'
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
  const map=await renderToString(createSSRApp(ResearchPracticeWorkspace));expect(map).toContain('学习情况概览');expect(map).toContain('AI 分析学习概况');expect(map).not.toContain('手动添加知识树节点');expect(map).not.toContain('Tensor 创建与类型')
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
it('reuses completion counts and generation without locking custom points behind legacy tree dependencies',async()=>{
  const {store,plan,id}=await create(),workspace=useResearchWorkspaceStore()
  const moduleId=plan.modules[0].id,second=parseKnowledgePoint({...point,name:'后续知识'},'数据处理','','')
  await store.addPoint(plan.id,moduleId,second)
  await store.setTreeNode(plan.id,second.lesson.id,[id])
  const node=()=>store.practiceNodes.find(node=>node.id===second.lesson.id)!
  expect(practiceNodeLocked(node(),workspace.passedLessons,workspace.passedNodes,workspace.data.skippedNodes)).toBe(false)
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
  expect(html).toContain('我想学习什么');expect(html).toContain('调整 AI 生成提示词');expect(html).toContain('知识点生成提示词')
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

const card={name:'二维卷积',tier:'function',knowledge:['卷积核与局部感受野'],acceptance:['计算卷积输出尺寸'],sources:[{title:'Conv2d',url:'https://docs.pytorch.org/docs/stable/generated/torch.nn.Conv2d.html'}]}
it('persists capability analysis in its own plan, resumes it and flags changed progress',async()=>{
 const {store,plan,id}=await create()
 const snapshot=customOverviewSnapshot(plan,()=>({selfMastered:false,passed:false,completed:0,total:0}))
 const capability={current:'尚无通过证据',outcome:'可独立处理数据',practice:'实现数据处理工具并检查输出'}
 const overview=parseLearningOverview(JSON.stringify({overall:capability,modules:plan.modules.map(module=>({id:module.id,...capability}))}),snapshot)
 await store.saveOverview(plan.id,overview)
 setActivePinia(createPinia());const restored=useLearningPlanStore();restored.selectedPlanId=plan.id
 const workspace=useResearchWorkspaceStore();workspace.selectedPracticeNodeId=''
 const html=await renderToString(createSSRApp(ResearchPracticeWorkspace))
 expect(html).toContain('可独立处理数据');expect(html).toContain('重新分析学习概况')
 expect(html).not.toContain('模块或完成情况已变化')
 await workspace.setKnowledgeSelfMastered(id,true)
 expect(await renderToString(createSSRApp(ResearchPracticeWorkspace))).toContain('模块或完成情况已变化')
 await expect(restored.saveOverview(BUILTIN_PLAN_ID,overview)).rejects.toThrow('推荐计划只读')
 mock.save.mockRejectedValueOnce(new Error('保存失败'))
 await expect(restored.saveOverview(plan.id,{...overview,overall:{...capability,current:'更新'}})).rejects.toThrow('保存失败')
 expect(restored.selectedPlan?.overview?.overall.current).toBe('尚无通过证据')
})
it('persists nested module moves and protects read-only plans and failed writes',async()=>{
  const {store,plan,id}=await create(),root=plan.modules[0].id
  const child=await store.addModule(plan.id,'卷积基础',root)
  const leaf=parseKnowledgePoint(card,'卷积基础','','')
  await store.addPointToSpace(plan.id,child,'',leaf)
  await store.manageEntries(plan.id,[id],'move',child)
  expect(store.pointFor(id)?.module.id).toBe(child)
  expect(store.moduleOptions.find(item=>item.id===child)?.name).toBe('数据处理 / 卷积基础')
  mock.save.mockRejectedValueOnce(new Error('保存失败'))
  await expect(store.manageEntries(plan.id,[child],'move','')).rejects.toThrow('保存失败')
  expect(store.selectedPlan?.modules.find(item=>item.id===child)?.parentId).toBe(root)
  await expect(store.manageEntries(BUILTIN_PLAN_ID,[child],'delete')).rejects.toThrow('只读')
  setActivePinia(createPinia())
  const reload=useLearningPlanStore();reload.selectedPlanId=plan.id
  expect(reload.pointFor(id)?.module.id).toBe(child)
  expect(reload.selectedPlan?.modules.find(item=>item.id===child)?.parentId).toBe(root)
})
it('creates an empty learning space without AI and only exposes editing for custom plans',async()=>{
  const store=useLearningPlanStore();store.manager={kind:'plan'}
  const form=await renderToString(createSSRApp(LearningPlanManager))
  expect(form).toContain('计划名称');expect(form).not.toContain('我想学习什么')
  const plan={id:'user-plan:empty',name:'CNN',requirement:'',prompt:'',modules:[],tree:[]}
  await store.addPlan(plan)
  expect(mock.generate).not.toHaveBeenCalled()
  expect(mock.invoke).toHaveBeenCalledWith('create_learning_plan_workspace',{planId:plan.id,name:'CNN'})
  expect(store.selectedPlan?.modules).toEqual([])
  const custom=await renderToString(createSSRApp(ResearchNavigator,{practice:true}))
  expect(custom).toContain('添加知识点');expect(custom).toContain('批量管理')
  store.selectedPlanId=BUILTIN_PLAN_ID
  const builtin=await renderToString(createSSRApp(ResearchNavigator,{practice:true}))
  expect(builtin).not.toContain('添加知识点');expect(builtin).not.toContain('批量管理')
})
it('validates lightweight JSON cards and saves a new module and point atomically',async()=>{
  const {store,plan}=await create()
  expect(()=>parseKnowledgePoint({...card,knowledge:[]},'CNN','','')).toThrow('不能为空')
  expect(()=>parseKnowledgePoint({...card,sources:[{title:'bad',url:'javascript:alert(1)'}]},'CNN','','')).toThrow('HTTP')
  const parsed=parseKnowledgePoint(card,'CNN','手动导入','')
  expect(parsed.card?.knowledge).toEqual(card.knowledge)
  expect(parsed.lesson.starter).toBe('')
  mock.save.mockRejectedValueOnce(new Error('保存失败'))
  await expect(store.addPointToSpace(plan.id,'','视觉基础',parsed)).rejects.toThrow('保存失败')
  expect(store.selectedPlan?.modules).toHaveLength(1)
  await store.addPointToSpace(plan.id,'','视觉基础',parsed)
  setActivePinia(createPinia())
  expect(useLearningPlanStore().pointFor(parsed.lesson.id)?.point.card).toEqual(parsed.card)
})
it('reorders point blocks and removes deleted prerequisites while keeping other modules',async()=>{
  const {store,plan,id}=await create(),moduleId=plan.modules[0].id
  const extra=['A','B','C'].map(name=>parseKnowledgePoint({...card,name},'数据处理','',''))
  for(const point of extra)await store.addPoint(plan.id,moduleId,point)
  const selected=extra.slice(0,2).map(point=>point.lesson.id)
  await store.managePoints(plan.id,selected,'up')
  expect(store.selectedPlan!.modules[0].points.map(point=>point.lesson.id)).toEqual([...selected,id,extra[2].lesson.id])
  await store.managePoints(plan.id,selected,'down')
  expect(store.selectedPlan!.modules[0].points.map(point=>point.lesson.id)).toEqual([id,...selected,extra[2].lesson.id])
  await store.setTreeNode(plan.id,extra[2].lesson.id,[id,selected[0]])
  await store.managePoints(plan.id,[id,selected[0]],'delete')
  expect(store.selectedPlan?.tree[0].prerequisites).toEqual([])
  expect(store.pointFor(id)).toBeUndefined()
  expect(store.selectedPlan?.modules[0].points).toHaveLength(2)
  await expect(store.managePoints(BUILTIN_PLAN_ID,selected,'delete')).rejects.toThrow('只读')
})
