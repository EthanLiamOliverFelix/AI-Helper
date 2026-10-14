import { beforeEach,expect,it,vi } from 'vitest'
import { createPinia,setActivePinia } from 'pinia'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useResearchWorkspaceStore } from './researchWorkspaceStore'
import { useLearningPlanStore } from './learningPlanStore'
import PracticeSetWorkspace from '../components/PracticeSetWorkspace.vue'
import { validatePracticeBatch } from '../utils/practiceSets'
import { normalizeWorkbenchState } from './workbenchStore'
import { foundationRequiredIds } from '../data/foundationLessons'
const mock=vi.hoisted(()=>({values:{} as Record<string,unknown>,request:vi.fn(),files:vi.fn()}))
vi.mock('../dataCenter',()=>({getDataCenterValue:(key:string,fallback:unknown)=>mock.values[key]??fallback,saveDataCenterValue:async(key:string,value:unknown)=>{mock.values[key]=JSON.parse(JSON.stringify(value))}}))
vi.mock('../utils/researchGeneration',async original=>({...await original<typeof import('../utils/researchGeneration')>(),requestResearchGeneration:mock.request}))
vi.mock('../utils/researchFiles',async original=>({...await original<typeof import('../utils/researchFiles')>(),createPracticeSetFiles:mock.files}))
vi.mock('./aiStore',()=>({useAiStore:()=>({isConfigured:false})}))
vi.mock('./tutorialKnowledgeStore',()=>({useTutorialKnowledgeStore:()=>({ensure:async()=>({concepts:['张量创建'],operations:['创建与检查'],formulas:[],algorithms:[],conditions:[],pitfalls:[],prerequisites:[],competencies:['掌握张量操作']})})}))
vi.mock('dompurify',()=>({default:{sanitize:(html:string)=>html}}))
const question=(title:string)=>JSON.stringify({title,statement:title+'：零是正数吗？',quiz:{kind:'single',options:[{id:'A',text:'不是'},{id:'B',text:'是'}],correct:['A'],explanation:'零既不是正数也不是负数。',passScore:100}})
const code=(title:string)=>JSON.stringify({title,statement:'补全 add(a,b) 返回和。',requirements:['返回相加结果'],hints:['直接计算'],starter:'def add(a, b):\n    # TODO\n    raise NotImplementedError()',tests:'from solution import add\nassert add(1,2)==3\nassert add(-1,1)==0',acceptance:['返回正确数值'],verification:'auto',tier:'function'})
beforeEach(()=>{mock.values={};mock.request.mockReset();mock.files.mockReset();setActivePinia(createPinia())})
it('counts persisted self mastery as passing without changing question completion',async()=>{
 const workspace=useResearchWorkspaceStore(),id='C00-g01-01'
 expect(workspace.isKnowledgeSelfMastered(id)).toBe(false)
 const completed=[...workspace.data.completedExercises]
 const passed=[...workspace.passedLessons]
 await workspace.setKnowledgeSelfMastered(id,true)
 await workspace.setKnowledgeSelfMastered(id,true)
 expect(workspace.data.selfMasteredKnowledge).toEqual([id])
 expect(workspace.data.completedExercises).toEqual(completed)
 expect(workspace.passedLessons).toEqual(expect.arrayContaining([...passed,id]))
 expect(workspace.passedLessons.filter(item=>item===id)).toHaveLength(1)
 setActivePinia(createPinia())
 const restored=useResearchWorkspaceStore()
 expect(restored.isKnowledgeSelfMastered(id)).toBe(true)
 expect(restored.passedLessons).toContain(id)
 await restored.setKnowledgeSelfMastered(id,false)
 expect(restored.isKnowledgeSelfMastered(id)).toBe(false)
 expect(restored.passedLessons).toEqual(passed)
 await expect(restored.setKnowledgeSelfMastered('invalid-point',true)).rejects.toThrow('有效的知识点')
})
it('passes a self-mastered point without any questions and preserves earned passing when self mastery is removed',async()=>{
 const workspace=useResearchWorkspaceStore(),empty='E04-05',earned='tensor-create'
 expect(workspace.data.exercises.some(item=>item.lessonId===empty)).toBe(false)
 await workspace.setKnowledgeSelfMastered(empty,true)
 expect(workspace.passedLessons).toContain(empty)
 await workspace.setKnowledgeSelfMastered(empty,false)
 expect(workspace.passedLessons).not.toContain(empty)
 const required=foundationRequiredIds(earned)??['earned-1','earned-2','earned-3']
 workspace.data.completedExercises.push(...required)
 for(const id of required)workspace.data.completedExerciseLessons[id]=earned
 expect(workspace.passedLessons).toContain(earned)
 await workspace.setKnowledgeSelfMastered(earned,true)
 await workspace.setKnowledgeSelfMastered(earned,false)
 expect(workspace.passedLessons).toContain(earned)
})
it.each([['function','函数补全'],['training','模型训练'],['project','项目复现']] as const)('retains %s coding mode when resuming a saved batch',async(tier,label)=>{
 const workspace=useResearchWorkspaceStore(),bank=await workspace.ensureKnowledgeBank('tensor-create')
 mock.request.mockRejectedValueOnce(new Error('断线'))
 await workspace.generatePracticeBatch(bank.id,{category:'code',kind:'single',count:1,direction:'巩固操作',tier})
 setActivePinia(createPinia());const restored=useResearchWorkspaceStore()
 mock.request.mockResolvedValue(code('重试编码题'))
 await restored.generatePracticeBatch(bank.id)
 const item=restored.setExercises(bank.id)[0]
 expect(item.tier).toBe(tier)
 expect(item.mode).toBe(tier==='function'?'fill':'blank')
 expect(item.starter).toBe(tier==='function'?JSON.parse(code('')).starter:'')
 expect(mock.request.mock.calls[1][0]).toContain(label)
 expect(restored.practiceSets.find(item=>item.id===bank.id)?.batch?.tier).toBe(tier)
})
it('enforces hard batch caps before model calls',async()=>{
 const workspace=useResearchWorkspaceStore(),set=await workspace.createPracticeSet('C02-g01-01')
 for(const [category,count] of [['quiz',11],['code',4],['quiz',0],['code',1.5]] as const)await expect(workspace.generatePracticeBatch(set.id,{category,count,kind:'single',direction:''})).rejects.toThrow()
 expect(mock.request).not.toHaveBeenCalled()
 expect(()=>validatePracticeBatch('quiz',10)).not.toThrow()
 expect(()=>validatePracticeBatch('code',3)).not.toThrow()
})
it('saves independent questions and scores without changing recommended progress; edits reset scores',async()=>{
 const workspace=useResearchWorkspaceStore(),set=await workspace.createPracticeSet('C02-g01-01')
 mock.request.mockResolvedValueOnce(question('第一题')).mockResolvedValueOnce(question('第一题')).mockResolvedValueOnce(question('第二题')).mockResolvedValueOnce(question('第二题'))
 await workspace.generatePracticeBatch(set.id,{category:'quiz',count:2,kind:'single',direction:'方向'})
 expect(workspace.setExercises(set.id)).toHaveLength(2)
 expect(mock.request.mock.calls[0][0]).toContain('正负数')
 const first=workspace.setExercises(set.id)[0],second=workspace.setExercises(set.id)[1]
 await workspace.submitQuiz(first.id,['A'])
 expect(workspace.completedCount('C02-g01-01')).toBe(0)
 expect(workspace.passedLessons).not.toContain('C02-g01-01')
 await workspace.shiftExercises([second.id],-1)
 expect(workspace.setExercises(set.id)[0].id).toBe(second.id)
 await workspace.editExercise(first.id,question('更新第一题'),'blank')
 expect(workspace.setExercises(set.id).find(e=>e.id===first.id)?.practiceSetId).toBe(set.id)
 expect(workspace.data.completedExercises).not.toContain(first.id)
 await workspace.renamePracticeSet(set.id,'新题单名称')
 setActivePinia(createPinia())
 const restored=useResearchWorkspaceStore()
 expect(restored.practiceSets[0].name).toBe('新题单名称')
 expect(restored.setExercises(set.id)).toHaveLength(2)
 await restored.removeExercises([first.id])
 expect(restored.setExercises(set.id)).toHaveLength(1)
 await restored.deletePracticeSet(set.id)
 expect(restored.practiceSets).toHaveLength(0)
 expect(restored.setExercises(set.id)).toHaveLength(0)
})
it('stops after in-flight work, blocks duplicate requests, then resumes only unfinished slots',async()=>{
 const workspace=useResearchWorkspaceStore(),set=await workspace.createPracticeSet('C00-g01-01')
 let resolve!:(value:string)=>void
 mock.request.mockImplementationOnce(()=>new Promise<string>(done=>{resolve=done})).mockResolvedValueOnce(question('已保存题'))
 const pending=workspace.generatePracticeBatch(set.id,{category:'quiz',count:2,kind:'single',direction:''})
 await vi.waitFor(()=>expect(mock.request).toHaveBeenCalledTimes(1))
 await expect(workspace.generatePracticeBatch(set.id)).rejects.toThrow('正在生成')
 await expect(workspace.deletePracticeSet(set.id)).rejects.toThrow('停止')
 workspace.stopPracticeBatch(set.id);resolve(question('已保存题'));await pending
 expect(workspace.setExercises(set.id)).toHaveLength(1)
 expect(workspace.practiceSets[0].batch?.slots.map(s=>s.state)).toEqual(['success','pending'])
 mock.request.mockResolvedValueOnce(question('继续题')).mockResolvedValueOnce(question('继续题'))
 await workspace.generatePracticeBatch(set.id)
 expect(workspace.setExercises(set.id)).toHaveLength(2)
 expect(mock.request).toHaveBeenCalledTimes(4)
})
it('retains failed slots and retries only those; file failure keeps code question recoverable',async()=>{
 const workspace=useResearchWorkspaceStore(),set=await workspace.createPracticeSet('tensor-create')
 mock.request.mockRejectedValueOnce(new Error('断线')).mockResolvedValueOnce(question('成功题')).mockResolvedValueOnce(question('成功题'))
 await workspace.generatePracticeBatch(set.id,{category:'quiz',count:2,kind:'single',direction:''})
 expect(workspace.practiceSets[0].batch?.slots.map(s=>s.state)).toEqual(['error','success'])
 mock.request.mockResolvedValueOnce(question('重试题')).mockResolvedValueOnce(question('重试题'))
 await workspace.generatePracticeBatch(set.id)
 expect(workspace.setExercises(set.id)).toHaveLength(2)
 mock.request.mockResolvedValueOnce(code('编码题')).mockResolvedValueOnce(code('编码题'));mock.files.mockRejectedValueOnce(new Error('目录不可写'))
 await workspace.generatePracticeBatch(set.id,{category:'code',count:1,kind:'single',direction:''})
 const item=workspace.setExercises(set.id).find(e=>!e.quiz)!
 expect(item.practiceSetId).toBe(set.id)
 expect(workspace.practiceSets[0].batch?.slots[0]).toMatchObject({state:'success',error:expect.stringContaining('文件未创建')})
 await workspace.setExercisePath(item.id,'F:/study/加练题单/code/solution.py')
 expect(workspace.practiceSets[0].batch?.slots[0].error).toBeUndefined()
 await workspace.setExerciseCompleted(item.id,true)
 expect(workspace.completedCount('tensor-create')).toBe(0)
})
it('saves knowledge-bank code questions without creating files before the user opens them',async()=>{
 const workspace=useResearchWorkspaceStore(),bank=await workspace.ensureKnowledgeBank('tensor-create')
 mock.request.mockResolvedValueOnce(code('编码题')).mockResolvedValueOnce(code('编码题'))
 await workspace.generatePracticeBatch(bank.id,{category:'code',count:1,kind:'single',direction:''})
 expect(workspace.setExercises(bank.id)).toHaveLength(1)
 expect(workspace.setExercises(bank.id)[0].path).toBeUndefined()
 expect(workspace.practiceSets.find(item=>item.id===bank.id)?.batch?.slots[0].state).toBe('success')
 expect(mock.files).not.toHaveBeenCalled()
})
it('supplies authored knowledge and acceptance goals to the generation request',async()=>{
 const workspace=useResearchWorkspaceStore(),bank=await workspace.ensureKnowledgeBank('C04-g01-04')
 mock.request.mockResolvedValue(question('矩阵概念检查'))
 await workspace.generatePracticeBatch(bank.id,{category:'quiz',kind:'single',count:1,direction:''})
 const prompt=mock.request.mock.calls[0][0]
 expect(prompt).toContain('二维 shape')
 expect(prompt).toContain('正确访问行列')
 expect(prompt).toContain('不能声称已经读取')
 expect(prompt).not.toContain('只有目录，教程尚未编写')
})
it('opens saved legacy sets through their owning knowledge point without a history hub',async()=>{
 const workspace=useResearchWorkspaceStore(),set=await workspace.createPracticeSet('C02-g01-01')
 mock.request.mockResolvedValueOnce(question('显示题')).mockResolvedValueOnce(question('显示题'))
 await workspace.generatePracticeBatch(set.id,{category:'quiz',count:1,kind:'single',direction:''})
 const html=await renderToString(createSSRApp(PracticeSetWorkspace,{setId:set.id}))
 expect(html).toContain('当前知识点题目目录');expect(html).toContain('管理');expect(html).toContain('显示题');expect(html).toContain('编辑题目')
 expect(await renderToString(createSSRApp(PracticeSetWorkspace))).not.toContain('我的加练题单')
 const saved=normalizeWorkbenchState({version:1,groups:[{id:'g',tabs:[{id:'practice-set:'+set.id,kind:'practice-set',practiceSetId:set.id,title:set.name}],activeTabId:'practice-set:'+set.id}]})
 expect(saved.groups[0].tabs[0].practiceSetId).toBe(set.id)
 useLearningPlanStore().selectedPlanId='another'
 expect(await renderToString(createSSRApp(PracticeSetWorkspace))).not.toContain(set.name)
})


it('attaches batches to stable knowledge banks and retains legacy questions, attempts and ordering on reload',async()=>{
 const workspace=useResearchWorkspaceStore(),id='C02-g01-01'
 const legacy=await workspace.createPracticeSet(id)
 mock.request.mockResolvedValue(question('旧加练题'))
 await workspace.generatePracticeBatch(legacy.id,{category:'quiz',kind:'single',count:1,direction:''})
 const old=workspace.setExercises(legacy.id)[0];await workspace.submitQuiz(old.id,['A'])
 const bank=await workspace.ensureKnowledgeBank(id)
 expect((await workspace.ensureKnowledgeBank(id)).id).toBe(bank.id)
 expect(bank.id).toBe(`knowledge-bank:${id}`)
 const fill=JSON.stringify({title:'填空新题',statement:'1 + 1 = ___。',quiz:{kind:'fill',options:[],correct:['2'],explanation:'相加得到 2。'}})
 mock.request.mockResolvedValue(fill)
 await workspace.generatePracticeBatch(bank.id,{category:'quiz',kind:'fill',count:1,direction:''})
 const latest=workspace.setExercises(bank.id)[0];await workspace.submitQuiz(latest.id,'2')
 await workspace.reorderKnowledgeExercises(id,[latest.id,old.id])
 expect(workspace.data.exercises.filter(e=>e.id===old.id||e.id===latest.id).map(e=>e.id)).toEqual([latest.id,old.id])
 await expect(workspace.reorderKnowledgeExercises('C01-g01-01',[latest.id])).rejects.toThrow()
 setActivePinia(createPinia());const restored=useResearchWorkspaceStore()
 expect(restored.data.quizAttempts?.[old.id][0].passed).toBe(true)
 expect(restored.data.quizAttempts?.[latest.id][0].answer).toBe('2')
 expect(restored.practiceSets.filter(item=>item.id===bank.id)).toHaveLength(1)
 restored.selectedExerciseId=latest.id
 const html=await renderToString(createSSRApp(PracticeSetWorkspace,{setId:bank.id}))
 expect(html).toContain('填空题答案')
 expect(html).not.toContain('我的加练题单')
})
