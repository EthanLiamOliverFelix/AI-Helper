<script setup lang="ts">
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
defineProps<{id:string}>()
const workspace = useResearchWorkspaceStore()
</script>
<template><i v-if="workspace.data.completedExercises.includes(id)" class="exercise-completed" role="img" aria-label="已完成" title="已完成">✓</i></template>
<style scoped>.exercise-completed{color:var(--color-success);font:600 15px/1 var(--font-ui);flex-shrink:0;margin-inline-start:6px}</style>
