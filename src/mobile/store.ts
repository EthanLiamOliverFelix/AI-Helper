import { computed, ref } from 'vue'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { getDataCenterValue, saveDataCenterValue } from '../dataCenter'
import { createLearningRecord } from '../utils/learningRecord'
import { CURRICULUM_MODULES } from '../data/researchCatalog'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { knowledgeCardFor, KNOWLEDGE_SOURCES } from '../data/knowledgeCards'
import { foundationExercises, foundationRequiredIds } from '../data/foundationLessons'
import { exerciseCovers } from '../data/mvpLessons'
import { gradeObjective, parseQuiz, quizPrompt, type QuizKind } from '../utils/knowledgeQuiz'
import type { GeneratedExercise } from '../utils/researchGeneration'
import { parseKnowledgePoint, parsePlanJson, type UserLearningPlan } from '../utils/learningPlanGeneration'
import { customOverviewSnapshot, overviewPrompt, parseLearningOverview } from '../utils/learningOverview'
import { mobileGeneration, type MobileModelConfig } from './ai'

export const useMobileLearningStore = defineStore('mobile-learning', () => {
  const base = createLearningRecord(key => getDataCenterValue(key, undefined)).data
  const plans = ref<UserLearningPlan[]>(base['learning-plans'].plans)
  const workspace = ref(base['research-workspace'])
  if (!workspace.value.foundationVersion) {
    const old = new Set(workspace.value.exercises.map((item: GeneratedExercise) => item.id))
    workspace.value.exercises.push(...foundationExercises().filter(item => !old.has(item.id)))
    workspace.value.foundationVersion = 2
  }
  const planId = ref('builtin-research'), lessonId = ref(''), busy = ref(false)
  const selectedPlan = computed(() => plans.value.find(plan => plan.id === planId.value))
  const configValue = getDataCenterValue<any>('ai-config', {})
  const config = ref<MobileModelConfig>({ endpoint: 'https://api.openai.com/v1', model: '', apiKey: '', protocol: 'responses', ...(configValue.solution ?? configValue) })
  const rememberKey = ref(configValue.solution?.rememberApiKey ?? false)
  const modules = computed(() => selectedPlan.value ? selectedPlan.value.modules.map(module => ({ id: module.id, name: module.name, parentId: module.parentId ?? '', groups: [], points: module.points.map(point => ({ id: point.lesson.id, name: point.lesson.name })) })) : [...CURRICULUM_MODULES.map(module => ({ id: module.id, name: module.name, parentId: '', groups: module.groups, points: module.groups.flatMap(group => group.topics) })), { id: 'legacy-tensor', name: 'Tensor 基础 · 教程练习', parentId: '', groups: [], points: TENSOR_LESSONS.map(lesson => ({ id: lesson.id, name: lesson.name })) }])
  const points = computed(() => modules.value.flatMap(module => module.points))
  const selectedPoint = computed(() => points.value.find(point => point.id === lessonId.value))
  const pointData = computed(() => selectedPlan.value?.modules.flatMap(module => module.points).find(point => point.lesson.id === lessonId.value))
  const card = computed(() => {
    const builtin = knowledgeCardFor(lessonId.value)
    if (builtin) return { knowledge: builtin.knowledge, acceptance: builtin.acceptance, sources: builtin.sourceIds.map(id => KNOWLEDGE_SOURCES[id]) }
    const point = pointData.value
    if (point?.card) return point.card
    return { knowledge: point?.tutorial.sections.map(section => section.body) ?? [TENSOR_LESSONS.find(lesson => lesson.id === lessonId.value)?.explanation ?? '该知识点暂无知识卡片，可导入电脑端整理的学习记录。'], acceptance: point ? [point.lesson.objective] : [], sources: point?.tutorial.sources ?? [] }
  })
  function exercisesFor(id: string): GeneratedExercise[] { return workspace.value.exercises.filter((item: GeneratedExercise) => !item.toolTask && item.quiz && (item.lessonId === id || exerciseCovers(item, id))) }
  const exercises = computed(() => exercisesFor(lessonId.value))
  function mastered(id: string) { return workspace.value.selfMasteredKnowledge?.includes(id) ?? false }
  function passed(id: string) {
    if (mastered(id)) return true
    const required = foundationRequiredIds(id)
    return required ? required.every(question => workspace.value.completedExercises.includes(question)) : workspace.value.completedExercises.filter((question: string) => workspace.value.completedExerciseLessons[question] === id).length >= 3
  }
  const totals = computed(() => ({ total: points.value.length, passed: points.value.filter(point => passed(point.id)).length, mastered: points.value.filter(point => mastered(point.id)).length, questions: points.value.reduce((sum, point) => sum + exercisesFor(point.id).length, 0) }))
  let writes: Promise<void> = Promise.resolve()
  function updateWorkspace(change: (data: typeof workspace.value) => typeof workspace.value) {
    const operation = writes.catch(() => undefined).then(async () => { const next = change(workspace.value); await saveDataCenterValue('research-workspace', next); workspace.value = next })
    writes = operation; return operation
  }
  async function toggleMastered(id: string) { await updateWorkspace(data => ({ ...data, selfMasteredKnowledge: mastered(id) ? (data.selfMasteredKnowledge ?? []).filter((item: string) => item !== id) : [...new Set([...(data.selfMasteredKnowledge ?? []), id])] })) }
  async function submit(exercise: GeneratedExercise, answer: string | string[]) {
    if (!exercise.quiz || exercise.quiz.kind === 'short') throw new Error('随身版先支持客观题，请在电脑端提交简答题。')
    const result = gradeObjective(exercise.quiz, answer)
    await updateWorkspace(data => ({ ...data, quizAttempts: { ...data.quizAttempts, [exercise.id]: [...(data.quizAttempts?.[exercise.id] ?? []), result] }, completedExercises: result.passed ? [...new Set([...data.completedExercises, exercise.id])] : data.completedExercises.filter((id: string) => id !== exercise.id), completedExerciseLessons: { ...data.completedExerciseLessons, [exercise.id]: exercise.practiceSetId ? '' : exercise.lessonId } }))
    return result
  }
  async function generate(kind: QuizKind, direction: string) {
    if (busy.value || !selectedPoint.value) return
    const id = lessonId.value, name = selectedPoint.value.name, material = JSON.stringify(card.value)
    busy.value = true
    try {
      const prompt = quizPrompt(name, kind, material, direction, exercises.value.map(item => item.title))
      const first = await mobileGeneration(config.value, prompt)
      const raw = await mobileGeneration(config.value, `${prompt}\n独立复核答案、题面和选项，返回修正后的完整 JSON。待复核数据：${first.slice(0, 60000)}`)
      const value = parsePlanJson(raw), quiz = parseQuiz(value.quiz)
      if (quiz.kind !== kind || typeof value.title !== 'string' || !value.title.trim() || typeof value.statement !== 'string' || !value.statement.trim()) throw new Error('生成题目格式或题型不正确，未保存。')
      const exercise: GeneratedExercise = { id: crypto.randomUUID(), lessonId: id, title: value.title, statement: value.statement, quiz, requirements: [], hints: [], starter: '', tests: '', mode: 'blank', source: 'ai', createdAt: Date.now() }
      await updateWorkspace(data => ({ ...data, exercises: [...data.exercises, exercise] }))
      return exercise.id
    } finally { busy.value = false }
  }
  async function savePlans(next: UserLearningPlan[]) { await saveDataCenterValue('learning-plans', { version: 1, plans: next }); plans.value = next }
  async function createPlan(name: string) {
    if (!name.trim() || name.length > 100) throw new Error('请输入 1 至 100 字的计划名称。')
    const plan: UserLearningPlan = { id: `user-plan:${crypto.randomUUID()}`, name: name.trim(), requirement: '', prompt: '', modules: [], tree: [] }
    await savePlans([...plans.value, plan]); planId.value = plan.id; lessonId.value = ''
  }
  async function importPoint(raw: string, moduleName: string) {
    const plan = selectedPlan.value
    if (!plan || !moduleName.trim()) throw new Error('请选择自建计划并填写模块名称。')
    const point = parseKnowledgePoint(parsePlanJson(raw), moduleName.trim(), '手动 JSON 导入', '')
    const existing = plan.modules.find(module => module.name === moduleName.trim())
    const next = { ...plan, modules: existing ? plan.modules.map(module => module.id === existing.id ? { ...module, points: [...module.points, point] } : module) : [...plan.modules, { id: `user-module:${crypto.randomUUID()}`, name: moduleName.trim(), points: [point] }] }
    await savePlans(plans.value.map(item => item.id === plan.id ? next : item)); lessonId.value = point.lesson.id
  }
  async function analyze() {
    const plan = selectedPlan.value
    if (!plan || busy.value) return
    const snapshot = customOverviewSnapshot(plan, id => ({ selfMastered: mastered(id), passed: passed(id), total: exercisesFor(id).length, completed: exercisesFor(id).filter(item => workspace.value.completedExercises.includes(item.id)).length }))
    busy.value = true
    try {
      const overview = parseLearningOverview(await mobileGeneration(config.value, overviewPrompt(snapshot)), snapshot)
      await savePlans(plans.value.map(item => item.id === plan.id ? { ...item, overview } : item))
    } finally { busy.value = false }
  }
  async function saveModel() {
    await saveDataCenterValue('ai-config', { ...getDataCenterValue<any>('ai-config', {}), version: 2, solution: { ...config.value, rememberApiKey: rememberKey.value, apiKey: rememberKey.value ? config.value.apiKey : '' } })
  }
  async function persistForExport() { await writes; await saveDataCenterValue('research-workspace', workspace.value) }
  return { plans, workspace, planId, lessonId, selectedPlan, selectedPoint, modules, points, card, exercises, exercisesFor, mastered, passed, totals, busy, config, rememberKey, toggleMastered, submit, generate, createPlan, importPoint, analyze, saveModel, persistForExport }
})
if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useMobileLearningStore, import.meta.hot))
