import { beforeEach,expect,it,vi } from 'vitest'
import { createPinia,setActivePinia } from 'pinia'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useResearchWorkspaceStore } from './researchWorkspaceStore'
import { useLearningPlanStore } from './learningPlanStore'
import { FOUNDATION_LESSONS,foundationRequiredIds } from '../data/foundationLessons'
import { parseQuiz } from '../utils/knowledgeQuiz'
import CurriculumPlaceholder from '../components/CurriculumPlaceholder.vue'
import { MVP_EXERCISES,MVP_TOPICS,exerciseCovers,mvpChapter } from '../data/mvpLessons'
import { curriculumEntry } from '../data/researchCatalog'
const mock=vi.hoisted(()=>({values:{} as Record<string,unknown>}))
vi.mock('../dataCenter',()=>({getDataCenterValue:(key:string,fallback:unknown)=>mock.values[key]??fallback,saveDataCenterValue:async(key:string,value:unknown)=>{mock.values[key]=JSON.parse(JSON.stringify(value))}}))
vi.mock('dompurify',()=>({default:{sanitize:(html:string)=>html}}))
vi.mock('./aiStore',()=>({useAiStore:()=>({isConfigured:false})}))
vi.mock('./workbenchStore',()=>({useWorkbenchStore:()=>({})}))
beforeEach(()=>{mock.values={};setActivePinia(createPinia())})
it('installs fixed questions once, preserves submissions and does not resurrect deleted questions',async()=>{
 const store=useResearchWorkspaceStore(),id='C00-g01-01'
 expect(store.data.exercises.filter(e=>e.id.startsWith(`foundation:${id}:`))).toHaveLength(6)
 const ids=foundationRequiredIds(id)!
 for(const questionId of ids.slice(0,3)){const e=store.data.exercises.find(e=>e.id===questionId)!;await store.submitQuiz(e.id,e.quiz!.correct)}
 expect(store.passedLessons).not.toContain(id)
 for(const questionId of ids.slice(3)){const e=store.data.exercises.find(e=>e.id===questionId)!;await store.submitQuiz(e.id,e.quiz!.correct)}
 expect(store.passedLessons).toContain(id)
 await expect(store.generateQuiz(id,'single')).rejects.toThrow('固定题单')
 const optional=store.data.exercises.find(e=>e.lessonId===id&&e.quiz?.kind==='short')!
 await store.removeExercise(optional.id)
 setActivePinia(createPinia())
 const reloaded=useResearchWorkspaceStore()
 expect(reloaded.data.exercises.filter(e=>e.id.startsWith(`foundation:${id}:`))).toHaveLength(5)
 expect(reloaded.data.quizAttempts?.[ids[0]]).toHaveLength(1)
 expect(reloaded.passedLessons).toContain(id)
})
it('retains archived tutorials and shows fixed quizzes with a separate coding generation entry',async()=>{
 for(const lesson of Object.values(FOUNDATION_LESSONS)){
  for(const question of lesson.questions)expect(parseQuiz(question.quiz)).toEqual(question.quiz)
  useLearningPlanStore().selectCatalog(lesson.id)
  const tutorial=await renderToString(createSSRApp(CurriculumPlaceholder))
  expect(tutorial).toContain('阅读完整小章')
  expect(tutorial).toContain('开始本节固定练习')
  expect(tutorial).not.toContain('教程待编写')
  const practice=await renderToString(createSSRApp(CurriculumPlaceholder,{practice:true}))
  expect(practice).toContain('本节目标');expect(practice).toContain('题型分类');expect(practice).toContain('生成新题目')
  expect(useResearchWorkspaceStore().data.exercises.some(e=>exerciseCovers(e,lesson.id))).toBe(true)
  expect(practice).not.toContain('生成测验')
  expect(practice).not.toContain('题单待编写')
 }
})
it('maps all reviewed topics to real chapters and shared fixed exercises with valid scoring',()=>{
 expect(Object.keys(MVP_TOPICS)).toHaveLength(91)
 expect(new Set(Object.keys(MVP_TOPICS).map(id=>mvpChapter(id)!.id)).size).toBe(12)
 expect(MVP_EXERCISES).toHaveLength(42)
 expect(MVP_EXERCISES.filter(e=>e.tests)).toHaveLength(11)
 for(const exercise of MVP_EXERCISES){
  expect(exercise.relatedLessonIds!.every(id=>!!MVP_TOPICS[id])).toBe(true)
  if(exercise.quiz)expect(parseQuiz(exercise.quiz)).toEqual(exercise.quiz)
  else if(!exercise.toolTask){expect(exercise.starter).toContain('NotImplementedError');expect(exercise.tests).toContain('solution')}
 }
 for(const id of Object.keys(MVP_TOPICS)){
  expect(foundationRequiredIds(id)?.length).toBeGreaterThan(0)
  expect(mvpChapter(id)!.id).toBe(curriculumEntry(id)!.group.id)
 }
})
it('merges the old Tensor creation exercises into the existing catalog chapter without changing identity',()=>{
 const old={id:'old-ai-exercise',lessonId:'tensor-create',source:'ai'} as any
 expect(exerciseCovers(old,'C04-g01-15')).toBe(true)
 expect(exerciseCovers(old,'C04-g01-05')).toBe(false)
 expect(exerciseCovers({...old,source:'builtin'},'C04-g01-15')).toBe(false)
 expect(foundationRequiredIds('C04-g01-15')).not.toContain(old.id)
})
it('upgrades version-one data once without restoring legacy deletions or overwriting code and attempts',async()=>{
 const oldId='foundation:C00-g01-01:meaning'
 const code={...MVP_EXERCISES.find(e=>e.tests)!,path:'F:/my/solution.py',starter:'student code'}
 mock.values['research-workspace']={foundationVersion:1,catalogVersion:2,exercises:[code],completedExercises:[oldId],completedExerciseLessons:{[oldId]:'C00-g01-01'},quizAttempts:{[oldId]:[{passed:true}]}}
 const store=useResearchWorkspaceStore()
 expect(store.data.exercises.some(e=>e.id===oldId)).toBe(false)
 expect(store.data.exercises.filter(e=>e.id.startsWith('foundation:mvp:'))).toHaveLength(42)
 expect(store.data.exercises.find(e=>e.id===code.id)).toMatchObject({path:code.path,starter:'student code'})
 const removed=MVP_EXERCISES[0].id
 await store.removeExercise(removed)
 setActivePinia(createPinia())
 const reloaded=useResearchWorkspaceStore()
 expect(reloaded.data.foundationVersion).toBe(2)
 expect(reloaded.data.exercises.some(e=>e.id===removed)).toBe(false)
 expect(reloaded.data.quizAttempts?.[oldId]).toHaveLength(1)
 expect(reloaded.data.completedExercises).toContain(oldId)
})
it('records shared coding completion and requires real-operation evidence before self-confirmation',async()=>{
 const store=useResearchWorkspaceStore(),id='C02-g01-04'
 for(const exerciseId of foundationRequiredIds(id)!)await store.setExerciseCompleted(exerciseId,true)
 expect(store.passedLessons).toContain(id)
 expect(store.data.completedExercises.filter(e=>e===MVP_EXERCISES.find(e=>e.title.startsWith('M11'))!.id)).toHaveLength(1)
 const tool=MVP_EXERCISES.find(e=>e.toolTask)!
 await expect(store.setExerciseCompleted(tool.id,true)).rejects.toThrow('操作证据')
 await store.saveToolEvidence(tool.id,'真实目录、原件正文和终端输出')
 await store.setExerciseCompleted(tool.id,true)
 expect(store.data.completedExercises).toContain(tool.id)
 await store.saveToolEvidence(tool.id,'修订后的操作证据')
 expect(store.data.completedExercises).not.toContain(tool.id)
})
