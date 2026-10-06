<script setup lang="ts">
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { computed } from 'vue'
import { practiceNodeLocked } from '../data/researchPracticeTree'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import ResearchKnowledgeMap from './ResearchKnowledgeMap.vue'
import CurriculumPlaceholder from './CurriculumPlaceholder.vue'
import LearningPanel from './LearningPanel.vue'
import ResearchTrainingLab from './ResearchTrainingLab.vue'
const plans=useLearningPlanStore()
const workspace = useResearchWorkspaceStore()
const node = computed(() => plans.practiceNodes.find(item => item.id === workspace.selectedPracticeNodeId))
const locked = computed(() => node.value && practiceNodeLocked(node.value, workspace.passedLessons, workspace.passedNodes, workspace.data.skippedNodes))
</script>
<template>
  <div class="practice-workspace"><CurriculumPlaceholder v-if="plans.selectedCatalog" practice /><ResearchKnowledgeMap v-else-if="!node" />
    <template v-else><div class="back"><button @click="workspace.selectedPracticeNodeId = ''">← 返回练习与项目总览</button><span>{{ node.name }}</span></div>
      <div v-if="locked" class="placeholder"><h1>前置知识尚未完成</h1><p>返回技能树完成前置复盘，或显式跳过前置知识后继续。</p></div>
      <LearningPanel v-else-if="node.kind === 'lesson'" :key="node.id" practice />
      <ResearchTrainingLab v-else-if="node.kind === 'project'" :key="node.id" />
      <div v-else class="placeholder"><h1>{{ node.name }}</h1><p>{{ node.summary }}</p><p>实践内容规划中。这里将提供应用案例与配套练习；当前尚未开放。已有相关基础时可返回技能树显式跳过此节点。</p></div>
    </template>
  </div>
</template>
<style scoped>
.practice-workspace { height:100%; display:flex; flex-direction:column; min-height:0; }.practice-workspace > :last-child { flex:1; min-height:0; }.back { display:flex; align-items:center; gap:14px; padding:10px 18px; border-bottom:1px solid var(--color-border); color:var(--color-text-muted); font-size:12px; flex-shrink:0; }.back button { border:0; background:transparent; color:var(--color-accent-text); cursor:pointer; }.placeholder { padding:32px; background:var(--color-bg-deep); color:var(--color-text-primary); }.placeholder p { color:var(--color-text-secondary); line-height:1.8; }
</style>
