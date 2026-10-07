import type { QuizKind } from './knowledgeQuiz'
import type { ExerciseTier } from './researchGeneration'
export interface PracticeBatch {
 category:'quiz'|'code'; kind:QuizKind; count:number; direction:string; tier?:ExerciseTier;
 slots:{state:'pending'|'success'|'error';exerciseId?:string;error?:string}[]
}
export interface PracticeSet {id:string;planId:string;lessonId:string;name:string;createdAt:number;batch?:PracticeBatch}
export function validatePracticeBatch(category:string,count:number){
 if(!['quiz','code'].includes(category)||!Number.isInteger(count)||count<1||count>(category==='code'?3:10))throw new Error(category==='code'?'编码题每批只能生成 1–3 道。':'非编码题每批只能生成 1–10 道。')
}
