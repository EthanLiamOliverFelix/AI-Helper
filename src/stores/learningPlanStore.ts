import { useTutorialKnowledgeStore } from './tutorialKnowledgeStore'
import { useAiStore } from './aiStore'
import { invoke } from '@tauri-apps/api/core'
import { computed, ref, watch } from 'vue'
import { curriculumEntry } from '../data/researchCatalog'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { getDataCenterValue, saveDataCenterValue } from '../dataCenter'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { RESEARCH_TUTORIALS } from '../data/researchTutorials'
import { RESEARCH_PRACTICE_NODES, type ResearchPracticeNode } from '../data/researchPracticeTree'
import type { UserLearningPlan, UserKnowledgePoint } from '../utils/learningPlanGeneration'
import {changePlanEntries,planChildren,moduleLabel} from '../utils/learningPlanTree'
import type { LearningOverview } from '../utils/learningOverview'
export const BUILTIN_PLAN_ID='builtin-research'
export const useLearningPlanStore=defineStore('learning-plans',()=>{
  const saved=getDataCenterValue<{plans?:UserLearningPlan[]}>('learning-plans',{})
  const plans=ref<UserLearningPlan[]>(saved.plans??[]), selectedPlanId=ref(BUILTIN_PLAN_ID)
  const selectedCatalogId=ref('')
  const selectedCatalog=computed(()=>selectedPlanId.value===BUILTIN_PLAN_ID?curriculumEntry(selectedCatalogId.value):undefined)
  watch(selectedPlanId,()=>{selectedCatalogId.value=''})
  function selectCatalog(id:string){if(selectedPlanId.value!==BUILTIN_PLAN_ID||!curriculumEntry(id))return;selectedCatalogId.value=id;manager.value=null}
  const manager=ref<null|{kind:'plan'|'module'|'point'|'overview';moduleId?:string;lessonId?:string}>(null)
  const selectedPlan=computed(()=>plans.value.find(plan=>plan.id===selectedPlanId.value))
  const allLessons=computed(()=>[...TENSOR_LESSONS,...plans.value.flatMap(plan=>plan.modules.flatMap(module=>module.points.map(point=>point.lesson)))])
  const practiceNodes=computed<ResearchPracticeNode[]>(()=>[...RESEARCH_PRACTICE_NODES,...plans.value.flatMap(plan=>plan.modules.flatMap(module=>module.points.map(point=>({id:point.lesson.id,name:point.lesson.name,summary:point.lesson.objective,kind:'lesson' as const,prerequisites:[]}))))])
  function pointFor(id:string){for(const plan of plans.value)for(const module of plan.modules){const point=module.points.find(point=>point.lesson.id===id);if(point)return {plan,module,point}}}
  function tutorialFor(id:string){return RESEARCH_TUTORIALS[id]??pointFor(id)?.point.tutorial}
  function tierFor(id:string){return pointFor(id)?.point.tier}
  function pathFor(id:string){const found=pointFor(id);if(!found)return undefined;const safe=(name:string,id:string)=>`${name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,50)||'知识点'}-${id.split(':')[1].slice(0,8)}`;return ['自建学习计划',safe(found.plan.name,found.plan.id),safe(found.module.name,found.module.id),safe(found.point.lesson.name,id)]}
  let writes:Promise<void>=Promise.resolve()
  function update(change:(plans:UserLearningPlan[])=>UserLearningPlan[]){const operation=writes.catch(()=>undefined).then(async()=>{const next=change(plans.value);await saveDataCenterValue('learning-plans',{version:1,plans:next});plans.value=next});writes=operation;return operation}
  function prepareKnowledge(points:UserKnowledgePoint[]){if(!useAiStore().isConfigured)return;void (async()=>{for(const point of points.filter(point=>!point.card)){try{await useTutorialKnowledgeStore().ensure(point.lesson,point.tutorial)}catch{ /* Tutorial remains readable; summary can be retried from its page. */ }}})()}
  function editable(id:string){if(!plans.value.some(plan=>plan.id===id))throw new Error('推荐计划只读。');return id}
  async function saveOverview(planId:string,overview:LearningOverview){editable(planId);await update(current=>current.map(plan=>plan.id===planId?{...plan,overview}:plan))}
  async function addPlan(plan:UserLearningPlan){if(!plan.id.startsWith('user-plan:')||plans.value.some(item=>item.id===plan.id))throw new Error('学习计划标识无效。');const workspacePath=await invoke<string>('create_learning_plan_workspace',{planId:plan.id,name:plan.name});await update(current=>[...current,{...plan,workspacePath}]);selectedPlanId.value=plan.id;prepareKnowledge(plan.modules.flatMap(module=>module.points));try{await saveDataCenterValue('workspace-active-root',workspacePath)}catch{};if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('research-workspace-organized',{detail:{workspacePath}}))}
  async function addModule(planId:string,name:string,parentId=''){editable(planId);if(!name.trim()||name.length>100)throw new Error('请输入 1 至 100 字的模块名称。');const id=`user-module:${crypto.randomUUID()}`;await update(current=>current.map(plan=>{if(plan.id!==planId)return plan;if(parentId&&!plan.modules.some(module=>module.id===parentId))throw new Error('父模块不存在。');return {...plan,modules:[...plan.modules.map(module=>module.id===parentId?{...module,childOrder:[...planChildren(plan,parentId).map(item=>item.id),id]}:module),{id,name:name.trim(),points:[],parentId}]}}));return id}
  async function addPoint(planId:string,moduleId:string,point:UserKnowledgePoint){editable(planId);if(!plans.value.find(plan=>plan.id===planId)?.modules.some(module=>module.id===moduleId))throw new Error('模块不存在。');await update(current=>current.map(plan=>plan.id===planId?{...plan,modules:plan.modules.map(module=>module.id===moduleId?{...module,points:[...module.points,point]}:module)}:plan));prepareKnowledge([point])}
  async function addPointToSpace(planId:string,moduleId:string,moduleName:string,point:UserKnowledgePoint){
    editable(planId);if(!moduleId&&(!moduleName.trim()||moduleName.length>100))throw new Error('模块名称无效。')
    await update(current=>current.map(plan=>{
      if(plan.id!==planId)return plan
      if(moduleId){if(!plan.modules.some(module=>module.id===moduleId))throw new Error('模块不存在。');return {...plan,modules:plan.modules.map(module=>module.id===moduleId?{...module,points:[...module.points,point],childOrder:[...planChildren(plan,moduleId).map(item=>item.id),point.lesson.id]}:module)}}
      return {...plan,modules:[...plan.modules,{id:`user-module:${crypto.randomUUID()}`,name:moduleName.trim(),points:[point]}]}
    }));prepareKnowledge([point])
  }
  async function setTreeNode(planId:string,lessonId:string,prerequisites:string[]){editable(planId);const plan=plans.value.find(plan=>plan.id===planId)!,ids=plan.modules.flatMap(module=>module.points.map(point=>point.lesson.id));if(!ids.includes(lessonId)||prerequisites.some(id=>!ids.includes(id)||id===lessonId))throw new Error('前置知识点无效。');const tree=[...plan.tree.filter(node=>node.lessonId!==lessonId),{lessonId,prerequisites:[...new Set(prerequisites)]}];const visiting=new Set<string>(),done=new Set<string>();function visit(id:string){if(visiting.has(id))throw new Error('前置知识不能形成循环。');if(done.has(id))return;visiting.add(id);tree.find(node=>node.lessonId===id)?.prerequisites.forEach(visit);visiting.delete(id);done.add(id)}ids.forEach(visit);await update(current=>current.map(item=>item.id===planId?{...item,tree}:item))}
  async function managePoints(planId:string,ids:string[],action:'delete'|'up'|'down'){
    editable(planId)
    await update(current=>{
      const plan=current.find(plan=>plan.id===planId)!,all=plan.modules.flatMap(module=>module.points.map(point=>point.lesson.id)),selected=new Set(ids)
      if(!ids.length||ids.some(id=>!all.includes(id)))throw new Error('请选择当前计划内的知识点。')
      const modules=plan.modules.map(module=>{
        const points=module.points.filter(point=>action!=='delete'||!selected.has(point.lesson.id))
        if(action==='up')for(let i=1;i<points.length;i++){if(selected.has(points[i].lesson.id)&&!selected.has(points[i-1].lesson.id))[points[i-1],points[i]]=[points[i],points[i-1]]}
        if(action==='down')for(let i=points.length-2;i>=0;i--){if(selected.has(points[i].lesson.id)&&!selected.has(points[i+1].lesson.id))[points[i],points[i+1]]=[points[i+1],points[i]]}
        return {...module,points}
      })
      const tree=action==='delete'?plan.tree.filter(node=>!selected.has(node.lessonId)).map(node=>({...node,prerequisites:node.prerequisites.filter(id=>!selected.has(id))})):plan.tree
      return current.map(item=>item.id===planId?{...plan,modules,tree}:item)
    })
  }
  async function manageEntries(planId:string,ids:string[],action:'delete'|'up'|'down'|'move',targetId=''){editable(planId);await update(current=>current.map(plan=>plan.id===planId?changePlanEntries(plan,ids,action,targetId):plan))}
  const moduleOptions=computed(()=>selectedPlan.value?.modules.map(module=>({id:module.id,name:moduleLabel(selectedPlan.value!,module)}))??[])
  return {plans,selectedPlanId,selectedPlan,selectedCatalogId,selectedCatalog,selectCatalog,manager,allLessons,practiceNodes,pointFor,tutorialFor,tierFor,pathFor,addPlan,addModule,addPoint,addPointToSpace,setTreeNode,saveOverview,managePoints,manageEntries,moduleOptions}
})
if(import.meta.hot)import.meta.hot.accept(acceptHMRUpdate(useLearningPlanStore,import.meta.hot))
