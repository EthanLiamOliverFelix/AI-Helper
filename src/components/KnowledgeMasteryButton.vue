<script setup lang="ts">
import { computed, ref } from 'vue'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
const props = defineProps<{ lessonId: string }>()
const workspace = useResearchWorkspaceStore()
const mastered = computed(() => workspace.isKnowledgeSelfMastered(props.lessonId))
const busy = ref(false), error = ref('')
async function toggle() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { await workspace.setKnowledgeSelfMastered(props.lessonId, !mastered.value) }
  catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
</script>
<template>
  <span class="mastery-control">
    <button class="mastery-button" :class="{mastered}" :aria-pressed="mastered" :disabled="busy" :title="mastered?'自查已掌握；点击取消标记':'自查本节知识，标记为已掌握'" @click="toggle">
      <i class="codicon" :class="mastered?'codicon-check':'codicon-circle-outline'" aria-hidden="true" />{{busy?'保存中…':mastered?'已掌握':'标记已掌握'}}
    </button>
    <span v-if="error" class="mastery-error" role="alert">{{error}}</span>
  </span>
</template>
<style scoped>
.mastery-control{display:inline-flex;align-items:center;position:relative}.mastery-button{display:inline-flex;align-items:center;gap:6px;padding:9px 12px;border:1px solid var(--color-border);border-radius:6px;background:var(--color-bg-panel);color:var(--color-text-secondary);font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}.mastery-button:hover{border-color:var(--color-success-bright);color:var(--color-success-bright)}.mastery-button.mastered{border-color:var(--color-success-bright);color:var(--color-success-bright)}.mastery-button:focus-visible{outline:2px solid var(--color-accent);outline-offset:2px}.mastery-button:disabled{opacity:.6;cursor:wait}.mastery-error{position:absolute;top:100%;right:0;z-index:1;min-width:180px;padding:8px;background:var(--color-bg-panel);color:var(--color-danger);font-size:12px}
</style>
