<script setup lang="ts">
import { useWorkbenchStore } from '../stores/workbenchStore'
const workbench=useWorkbenchStore()
</script>
<template><section class="practice-entry"><h2>基础知识加练</h2><p>按知识点生成独立题单，巩固理解与代码实践。</p><button @click="workbench.openPracticeSet()">生成加练题单 →</button><button @click="workbench.openPracticeSet()">我的加练题单 →</button></section></template>
<style scoped>.practice-entry{border:1px solid var(--color-border);border-radius:8px;padding:18px;background:var(--color-bg-panel)}h2{font-size:17px;margin:0 0 8px}p{font-size:12px;color:var(--color-text-muted);line-height:1.7}button{display:block;margin:8px 0 0;border:0;background:transparent;color:var(--color-accent-text);font:inherit;font-size:13px;cursor:pointer;padding:4px 0}</style>
