<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import type { ResearchLesson } from '../data/researchCurriculum'
import { useTutorialExample } from '../composables/useTutorialExample'
const props = defineProps<{ lesson: ResearchLesson }>()
const InlineEditor = defineAsyncComponent(() => import('@guolao/vue-monaco-editor').then(module => module.VueMonacoEditor))
const { code, ready, saving, error, file, dirty, options, settings, verify, changed, mountedEditor, load } = useTutorialExample(props.lesson)
</script>
<template>
  <div class="tutorial-example-editor">
    <div class="example-toolbar"><span :title="file?.path">solution.py</span><small>{{ saving ? '保存中…' : dirty ? '未保存' : ready ? '已保存' : '加载中…' }}</small><button :disabled="!ready || saving" @click="verify">运行验证</button></div>
    <div v-if="ready" class="embedded-editor"><InlineEditor :value="code" language="python" :theme="settings.resolvedTheme === 'dark' ? 'vs-dark' : 'vs'" :options="options" @change="changed" @mount="mountedEditor" /></div>
    <pre v-else class="example-preview"><code>{{ code }}</code></pre>
    <div v-if="error" class="example-error" role="alert">{{ error }}<button v-if="!ready" @click="load">重试</button></div>
  </div>
</template>
<style scoped>
.tutorial-example-editor { border:1px solid var(--color-border); border-radius:8px; overflow:hidden; }
.example-toolbar { display:flex; align-items:center; gap:12px; padding:10px 14px; border-bottom:1px solid var(--color-border); background:var(--color-bg-deep); font-size:13px; }
.example-toolbar span { font-family:var(--font-code); }
.example-toolbar small { flex:1; color:var(--color-text-muted); font-size:11px; }
button { padding:6px 12px; border:1px solid var(--color-border); border-radius:5px; color:var(--color-text-primary); background:var(--color-bg-panel); cursor:pointer; font-family:inherit; }
button:disabled { opacity:.5; cursor:default; }
.embedded-editor { height:300px; min-width:0; }
.example-preview { margin:0; padding:16px; overflow:auto; font:14px/1.8 var(--font-code); background:var(--color-bg-deep); }
.example-error { padding:12px; color:var(--color-danger); font-size:13px; overflow-wrap:anywhere; }
.example-error button { margin-left:10px; }
</style>
