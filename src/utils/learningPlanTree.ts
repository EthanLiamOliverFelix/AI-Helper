import type {UserLearningPlan,UserLearningModule} from './learningPlanGeneration'
export interface PlanEntry {id:string;name:string;kind:'module'|'point';parentId:string;depth:number;count:number}
export function planChildren(plan:UserLearningPlan,parentId=''):PlanEntry[]{
 const modules=plan.modules.filter(item=>(item.parentId??'')===parentId).map(item=>({id:item.id,name:item.name,kind:'module' as const,parentId,depth:0,count:modulePointCount(plan,item.id)}))
 const points=plan.modules.find(item=>item.id===parentId)?.points.map(point=>({id:point.lesson.id,name:point.lesson.name,kind:'point' as const,parentId,depth:0,count:0}))??[]
 const entries=[...modules,...points],order=plan.modules.find(item=>item.id===parentId)?.childOrder??[]
 const ranks=new Map(entries.map((entry,index)=>[entry.id,index]))
 return entries.sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?order.length+ranks.get(a.id)!:ai)-(bi<0?order.length+ranks.get(b.id)!:bi)})
}
export function modulePointCount(plan:UserLearningPlan,id:string,seen=new Set<string>()):number{
 if(seen.has(id))return 0;seen.add(id)
 return (plan.modules.find(module=>module.id===id)?.points.length??0)+plan.modules.filter(module=>module.parentId===id).reduce((sum,module)=>sum+modulePointCount(plan,module.id,seen),0)
}
export function planRows(plan:UserLearningPlan,collapsed=new Set<string>()):PlanEntry[]{
 const result:PlanEntry[]=[],seen=new Set<string>()
 function visit(parentId:string,depth:number){for(const item of planChildren(plan,parentId)){if(seen.has(item.id))continue;seen.add(item.id);result.push({...item,depth});if(item.kind==='module'&&!collapsed.has(item.id))visit(item.id,depth+1)}}
 visit('',0);return result
}
export function moduleLabel(plan:UserLearningPlan,module:UserLearningModule):string{
 const names=[module.name],seen=new Set([module.id]);let parent=module.parentId
 while(parent){if(seen.has(parent))break;seen.add(parent);const found=plan.modules.find(item=>item.id===parent);if(!found)break;names.unshift(found.name);parent=found.parentId}return names.join(' / ')
}
export function changePlanEntries(plan:UserLearningPlan,ids:string[],action:'up'|'down'|'delete'|'move',targetId=''):UserLearningPlan{
 const rows=planRows(plan),byId=new Map(rows.map(row=>[row.id,row])),selected=new Set(ids)
 if(!ids.length||ids.some(id=>!byId.has(id)))throw new Error('请选择当前计划内的模块或知识点。')
 // Selecting a folder includes its contents; nested selections are handled once.
 const top=ids.filter(id=>{let parent=byId.get(id)!.parentId;while(parent){if(selected.has(parent))return false;parent=byId.get(parent)?.parentId??''}return true})
 const removed=new Set<string>()
 function collect(id:string){removed.add(id);if(byId.get(id)?.kind==='module')for(const child of planChildren(plan,id))collect(child.id)}
 if(action==='delete')top.forEach(collect)
 if(action==='move'){
  if(targetId&&!plan.modules.some(module=>module.id===targetId))throw new Error('目标模块不存在。')
  if(!targetId&&top.some(id=>byId.get(id)?.kind==='point'))throw new Error('知识点需要放在模块内。')
  for(const id of top){let parent=targetId;while(parent){if(parent===id)throw new Error('不能将模块移到自身或子模块中。');parent=byId.get(parent)?.parentId??''}}
 }
 let modules=plan.modules.filter(module=>!removed.has(module.id)).map(module=>({...module,points:module.points.filter(point=>!removed.has(point.lesson.id)),childOrder:planChildren(plan,module.id).map(item=>item.id).filter(id=>!removed.has(id))}))
 if(action==='move'){
  const moved=rows.filter(row=>top.includes(row.id)&&row.parentId!==targetId)
  const moving=new Set(moved.map(row=>row.id))
  const points=plan.modules.flatMap(module=>module.points).filter(point=>moving.has(point.lesson.id))
  modules=modules.map(module=>({...module,parentId:moving.has(module.id)?targetId:module.parentId,points:[...module.points.filter(point=>!moving.has(point.lesson.id)),...(module.id===targetId?points.map(point=>({...point,lesson:{...point.lesson,category:module.name}})):[])],childOrder:[...module.childOrder.filter(id=>!moving.has(id)),...(module.id===targetId?moved.map(row=>row.id):[])]}))
 }else if(action==='up'||action==='down'){
  const effective=new Set(top)
  const reorder=(order:string[])=>{const indices=action==='up'?order.map((_,i)=>i):order.map((_,i)=>i).reverse();for(const i of indices){const j=i+(action==='up'?-1:1);if(effective.has(order[i])&&j>=0&&j<order.length&&!effective.has(order[j]))[order[i],order[j]]=[order[j],order[i]]}return order}
  for(const module of modules)module.childOrder=reorder(module.childOrder)
  const roots=reorder(planChildren(plan).map(item=>item.id));const ranks=new Map(roots.map((id,i)=>[id,i]))
  modules.sort((a,b)=>(ranks.get(a.id)??roots.length)-(ranks.get(b.id)??roots.length))
 }
 // Keep legacy consumers of module.points in the same order as the directory.
 for(const module of modules)module.points.sort((a,b)=>module.childOrder.indexOf(a.lesson.id)-module.childOrder.indexOf(b.lesson.id))
 return {...plan,modules,tree:plan.tree.filter(node=>!removed.has(node.lessonId)).map(node=>({...node,prerequisites:node.prerequisites.filter(id=>!removed.has(id))}))}
}
