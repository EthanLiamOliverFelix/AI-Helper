<script setup lang="ts">
import { ref } from 'vue'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useAiStore } from '../stores/aiStore'
import { QUIZ_LABELS, type QuizKind } from '../utils/knowledgeQuiz'
import type { GeneratedExercise } from '../utils/researchGeneration'
const props=defineProps<{lessonId:string;demoContext?:string}>(),emit=defineEmits<{created:[exercise:GeneratedExercise]}>()
const workspace=useResearchWorkspaceStore(),ai=useAiStore(),kind=ref<QuizKind>('single'),direction=ref(''),error=ref('')
async function generate(){error.value='';try{const exercise=await workspace.generateQuiz(props.lessonId,kind.value,direction.value+(props.demoContext?'\n围绕应用实验出题，把必要参数与数据写入题面；使用出题时快照，不依赖后续滑块变化。实验数据：'+props.demoContext:''));emit('created',exercise)}catch(cause){error.value=String(cause)}}
</script>
<template><section class="quiz-generator"><h2>概念测验与简答</h2><div class="fields"><label>题型<select v-model="kind" :disabled="workspace.quizBusy[lessonId]"><option v-for="(label,key) in QUIZ_LABELS" :key="key" :value="key">{{label}}</option></select></label><label>想检验什么？<input v-model="direction" maxlength="2000" :disabled="workspace.quizBusy[lessonId]" placeholder="可选：概念辨析、基本计算或解释原因" /></label></div><button :disabled="!ai.isConfigured||workspace.quizBusy[lessonId]" @click="generate">{{workspace.quizBusy[lessonId]?'正在出题与复核…':'生成测验'}}</button><p v-if="!ai.isConfigured">请先配置导师模型；已有客观题仍可离线作答。</p><p v-if="error" role="alert">{{error}}</p></section></template>
<style scoped>
.quiz-generator{border:1px solid var(--color-border);padding:18px;border-radius:8px;margin:16px 0;background:var(--color-bg-panel);color:var(--color-text-primary)}h2{font-size:17px;margin:0 0 16px}.fields{display:flex;flex-wrap:wrap;gap:16px}label{display:flex;flex-direction:column;gap:8px;font-size:13px;flex:1}input,select{background:var(--color-bg-deep);border:1px solid var(--color-border);border-radius:4px;color:inherit;padding:9px;font:inherit}button{margin-top:16px;padding:9px 15px;border:0;border-radius:4px;background:var(--color-accent-strong);color:var(--color-text-on-accent);cursor:pointer}button:disabled{opacity:.5;cursor:default}p{font-size:12px;line-height:1.7;color:var(--color-text-muted)}[role=alert]{color:var(--color-danger)}
</style>
