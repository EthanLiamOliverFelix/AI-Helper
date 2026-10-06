import type { WorkbenchTab } from '../stores/workbenchStore'
import type { GeneratedExercise } from '../utils/researchGeneration'

export function researchCodeTabTitle(tab: WorkbenchTab, exercises: GeneratedExercise[]): string {
  if (tab.kind === 'ai' && tab.context) return `${experimentContextTitle(tab.context.path, tab.context.title, exercises)} · AI`
  if (tab.kind !== 'code' || !tab.context?.path) return tab.title
  const normalize = (path: string) => path.replace(/\\/g, '/').toLowerCase()
  const path = normalize(tab.context.path)
  return exercises.find(exercise => exercise.path && normalize(exercise.path) === path)?.title ?? tab.title
}

export function experimentContextTitle(path: string | undefined, fallback: string, exercises: GeneratedExercise[]): string {
  const normalize = (value: string) => value.replace(/\\/g, '/').toLowerCase()
  return (path ? exercises.find(exercise => exercise.path && normalize(exercise.path) === normalize(path))?.title : undefined) || fallback
}
