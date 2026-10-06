import { practiceNodeLocked, type ResearchPracticeNode } from '../data/researchPracticeTree'
export interface LearningProgressInput {
 nodes:ResearchPracticeNode[]; passedLessons:string[]; passedNodes:string[]; skipped:string[]; started:string[]; completed:Record<string,number>; targets?:Record<string,number>
}
export function summarizeLearningProgress(input:LearningProgressInput) {
 const lessons=input.nodes.filter(node=>node.kind==='lesson')
 const passed=new Set(input.passedLessons),skipped=new Set(input.skipped)
 const locked=(node:ResearchPracticeNode)=>practiceNodeLocked(node,input.passedLessons,input.passedNodes,input.skipped)
 const remaining=lessons.filter(node=>!passed.has(node.id))
 const candidates=remaining.filter(node=>!locked(node))
 const working=(node:ResearchPracticeNode)=>(input.completed[node.id]??0)>0||input.started.includes(node.id)
 const next=candidates.find(node=>!skipped.has(node.id)&&working(node))??candidates.find(node=>!skipped.has(node.id))??candidates[0]
 return {total:lessons.length,passed:lessons.filter(node=>passed.has(node.id)).length,
 completed:lessons.reduce((sum,node)=>sum+(input.completed[node.id]??0),0),
 skipped:remaining.filter(node=>skipped.has(node.id)).length,
 practicing:remaining.filter(node=>!skipped.has(node.id)&&working(node)).length,
 locked:remaining.filter(locked).length,
 next:next?{node:next,remaining:Math.max(0,(input.targets?.[next.id]??3)-(input.completed[next.id]??0)),skipped:skipped.has(next.id)}:undefined,
 project:remaining.length===0?input.nodes.find(node=>node.kind==='project'&&!input.passedNodes.includes(node.id)&&!skipped.has(node.id)&&!locked(node)):undefined}
}
