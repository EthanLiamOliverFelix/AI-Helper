import { beforeEach,expect,it,vi } from 'vitest'
import { createPinia,setActivePinia } from 'pinia'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useResearchWorkspaceStore } from './researchWorkspaceStore'
import { useLearningPlanStore } from './learningPlanStore'
import { CURRICULUM_TOPICS } from '../data/researchCatalog'
import QuizAnswer from '../components/QuizAnswer.vue'
import ResearchPracticeWorkspace from '../components/ResearchPracticeWorkspace.vue'
import LearningDemo from '../components/LearningDemo.vue'
const mock=vi.hoisted(()=>({values:{} as Record<string,unknown>,request:vi.fn()}))
vi.mock('../dataCenter',()=>({getDataCenterValue:(key:string,fallback:unknown)=>mock.values[key]??fallback,saveDataCenterValue:async(key:string,value:unknown)=>{mock.values[key]=JSON.parse(JSON.stringify(value))}}))
vi.mock('../utils/researchGeneration',async original=>({...await original<typeof import('../utils/researchGeneration')>(),requestResearchGeneration:mock.request}))
vi.mock('./aiStore',()=>({useAiStore:()=>({isConfigured:false})}))
vi.mock('./workbenchStore',()=>({useWorkbenchStore:()=>({})}))
vi.mock('dompurify',()=>({default:{sanitize:(html:string)=>html}}))
const payload={title:'矩阵形状',statement:'shape 描述什么？',quiz:{kind:'single',options:[{id:'A',text:'轴的长度'},{id:'B',text:'数据类型'}],correct:['A'],explanation:'shape 不描述 dtype。',passScore:60}}
const short={...payload,title:'均值变化',quiz:{kind:'short',options:[],correct:[],referenceAnswer:'均值增加 10，方差不变。',explanation:'每个离均差不变。',rubric:[{id:'r1',criterion:'说明均值变化',points:40},{id:'r2',criterion:'说明方差不变',points:60}],passScore:60}}
beforeEach(()=>{mock.values={};mock.request.mockReset();setActivePinia(createPinia())})
it('persists submissions, grades offline, updates completion, and shows answer UI',async()=>{
 const workspace=useResearchWorkspaceStore(),exercise=await workspace.addGeneratedExercise(JSON.stringify(payload),'tensor-create','blank')
 const before=await renderToString(createSSRApp(QuizAnswer,{exercise}))
 expect(before).toContain('type="radio"')
 expect(before).not.toContain(payload.quiz.explanation)
 await workspace.submitQuiz(exercise.id,['A'])
 expect(mock.request).not.toHaveBeenCalled()
 expect(workspace.data.completedExercises).toContain(exercise.id)
 expect(await renderToString(createSSRApp(QuizAnswer,{exercise}))).toContain('100 / 100')
 await workspace.submitQuiz(exercise.id,['B'])
 expect(workspace.data.completedExercises).not.toContain(exercise.id)
 expect(workspace.data.quizAttempts?.[exercise.id]).toHaveLength(2)
 setActivePinia(createPinia())
 expect(useResearchWorkspaceStore().data.quizAttempts?.[exercise.id]).toHaveLength(2)
})
it('does not publish invalid model grades or apply stale results after editing',async()=>{
 const workspace=useResearchWorkspaceStore(),exercise=await workspace.addGeneratedExercise(JSON.stringify(short),'tensor-create','blank')
 mock.request.mockResolvedValueOnce(JSON.stringify({feedback:'通过',criteria:[{id:'r1',score:100,feedback:'正确'},{id:'r2',score:100,feedback:'正确'}]}))
 await expect(workspace.submitQuiz(exercise.id,'回答')).rejects.toThrow('分值')
 expect(workspace.data.completedExercises).not.toContain(exercise.id)
 let resolve!:(value:string)=>void
 mock.request.mockImplementationOnce(()=>new Promise<string>(done=>{resolve=done}))
 const grading=workspace.submitQuiz(exercise.id,'均值增加十，方差不变。')
 await workspace.editExercise(exercise.id,JSON.stringify({...short,statement:'新题面'}),'blank')
 resolve(JSON.stringify({feedback:'回答正确',criteria:[{id:'r1',score:40,feedback:'说明了变化'},{id:'r2',score:60,feedback:'说明了不变'}]}))
 await expect(grading).rejects.toThrow('修改')
 expect(workspace.data.completedExercises).not.toContain(exercise.id)
})
it('can manually generate reviewed quizzes for planned catalog points without code files',async()=>{
 const workspace=useResearchWorkspaceStore(),id=CURRICULUM_TOPICS.find(topic=>topic.name==='矩阵乘法')!.id
 mock.request.mockResolvedValue(JSON.stringify(payload))
 const exercise=await workspace.generateQuiz(id,'single','基本计算')
 expect(mock.request).toHaveBeenCalledTimes(2)
 expect(mock.request.mock.calls[0][0]).toContain('内维相等')
 expect(mock.request.mock.calls[0][0]).toContain('非方阵与不匹配维度')
 expect(exercise.path).toBeUndefined()
 useLearningPlanStore().selectCatalog(id)
 const html=await renderToString(createSSRApp(ResearchPracticeWorkspace))
 expect(html).toContain('题型分类')
 expect(html).toContain('shape 描述什么')
 expect(html).toContain('type="radio"')
 expect(html).not.toContain('创建练习代码')
})
it('renders distinct matrix, statistics and noise demos without presenting a toy signal as DDPM',async()=>{
 for(const [name,label] of [['矩阵乘法','原始向量与矩阵变换后的向量'],['样本均值','总体方差'],['单步加噪','不代表完整 Diffusion 加噪过程']]){
  const lessonId=CURRICULUM_TOPICS.find(topic=>topic.name===name)!.id
  expect(await renderToString(createSSRApp(LearningDemo,{lessonId}))).toContain(label)
 }
})
