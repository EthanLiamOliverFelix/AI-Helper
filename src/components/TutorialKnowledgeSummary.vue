<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import type { ResearchLesson } from '../data/researchCurriculum'
import type { ResearchTutorial } from '../data/researchTutorials'
import { useTutorialKnowledgeStore } from '../stores/tutorialKnowledgeStore'
import { useAiStore } from '../stores/aiStore'
import { knowledgeMarkdown,type TutorialKnowledge } from '../utils/tutorialKnowledge'
import ResearchStatement from './ResearchStatement.vue'
import ResearchText from './ResearchText.vue'
import 'katex/dist/katex.min.css'
const props=defineProps<{lesson:ResearchLesson;tutorial:ResearchTutorial}>()
const knowledge=useTutorialKnowledgeStore(),ai=useAiStore(),record=ref<TutorialKnowledge>(),error=ref('')
const progress=computed(()=>knowledge.status[props.lesson.id])
let revision=0
async function prepare(){const token=++revision;record.value=undefined;error.value='';try{const result=ai.isConfigured?await knowledge.ensure(props.lesson,props.tutorial):await knowledge.cachedFor(props.lesson,props.tutorial);if(token===revision)record.value=result}catch(cause){if(token===revision)error.value=String(cause)}}
watch(()=>JSON.stringify([props.lesson.name,props.lesson.explanation,props.lesson.prerequisites,props.tutorial,ai.isConfigured]),prepare,{immediate:true})
</script>
<template>
  <section class="knowledge-summary"><h2>本节总结</h2>
    <ResearchStatement v-if="record" :text="knowledgeMarkdown(record)" />
    <dl v-else><div><dt>操作</dt><dd><ResearchText :text="tutorial.summary.operations" /></dd></div><div><dt>知识点</dt><dd><ResearchText :text="tutorial.summary.concepts" /></dd></div><div><dt>公式</dt><dd><ResearchText :text="tutorial.summary.formula" /></dd></div></dl>
    <p v-if="progress?.busy" class="status" role="status">{{progress.phase==='synthesize'?'正在整理复习小结…':`正在提取知识点 ${progress.completed}/${progress.total}…`}}</p>
    <p v-else-if="error" class="error" role="alert">{{error}} <button @click="prepare">重试提取</button></p>
    <small v-else-if="!ai.isConfigured&&!record">配置导师模型后，将自动整理本节小结并用于出题。</small>
    <details v-if="record"><summary>对应教程章节</summary><ul><li v-for="source in record.sources" :key="source.section">{{source.section}}. {{source.title}}</li></ul></details>
  </section>
</template>
<style scoped>
.knowledge-summary{margin:28px 0}.knowledge-summary h2{margin:0 0 16px}.knowledge-summary dl{margin:0;display:grid;gap:14px}.knowledge-summary dl>div{display:flex;align-items:baseline;gap:18px}.knowledge-summary dt{flex:0 0 3em;font-weight:600}.knowledge-summary dd{margin:0;min-width:0;color:var(--color-text-secondary)}.status,small,summary{color:var(--color-text-muted);font-size:13px}.error{color:var(--color-danger);font-size:13px}summary{cursor:pointer;padding:10px 0}button{background:var(--color-bg-panel);color:var(--color-accent-text);border:1px solid var(--color-border);border-radius:5px;padding:5px 10px;cursor:pointer}
</style>
