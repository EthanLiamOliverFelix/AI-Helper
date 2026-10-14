import { parseQuiz } from './knowledgeQuiz'
import { KNOWLEDGE_FIELDS } from './tutorialKnowledge'

export const LEARNING_RECORD_KEYS = ['learning-plans', 'research-learning', 'research-workspace', 'tutorial-knowledge'] as const
export type LearningRecordKey = typeof LEARNING_RECORD_KEYS[number]
export interface LearningRecord {
  format: 'ai-helper-learning-record'
  version: 1
  exportedAt: string
  data: Record<LearningRecordKey, Record<string, any>>
}
const defaults = {
  'learning-plans': { version: 1, plans: [] },
  'research-learning': { version: 1, started: [], reviewed: [], files: {} },
  'research-workspace': { catalogVersion: 0, foundationVersion: 0, exercises: [], plans: [], completedStages: [], reviewedNodes: [], skippedNodes: [], completedExercises: [], completedExerciseLessons: {}, initialExerciseCounts: {}, selfMasteredKnowledge: [], quizAttempts: {} },
  'tutorial-knowledge': { records: {} },
}
function object(value: any): Record<string, any> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('学习记录的对象格式不正确。')
  return value
}
function strings(value: any) {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) throw new Error('学习记录的列表格式不正确。')
}
// Local file addresses cannot be reused on another device. Preserve stable IDs instead.
function portable(value: any): any {
  if (Array.isArray(value)) return value.map(portable)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([key]) => !['path', 'workspacePath', 'files'].includes(key)).map(([key, item]) => [key, portable(item)]))
  return value
}
export function createLearningRecord(read: (key: LearningRecordKey) => unknown): LearningRecord {
  const data = Object.fromEntries(LEARNING_RECORD_KEYS.map(key => [key, portable(read(key) ?? defaults[key])])) as LearningRecord['data']
  data['research-learning'].files = {}
  return parseLearningRecord(JSON.stringify({ format: 'ai-helper-learning-record', version: 1, exportedAt: new Date().toISOString(), data }))
}
export function parseLearningRecord(raw: string): LearningRecord {
  if (raw.length > 50 * 1024 * 1024) throw new Error('学习记录超过 50 MB，请缩小导出范围。')
  let record: any
  try { record = JSON.parse(raw.replace(/^\uFEFF/, '')) } catch { throw new Error('学习记录不是有效的 JSON 文件。') }
  object(record)
  if (record.format !== 'ai-helper-learning-record' || record.version !== 1) throw new Error('学习记录格式或版本不支持。')
  if (typeof record.exportedAt !== 'string' || !Number.isFinite(Date.parse(record.exportedAt))) throw new Error('学习记录的导出时间无效。')
  const data = object(record.data)
  if (Object.keys(data).length !== LEARNING_RECORD_KEYS.length || LEARNING_RECORD_KEYS.some(key => !Object.prototype.hasOwnProperty.call(data, key))) throw new Error('学习记录缺少必要数据或包含不支持的项目。')
  for (const key of LEARNING_RECORD_KEYS) object(data[key])
  const plans = data['learning-plans'].plans
  if (!Array.isArray(plans)) throw new Error('学习计划格式无效。')
  const ids = new Set<string>()
  function identifier(id: any) { if (typeof id !== 'string' || !id || ids.has(id)) throw new Error('学习记录包含无效或重复编号。'); ids.add(id) }
  for (const plan of plans) {
    object(plan); identifier(plan.id)
    if (!plan.id.startsWith('user-plan:') || typeof plan.name !== 'string' || !Array.isArray(plan.modules) || !Array.isArray(plan.tree)) throw new Error('自建计划格式无效。')
    const modules = new Map<string, any>()
    for (const module of plan.modules) {
      object(module); identifier(module.id); modules.set(module.id, module)
      if (typeof module.name !== 'string' || !Array.isArray(module.points)) throw new Error('学习模块格式无效。')
      if (module.childOrder !== undefined) strings(module.childOrder)
      for (const point of module.points) {
        object(point); const lesson = object(point.lesson); identifier(lesson.id)
        for (const field of ['name', 'objective', 'explanation', 'hint', 'starter', 'check']) if (typeof lesson[field] !== 'string') throw new Error('知识点字段不完整。')
        strings(lesson.prerequisites); strings(lesson.tags)
        const tutorial = object(point.tutorial)
        if (!Array.isArray(tutorial.sections) || !Array.isArray(tutorial.sources)) throw new Error('知识卡片格式无效。')
        strings(tutorial.pitfalls); object(tutorial.summary)
        for (const section of tutorial.sections) { object(section); for (const field of ['title', 'body']) if (typeof section[field] !== 'string') throw new Error('教程章节格式无效。') }
        for (const field of ['operations', 'concepts', 'formula']) if (typeof tutorial.summary[field] !== 'string') throw new Error('教程总结格式无效。')
        for (const source of tutorial.sources) { object(source); if (typeof source.title !== 'string' || typeof source.url !== 'string') throw new Error('学习链接格式无效。') }
        if (point.card) { object(point.card); strings(point.card.knowledge); strings(point.card.acceptance); if (!Array.isArray(point.card.sources)) throw new Error('知识卡片链接格式无效。') }
      }
    }
    for (const module of plan.modules) {
      const visited = new Set<string>([module.id]); let parent = module.parentId
      while (parent) { if (!modules.has(parent) || visited.has(parent)) throw new Error('模块目录包含缺失父级或循环。'); visited.add(parent); parent = modules.get(parent).parentId }
    }
  }
  const progress = data['research-learning']; strings(progress.started); strings(progress.reviewed)
  const workspace = data['research-workspace']
  for (const key of ['completedStages', 'reviewedNodes', 'skippedNodes', 'completedExercises']) strings(workspace[key])
  if (workspace.selfMasteredKnowledge !== undefined) strings(workspace.selfMasteredKnowledge)
  object(workspace.completedExerciseLessons); object(workspace.initialExerciseCounts)
  if (!Array.isArray(workspace.exercises) || !Array.isArray(workspace.plans)) throw new Error('练习记录格式无效。')
  const exerciseIds = new Set<string>()
  for (const exercise of workspace.exercises) {
    object(exercise)
    if (typeof exercise.id !== 'string' || exerciseIds.has(exercise.id)) throw new Error('题目编号无效或重复。')
    exerciseIds.add(exercise.id)
    for (const key of ['lessonId', 'title', 'statement', 'starter', 'tests']) if (typeof exercise[key] !== 'string') throw new Error('题目字段不完整。')
    strings(exercise.requirements); strings(exercise.hints)
    if (exercise.quiz) parseQuiz(exercise.quiz)
    for (const key of ['acceptance', 'observations']) if (exercise[key] !== undefined) strings(exercise[key])
  }
  for (const attempts of Object.values(object(workspace.quizAttempts ?? {}))) {
    if (!Array.isArray(attempts)) throw new Error('作答记录格式无效。')
    for (const attempt of attempts) {
      object(attempt)
      if (typeof attempt.answer !== 'string') strings(attempt.answer)
      if (typeof attempt.score !== 'number' || attempt.score < 0 || attempt.score > 100 || typeof attempt.passed !== 'boolean' || typeof attempt.createdAt !== 'number') throw new Error('作答记录分数或状态无效。')
    }
  }
  for (const plan of workspace.plans) { object(plan); if (!Array.isArray(plan.stages)) throw new Error('训练计划格式无效。'); for (const stage of plan.stages) { object(stage); strings(stage.tasks); for (const field of ['title', 'goal', 'check']) if (typeof stage[field] !== 'string') throw new Error('训练阶段格式无效。') } }
  for (const knowledge of Object.values(object(data['tutorial-knowledge'].records))) { const item = object(knowledge); for (const field of KNOWLEDGE_FIELDS) strings(item[field]); if (!Array.isArray(item.sources) || typeof item.sourceKey !== 'string') throw new Error('知识摘要格式无效。') }
  // Sanitize imported paths as well, even when a file was edited manually.
  const clean = portable(record) as LearningRecord
  clean.data['research-learning'].files = {}
  return clean
}
export function learningRecordSummary(record: LearningRecord) {
  return { plans: record.data['learning-plans'].plans.length, knowledge: record.data['learning-plans'].plans.reduce((sum: number, plan: any) => sum + plan.modules.reduce((count: number, module: any) => count + module.points.length, 0), 0), exercises: record.data['research-workspace'].exercises.length, mastered: record.data['research-workspace'].selfMasteredKnowledge?.length ?? 0 }
}
