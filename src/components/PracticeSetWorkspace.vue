<script setup lang="ts">
import {computed,watch} from 'vue'
import KnowledgeQuizWorkspace from './KnowledgeQuizWorkspace.vue'
import {useResearchWorkspaceStore} from '../stores/researchWorkspaceStore'
import {useLearningPlanStore} from '../stores/learningPlanStore'
const props=defineProps<{setId?:string}>(),workspace=useResearchWorkspaceStore(),plans=useLearningPlanStore()
// Saved old tabs retain access to their questions via the owning knowledge point.
const lessonId=computed(()=>workspace.practiceSets.find(item=>item.id===props.setId)?.lessonId??(plans.selectedCatalogId||workspace.selectedPracticeNodeId))
watch(()=>props.setId,id=>{if(id){const items=workspace.setExercises(id);if(!items.some(item=>item.id===workspace.selectedExerciseId))workspace.selectedExerciseId=items[0]?.id??''}},{immediate:true})
</script>
<template><div class="legacy-question-page"><KnowledgeQuizWorkspace v-if="lessonId" :key="lessonId" :lesson-id="lessonId" /><p v-else>请从左侧目录选择知识点，再生成新题目。</p></div></template>
<style scoped>.legacy-question-page{height:100%;min-height:0;padding:24px;box-sizing:border-box;overflow:hidden;color:var(--color-text-primary);background:var(--color-bg-deep)}</style>
