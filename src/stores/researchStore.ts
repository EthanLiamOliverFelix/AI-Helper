import { computed, ref, watch } from 'vue'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { getDataCenterValue, saveDataCenterValue } from '../dataCenter'
import { useLearningPlanStore } from './learningPlanStore'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import type { DraftFileInfo } from '../types'
import { useResearchWorkspaceStore } from './researchWorkspaceStore'

export interface ResearchProgress {
  version: 1
  started: string[]
  reviewed: string[]
  files: Record<string, DraftFileInfo>
}

export function normalizeResearchProgress(value: Partial<ResearchProgress>, lessonIds = TENSOR_LESSONS.map(lesson => lesson.id)): ResearchProgress {
  const ids = new Set(lessonIds)
  return { version: 1, started: [...new Set((value.started ?? []).filter(id => ids.has(id)))], reviewed: [...new Set((value.reviewed ?? []).filter(id => ids.has(id)))], files: value.files ?? {} }
}

export const useResearchStore = defineStore('research', () => {
  const plans = useLearningPlanStore()
  const progress = ref(normalizeResearchProgress(getDataCenterValue<Partial<ResearchProgress>>('research-learning', {}), plans.allLessons.map(lesson => lesson.id)))
  const selectedId = ref(TENSOR_LESSONS[0].id)
  watch(selectedId,()=>{plans.selectedCatalogId=''}, {flush:'sync'})
  const selectedLesson = computed(() => plans.allLessons.find(lesson => lesson.id === selectedId.value) ?? TENSOR_LESSONS[0])
  async function update(next: ResearchProgress) {
    await saveDataCenterValue('research-learning', next)
    progress.value = next
  }
  async function recordFile(id: string, file: DraftFileInfo) {
    await update({ ...progress.value, started: [...new Set([...progress.value.started, id])], files: { ...progress.value.files, [id]: file } })
  }
  async function workspacePathChanged(oldPath: string, newPath: string) {
    await useResearchWorkspaceStore().workspacePathChanged(oldPath, newPath)
    const old = oldPath.replace(/\\/g, '/').toLowerCase()
    let changed = false
    const files = Object.fromEntries(Object.entries(progress.value.files).map(([id, file]) => {
      const current = file.path.replace(/\\/g, '/').toLowerCase()
      if (current !== old && !current.startsWith(`${old}/`)) return [id, file]
      changed = true
      return [id, { ...file, path: `${newPath}${file.path.slice(oldPath.length)}` }]
    })) as Record<string, DraftFileInfo>
    if (changed) await update({ ...progress.value, files })
  }
  async function workspacePathRemoved(path: string) {
    await useResearchWorkspaceStore().workspacePathChanged(path)
    const removed = path.replace(/\\/g, '/').toLowerCase()
    const files = Object.fromEntries(Object.entries(progress.value.files).filter(([, file]) => {
      const current = file.path.replace(/\\/g, '/').toLowerCase()
      return current !== removed && !current.startsWith(`${removed}/`)
    })) as Record<string, DraftFileInfo>
    if (Object.keys(files).length !== Object.keys(progress.value.files).length) await update({ ...progress.value, files })
  }
  async function toggleReviewed(id: string) {
    const reviewed = progress.value.reviewed.includes(id) ? progress.value.reviewed.filter(value => value !== id) : [...progress.value.reviewed, id]
    await update({ ...progress.value, reviewed })
  }
  return { progress, selectedId, selectedLesson, recordFile, workspacePathChanged, workspacePathRemoved, toggleReviewed }
})

if(import.meta.hot)import.meta.hot.accept(acceptHMRUpdate(useResearchStore,import.meta.hot))
