<script setup lang="ts">
import LearningProgressSummary from './LearningProgressSummary.vue'
import PracticeSetEntry from './PracticeSetEntry.vue'
import { curriculumEntry } from '../data/researchCatalog'
import { useLearningPlanStore, BUILTIN_PLAN_ID } from '../stores/learningPlanStore'
import { computed, ref } from 'vue'
import { RESEARCH_PRACTICE_STAGES, practiceNodeLocked, type ResearchPracticeNode } from '../data/researchPracticeTree'
import { useResearchStore } from '../stores/researchStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
const plans=useLearningPlanStore()
const customNodes=computed(()=>plans.selectedPlan?.tree.map(item=>plans.practiceNodes.find(node=>node.id===item.lessonId)!).filter(Boolean)??[])
const research = useResearchStore(), workspace = useResearchWorkspaceStore()
const busy = ref(false), error = ref('')
const locked = (node: ResearchPracticeNode) => practiceNodeLocked(node, workspace.passedLessons, workspace.passedNodes, workspace.data.skippedNodes)
const reviewed = (id: string) => workspace.passedLessons.includes(id) || workspace.passedNodes.includes(id)
const name = (id: string) => plans.practiceNodes.find(node => node.id === id)?.name ?? id
function select(node: ResearchPracticeNode) {
  if(curriculumEntry(node.id)){plans.selectCatalog(node.id);workspace.selectedPracticeNodeId='';workspace.selectedExerciseId='';return}
  if (locked(node)) return
  plans.selectedCatalogId=''
  if (node.kind === 'lesson') research.selectedId = node.id
  if (node.moduleId) workspace.moduleId = node.moduleId
  workspace.selectedPracticeNodeId = node.id
  workspace.practicePage = 'detail'
}
async function skip(node: ResearchPracticeNode) {
  busy.value = true; error.value = ''
  try { await workspace.setNodeSkipped(node.id, !workspace.data.skippedNodes.includes(node.id)) }
  catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
</script>
<template>
<div class="skill-tree"><header v-if="plans.selectedPlanId===BUILTIN_PLAN_ID"><small>实践专区 · 专项练习 / 应用案例 / 综合项目</small><h1>科研技能树</h1></header><div class="skill-overview"><PracticeSetEntry /><LearningProgressSummary @select="select" /></div>
<template v-if="plans.selectedPlanId!==BUILTIN_PLAN_ID"><h2>{{plans.selectedPlan?.name}} · 知识树</h2><button class="skip" @click="plans.manager={kind:'tree'}">＋ 手动添加知识树节点</button><p v-if="!customNodes.length">尚未添加知识树。题单可直接从左侧目录进入。</p><div class="cards"><article v-for="node in customNodes" :key="node.id" class="card" :class="{locked:locked(node),reviewed:reviewed(node.id)}"><button class="open-node" :disabled="locked(node)" @click="select(node)"><small>{{reviewed(node.id)?'✓ 已通过':locked(node)?'🔒 未解锁':'进入练习'}}</small><strong>{{node.name}}</strong><p>{{node.summary}}</p><em v-if="node.prerequisites.length">前置：{{node.prerequisites.map(name).join('、')}}</em></button><div class="card-footer"><span class="remaining-exercises">仍需练习 {{Math.max(0,3-workspace.completedCount(node.id))}} 题</span><button v-if="!reviewed(node.id)" class="skip" @click="skip(node)">{{workspace.data.skippedNodes.includes(node.id)?'取消跳过':'跳过'}}</button></div></article></div></template>
<template v-else><section v-for="(stage,index) in RESEARCH_PRACTICE_STAGES" :key="stage.id" class="stage"><h2><small>阶段 {{ index + 1 }}</small>{{ stage.name }}</h2><div class="areas">
<section v-for="area in stage.areas" :key="area.name" class="area"><h3>{{ area.name }}</h3><p>{{ area.summary }}</p><div class="cards">
<article v-for="node in area.nodes" :key="node.id" class="card" :class="{locked:locked(node),reviewed:reviewed(node.id),skipped:workspace.data.skippedNodes.includes(node.id),project:node.kind==='project'}">
<button class="open-node" :disabled="locked(node)" @click="select(node)"><small>{{ reviewed(node.id) ? '✓ 已通过' : workspace.data.skippedNodes.includes(node.id) ? '⏭ 已跳过' : locked(node) ? '🔒 未解锁' : research.progress.started.includes(node.id) ? '◐ 练习中' : '○ 进入实践' }}</small><strong>{{ node.name }}</strong><span>{{ node.kind==='project' ? '综合项目 · 模型训练' : node.kind==='planned' ? '实践内容规划中' : '专项练习 · 独立实现' }}</span><p>{{ node.summary }}</p><em v-if="node.prerequisites.length">前置：{{ node.prerequisites.map(name).join('、') }}</em></button>
<div class="card-footer"><span v-if="node.kind === 'lesson'" class="remaining-exercises">仍需练习 {{ Math.max(0, 3 - workspace.completedCount(node.id)) }} 题</span><button v-if="!locked(node) && !reviewed(node.id)" class="skip" :disabled="busy" @click="skip(node)">{{ workspace.data.skippedNodes.includes(node.id) ? '取消跳过' : '跳过' }}</button></div>
</article></div></section></div></section></template><p v-if="error" class="error" role="alert">{{ error }}</p></div>
</template>
<style scoped>
.skill-tree{height:100%;overflow:auto;padding:28px;box-sizing:border-box;background:var(--color-bg-deep);color:var(--color-text-primary)}header small{color:var(--color-accent-text);letter-spacing:2px}h1{font-size:26px}p{font-size:13px;color:var(--color-text-muted);line-height:1.7}.stage{display:grid;grid-template-columns:120px 1fr;gap:24px;border-top:1px solid var(--color-border);padding:24px 0}.stage h2{font-size:17px;margin:8px 0}.stage h2 small{display:block;margin-bottom:10px;font-size:12px;color:var(--color-text-muted)}.areas{min-width:0}.area{margin-bottom:28px}h3{margin:0;font-size:16px}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:14px}.card{display:flex;flex-direction:column;border:1px solid var(--color-border);border-radius:10px;background:var(--color-bg-panel);padding:18px;min-height:195px}.open-node{border:0;background:transparent;color:inherit;text-align:left;padding:0;cursor:pointer;flex:1}.open-node small,.open-node strong,.open-node span,.open-node em{display:block}.open-node small{font-size:12px;margin-bottom:15px}.open-node strong{font-size:19px}.open-node span{color:var(--color-text-muted);font-size:12px;margin-top:8px}.open-node em{font-style:normal;font-size:11px;color:var(--color-text-muted);line-height:1.6}.card-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;min-height:30px}.remaining-exercises{font-size:12px;color:var(--color-text-secondary)}.skip{margin-left:auto;padding:6px 12px;border:1px solid var(--color-border);border-radius:5px;background:var(--color-bg-deep);color:var(--color-text-secondary);cursor:pointer}.card:hover:not(.locked){border-color:var(--color-accent)}.reviewed{border-color:var(--color-success);background:color-mix(in srgb,var(--color-success) 12%,var(--color-bg-panel))}.skipped{border-style:dashed;border-color:#b69c45}.locked{opacity:.48}.locked button{cursor:default}.project .open-node span{color:var(--color-accent-text)}.error{color:var(--color-danger)}@media(max-width:720px){.stage{grid-template-columns:1fr;gap:12px}.stage h2 small{display:inline;margin-right:12px}.skill-tree{padding:18px}}
</style>
<style scoped>.skill-overview{display:grid;grid-template-columns:minmax(220px,1fr) minmax(0,3fr);gap:16px;margin-bottom:22px;align-items:start}@media(max-width:800px){.skill-overview{grid-template-columns:1fr}}</style>
