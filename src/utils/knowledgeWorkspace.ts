import type { GeneratedExercise } from './researchGeneration'
export type ExerciseCategory = 'quiz' | 'code' | 'tool'
export function exerciseCategory(exercise: GeneratedExercise): ExerciseCategory {
  return exercise.quiz ? 'quiz' : exercise.toolTask ? 'tool' : 'code'
}
// Expose only the existing introduction, not the full tutorial.
export function learningBrief(name: string, tutorial?: string, explanation?: string): string {
  const intro = tutorial?.match(/^##\s*(?:这一节要学会什么|本节目标|学习目标)\s*\r?\n+([\s\S]*?)(?=\r?\n\s*\r?\n|\r?\n#|$)/m)?.[1]
  return (intro?.trim() || explanation?.trim() || `理解「${name}」的核心概念，并在练习中尝试应用。`)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '')
}
