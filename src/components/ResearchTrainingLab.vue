<script setup lang="ts">
import { computed, ref } from 'vue'
import { RESEARCH_MODULES } from '../data/researchCurriculum'
import { RESEARCH_PRACTICE_NODES } from '../data/researchPracticeTree'

import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useNoteStore } from '../stores/noteStore'
import { parseTrainingPlan, requestResearchGeneration, trainingPrompt } from '../utils/researchGeneration'
import { planMarkdown } from '../utils/researchFiles'

const workspace = useResearchWorkspaceStore()

const workbench = useWorkbenchStore()
const notes = useNoteStore()
const node = computed(() => RESEARCH_PRACTICE_NODES.find(item => item.id === workspace.selectedPracticeNodeId))
const module = computed(() => RESEARCH_MODULES.find(item => item.id === workspace.moduleId) ?? RESEARCH_MODULES[4])
const goal = ref('从零完成一个可复现的 baseline，理解数据、模型与训练循环')
const hardware = ref('CPU，无独立 GPU')
const hours = ref('一周，每天 1 小时')
const prompt = ref('')
const busy = ref(false)
const error = ref('')
const selectedPlanId = ref('')
const plans = computed(() => workspace.data.plans.filter(item => item.nodeId === node.value?.id || (!item.nodeId && item.moduleId === module.value.id)))
const projectReady = computed(() => !!plan.value && plan.value.stages.every((_, index) => workspace.data.completedStages.includes(`${plan.value!.id}:${index}`)))
async function reviewProject() {
  if (!node.value || (!projectReady.value && !workspace.data.reviewedNodes.includes(node.value.id))) return
  try { await workspace.setNodeReviewed(node.value.id, !workspace.data.reviewedNodes.includes(node.value.id)) } catch (cause) { error.value = String(cause) }
}
const plan = computed(() => plans.value.find(item => item.id === selectedPlanId.value) ?? plans.value[0])
async function generate() {
  if (busy.value) return
  const requestedModule = module.value
  const requestedNode = node.value
  const request = prompt.value || trainingPrompt(requestedNode ?? requestedModule, goal.value, hardware.value, hours.value)
  busy.value = true; error.value = ''
  try {
    const result = parseTrainingPlan(await requestResearchGeneration(request), requestedModule.id)
    result.nodeId = requestedNode?.id
    await workspace.addPlan(result)
    selectedPlanId.value = result.id
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
async function exportNote() {
  if (!plan.value) return
  const current = plan.value
  busy.value = true; error.value = ''
  try {
    await notes.saveActive()
    const note = await notes.createFile(null, `训练计划-${current.id}.md`)
    notes.updateContent(planMarkdown(current))
    await notes.saveActive()
    await notes.openPath(note.path)
    workbench.openNotes()
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
async function toggleStage(index: number) {
  if (!plan.value) return
  try { await workspace.toggleStage(plan.value.id, index) } catch (cause) { error.value = String(cause) }
}
</script>
<template>
  <div class="training-workspace">
    <header><small>学习计划 · 综合项目实践</small><h1>{{ node?.name ?? "模型训练工作台" }}</h1><p>{{ node?.summary }}</p></header>
      <p>用你配置的导师模型生成项目训练计划，先做 baseline，再做评测与改进。计划不会自动下载数据或开始训练。</p>
      <section class="plan-builder"><h2>制定项目实践计划</h2><label>训练目标<textarea v-model="goal" rows="3" @input="prompt = ''" /></label><div class="input-row"><label>计算环境<input v-model="hardware" @input="prompt = ''" /></label><label>时间预算<input v-model="hours" @input="prompt = ''" /></label></div><details><summary @click="prompt ||= trainingPrompt(node ?? module, goal, hardware, hours)">调整计划提示词</summary><textarea v-model="prompt" rows="10" aria-label="训练计划提示词" /></details><button class="primary" :disabled="busy" @click="generate">{{ busy ? '处理中…' : '生成项目计划' }}</button></section>
      <section v-if="plans.length" class="saved-plans"><h2>我的项目计划</h2><select v-model="selectedPlanId" aria-label="选择已保存的训练计划"><option value="">最近的计划</option><option v-for="item in plans" :key="item.id" :value="item.id">{{ item.title }} · {{ new Date(item.createdAt).toLocaleDateString() }}</option></select>
        <article v-if="plan"><div class="plan-title"><h2>{{ plan.title }}</h2><button :disabled="busy" @click="exportNote">保存到笔记</button></div><dl><dt>数据与划分</dt><dd>{{ plan.dataset }}</dd><dt>评测指标</dt><dd>{{ plan.metric }}</dd><dt>资源预算</dt><dd>{{ plan.budget }}</dd></dl><section v-for="(stage, index) in plan.stages" :key="index" class="stage"><small>阶段 {{ index + 1 }}</small><h3>{{ stage.title }}</h3><p>{{ stage.goal }}</p><ul><li v-for="task in stage.tasks" :key="task">{{ task }}</li></ul><p class="check">观察与复盘 · {{ stage.check }}</p><label class="checkbox"><input type="checkbox" :checked="workspace.data.completedStages.includes(`${plan.id}:${index}`)" @change="toggleStage(index)" />已完成并复盘（自评）</label></section><label v-if="node" class="checkbox"><input type="checkbox" :checked="workspace.data.reviewedNodes.includes(node.id)" :disabled="!projectReady && !workspace.data.reviewedNodes.includes(node.id)" @change="reviewProject" />我已完成全部阶段并复盘这个大项目（自评）</label><p class="muted">AI 生成的计划需要自行核查数据许可、资源预算与实验安排。阶段勾选记录自评，不代表自动验证。</p></article>
      </section>
      <p v-else class="empty">还没有这个项目的实践计划。生成后会保存在你的数据中心。</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.training-workspace { height:100%; overflow:auto; box-sizing:border-box; padding:28px; background:var(--color-bg-deep); color:var(--color-text-primary); }.training-workspace > * { max-width:760px; margin-left:auto; margin-right:auto; }header { margin-bottom:24px; }header small,.stage > small { color:var(--color-accent-text); letter-spacing:1px; }h1 { font-size:26px; }h2 { font-size:19px; }h3 { font-size:16px; }p,li,dd { color:var(--color-text-secondary); line-height:1.8; font-size:13px; }button { padding:9px 13px; border:1px solid var(--color-border); border-radius:6px; background:var(--color-bg-panel); color:var(--color-text-primary); cursor:pointer; }button:hover { border-color:var(--color-accent); }button:disabled { opacity:.5; cursor:wait; }.plan-builder,.saved-plans article { margin-top:24px; padding:20px; border:1px solid var(--color-border); border-radius:9px; background:var(--color-bg-panel); }.plan-builder h2 { margin-top:0; }label { display:flex; flex-direction:column; gap:8px; margin:14px 0; font-size:13px; color:var(--color-text-secondary); }input,textarea,select { width:100%; padding:10px; box-sizing:border-box; border:1px solid var(--color-border); border-radius:6px; background:var(--color-bg-deep); color:var(--color-text-primary); }textarea { resize:vertical; }.input-row { display:flex; flex-wrap:wrap; gap:12px; }.input-row label { flex:1; min-width:160px; }.primary { margin-top:14px; background:var(--color-accent-strong); color:var(--color-text-on-accent); }.plan-title { display:flex; align-items:center; justify-content:space-between; gap:12px; }.plan-title h2 { margin:0; }dt { margin-top:16px; font-size:13px; font-weight:600; }dd { margin:7px 0; }.stage { padding:20px 0; border-top:1px solid var(--color-border); }.stage h3 { margin:8px 0; }.check { padding:10px; border-left:3px solid var(--color-accent); background:var(--color-accent-surface); }.checkbox { flex-direction:row; align-items:center; }.checkbox input { width:auto; }.muted,.empty { font-size:12px; color:var(--color-text-muted); }summary { cursor:pointer; padding:8px 0; font-size:13px; } .error { color:var(--color-danger); }@media(max-width:600px) { .training-workspace { padding:18px; }.plan-title { flex-wrap:wrap; } }
</style>
