<script setup lang="ts">
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
defineProps<{ lessonId: string }>()
const workspace = useResearchWorkspaceStore()
</script>
<template><i v-if="workspace.isKnowledgeSelfMastered(lessonId)" class="codicon codicon-check mastery-mark" role="img" aria-label="自查已掌握" title="自查已掌握" /></template>
<style scoped>.mastery-mark{color:var(--color-success-bright)!important;font-size:15px!important;flex-shrink:0;margin-left:auto}</style>
