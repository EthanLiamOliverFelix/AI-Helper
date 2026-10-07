import {beforeEach,describe,expect,it,vi} from 'vitest'
import {createPinia,setActivePinia} from 'pinia'
import {useTutorialKnowledgeStore} from './tutorialKnowledgeStore'
import {useResearchWorkspaceStore} from './researchWorkspaceStore'
import {useLearningPlanStore} from './learningPlanStore'
import {useAiStore} from './aiStore'
import {requestResearchGeneration} from '../utils/researchGeneration'
import {knowledgeGenerationPrompt,parsePlanResponse} from '../utils/learningPlanGeneration'
import {TENSOR_LESSONS} from '../data/researchCurriculum'
import {RESEARCH_TUTORIALS} from '../data/researchTutorials'
import {knowledgeCardFor} from '../data/knowledgeCards'
import {knowledgeMarkdown,knowledgeChunks,parseKnowledgeContent,tutorialKnowledgeKey,tutorialKnowledgeSource} from '../utils/tutorialKnowledge'
const mocks=vi.hoisted(()=>({request:vi.fn(),values:{} as Record<string,unknown>,save:vi.fn(),files:vi.fn()}))
vi.mock('../dataCenter',()=>({getDataCenterValue:(key:string,fallback:unknown)=>mocks.values[key]??fallback,saveDataCenterValue:async(key:string,value:unknown)=>{await mocks.save(key,value);mocks.values[key]=JSON.parse(JSON.stringify(value))}}))
vi.mock('../utils/researchFiles',()=>({createGeneratedExerciseFiles:mocks.files}))
vi.mock('@tauri-apps/api/core',()=>({invoke:vi.fn(async(command:string,args:any)=>command==='ai_chat'?{text:await mocks.request(args.messages[0].content)}:'/preview/workspace')}))
const content={concepts:['Tensor 是多维数组'],operations:['按需选择 `tensor`、`zeros` 或 `ones`'],formulas:['元素总数为各轴长度乘积'],algorithms:[],conditions:['指定 `dtype` 与 `device`，保持后续运算兼容'],pitfalls:['区分形状与数据类型'],prerequisites:['基础 Python'],competencies:['掌握 Tensor 创建并按需求选择形状、类型与设备']}
const exercise=(title:string)=>JSON.stringify({title,statement:'返回参数指定形状的零张量。',requirements:[],observations:[],acceptance:['返回指定形状的零张量'],hints:['选择创建方法'],starter:'def create(shape):\n    # TODO\n    raise NotImplementedError()',verification:'auto',tests:'from solution import create\nx=create((4,5))\nassert x.shape==(4,5)'})
beforeEach(()=>{mocks.values={};mocks.request.mockReset().mockResolvedValue(JSON.stringify(content));mocks.save.mockReset();mocks.files.mockReset().mockResolvedValue({path:'/preview/solution.py'});setActivePinia(createPinia());Object.assign(useAiStore(),{endpoint:'https://test.invalid',model:'test',apiKey:'test'})})
describe('tutorial knowledge cache and teaching loop',()=>{
  it('extracts once across repeated and concurrent requests, persists and reuses after restart',async()=>{
    const store=useTutorialKnowledgeStore(),lesson=TENSOR_LESSONS[0],tutorial=RESEARCH_TUTORIALS[lesson.id]
    const [first,second]=await Promise.all([store.ensure(lesson,tutorial),store.ensure(lesson,tutorial)])
    expect(first.sourceKey).toBe(second.sourceKey)
    const count=knowledgeChunks(lesson,tutorial).length+1
    expect(mocks.request).toHaveBeenCalledTimes(count)
    expect(mocks.request.mock.calls[0][0]).toContain(tutorial.sections[0].body)
    expect(mocks.request.mock.calls[mocks.request.mock.calls.length-1][0]).toContain('学生阅读和 AI 出题共用')
    expect(knowledgeMarkdown(first)).toContain(content.conditions[0])
    expect(first.sources).toEqual(tutorial.sections.map((s,i)=>({section:i+1,title:s.title})))
    setActivePinia(createPinia());await useTutorialKnowledgeStore().ensure(lesson,tutorial)
    expect(mocks.request).toHaveBeenCalledTimes(count)
    useAiStore().apiKey=''
    expect(await useTutorialKnowledgeStore().cachedFor(lesson,tutorial)).toMatchObject(content)
    expect(mocks.request).toHaveBeenCalledTimes(count)
  })
  it('invalidates changed tutorial content and never exposes stale output as current',async()=>{
    const store=useTutorialKnowledgeStore(),lesson=TENSOR_LESSONS[0],tutorial=structuredClone(RESEARCH_TUTORIALS[lesson.id])
    const previous=await store.ensure(lesson,tutorial)
    tutorial.sections[0].body+=' 新增类型转换操作。'
    const updated=await store.ensure(lesson,tutorial)
    expect(updated.sourceKey).not.toBe(previous.sourceKey)
    expect(store.records[lesson.id].sourceKey).toBe(updated.sourceKey)
  })
  it('retains an older cache on failure but refuses to use it for the changed tutorial',async()=>{
    const store=useTutorialKnowledgeStore(),lesson=TENSOR_LESSONS[0],tutorial=structuredClone(RESEARCH_TUTORIALS[lesson.id])
    const old=await store.ensure(lesson,tutorial);tutorial.sections[0].body+=' New operation.'
    mocks.request.mockRejectedValueOnce(new Error('network unavailable'))
    await expect(store.ensure(lesson,tutorial)).rejects.toThrow('network unavailable')
    expect(store.status[lesson.id]).toMatchObject({busy:false,phase:'error'})
    expect(store.records[lesson.id].sourceKey).toBe(old.sourceKey)
    await store.ensure(lesson,tutorial);expect(store.records[lesson.id].sourceKey).not.toBe(old.sourceKey)
  })
  it('does not let late extraction replace the cache for a newer source',async()=>{
    const store=useTutorialKnowledgeStore(),lesson=TENSOR_LESSONS[0],tutorial=structuredClone(RESEARCH_TUTORIALS[lesson.id])
    let finish!:(value:string)=>void
    mocks.request.mockReturnValueOnce(new Promise(resolve=>{finish=resolve}))
    const first=store.ensure(lesson,tutorial);const rejected=expect(first).rejects.toThrow('教程已更新')
    await vi.waitFor(()=>expect(mocks.request).toHaveBeenCalledTimes(1))
    tutorial.sections[0].body+=' updated';const latest=await store.ensure(lesson,tutorial)
    finish(JSON.stringify(content));await rejected
    expect(store.records[lesson.id].sourceKey).toBe(latest.sourceKey)
  })
  it('uses the same knowledge in exercises, reviews scripts and reuses extraction for the next question',async()=>{
    const workspace=useResearchWorkspaceStore(),lesson={...TENSOR_LESSONS[0],id:'user-lesson:cache-check'}
    useLearningPlanStore().plans.push({id:'user-plan:cache-check',name:'自建课程',requirement:'',prompt:'',tree:[],modules:[{id:'user-module:cache-check',name:'张量基础',points:[{lesson,tutorial:RESEARCH_TUTORIALS['tensor-create'],tier:'function',requirement:'',prompt:''}]}]})
    let designs=0
    mocks.request.mockImplementation(async(prompt:string)=>prompt.includes('<source>')||prompt.includes('<evidence>')?JSON.stringify(content):exercise(prompt.includes('独立验收审查者')?`练习 ${designs}`:`练习 ${++designs}`))
    const first=await workspace.generateExercise(lesson.id,{customPrompt:'换一种创建场景'})
    const knowledge=useTutorialKnowledgeStore().records[lesson.id]
    const calls=mocks.request.mock.calls.map(call=>call[0] as string)
    const design=calls.find(prompt=>prompt.includes('<knowledge>'))!
    expect(design).toContain(knowledge.competencies[0]);expect(design).toContain('换一种创建场景')
    expect(design).not.toContain(RESEARCH_TUTORIALS['tensor-create'].sections[0].body)
    expect(calls.some(prompt=>prompt.includes('独立验收审查者'))).toBe(true)
    const extractionCount=calls.filter(prompt=>prompt.includes('<source>')||prompt.includes('<evidence>')).length
    await workspace.generateExercise(lesson.id)
    expect(mocks.request.mock.calls.map(call=>call[0]).filter(prompt=>prompt.includes('<source>')||prompt.includes('<evidence>'))).toHaveLength(extractionCount)
    expect(mocks.files).toHaveBeenCalledTimes(2);expect(workspace.data.completedExercises).not.toContain(first.id)
  })
  it('adds selected learned cards without sending future lessons or extracting old tutorials',async()=>{
    const previous=TENSOR_LESSONS[1]
    useLearningPlanStore().plans.push({id:'user-plan:duplicate',name:'另一个计划',requirement:'',prompt:'',tree:[],modules:[{id:'user-module:duplicate',name:'基础',points:[{lesson:{...previous,id:'user-lesson:duplicate'},tutorial:RESEARCH_TUTORIALS[previous.id],tier:'function',requirement:'',prompt:''}]}]})
    const other={...content,concepts:['reshape 与 transpose 的语义不同'],competencies:['掌握形状与轴的变换']}
    mocks.request.mockImplementation(async(prompt:string)=>{
      if(prompt.includes('<source>'))return JSON.stringify(prompt.includes(`知识点：${previous.name}`)?other:content)
      if(prompt.includes('<evidence>'))return JSON.stringify(prompt.includes(other.concepts[0])?other:content)
      return exercise('综合已学操作')
    })
    await useResearchWorkspaceStore().generateExercise('tensor-create',{scope:'learned',learnedLessons:[{id:previous.id,name:previous.name,objective:previous.objective}]})
    const prompt=mocks.request.mock.calls.map(call=>call[0] as string).find(value=>value.includes('当前知识卡片'))!
    expect(prompt).toContain(knowledgeCardFor('tensor-create')!.acceptance[0]);expect(prompt).toContain(knowledgeCardFor(previous.id)!.acceptance[0])
    expect(prompt).not.toContain(TENSOR_LESSONS[4].explanation)
    expect(prompt).not.toContain(RESEARCH_TUTORIALS[previous.id].sections[0].body)
    expect(useTutorialKnowledgeStore().records[previous.id]).toBeUndefined()
    expect(mocks.request.mock.calls.some(call=>call[0].includes('<source>'))).toBe(false)
    expect(useTutorialKnowledgeStore().records['user-lesson:duplicate']).toBeUndefined()
  })
  it('extracts newly generated tutorials automatically when added to a user plan',async()=>{
    const ai=useAiStore();Object.assign(ai,{endpoint:'https://test.invalid',model:'test',apiKey:'test'})
    const plans=useLearningPlanStore(),id='user-lesson:example'
    await plans.addPlan({id:'user-plan:example',name:'自学',requirement:'学习张量',prompt:'',tree:[],modules:[{id:'user-module:example',name:'基础',points:[{lesson:{...TENSOR_LESSONS[0],id},tutorial:RESEARCH_TUTORIALS['tensor-create'],tier:'function',requirement:'',prompt:''}]}]})
    await vi.waitFor(()=>expect(useTutorialKnowledgeStore().records[id]).toBeDefined())
    expect(plans.tutorialFor(id)?.sections.length).toBeGreaterThan(0)
  })
  it('connects user requirements to AI tutorials, shared summaries and three reviewed exercises',async()=>{
    const tutorial=RESEARCH_TUTORIALS['tensor-create']
    const point={name:'按需创建张量',tier:'function',explanation:'选择合适的张量创建方法。',objective:'创建固定形状的示例张量。',hint:'选择创建 API。',starter:'def create():\n    # TODO\n    raise NotImplementedError()',check:'from solution import create\nassert create() is not None',tutorial}
    let count=0
    mocks.request.mockImplementation(async(prompt:string)=>{
      if(prompt.includes('用户需求：'))return JSON.stringify({modules:[{name:'张量基础',points:[point]}]})
      if(prompt.includes('<source>')||prompt.includes('<evidence>'))return JSON.stringify(content)
      return exercise(prompt.includes('独立验收审查者')?`应用练习 ${count}`:`应用练习 ${++count}`)
    })
    const prompt=knowledgeGenerationPrompt('我想掌握不同场景的张量创建','plan','我的学习计划')
    const raw=await requestResearchGeneration(prompt),plan=parsePlanResponse(raw,'我的学习计划','掌握张量创建',prompt)
    const plans=useLearningPlanStore();await plans.addPlan(plan)
    const id=plan.modules[0].points[0].lesson.id
    const workspace=useResearchWorkspaceStore();await workspace.ensureInitialExercises(id)
    const knowledge=useTutorialKnowledgeStore().records[id]
    expect(knowledge).toBeDefined();expect(knowledgeMarkdown(knowledge)).toContain(content.competencies[0])
    expect(plans.tutorialFor(id)?.sections).toEqual(tutorial.sections)
    expect(workspace.data.exercises.filter(item=>item.lessonId===id&&item.source==='ai')).toHaveLength(3)
    expect(workspace.data.initialExerciseCounts[id]).toBe(3)
    expect(mocks.files).toHaveBeenCalledTimes(3)
    expect(mocks.request.mock.calls.filter(([prompt])=>prompt.includes('<source>'))).toHaveLength(1)
  })
  it('does not publish exercises if knowledge persistence fails and permits a clean retry',async()=>{
    mocks.save.mockImplementationOnce(()=>{throw new Error('disk full')})
    const workspace=useResearchWorkspaceStore()
    await expect(workspace.generateExercise('tensor-create')).rejects.toThrow('disk full')
    expect(workspace.data.exercises.some(item=>item.source==='ai')).toBe(false)
    expect(mocks.files).not.toHaveBeenCalled()
    expect(useTutorialKnowledgeStore().records['tensor-create']).toBeUndefined()
    await useTutorialKnowledgeStore().ensure(TENSOR_LESSONS[0],RESEARCH_TUTORIALS['tensor-create'])
    expect(useTutorialKnowledgeStore().status['tensor-create'].phase).toBe('ready')
  })
  it('splits long input, rejects malformed or empty final content and keeps formula conditions intact',async()=>{
    const lesson=TENSOR_LESSONS[0],tutorial=structuredClone(RESEARCH_TUTORIALS[lesson.id])
    tutorial.sections[0].body='a'.repeat(25000)
    expect(knowledgeChunks(lesson,tutorial).every(chunk=>chunk.length<=12000)).toBe(true)
    expect(()=>parseKnowledgeContent('bad')).toThrow('JSON')
    expect(()=>parseKnowledgeContent(JSON.stringify({...content,conditions:[null]}))).toThrow('conditions')
    mocks.request.mockResolvedValue(JSON.stringify({...content,competencies:[]}))
    await expect(useTutorialKnowledgeStore().ensure(lesson,tutorial)).rejects.toThrow('掌握目标')
    expect(useTutorialKnowledgeStore().records[lesson.id]).toBeUndefined()
    expect(await tutorialKnowledgeKey(tutorialKnowledgeSource(lesson,tutorial))).toMatch(/^1:[0-9a-f]{64}$/)
  })
})
