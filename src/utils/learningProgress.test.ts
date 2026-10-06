import { expect, it } from 'vitest'
import { summarizeLearningProgress, type LearningProgressInput } from './learningProgress'
import type { ResearchPracticeNode } from '../data/researchPracticeTree'
const lesson=(id:string,prerequisites:string[]=[]):ResearchPracticeNode=>({id,name:id,summary:'',kind:'lesson',prerequisites})
const input=(overrides:Partial<LearningProgressInput>={}):LearningProgressInput=>({nodes:[lesson('a'),lesson('b',['a']),lesson('c',['b'])],passedLessons:[],passedNodes:[],skipped:[],started:[],completed:{},...overrides})
it('keeps skips separate from completion and includes cumulative credit for deleted questions',()=>{
 const summary=summarizeLearningProgress(input({passedLessons:['a','outside-plan'],skipped:['b'],completed:{a:4,b:1,'outside-plan':99}}))
 expect(summary).toMatchObject({total:3,passed:1,completed:5,skipped:1,locked:0})
 expect(summary.next).toMatchObject({node:{id:'c'},remaining:3,skipped:false})
})
it('prefers ongoing unlocked work and never recommends a locked lesson',()=>{
 const summary=summarizeLearningProgress(input({nodes:[lesson('a'),lesson('b',['a']),lesson('d')],started:['b','d'],completed:{b:2,d:1}}))
 expect(summary.next).toMatchObject({node:{id:'d'},remaining:2})
 expect(summary.locked).toBe(1)
 const skipped=summarizeLearningProgress(input({nodes:[lesson('a')],skipped:['a'],completed:{a:2}}))
 expect(skipped.next).toMatchObject({node:{id:'a'},remaining:1,skipped:true})
})
it('recommends an available project only after the current lessons pass',()=>{
 const project:ResearchPracticeNode={id:'p',name:'project',summary:'',kind:'project',prerequisites:['a']}
 const summary=summarizeLearningProgress(input({nodes:[lesson('a'),project],passedLessons:['a'],passedNodes:['a'],completed:{a:3}}))
 expect(summary.next).toBeUndefined()
 expect(summary.project?.id).toBe('p')
 expect(summarizeLearningProgress(input({nodes:[lesson('a'),project],passedLessons:['a'],passedNodes:['a','p']})).project).toBeUndefined()
 expect(summarizeLearningProgress(input({nodes:[]}))).toMatchObject({total:0,passed:0,completed:0,next:undefined,project:undefined})
})
