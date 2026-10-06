<script setup lang="ts">
import { useProblemStore } from '../stores/problemStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
const store = useProblemStore()
const workbench = useWorkbenchStore()
</script>
<template>
  <div v-if="store.currentLanguage === 'python'" class="editor-run">
    <button title="使用所选 Python 在终端运行（Ctrl+F5）" aria-label="运行 Python" :disabled="workbench.terminalRunning || !store.currentCode.trim()" @click="workbench.openTerminal('run')"><i class="codicon codicon-play" aria-hidden="true" /></button>
  </div>
</template>
<style scoped>
.editor-run { position: relative; display: flex; align-items: center; }
.editor-run > button { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border: 0; border-radius: 3px; padding: 0; background: transparent; color: var(--color-text-secondary); cursor: pointer; }
.editor-run > button:hover:not(:disabled) { background: var(--color-bg-hover); color: var(--color-text-primary); }
.editor-run > button:disabled { opacity: .4; cursor: not-allowed; }
.editor-run .codicon { font-size: 18px; }
.editor-run > .editor-run__arrow { width: 20px; }
.editor-run__menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 60; width: 155px; padding: 4px; border: 1px solid var(--color-border-control); border-radius: 4px; background: var(--color-bg-panel); box-shadow: 0 4px 14px var(--color-overlay); }
.editor-run__menu button { display: flex; align-items: center; justify-content: space-between; width: 100%; border: 0; padding: 7px 9px; background: transparent; color: var(--color-text-primary); cursor: pointer; text-align: left; }
.editor-run__menu button:hover { background: var(--color-bg-hover); }
</style>
