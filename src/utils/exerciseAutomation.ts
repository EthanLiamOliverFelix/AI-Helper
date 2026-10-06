import { parseExercise, requestResearchGeneration, type ExerciseMode, type ExerciseTier, type GeneratedExercise } from './researchGeneration'

export type GenerationPhase = 'knowledge' | 'design' | 'review' | 'repair' | 'files' | 'ready' | 'error'
export const GENERATION_PHASE_LABELS: Record<GenerationPhase, string> = { knowledge:'准备教程知识摘要', design:'设计题目与验收标准', review:'复核题面与检查脚本', repair:'自动修正生成内容', files:'创建练习文件', ready:'练习已准备好', error:'生成未完成' }

export function validateAutomatedExercise(exercise: GeneratedExercise, titles: string[]) {
  if(exercise.quiz)throw new Error('代码出题流程不能返回测验题，请使用测验生成入口。')
  if (titles.includes(exercise.title)) throw new Error('题目与已有题目重名，需要设计不同任务。')
  if (!exercise.acceptance?.length) throw new Error('需要由 AI 制定具体验收标准。')
  if (exercise.tier === 'function' && exercise.verification !== 'auto') throw new Error('函数补全必须提供自动检查脚本。')
  if (exercise.verification === 'auto') {
    if (!/from\s+solution\s+import\s+|import\s+solution\b/.test(exercise.tests)) throw new Error('检查脚本必须导入 solution 中的用户实现。')
    if (!/^\s*assert\s+(?!True\b|1\s*(?:#.*)?$)/m.test(exercise.tests)) throw new Error('检查脚本需要真实断言，不能只打印结果或恒定通过。')
    const functions = [...exercise.starter.matchAll(/^def\s+(\w+)\s*\(/gm)].map(match => match[1])
    for (const name of functions) if (!new RegExp(`\\b${name}\\s*\\(`).test(exercise.tests)) throw new Error(`检查脚本没有调用用户函数 ${name}。`)
  } else if (exercise.verification !== 'self') throw new Error('需要自动决定验收方式。')
}

/** Design, independently review and repair invalid packages before publishing. */
export async function generateReviewedExercise(prompt: string, lessonId: string, mode: ExerciseMode, tier: ExerciseTier, titles: string[], progress: (phase: GenerationPhase) => void = () => {}) {
  let request = `${prompt}\n已有题目：${JSON.stringify(titles)}。设计不同任务，避免重复题名和完全相同的实现要求。`
  let reviewed = false
  let lastError = ''
  progress('design')
  for (let attempt = 0; attempt < 4; attempt++) {
    const raw = await requestResearchGeneration(request)
    try {
      const exercise = parseExercise(raw, lessonId, mode, tier)
      validateAutomatedExercise(exercise, titles)
      if (reviewed) return exercise
      reviewed = true
      progress('review')
      request = `${prompt}\n你现在是独立验收审查者。复核下面的题目包：题面清晰且分段、接口与 starter 一致、acceptance 每一项均能从题面推出、check.py 调用用户函数并覆盖每个明确目标。修复缺漏和错误，包括形状、类型、数值、设备等；不能实现答案、只打印、恒定通过或检验题面外的要求。代码异常保留原始 traceback。开放任务也由你确定可检查项及主观复盘依据。不要把验收责任交给用户。返回修正后的完整 JSON，保持字段格式，不输出审查说明。\n已有题名：${JSON.stringify(titles)}\n题目包：${raw}`
    } catch (error) {
      lastError = String(error)
      progress('repair')
      request = `${prompt}\n请自动修复以下题目包的问题：${lastError}\n保持原本任务意图，同时复核所有验收目标与检查脚本，返回完整 JSON。\n已有题名：${JSON.stringify(titles)}\n待修复内容：${raw.slice(0, 60000)}`
    }
  }
  throw new Error(`自动修正后仍未获得有效题目：${lastError || '验收复核未完成'}。可以一键重试。`)
}
