import payload from './mvpContent.json'
import type { GeneratedExercise } from '../utils/researchGeneration'

export interface MvpChapter { id:string; title:string; text:string; assets:{name:string;url:string}[] }
const content = payload as unknown as {
  chapters:Record<string,MvpChapter>
  topics:Record<string,{chapterId:string;tutorial:string}>
  exercises:GeneratedExercise[]
}
export const MVP_EXERCISES = content.exercises
export const MVP_TOPICS = content.topics
export function mvpChapter(id:string){return content.chapters[content.topics[id]?.chapterId]}
export const MERGED_LEGACY_CHAPTERS:Record<string,string>={'tensor-create':'C04-chapter-02'}
export function exerciseCovers(exercise:GeneratedExercise,id:string){
  return exercise.lessonId===id||!!exercise.relatedLessonIds?.includes(id)||
    (exercise.source!=='builtin'&&!!MERGED_LEGACY_CHAPTERS[exercise.lessonId]&&MERGED_LEGACY_CHAPTERS[exercise.lessonId]===content.topics[id]?.chapterId)
}
export function mvpRequiredIds(id:string){
  const questions=MVP_EXERCISES.filter(e=>exerciseCovers(e,id))
  return questions.length?questions.map(e=>e.id):undefined
}
