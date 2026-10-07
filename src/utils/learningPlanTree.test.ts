import {expect,it} from 'vitest'
import {changePlanEntries,planRows,planChildren,moduleLabel} from './learningPlanTree'
import {parseKnowledgePoint,type UserLearningPlan} from './learningPlanGeneration'
function fixture(){
 const point=(name:string)=>parseKnowledgePoint({name,tier:'function',knowledge:['知识'],acceptance:['掌握'],sources:[]},'模块','','')
 const a=point('卷积'),b=point('填充'),c=point('训练')
 const plan:UserLearningPlan={id:'user-plan:test',name:'CNN',requirement:'',prompt:'',tree:[{lessonId:c.lesson.id,prerequisites:[a.lesson.id]}],modules:[{id:'root',name:'CNN',points:[a]},{id:'child',name:'卷积基础',parentId:'root',points:[b]},{id:'other',name:'训练',points:[c]}]}
 return {plan,a,b,c}
}
it('renders legacy modules and nested folders with counts, full paths and collapsed descendants',()=>{
 const {plan,a,b}=fixture()
 expect(planRows(plan).map(row=>[row.name,row.depth])).toEqual([['CNN',0],['卷积基础',1],['填充',2],['卷积',1],['训练',0],['训练',1]])
 expect(planRows(plan)[0].count).toBe(2)
 expect(planRows(plan,new Set(['root'])).map(row=>row.id)).not.toContain(b.lesson.id)
 expect(moduleLabel(plan,plan.modules[1])).toBe('CNN / 卷积基础')
 expect(planChildren({...plan,modules:[plan.modules[0]]})[0].id).toBe('root')
 expect(planRows({...plan,modules:[plan.modules[0]]}).map(row=>row.id)).toEqual(['root',a.lesson.id])
})
it('reorders mixed folders and points and preserves selected blocks',()=>{
 const {plan,a,b}=fixture()
 const moved=changePlanEntries(plan,[a.lesson.id],'up')
 expect(planChildren(moved,'root').map(row=>row.id)).toEqual([a.lesson.id,'child'])
 expect(planChildren(changePlanEntries(moved,[a.lesson.id],'down'),'root').map(row=>row.id)).toEqual(['child',a.lesson.id])
 const roots=changePlanEntries(plan,['other'],'up')
 expect(planChildren(roots).map(row=>row.id)).toEqual(['other','root'])
 expect(planRows(changePlanEntries(plan,['root',b.lesson.id],'down')).filter(row=>row.parentId==='child').map(row=>row.id)).toEqual([b.lesson.id])
})
it('moves folders with descendants and moves points to a different folder without changing identities',()=>{
 const {plan,a,b}=fixture()
 const nested=changePlanEntries(plan,['child',b.lesson.id],'move','other')
 expect(nested.modules.find(module=>module.id==='child')?.parentId).toBe('other')
 expect(nested.modules.find(module=>module.id==='child')?.points[0].lesson.id).toBe(b.lesson.id)
 const relocated=changePlanEntries(nested,[a.lesson.id],'move','child')
 expect(relocated.modules.find(module=>module.id==='root')?.points).toEqual([])
 expect(planChildren(relocated,'child').map(row=>row.id)).toEqual([b.lesson.id,a.lesson.id])
 expect(relocated.tree).toEqual(plan.tree)
 expect(plan.modules[0].points[0].lesson.id).toBe(a.lesson.id)
 expect(plan.modules[1].parentId).toBe('root')
})
it('rejects cycles, unknown destinations, foreign selections and root-level points',()=>{
 const {plan,a}=fixture()
 for(const destination of ['root','child'])expect(()=>changePlanEntries(plan,['root'],'move',destination)).toThrow('自身或子模块')
 expect(()=>changePlanEntries(plan,[a.lesson.id],'move','')).toThrow('模块内')
 expect(()=>changePlanEntries(plan,['root'],'move','missing')).toThrow('不存在')
 expect(()=>changePlanEntries(plan,['foreign'],'delete')).toThrow('当前计划')
})
it('deletes an entire folder subtree and cleans dependency links without touching other points',()=>{
 const {plan,a,b,c}=fixture(),next=changePlanEntries(plan,['root'],'delete')
 expect(planRows(next).map(row=>row.id)).toEqual(['other',c.lesson.id])
 expect(next.tree[0].prerequisites).toEqual([])
 expect(planRows(plan).map(row=>row.id)).toContain(a.lesson.id)
 expect(planRows(plan).map(row=>row.id)).toContain(b.lesson.id)
})
