import { describe, expect, it } from 'vitest'
import { customOverviewSnapshot, modulePoints, overviewPrompt, parseLearningOverview, type OverviewSnapshot } from './learningOverview'
import type { UserLearningPlan } from './learningPlanGeneration'
import { CURRICULUM_MODULES } from '../data/researchCatalog'
import { LEARNING_OUTCOMES } from '../data/learningOutcomes'
const snapshot:OverviewSnapshot={name:'CNN',modules:[{id:'root',name:'卷积',parentId:'',points:[]},{id:'child',name:'卷积 / 基础',parentId:'root',points:[{id:'conv',name:'二维卷积',objective:'计算卷积输出',selfMastered:true,passed:false,completed:1,total:3}]}]}
const capability={current:'已完成一道练习，仍需检查形状计算。',outcome:'可训练小型 CNN。',practice:'训练小模型并报告验证集准确率。'}
const response=()=>({overall:capability,modules:snapshot.modules.map(module=>({id:module.id,...capability}))})
describe('learning capability overview',()=>{
 it('includes descendant points without double-counting the plan, and supplies independent learning evidence',()=>{
  expect(modulePoints(snapshot,'root')).toEqual(snapshot.modules[1].points)
  const prompt=overviewPrompt(snapshot)
  expect(prompt).toContain('"selfMastered":true,"passed":false,"completed":1,"total":3')
  expect(prompt).toContain('自查掌握不是独立验收证据')
  expect(prompt).toContain('不重复计算总体知识点')
 })
 it('records the exact plan/progress snapshot for detecting outdated analysis',()=>{
  const result=parseLearningOverview(JSON.stringify(response()),snapshot)
  expect(result.snapshot).toBe(JSON.stringify(snapshot))
  expect(result.modules.map(item=>item.id)).toEqual(['root','child'])
  const changed=structuredClone(snapshot);changed.modules[1].points[0].passed=true
  expect(result.snapshot).not.toBe(JSON.stringify(changed))
 })
 it('rejects missing, duplicate, unknown modules and incomplete capability fields before saving',()=>{
  const missing=response();missing.modules.pop()
  const duplicate=response();duplicate.modules[1].id='root'
  const unknown=response();unknown.modules[1].id='other-plan'
  const incomplete=response();incomplete.overall={...capability,practice:''}
  for(const invalid of [missing,duplicate,unknown,incomplete])expect(()=>parseLearningOverview(JSON.stringify(invalid),snapshot)).toThrow()
 })
 it('builds custom snapshots from current module hierarchy and learning goals',()=>{
  const plan={name:'CNN',modules:[{id:'root',name:'卷积',points:[]},{id:'child',name:'基础',parentId:'root',points:[{lesson:{id:'conv',name:'二维卷积',objective:'计算输出'}}]}]} as UserLearningPlan
  const result=customOverviewSnapshot(plan,()=>({selfMastered:false,passed:false,completed:0,total:0}))
  expect(result.modules[1].name).toBe('卷积 / 基础')
  expect(result.modules[1].points[0].objective).toBe('计算输出')
 })
 it('provides outcome and verifiable practice guidance for every recommended module',()=>{
  for(const module of CURRICULUM_MODULES){expect(LEARNING_OUTCOMES[module.id]?.outcome).toBeTruthy();expect(LEARNING_OUTCOMES[module.id]?.practice).toBeTruthy()}
 })
})
