<script setup lang="ts">
import { computed } from 'vue'
import DOMPurify from 'dompurify'
import { renderLuoguMarkdown } from '../utils/luoguMarkdown'
import { formatExerciseStatement } from '../utils/exerciseStatement'
const props = withDefaults(defineProps<{text?:string}>(), {text:''})
const html = computed(() => DOMPurify.sanitize(renderLuoguMarkdown(formatExerciseStatement(props.text))))
</script>
<template><div class="exercise-statement" v-html="html" /></template>
<style scoped>
.exercise-statement{line-height:1.85;overflow-wrap:anywhere}
.exercise-statement :deep(p){margin:0 0 .9em}
.exercise-statement :deep(> :last-child){margin-bottom:0}
.exercise-statement :deep(ul),.exercise-statement :deep(ol){padding-inline-start:1.8em;margin:.6em 0}
.exercise-statement :deep(li){margin:.4em 0}
.exercise-statement :deep(h1),.exercise-statement :deep(h2),.exercise-statement :deep(h3){font-size:1.1em;margin:1em 0 .5em}
.exercise-statement :deep(code){font-family:var(--font-code);font-size:1em;padding:2px 5px;border-radius:4px;background:var(--color-bg-panel);color:var(--color-accent-text);box-decoration-break:clone}
.exercise-statement :deep(pre){overflow:auto;padding:12px;background:var(--color-bg-deep);margin:.8em 0}
.exercise-statement :deep(pre code){padding:0;background:transparent;white-space:pre;overflow-wrap:normal}
.exercise-statement :deep(table){display:block;overflow:auto;border-collapse:collapse;margin:.8em 0}
.exercise-statement :deep(th),.exercise-statement :deep(td){padding:6px 10px;border:1px solid var(--color-border)}
.exercise-statement :deep(.katex-display){overflow:auto}
</style>
