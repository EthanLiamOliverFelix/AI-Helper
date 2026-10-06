<script setup lang="ts">
import {computed,ref} from 'vue'
import {useResearchWorkspaceStore} from '../stores/researchWorkspaceStore'
import {useLearningPlanStore} from '../stores/learningPlanStore'
import {useAiStore} from '../stores/aiStore'
import {curriculumEntry} from '../data/researchCatalog'
import {EXERCISE_TIER_LABELS,type ExerciseTier,type ExerciseKnowledgeScope} from '../utils/researchGeneration'
import {GENERATION_PHASE_LABELS} from '../utils/exerciseAutomation'
const props=defineProps<{lessonId:string}>(),emit=defineEmits<{created:[];cancel:[]}>()
const workspace=useResearchWorkspaceStore(),plans=useLearningPlanStore(),ai=useAiStore()
const tier=ref<ExerciseTier>('function'),scope=ref<ExerciseKnowledgeScope>('current'),direction=ref(''),prompt=ref(''),error=ref('')
const status=computed(()=>workspace.generationStatus[props.lessonId])
async function generate(){
  error.value=''
  try{
    const learnedLessons=workspace.passedLessons.filter(id=>id!==props.lessonId).map(id=>({id,name:curriculumEntry(id)?.topic.name??plans.allLessons.find(item=>item.id===id)?.name??id,objective:''}))
    const exercise=await workspace.generateExercise(props.lessonId,{tier:tier.value,scope:scope.value,direction:direction.value,customPrompt:prompt.value,learnedLessons})
    workspace.selectedExerciseId=exercise.id;workspace.practicePage='detail';emit('created')
  }catch(reason){error.value=String(reason)}
}
</script>
<template><section class="coding-generator"><header><h2>生成编码题</h2><button :disabled="status?.busy" @click="workspace.practicePage='detail';emit('cancel')">返回题单</button></header><p>每次生成一道题，加入当前知识点的编码练习。</p><div class="fields"><label>练习形式<select v-model="tier" :disabled="status?.busy"><option v-for="(label,key) in EXERCISE_TIER_LABELS" :key="key" :value="key">{{label}}</option></select></label><label>知识范围<select v-model="scope" :disabled="status?.busy"><option value="current">当前知识点</option><option value="learned">当前与已学知识点</option></select></label></div><label>想练习什么<textarea v-model="direction" rows="3" maxlength="2000" :disabled="status?.busy" placeholder="可选：说明希望加强的操作、难度或应用场景；不需要提供具体答案。" /></label><details><summary>补充出题提示词</summary><textarea v-model="prompt" rows="4" maxlength="6000" :disabled="status?.busy" aria-label="补充出题提示词" /></details><button class="primary" :disabled="!ai.isConfigured||status?.busy" @click="generate">{{status?.busy?GENERATION_PHASE_LABELS[status.phase]:'生成并加入当前知识点'}}</button><p v-if="!ai.isConfigured">请先在设置中配置导师模型。</p><p v-if="error" role="alert">{{error}}</p></section></template>
<style scoped>
.coding-generator{border:1px solid var(--color-border);border-radius:8px;padding:20px;margin:20px 0;background:var(--color-bg-panel)}header,.fields{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}h2{font-size:20px;margin:0}label{display:flex;flex-direction:column;gap:8px;margin:16px 0;flex:1;font-size:13px}select,textarea{font:inherit;padding:10px;box-sizing:border-box;width:100%;color:var(--color-text-primary);background:var(--color-bg-deep);border:1px solid var(--color-border);border-radius:5px}button{padding:9px 14px;background:var(--color-bg-deep);border:1px solid var(--color-border);border-radius:5px;color:var(--color-accent-text);cursor:pointer}button:disabled{opacity:.5;cursor:default}.primary{margin-top:16px;background:var(--color-accent-strong);color:var(--color-text-on-accent)}p{font-size:13px;color:var(--color-text-muted)}summary{cursor:pointer;color:var(--color-accent-text)}[role=alert]{color:var(--color-danger)}
</style>
