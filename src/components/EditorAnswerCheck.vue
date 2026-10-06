<script setup lang="ts">
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useExerciseCheck } from '../composables/useExerciseCheck'
const { available, busy, visibleResult, check } = useExerciseCheck()
const workbench = useWorkbenchStore()
</script>
<template>
  <div v-if="available" class="answer-check">
    <button class="check-button" title="保存代码并运行 check.py，自动更新完成状态" aria-label="检查答案" :disabled="busy" :aria-busy="busy" @click="check"><i class="codicon" :class="busy ? 'codicon-loading codicon-modifier-spin' : 'codicon-check-all'" aria-hidden="true" />{{ busy ? '检查中' : '检查答案' }}</button>
    <button v-if="visibleResult" class="result-button" :class="visibleResult.status" title="在终端查看检查结果" @click="workbench.openTerminal('check-output')">{{ visibleResult.status === 'passed' ? '已通过' : visibleResult.status === 'failed' ? '未通过' : '检查异常' }}</button>

  </div>
</template>
<style scoped>
.answer-check{position:relative;display:flex;align-items:center;gap:6px}.check-button,.result-button{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border:1px solid var(--color-border);border-radius:4px;background:transparent;color:var(--color-text-secondary);font-size:12px;white-space:nowrap;cursor:pointer}.check-button:hover{background:var(--color-bg-hover);color:var(--color-text-primary)}.check-button:disabled{opacity:.5;cursor:default}.check-button .codicon{font-size:17px}.result-button.passed{color:var(--color-success)}.result-button.failed,.result-button.error{color:var(--color-danger)}
</style>
