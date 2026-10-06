import type { GeneratedExercise } from './researchGeneration'

export function hasAutomaticCheck(exercise: GeneratedExercise): boolean {
  return exercise.verification === 'auto' || (exercise.verification !== 'self' && /^\s*assert\s+/m.test(exercise.tests))
}

export interface ExerciseCheckResult {
  status: 'passed' | 'failed' | 'error'
  output: string
}

export const ANSWER_ACCEPTANCE_GUIDANCE = '验收反馈：先在异常捕获之外调用用户函数，代码报错时保留原始 traceback，不包装、吞掉或改写运行异常。针对返回结果逐项验收每个明确目标（如是否返回张量、shape、dtype、device、元素值），每项失败用中文说明“未完成的目标、预期值、实际值”。类型不符合时报告“未返回张量”等具体原因，跳过依赖该类型的属性检查，避免 AttributeError 掩盖验收反馈。可收集所有可判断的失败项目，最后使用 assert not failures, "\\n".join(failures) 以非零状态结束；全通过时打印简洁通过信息。不要只打印结果就判定通过，不检验题面未要求的内容。'
