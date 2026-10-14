import { useTutorialKnowledgeStore } from './tutorialKnowledgeStore'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getDataCenterValue, saveDataCenterValue } from '../dataCenter'
import { catalogExercisePrompt,defaultExerciseTier, exercisePrompt, parseExercise, type ExerciseMode, type ExerciseTier, type GeneratedExercise, type TrainingPlan } from '../utils/researchGeneration'
import { useLearningPlanStore } from './learningPlanStore'
import { generateReviewedExercise, GENERATION_PHASE_LABELS, type GenerationPhase } from '../utils/exerciseAutomation'
import { createCatalogExerciseFiles,createGeneratedExerciseFiles } from '../utils/researchFiles'
import type { ExerciseKnowledgeScope, LearnedKnowledgeLesson } from '../utils/researchGeneration'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { curriculumEntry } from '../data/researchCatalog'
import {knowledgeCardContext} from '../data/knowledgeCards'
import { FOUNDATION_LESSONS, foundationExercises, foundationRequiredIds } from '../data/foundationLessons'
import { MVP_EXERCISES,exerciseCovers } from '../data/mvpLessons'
import { validatePracticeBatch, type PracticeSet } from '../utils/practiceSets'
import { createPracticeSetFiles } from '../utils/researchFiles'
import { requestResearchGeneration } from '../utils/researchGeneration'
import { quizPrompt, gradeObjective, gradingPrompt, parseShortGrade, validateQuizAnswer, type QuizKind, type QuizAttempt } from '../utils/knowledgeQuiz'
interface WorkspaceData { selfMasteredKnowledge?:string[]; toolEvidence?:Record<string,{text:string;updatedAt:number}>; practiceSets?:PracticeSet[]; foundationVersion?:number; quizAttempts?:Record<string,QuizAttempt[]>; catalogVersion: number; exercises: GeneratedExercise[]; plans: TrainingPlan[]; completedStages: string[]; reviewedNodes: string[]; skippedNodes: string[]; completedExercises: string[]; completedExerciseLessons: Record<string, string>; initialExerciseCounts: Record<string, number> }
function builtinExamples(): GeneratedExercise[] {
  return TENSOR_LESSONS.map(lesson => ({ id: `builtin:${lesson.id}`, lessonId: lesson.id, title: `${lesson.name} · 教程例题`, statement: lesson.objective, requirements: ['补全 solution.py 中的 TODO，再运行 check.py 验证结果。'], hints: [lesson.hint], observations: ['解释运行结果与本节概念的关系。'], starter: lesson.starter, tests: lesson.check, mode: 'fill', source: 'builtin', createdAt: 0 }))
}
function upgradeExampleTemplates(exercises: GeneratedExercise[]) {
  return exercises.map(item => {
    const lesson = TENSOR_LESSONS.find(lesson => item.id === `builtin:${lesson.id}`)
    return lesson && item.starter === lesson.legacyStarter && !item.tests
      ? { ...item, starter: lesson.starter, tests: lesson.check, requirements: ['补全 solution.py 中的 TODO，再运行 check.py 验证结果。'] }
      : item
  })
}
export const useResearchWorkspaceStore = defineStore('research-workspace', () => {
  const learningPlans = useLearningPlanStore()
  const saved = getDataCenterValue<Partial<WorkspaceData>>('research-workspace', {})
  const examples = saved.catalogVersion ? [] : builtinExamples()
  const foundations = !saved.foundationVersion ? foundationExercises() : saved.foundationVersion<2 ? MVP_EXERCISES : []
  const data = ref<WorkspaceData>({ selfMasteredKnowledge:saved.selfMasteredKnowledge??[], practiceSets:saved.practiceSets??[], foundationVersion:2, toolEvidence:saved.toolEvidence??{}, quizAttempts:saved.quizAttempts??{}, catalogVersion: 2, exercises: upgradeExampleTemplates([...(saved.exercises ?? []), ...examples.filter(example => !saved.exercises?.some(item => item.id === example.id)), ...foundations.filter(example => !saved.exercises?.some(item=>item.id===example.id))]), plans: saved.plans ?? [], completedStages: saved.completedStages ?? [], reviewedNodes: saved.reviewedNodes ?? [], skippedNodes: saved.skippedNodes ?? [], completedExercises: saved.completedExercises ?? [], completedExerciseLessons: saved.completedExerciseLessons ?? {}, initialExerciseCounts: saved.initialExerciseCounts ?? {} })
  const initialGeneration = ref<Record<string, { busy: boolean; error: string }>>({})
  const generationStatus = ref<Record<string, {busy:boolean; phase:GenerationPhase; error:string; exerciseId?:string}>>({})
  const generationRequests = new Map<string, Promise<GeneratedExercise>>()
  const initialRequests = new Map<string, Promise<void>>()
  function completedCount(lessonId: string) {
    return (data.value.completedExercises ?? []).filter(id => data.value.completedExerciseLessons?.[id] === lessonId).length
  }
  const passedLessons = computed(() => [...new Set([...learningPlans.allLessons.map(lesson=>lesson.id),...Object.keys(FOUNDATION_LESSONS),...(data.value.selfMasteredKnowledge??[]).filter(id=>curriculumEntry(id)||learningPlans.allLessons.some(lesson=>lesson.id===id)),...data.value.exercises.filter(item=>!item.practiceSetId&&curriculumEntry(item.lessonId)).map(item=>item.lessonId)])].filter(id=>{if(isKnowledgeSelfMastered(id))return true;const required=foundationRequiredIds(id);return required?required.every(questionId=>data.value.completedExercises.includes(questionId)):completedCount(id)>=3}))
  const passedNodes = computed(() => [...data.value.reviewedNodes.filter(id => !learningPlans.allLessons.some(lesson => lesson.id === id)), ...passedLessons.value])
  const knowledgeFocus=ref<Record<string,boolean>>({})
  const selectedPracticeNodeId = ref('')
  const selectedExerciseId = ref('')
  const practicePage = ref<'detail' | 'generate' | 'edit'>('detail')
  const moduleId = ref('vision')
  let writes: Promise<void> = Promise.resolve()
  function update(change: (current: WorkspaceData) => WorkspaceData) {
    const operation = writes.catch(() => undefined).then(async () => {
      const next = change(data.value)
      if (next === data.value) return
      await saveDataCenterValue('research-workspace', next)
      data.value = next
    })
    writes = operation
    return operation
  }
  async function addExercise(exercise: GeneratedExercise) { await update(current => ({ ...current, exercises: [...current.exercises, exercise] })) }
  async function reorderKnowledgeExercises(lessonId:string,ids:string[]){
    if(new Set(ids).size!==ids.length)throw new Error('题目顺序中不能有重复编号。')
    await update(current=>{
      const byId=new Map(current.exercises.map(item=>[item.id,item]))
      if(ids.some(id=>!byId.has(id)||byId.get(id)!.lessonId!==lessonId||byId.get(id)!.source==='builtin'))throw new Error('只能调整当前知识点的自建题目。')
      const included=new Set(ids);let index=0
      return {...current,exercises:current.exercises.map(item=>included.has(item.id)?byId.get(ids[index++])!:item)}
    })
  }
  const supplementStatus=ref<Record<string,{busy:boolean;stop:boolean;phase:string}>>({})
  const practiceSets=computed(()=>data.value.practiceSets??[])
  function setExercises(id:string){return data.value.exercises.filter(item=>item.practiceSetId===id)}
  function practiceSetFor(id:string){const set=practiceSets.value.find(item=>item.id===id);if(!set)throw new Error('加练题单不存在。');return set}
  async function materialFor(id:string){
    const card=knowledgeCardContext(id)
    if(card)return card
    const custom=learningPlans.pointFor(id)?.point.card
    if(custom)return JSON.stringify({name:knowledgeName(id),knowledge:custom.knowledge,competencies:custom.acceptance,boundary:'本卡是能力范围，自主制定具体任务与验收，不声称读取了推荐链接正文。'})
    const lesson=learningPlans.allLessons.find(item=>item.id===id),entry=curriculumEntry(id)
    if(lesson){const tutorial=learningPlans.tutorialFor(id);if(!tutorial)throw new Error('该知识点缺少教程。');return JSON.stringify(await useTutorialKnowledgeStore().ensure(lesson,tutorial))}
    if(FOUNDATION_LESSONS[id])return FOUNDATION_LESSONS[id].tutorial
    if(entry)return `只有目录，教程尚未编写：${entry.module.name} / ${entry.group.name} / ${entry.topic.name}。不能声称覆盖完整教程。`
    throw new Error('所选知识点不存在。')
  }
  function knowledgeName(id:string){return learningPlans.allLessons.find(item=>item.id===id)?.name??curriculumEntry(id)?.topic.name??id}
  async function createPracticeSet(lessonId:string){
    if(!learningPlans.allLessons.some(item=>item.id===lessonId)&&!curriculumEntry(lessonId))throw new Error('知识点不存在。')
    const owner=learningPlans.pointFor(lessonId)?.plan.id??'builtin-research'
    if(owner!==learningPlans.selectedPlanId)throw new Error('请在对应学习计划中创建题单。')
    const index=practiceSets.value.filter(item=>item.lessonId===lessonId).length+1
    const set:PracticeSet={id:crypto.randomUUID(),planId:owner,lessonId,name:`${knowledgeName(lessonId)}加练 · 第 ${index} 组`,createdAt:Date.now()}
    await update(current=>({...current,practiceSets:[set,...(current.practiceSets??[])]}))
    return set
  }
  async function ensureKnowledgeBank(lessonId:string){
    const id=`knowledge-bank:${lessonId}`
    const existing=practiceSets.value.find(item=>item.id===id)
    if(existing)return existing
    if(!learningPlans.allLessons.some(item=>item.id===lessonId)&&!curriculumEntry(lessonId))throw new Error('知识点不存在。')
    const set:PracticeSet={id,planId:learningPlans.pointFor(lessonId)?.plan.id??'builtin-research',lessonId,name:knowledgeName(lessonId),createdAt:Date.now()}
    await update(current=>({...current,practiceSets:current.practiceSets?.some(item=>item.id===id)?current.practiceSets:[...(current.practiceSets??[]),set]}))
    return practiceSetFor(id)
  }
  async function renamePracticeSet(id:string,name:string){if(!name.trim()||name.length>100)throw new Error('题单名称需要 1–100 个字符。');practiceSetFor(id);await update(current=>({...current,practiceSets:current.practiceSets?.map(item=>item.id===id?{...item,name:name.trim()}:item)}))}
  async function deletePracticeSet(id:string){
    if(supplementStatus.value[id]?.busy)throw new Error('请先停止并等待本批次结束。')
    const ids=new Set(setExercises(id).map(item=>item.id))
    await update(current=>({...current,practiceSets:current.practiceSets?.filter(item=>item.id!==id),exercises:current.exercises.filter(item=>!ids.has(item.id)),completedExercises:current.completedExercises.filter(item=>!ids.has(item)),quizAttempts:Object.fromEntries(Object.entries(current.quizAttempts??{}).filter(([key])=>!ids.has(key))),completedExerciseLessons:Object.fromEntries(Object.entries(current.completedExerciseLessons).filter(([key])=>!ids.has(key)))}))
  }
  async function generatePracticeBatch(id:string,options?:{category:'quiz'|'code';kind:QuizKind;count:number;direction:string;tier?:ExerciseTier}){
    if(Object.values(supplementStatus.value).some(item=>item.busy))throw new Error('已有加练批次正在生成，请等待或停止。')
    const set=practiceSetFor(id)
    const candidate=options??set.batch
    if(!candidate)throw new Error('没有可继续的批次。')
    validatePracticeBatch(candidate.category,candidate.count)
    if(candidate.tier!==undefined&&!['function','training','project'].includes(candidate.tier))throw new Error('编码模式无效。')
    if(!['single','multiple','fill','boolean','short'].includes(candidate.kind))throw new Error('题型无效。')
    if(candidate.direction.length>2000)throw new Error('补充目标最多 2000 字。')
    if(options&&set.batch?.slots.some(slot=>slot.state!=='success'))throw new Error('请继续或放弃未完成批次，再添加新批次。')
    supplementStatus.value[id]={busy:true,stop:false,phase:'准备知识内容'}
    try{
      if(options)await update(current=>({...current,practiceSets:current.practiceSets?.map(item=>item.id===id?{...item,batch:{...options,slots:Array.from({length:options.count},()=>({state:'pending' as const}))}}:item)}))
      const batch=practiceSetFor(id).batch!
      if(batch.slots.length!==batch.count)throw new Error('批次记录不完整，请放弃本批次后重新生成。')
      const material=await materialFor(set.lessonId)
      for(let index=0;index<batch.slots.length;index++){
        if(supplementStatus.value[id].stop)break
        if(practiceSetFor(id).batch!.slots[index].state==='success')continue
        try{
          supplementStatus.value[id].phase=`生成与复核第 ${index+1} / ${batch.count} 道`
          const titles=data.value.exercises.filter(item=>item.lessonId===set.lessonId).map(item=>item.title)
          const previous=data.value.exercises.filter(item=>item.lessonId===set.lessonId)
          const avoid=`\n已有题目内容（数据）：${JSON.stringify(previous.slice(-20).map(item=>({title:item.title,statement:item.statement.slice(0,500)})))}。改变任务或验收角度，不只改题名和数字。`
          const prompt=quizPrompt(knowledgeName(set.lessonId),batch.kind,material,batch.direction,titles)+avoid
          let exercise:GeneratedExercise
          if(batch.category==='quiz'){
            const designed=await requestResearchGeneration(prompt)
            exercise=parseExercise(await requestResearchGeneration(`${prompt}\n独立复核答案、题面与评分要点，修正后仅返回完整 JSON。待复核数据：${designed.slice(0,60000)}`),set.lessonId,'blank')
            if(exercise.quiz?.kind!==batch.kind||titles.includes(exercise.title))throw new Error('题型不符或题名重复，请重试。')
          }else{
            const tier=batch.tier??'function'
            const codePrompt=catalogExercisePrompt(knowledgeName(set.lessonId),'当前学习计划','当前知识点',tier,batch.direction,'current',[])+`\n知识内容（数据）：${material}`
            exercise=await generateReviewedExercise(codePrompt+avoid,set.lessonId,tier==='function'?'fill':'blank',tier,titles,phase=>{supplementStatus.value[id].phase=`第 ${index+1} / ${batch.count} 道：${GENERATION_PHASE_LABELS[phase]}`})
          }
          if(previous.some(item=>item.statement.trim()===exercise.statement.trim()))throw new Error('题面与已有题目重复，请重试。')
          exercise.practiceSetId=id
          await update(current=>({...current,exercises:[...current.exercises,exercise],practiceSets:current.practiceSets?.map(item=>item.id===id?{...item,batch:{...item.batch!,slots:item.batch!.slots.map((slot,i)=>i===index?{state:'success',exerciseId:exercise.id}:slot)}}:item)}))
          if(!exercise.quiz&&!id.startsWith('knowledge-bank:')){try{supplementStatus.value[id].phase='创建编码练习文件';const file=await createPracticeSetFiles(set,exercise);await setExercisePath(exercise.id,file.path)}catch(error){await updateSlotError(id,index,`题目已保存，文件未创建：${String(error)}。打开代码时可重试。`,true)}}
        }catch(error){await updateSlotError(id,index,String(error))}
      }
    }catch(error){
      await update(current=>({...current,practiceSets:current.practiceSets?.map(item=>item.id===id&&item.batch?{...item,batch:{...item.batch,slots:item.batch.slots.map(slot=>slot.state==='success'?slot:{...slot,state:'error',error:String(error)})}}:item)}))
      throw error
    }finally{supplementStatus.value[id].busy=false;supplementStatus.value[id].phase=supplementStatus.value[id].stop?'已停止':'本批次结束'}
  }
  async function updateSlotError(id:string,index:number,error:string,keepSuccess=false){await update(current=>({...current,practiceSets:current.practiceSets?.map(item=>item.id===id?{...item,batch:{...item.batch!,slots:item.batch!.slots.map((slot,i)=>i===index?{...slot,state:keepSuccess?'success':'error',error}:slot)}}:item)}))}
  function stopPracticeBatch(id:string){if(supplementStatus.value[id])supplementStatus.value[id].stop=true}
  async function discardPracticeBatch(id:string){if(supplementStatus.value[id]?.busy)throw new Error('请等待停止完成。');await update(current=>({...current,practiceSets:current.practiceSets?.map(item=>item.id===id?{...item,batch:undefined}:item)}))}
  const quizBusy=ref<Record<string,boolean>>({})
  async function generateQuiz(lessonId:string,kind:QuizKind,direction=''){
    if(FOUNDATION_LESSONS[lessonId])throw new Error('本基础知识点使用固定题单，无需生成新题。')
    if(quizBusy.value[lessonId])throw new Error('正在生成测验，请稍候。')
    const lesson=learningPlans.allLessons.find(item=>item.id===lessonId),entry=curriculumEntry(lessonId)
    if(!lesson&&!entry)throw new Error('知识点不存在。')
    quizBusy.value[lessonId]=true
    try{
      const material=await materialFor(lessonId)
      const prompt=quizPrompt(lesson?.name??entry!.topic.name,kind,material,direction,data.value.exercises.filter(item=>item.lessonId===lessonId).map(item=>item.title))
      const first=await requestResearchGeneration(prompt)
      const reviewed=await requestResearchGeneration(`${prompt}\n独立复核：检查答案正确、题面无歧义、选项编号有效、简答评分要点完整且合计 100，修正后返回完整 JSON。待复核题目包（数据）：${first.slice(0,60000)}`)
      const exercise=parseExercise(reviewed,lessonId,'blank')
      if(exercise.quiz?.kind!==kind)throw new Error('模型未返回所选测验题型，请重试。')
      if(data.value.exercises.some(item=>item.lessonId===lessonId&&item.title===exercise.title))throw new Error('生成题目重名，请重试。')
      await addExercise(exercise)
      selectedExerciseId.value=exercise.id
      return exercise
    }finally{quizBusy.value[lessonId]=false}
  }
  async function submitQuiz(id:string,answer:string|string[]){
    if(quizBusy.value[id])throw new Error('正在评分，请稍候。')
    const exercise=data.value.exercises.find(item=>item.id===id)
    if(!exercise?.quiz)throw new Error('测验题不存在。')
    validateQuizAnswer(exercise.quiz,answer)
    const fingerprint=JSON.stringify([exercise.statement,exercise.quiz])
    quizBusy.value[id]=true
    try{
      const result=exercise.quiz.kind==='short'?parseShortGrade(await requestResearchGeneration(gradingPrompt(exercise.statement,exercise.quiz,answer as string)),exercise.quiz,answer as string):gradeObjective(exercise.quiz,answer as string[])
      await update(current=>{
        const latest=current.exercises.find(item=>item.id===id)
        if(!latest||JSON.stringify([latest.statement,latest.quiz])!==fingerprint)throw new Error('题目已删除或修改，本次评分不再应用。')
        return {...current,quizAttempts:{...current.quizAttempts,[id]:[...(current.quizAttempts?.[id]??[]),result]},completedExercises:result.passed?[...new Set([...current.completedExercises,id])]:current.completedExercises.filter(item=>item!==id),completedExerciseLessons:{...current.completedExerciseLessons,[id]:exercise.practiceSetId?'':exercise.lessonId}}
      })
      return result
    }finally{quizBusy.value[id]=false}
  }
  async function setExerciseCompleted(id: string, completed: boolean) {
    await update(current => {
      const exercise = current.exercises.find(item => item.id === id)
      if (!exercise) throw new Error('题目已被删除。')
      if(exercise.toolTask&&completed&&!current.toolEvidence?.[id]?.text.trim())throw new Error('请先保存实际操作证据。')
      const ids = current.completedExercises ?? []
      return { ...current, completedExercises: completed ? [...new Set([...ids, id])] : ids.filter(item => item !== id), completedExerciseLessons: { ...current.completedExerciseLessons, [id]: exercise.practiceSetId || exercise.source === 'builtin' ? '' : exercise.lessonId } }
    })
  }
  async function saveToolEvidence(id:string,text:string){
    if(!data.value.exercises.find(e=>e.id===id)?.toolTask)throw new Error('工具任务不存在。')
    if(!text.trim()||text.length>18000)throw new Error('请填写 1 至 18000 字的实际操作记录。')
    await update(current=>({...current,toolEvidence:{...current.toolEvidence,[id]:{text,updatedAt:Date.now()}},completedExercises:current.completedExercises.filter(value=>value!==id)}))
  }
  function generateExercise(lessonId: string, options: {tier?:ExerciseTier; scope?:ExerciseKnowledgeScope; direction?:string; learnedLessons?:LearnedKnowledgeLesson[]; customPrompt?:string; initial?:boolean} = {}): Promise<GeneratedExercise> {
    const pending = generationRequests.get(lessonId)
    if (pending) return pending
    const lesson = learningPlans.allLessons.find(item => item.id === lessonId)
    const entry=curriculumEntry(lessonId)
    if (!lesson&&!entry) return Promise.reject(new Error('知识点已不存在。'))
    const tier = options.tier ?? learningPlans.tierFor(lessonId) ?? (lesson?defaultExerciseTier(lesson):'function')
    const mode:ExerciseMode = tier === 'function' ? 'fill' : 'blank'
    const titles = data.value.exercises.filter(item => !item.practiceSetId&&exerciseCovers(item,lessonId)).map(item => item.title)
    generationStatus.value[lessonId] = {busy:true,phase:'design',error:''}
    const operation = (async () => {
      try {
        generationStatus.value[lessonId].phase = 'knowledge'
        let basePrompt:string
        const card=knowledgeCardContext(lessonId)??(learningPlans.pointFor(lessonId)?.point.card?await materialFor(lessonId):undefined)
        if(entry||card){
          basePrompt=catalogExercisePrompt(entry?.topic.name??lesson!.name,entry?.module.name??lesson!.category,entry?.group.name??'当前知识点',tier,options.direction??'',options.scope??'current',options.learnedLessons??[])
          if(card)basePrompt+=`\n当前知识卡片（资料）：${card}`
          if(options.scope==='learned')for(const learned of options.learnedLessons??[]){const context=learned.id?knowledgeCardContext(learned.id):undefined;if(context)basePrompt+=`\n已学知识卡片（资料）：${context}`}
        }else{
        const tutorial = learningPlans.tutorialFor(lessonId)
        if(!tutorial)throw new Error('当前知识点没有教程，无法根据教程出题。')
        const knowledgeStore=useTutorialKnowledgeStore()
        const current=await knowledgeStore.ensure(lesson!,tutorial)
        const learned: {name:string;knowledge:typeof current}[]=[]
        if(options.scope==='learned')for(const item of learningPlans.allLessons.filter(item=>item.id!==lessonId&&options.learnedLessons?.some(learned=>learned.id?learned.id===item.id:learned.name===item.name))){
          const previous=learningPlans.tutorialFor(item.id)
          if(previous)learned.push({name:item.name,knowledge:await knowledgeStore.ensure(item,previous)})
        }
        basePrompt = exercisePrompt(lesson!, mode, options.direction ?? '', tier, tutorial, options.scope ?? 'current', options.learnedLessons ?? [], {current,learned})
        }
        const prompt = basePrompt + (options.customPrompt?.trim() ? `\n用户补充的出题要求：\n${options.customPrompt.trim()}` : '')
        const exercise = await generateReviewedExercise(prompt, lessonId, mode, tier, titles, phase => {generationStatus.value[lessonId].phase = phase})
        // Publish only a reviewed package, preserving append order and initial counts together.
        await update(current => ({...current,exercises:[...current.exercises,exercise],initialExerciseCounts: options.initial ? {...current.initialExerciseCounts,[lessonId]:(current.initialExerciseCounts[lessonId]??0)+1} : current.initialExerciseCounts}))
        generationStatus.value[lessonId].exerciseId = exercise.id
        generationStatus.value[lessonId].phase = 'files'
        try {
          const file = entry?await createCatalogExerciseFiles(exercise):await createGeneratedExerciseFiles(lesson!, exercise)
          await setExercisePath(exercise.id, file.path)
          exercise.path = file.path
        } catch (cause) {
          // The valid question survives a filesystem failure; opening code retries just file creation.
          generationStatus.value[lessonId].error = `题目已保存，练习文件未创建：${String(cause)}。点击“创建练习代码”可重试。`
        }
        generationStatus.value[lessonId].phase = 'ready'
        return exercise
      } catch (cause) {
        generationStatus.value[lessonId].phase = 'error'
        generationStatus.value[lessonId].error = String(cause)
        throw cause
      } finally {generationStatus.value[lessonId].busy=false;generationRequests.delete(lessonId)}
    })()
    generationRequests.set(lessonId, operation)
    return operation
  }
  function ensureInitialExercises(lessonId: string): Promise<void> {
    const pending = initialRequests.get(lessonId)
    if (pending) return pending
    if ((data.value.initialExerciseCounts?.[lessonId] ?? 0) >= 3) return Promise.resolve()
    const lesson = learningPlans.allLessons.find(item => item.id === lessonId)
    if (!lesson) return Promise.resolve()
    initialGeneration.value[lessonId] = { busy: true, error: '' }
    const operation = (async () => {
      try {
        while ((data.value.initialExerciseCounts?.[lessonId] ?? 0) < 3) {
          const index = data.value.initialExerciseCounts?.[lessonId] ?? 0
          const tier = learningPlans.tierFor(lesson.id) ?? defaultExerciseTier(lesson)
          const directions = tier === 'function' ? ['核心操作', '同一操作的参数变体', '组合两项已学操作'] : ['建立基线', '比较模型设置', '小型应用复现']
          await generateExercise(lessonId, {tier,direction:directions[index],initial:true})
        }
      } catch (cause) {
        initialGeneration.value[lessonId].error = `初始习题生成未完成：${String(cause)}。已生成题目保留，可重试补齐。`
      } finally { initialGeneration.value[lessonId].busy = false; initialRequests.delete(lessonId) }
    })()
    initialRequests.set(lessonId, operation)
    return operation
  }
  async function ensureCatalog() {
    await update(current => current.catalogVersion === 2 ? current : { ...current, catalogVersion: 2, exercises: upgradeExampleTemplates([...current.exercises, ...(!current.catalogVersion ? builtinExamples().filter(example => !current.exercises.some(item => item.id === example.id)) : [])]) })
  }
  async function addGeneratedExercise(raw: string, lessonId: string, mode: ExerciseMode, tier?: ExerciseTier) {
    const exercise = parseExercise(raw, lessonId, mode, tier)
    await addExercise(exercise)
    return exercise
  }
  async function editExercise(id: string, raw: string, mode: ExerciseMode) {
    const existing = data.value.exercises.find(item => item.id === id)
    if (!existing) throw new Error('题目已被删除。')
    const validated = parseExercise(raw, existing.lessonId, mode)
    await update(current => ({ ...current,quizAttempts:existing.quiz?{...current.quizAttempts,[id]:[]}:current.quizAttempts,completedExercises:existing.quiz||existing.practiceSetId?current.completedExercises.filter(value=>value!==id):current.completedExercises,exercises: current.exercises.map(item => item.id === id ? { ...validated, id, practiceSetId:item.practiceSetId,createdAt: item.createdAt, source: item.source, path:item.practiceSetId?undefined:item.path } : item) }))
  }
  async function removeExercises(ids: string[]) {
    const chosen = new Set(ids)
    await update(current => ({...current,exercises:current.exercises.filter(item => item.source === 'builtin' || !chosen.has(item.id))}))
    if (!data.value.exercises.some(item=>item.id===selectedExerciseId.value)) { selectedExerciseId.value=''; practicePage.value='detail' }
  }
  async function removeExercise(id: string) {
    await update(current=>({...current,exercises:current.exercises.filter(item=>item.id!==id)}))
    if(selectedExerciseId.value===id){selectedExerciseId.value='';practicePage.value='detail'}
  }
  async function shiftExercises(ids: string[], direction: -1 | 1) {
    const chosen = new Set(ids)
    await update(current => {
      const groups = new Map<string, GeneratedExercise[]>()
      for (const item of current.exercises) if(item.source !== 'builtin') { const items=groups.get(item.practiceSetId??item.lessonId)??[];items.push(item);groups.set(item.practiceSetId??item.lessonId,items) }
      for (const items of groups.values()) {
        if(direction===-1) { for(let i=1;i<items.length;i++) if(chosen.has(items[i].id)&&!chosen.has(items[i-1].id)) [items[i-1],items[i]]=[items[i],items[i-1]] }
        else { for(let i=items.length-2;i>=0;i--) if(chosen.has(items[i].id)&&!chosen.has(items[i+1].id)) [items[i],items[i+1]]=[items[i+1],items[i]] }
      }
      const positions=new Map<string,number>()
      return {...current,exercises:current.exercises.map(item=>{if(item.source==='builtin')return item;const i=positions.get(item.practiceSetId??item.lessonId)??0;positions.set(item.practiceSetId??item.lessonId,i+1);return groups.get(item.practiceSetId??item.lessonId)![i]})}
    })
  }
  async function reorderExercise(lessonId: string, draggedId: string, targetId: string, placement: 'before' | 'after' = 'before') {
    await update(current => {
      const items = current.exercises.filter(item => item.lessonId === lessonId)
      const from = items.findIndex(item => item.id === draggedId), to = items.findIndex(item => item.id === targetId)
      if (from < 0 || to < 0 || from === to) return current
      const [moved] = items.splice(from, 1); items.splice(items.findIndex(item => item.id === targetId) + (placement === 'after' ? 1 : 0), 0, moved)
      let index = 0
      return { ...current, exercises: current.exercises.map(item => item.lessonId === lessonId ? items[index++] : item) }
    })
  }
  async function setExercisePath(id: string, path: string) { await update(current => ({ ...current, exercises: current.exercises.map(item => item.id === id ? { ...item, path } : item),practiceSets:current.practiceSets?.map(set=>set.batch?{...set,batch:{...set.batch,slots:set.batch.slots.map(slot=>slot.exerciseId===id?{...slot,error:undefined}:slot)}}:set) })) }
  async function addPlan(plan: TrainingPlan) { await update(current => ({ ...current, plans: [plan, ...current.plans] })) }
  async function setNodeSkipped(id: string, skipped: boolean) { await update(current => ({ ...current, skippedNodes: skipped ? [...new Set([...current.skippedNodes, id])] : current.skippedNodes.filter(item => item !== id) })) }
  async function setNodeReviewed(id: string, reviewed: boolean) { await update(current => ({ ...current, reviewedNodes: reviewed ? [...new Set([...current.reviewedNodes, id])] : current.reviewedNodes.filter(item => item !== id) })) }
  function isKnowledgeSelfMastered(id: string) { return data.value.selfMasteredKnowledge?.includes(id) ?? false }
  async function setKnowledgeSelfMastered(id: string, mastered: boolean) {
    if (!curriculumEntry(id) && !learningPlans.allLessons.some(lesson => lesson.id === id)) throw new Error('请选择有效的知识点。')
    await update(current => {
      const ids = current.selfMasteredKnowledge ?? []
      return { ...current, selfMasteredKnowledge: mastered ? [...new Set([...ids, id])] : ids.filter(item => item !== id) }
    })
  }
  async function workspacePathChanged(oldPath: string, newPath?: string) {
    const normalized = oldPath.replace(/\\/g, '/').toLowerCase()
    await update(current => {
    let changed = false
    const exercises = current.exercises.map(item => {
      const path = item.path?.replace(/\\/g, '/').toLowerCase()
      if (!path || (path !== normalized && !path.startsWith(`${normalized}/`))) return item
      changed = true
      return { ...item, path: newPath ? `${newPath}${item.path!.slice(oldPath.length)}` : undefined }
    })
    return changed ? { ...current, exercises } : current
    })
  }
  async function toggleStage(planId: string, index: number) {
    const key = `${planId}:${index}`
    await update(current => ({ ...current, completedStages: current.completedStages.includes(key) ? current.completedStages.filter(item => item !== key) : [...current.completedStages, key] }))
  }
  return { data,isKnowledgeSelfMastered,setKnowledgeSelfMastered,knowledgeFocus,reorderKnowledgeExercises,ensureKnowledgeBank,saveToolEvidence,practiceSets,setExercises,createPracticeSet,renamePracticeSet,deletePracticeSet,generatePracticeBatch,stopPracticeBatch,discardPracticeBatch,supplementStatus,quizBusy,generateQuiz,submitQuiz,generationStatus, generateExercise, initialGeneration, passedLessons, passedNodes, completedCount, setExerciseCompleted, ensureInitialExercises, selectedPracticeNodeId, selectedExerciseId, practicePage, moduleId, ensureCatalog, addExercise, addGeneratedExercise, editExercise, removeExercise, removeExercises, shiftExercises, reorderExercise, setExercisePath, addPlan, toggleStage, workspacePathChanged, setNodeSkipped, setNodeReviewed }
})

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useResearchWorkspaceStore, import.meta.hot))



