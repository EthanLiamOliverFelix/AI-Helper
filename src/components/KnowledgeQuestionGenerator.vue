<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useAiStore } from '../stores/aiStore'
import { QUIZ_LABELS, type QuizKind } from '../utils/knowledgeQuiz'
import { validatePracticeBatch } from '../utils/practiceSets'
import { EXERCISE_TIER_LABELS, type ExerciseTier } from '../utils/researchGeneration'
const props=defineProps<{lessonId:string}>(),emit=defineEmits<{created:[id:string];cancel:[]}>()
const workspace=useResearchWorkspaceStore(),ai=useAiStore()
const category=ref<'quiz'|'code'>('quiz'),kind=ref<QuizKind>('single'),count=ref(1),direction=ref(''),busy=ref(false),error=ref('')
const tier=ref<ExerciseTier>('function')
const modeHint=computed(()=>category.value==='quiz'?'直接在题面中作答，适合概念辨析、计算和解释。':tier.value==='function'?'补全关键函数，通过检查脚本验证实现。':tier.value==='training'?'完成模型或算法的训练流程，并验证结果。':'围绕具体任务搭建项目，逐步实现并验证目标。')
const bankId=computed(()=>`knowledge-bank:${props.lessonId}`)
const bank=computed(()=>workspace.practiceSets.find(item=>item.id===bankId.value))
const status=computed(()=>workspace.supplementStatus[bankId.value])
const remaining=computed(()=>bank.value?.batch?.slots.some(slot=>slot.state!=='success'))
const running=computed(()=>Object.values(workspace.supplementStatus).some(item=>item.busy))
watch(category,()=>{count.value=1})
async function generate(resume=false){
  if(busy.value)return
  busy.value=true;error.value=''
  try{
    if(!resume)validatePracticeBatch(category.value,count.value)
    const target=await workspace.ensureKnowledgeBank(props.lessonId)
    await workspace.generatePracticeBatch(target.id,resume?undefined:{category:category.value,kind:kind.value,count:count.value,direction:direction.value,...(category.value==='code'?{tier:tier.value}:{})})
    const slots=workspace.practiceSets.find(item=>item.id===target.id)?.batch?.slots??[]
    const latest=[...slots].reverse().find(slot=>slot.exerciseId)?.exerciseId
    if(latest&&!slots.some(slot=>slot.state!=='success'))emit('created',latest)
  }catch(cause){error.value=String(cause)}finally{busy.value=false}
}
async function discard(){try{await workspace.discardPracticeBatch(bankId.value)}catch(cause){error.value=String(cause)}}
</script>
<template><section class="question-generator"><header><div><span class="eyebrow">当前知识点 · 题目生成</span><h2>生成新题目</h2><p>题目保存到当前知识点，生成后可继续编辑和排序。</p></div><button :disabled="busy" @click="emit('cancel')"><i class="codicon codicon-arrow-left" aria-hidden="true" />返回题目</button></header><div class="generation-form">
<div class="fields"><label>题目类别<select v-model="category" :disabled="busy"><option value="quiz">非编码题</option><option value="code">编码题</option></select></label><label v-if="category==='quiz'">题型<select v-model="kind" :disabled="busy"><option v-for="(label,key) in QUIZ_LABELS" :key="key" :value="key">{{label}}</option></select></label><label v-else>编码模式<select v-model="tier" :disabled="busy"><option v-for="(label,key) in EXERCISE_TIER_LABELS" :key="key" :value="key">{{label}}</option></select></label><label>生成数量<input v-model.number="count" :disabled="busy" type="number" min="1" :max="category==='code'?3:10" /></label></div>
<div class="mode-hint"><i class="codicon" :class="category==='code'?'codicon-code':'codicon-checklist'" aria-hidden="true" /><span>{{modeHint}}</span><small>本次最多 {{category==='code'?3:10}} 道</small></div><label><span class="field-title">练习目标与补充要求 <small class="optional">选填</small></span><textarea v-model="direction" :disabled="busy" rows="5" maxlength="2000" placeholder="说明想巩固的概念、应用场景或难度，也可以补充出题提示词。" /></label><div class="generation-footer"><div><p>单次上限：非编码题 10 道，编码题 3 道。</p><p v-if="!ai.isConfigured" class="configuration-hint">请先在设置中配置导师模型。</p></div>
<button class="primary" :disabled="!ai.isConfigured||running||busy||remaining" @click="generate()"><i class="codicon" :class="busy?'codicon-loading codicon-modifier-spin':'codicon-sparkle'" aria-hidden="true" />{{busy?'正在生成…':'生成并加入当前知识点'}}</button></div></div>
<section v-if="bank?.batch" class="batch" aria-live="polite"><p>{{status?.phase??'生成任务已保存'}} · 已生成 {{bank.batch.slots.filter(slot=>slot.state==='success').length}} / {{bank.batch.count}} 道</p><progress :value="bank.batch.slots.filter(slot=>slot.state==='success').length" :max="bank.batch.count" aria-label="题目生成进度" /><button v-if="status?.busy" :disabled="status.stop" @click="workspace.stopPracticeBatch(bankId)">{{status.stop?'正在停止…':'停止后续生成'}}</button><template v-else-if="remaining"><button :disabled="!ai.isConfigured||running||busy" @click="generate(true)">重试未完成题目</button><button :disabled="busy" @click="discard">放弃未完成部分</button></template><p v-for="(slot,i) in bank.batch.slots.filter(item=>item.error)" :key="i" class="error">{{slot.error}}</p></section>
<p v-if="error" role="alert" class="error error-banner">{{error}}</p></section></template>
<style scoped>.question-generator{max-width:900px;margin:0 auto}header{display:flex;align-items:start;justify-content:space-between;gap:16px}h2{font-size:21px;margin:0}p{color:var(--color-text-muted);font-size:12px;line-height:1.8}.fields{display:flex;gap:16px;flex-wrap:wrap}label{display:flex;flex-direction:column;gap:8px;margin:18px 0;font-size:13px}.fields label{flex:1;min-width:120px}input,select,textarea{padding:11px;border:1px solid var(--color-border);border-radius:6px;background:var(--color-bg-panel);color:var(--color-text-primary);font:inherit;box-sizing:border-box;min-width:0}textarea{width:100%;resize:vertical}button{padding:9px 14px;border:1px solid var(--color-border);border-radius:6px;background:var(--color-bg-panel);color:var(--color-accent-text);cursor:pointer}button:disabled{opacity:.5;cursor:default}.primary{background:var(--color-accent-strong);color:var(--color-text-on-accent)}.batch{border-top:1px solid var(--color-border);margin-top:24px;padding-top:12px}.batch button{margin-right:8px}.error{color:var(--color-danger)}

.question-generator{max-width:1000px}.eyebrow{display:block;font-size:11px;color:var(--color-accent-text);margin-bottom:10px}header{align-items:center;padding-bottom:22px;border-bottom:1px solid var(--color-border);margin-bottom:24px}header p{margin:10px 0 0}header button,button.primary{display:inline-flex;align-items:center;gap:8px}.generation-form{padding:22px 24px;border:1px solid var(--color-border);border-radius:10px;background:var(--color-bg-panel)}.fields label{margin-top:0;margin-bottom:18px}input,select,textarea{background:var(--color-bg-deep);line-height:1.6}.mode-hint{display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:7px;background:var(--color-accent-surface);color:var(--color-text-secondary);font-size:12px;line-height:1.7}.mode-hint>.codicon{color:var(--color-accent-text)}.mode-hint span{flex:1}.mode-hint small{white-space:nowrap;color:var(--color-accent-text);font-size:11px}.optional{font-size:11px;color:var(--color-text-muted)}.generation-footer{display:flex;justify-content:space-between;gap:16px;align-items:center;margin-top:22px;padding-top:18px;border-top:1px solid var(--color-border)}.generation-footer p{margin:0;font-size:11px}.generation-footer .configuration-hint{margin-top:5px}.generation-footer .primary{white-space:nowrap;padding:11px 16px}.batch{border:1px solid var(--color-border);border-radius:8px;background:var(--color-bg-panel);padding:16px 20px}.batch progress{display:block;width:100%;height:6px;accent-color:var(--color-accent);margin:14px 0 18px}.error-banner{border:1px solid var(--color-danger);padding:12px 14px;border-radius:7px;overflow-wrap:anywhere}input:focus-visible,select:focus-visible,textarea:focus-visible,button:focus-visible{outline:2px solid var(--color-accent);outline-offset:2px}button:hover:not(:disabled){filter:brightness(1.12)}@media(max-width:800px){.generation-form{padding:18px}.generation-footer{align-items:stretch;flex-direction:column}.generation-footer .primary{justify-content:center}.mode-hint{flex-wrap:wrap}.mode-hint small{margin-left:26px}}

.question-generator{container-type:inline-size}.field-title{display:flex;align-items:center;gap:8px}@container(max-width:620px){.generation-footer{align-items:stretch;flex-direction:column}.generation-footer .primary{justify-content:center}.mode-hint{flex-wrap:wrap}.mode-hint small{margin-left:26px}}
</style>
