<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useAiStore } from '../stores/aiStore'
import { CURRICULUM_MODULES, TENSOR_LESSON_CHAPTERS } from '../data/researchCatalog'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { LEARNING_OUTCOMES } from '../data/learningOutcomes'
import { customOverviewSnapshot, modulePoints, overviewPrompt, parseLearningOverview, type OverviewPoint, type OverviewSnapshot } from '../utils/learningOverview'
import { requestResearchGeneration } from '../utils/researchGeneration'

const plans=useLearningPlanStore(),workspace=useResearchWorkspaceStore(),ai=useAiStore()
const generating=ref(''),error=ref('')
watch(()=>plans.selectedPlanId,()=>{error.value=''})
function progress(id:string){
 const exercises=workspace.data.exercises.filter(item=>item.lessonId===id&&!item.practiceSetId)
 return {selfMastered:workspace.isKnowledgeSelfMastered(id),passed:workspace.passedLessons.includes(id),completed:exercises.filter(item=>workspace.data.completedExercises.includes(item.id)).length,total:exercises.length}
}
const snapshot=computed<OverviewSnapshot>(()=>plans.selectedPlan?customOverviewSnapshot(plans.selectedPlan,progress):{
 name:'AI 科研学习 · 推荐计划',modules:CURRICULUM_MODULES.map(module=>({id:module.id,name:module.name,parentId:'',points:[...module.groups.flatMap(group=>group.topics.map(topic=>({id:topic.id,name:topic.name,objective:'',...progress(topic.id)}))),...TENSOR_LESSONS.filter(lesson=>module.groups.some(group=>group.id===TENSOR_LESSON_CHAPTERS[lesson.id])).map(lesson=>({id:lesson.id,name:lesson.name,objective:lesson.objective,...progress(lesson.id)}))]}))
})
function counts(points:OverviewPoint[]){return {total:points.length,passed:points.filter(point=>point.passed).length,mastered:points.filter(point=>point.selfMastered).length,completed:points.reduce((sum,point)=>sum+point.completed,0),exercises:points.reduce((sum,point)=>sum+point.total,0)}}
const totals=computed(()=>counts(snapshot.value.modules.flatMap(module=>module.points)))
const saved=computed(()=>plans.selectedPlan?.overview)
const stale=computed(()=>!!saved.value&&saved.value.snapshot!==JSON.stringify(snapshot.value))
const rows=computed(()=>snapshot.value.modules.map(module=>({ ...module,stats:counts(modulePoints(snapshot.value,module.id)),overview:saved.value?.modules.find(item=>item.id===module.id),goal:LEARNING_OUTCOMES[module.id]})))
const percent=computed(()=>totals.value.total?Math.round(totals.value.passed/totals.value.total*100):0)
const busy=computed(()=>generating.value===plans.selectedPlanId)
async function generate(){
 if(generating.value||!plans.selectedPlan)return
 const planId=plans.selectedPlanId,captured=JSON.parse(JSON.stringify(snapshot.value)) as OverviewSnapshot
 if(!captured.modules.some(module=>module.points.length)){error.value='请先添加知识点，再分析学习概况。';return}
 generating.value=planId;error.value=''
 try{const raw=await requestResearchGeneration(overviewPrompt(captured));await plans.saveOverview(planId,parseLearningOverview(raw,captured))}
 catch(cause){if(plans.selectedPlanId===planId)error.value=String(cause)}
 finally{generating.value=''}
}
</script>
<template>
 <main class="learning-overview">
  <header class="page-heading"><div><small>{{snapshot.name}}</small><h1>学习情况概览</h1><p>查看当前学习证据、学完后的能力目标与建议实践。</p></div><button v-if="plans.selectedPlan" class="generate" :disabled="!!generating||!ai.isConfigured||!totals.total" @click="generate"><i class="codicon codicon-sparkle" aria-hidden="true" />{{busy?'正在分析…':saved?'重新分析学习概况':'AI 分析学习概况'}}</button></header>
  <section class="summary-card">
   <div class="progress-heading"><h2>总体学习概况</h2><span>知识点通过 {{totals.passed}} / {{totals.total}} · {{percent}}%</span></div>
   <div class="track" role="progressbar" aria-label="知识点通过率" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100"><i :style="{width:`${percent}%`}" /></div>
   <div class="metrics"><span><b>{{totals.mastered}}</b> 自查已掌握</span><span><b>{{totals.completed}} / {{totals.exercises}}</b> 已完成习题</span><span><b>{{snapshot.modules.filter(module=>!module.parentId).length}}</b> 大模块</span></div>
   <p class="evidence-note">自查掌握或习题达标，满足任一条件即算知识点通过；习题完成数量单独统计。</p>
   <div v-if="!plans.selectedPlan" class="capabilities"><section><h3>当前情况</h3><p>{{totals.passed?'已有知识点通过自查掌握或习题达标，可结合各模块的完成情况继续巩固。':'尚未形成知识点通过记录，先从工具环境、Python 或已有基础对应的模块开始。'}}</p></section><section><h3>学完后的能力</h3><p>基础主线完成后，能够组织可复现实验、处理数据、训练和评估小模型；拓展方向完成后，可在相应领域完成一个范围明确的小项目或核心实验复现。</p></section><section><h3>建议最终实践</h3><p>选择一个研究问题，交付数据处理、基线模型、训练与评测脚本及实验报告。比较至少一组对照结果，并在新环境中复现。工具类学习也可以交付一个可验证的数据或实验管理工具。</p></section></div>
   <div v-else-if="saved" class="capabilities"><section><h3>当前能力与缺口</h3><p>{{saved.overall.current}}</p></section><section><h3>学完后的能力</h3><p>{{saved.overall.outcome}}</p></section><section><h3>建议最终实践</h3><p>{{saved.overall.practice}}</p></section></div>
   <p v-else class="empty">{{totals.total?'点击“AI 分析学习概况”，根据现有模块和完成情况生成能力分析与实践建议。':'添加模块与知识点后，可以生成总体和各模块的学习概况。'}}</p>
   <p v-if="plans.selectedPlan&&!ai.isConfigured" class="notice">请先在设置中配置导师模型。</p>
   <p v-if="saved" class="notice">分析时间：{{new Date(saved.generatedAt).toLocaleString()}}<span v-if="stale"> · 模块或完成情况已变化，请重新分析。</span></p>
   <p v-if="error" class="error" role="alert">{{error}}</p>
  </section>
  <h2 class="modules-heading">模块学习概况</h2>
  <div class="module-grid"><article v-for="row in rows" :key="row.id" class="module-card"><header><h2>{{row.name}}</h2><span>{{row.stats.passed}} / {{row.stats.total}} 知识点通过</span></header><p class="module-progress">自查掌握 {{row.stats.mastered}} · 习题完成 {{row.stats.completed}} / {{row.stats.exercises}}</p>
   <template v-if="!plans.selectedPlan"><h3>学完后的能力</h3><p>{{row.goal?.outcome}}</p><h3>建议实践</h3><p>{{row.goal?.practice}}</p></template>
   <template v-else-if="row.overview"><h3>当前能力与缺口</h3><p>{{row.overview.current}}</p><h3>学完后的能力</h3><p>{{row.overview.outcome}}</p><h3>建议实践</h3><p>{{row.overview.practice}}</p></template>
   <p v-else class="empty">{{row.stats.total?'等待 AI 分析此模块的学习目标与实践建议。':'模块暂无知识点，添加内容后再分析。'}}</p>
  </article></div>
 </main>
</template>
<style scoped>
.learning-overview{height:100%;overflow:auto;box-sizing:border-box;padding:28px;background:var(--color-bg-deep);color:var(--color-text-primary)}.page-heading{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:22px}.page-heading small{color:var(--color-accent-text)}h1{font-size:26px;margin:8px 0}h2{font-size:17px;margin:0}h3{font-size:13px;margin:18px 0 6px}p{font-size:13px;line-height:1.8;color:var(--color-text-secondary);margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}.generate{display:inline-flex;align-items:center;gap:7px;padding:10px 14px;background:var(--color-accent-surface);border:1px solid var(--color-border);border-radius:6px;color:var(--color-accent-text);white-space:nowrap;cursor:pointer}.generate:disabled{opacity:.5;cursor:default}.summary-card,.module-card{padding:22px;border:1px solid var(--color-border);border-radius:10px;background:var(--color-bg-panel)}.progress-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.progress-heading span,.module-card header span{font-size:12px;color:var(--color-accent-text)}.track{height:5px;border-radius:4px;background:var(--color-bg-control);overflow:hidden;margin:18px 0}.track i{display:block;height:100%;background:var(--color-accent)}.metrics{display:flex;flex-wrap:wrap;gap:28px;margin:18px 0}.metrics span{font-size:12px;color:var(--color-text-muted)}.metrics b{font-size:20px;color:var(--color-text-primary);margin-right:8px}.evidence-note,.notice,.module-progress{font-size:12px;color:var(--color-text-muted)}.capabilities{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;border-top:1px solid var(--color-border);margin-top:18px}.capabilities h3{color:var(--color-accent-text)}.modules-heading{margin:26px 0 16px}.module-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}.module-card header{display:flex;flex-direction:column;gap:8px}.empty{color:var(--color-text-muted);padding:12px 0}.error{color:var(--color-danger)}@media(max-width:850px){.capabilities{grid-template-columns:1fr;gap:0}.page-heading{align-items:flex-start;flex-direction:column}.progress-heading{flex-wrap:wrap}}@media(max-width:500px){.learning-overview{padding:18px}.module-grid{grid-template-columns:1fr}}
</style>
