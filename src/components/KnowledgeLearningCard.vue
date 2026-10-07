<script setup lang="ts">
import {computed,ref,useId,watch} from 'vue'
import {openUrl} from '@tauri-apps/plugin-opener'
import {knowledgeCardFor,KNOWLEDGE_SOURCES} from '../data/knowledgeCards'
import {useLearningPlanStore} from '../stores/learningPlanStore'
const props=defineProps<{lessonId:string;fallback:string;done:number;total:number}>()
const plans=useLearningPlanStore()
const custom=computed(()=>plans.pointFor(props.lessonId)?.point.card)
const card=computed(()=>knowledgeCardFor(props.lessonId)??(custom.value?{...custom.value,practice:['按练习目标选择编码或概念练习'],readingHint:'查看本知识点的推荐资料；链接正文不会自动发送给模型。'}:undefined)),expanded=ref(false),error=ref(''),contentId=useId()
const sources=computed(()=>{const builtin=knowledgeCardFor(props.lessonId);return builtin?builtin.sourceIds.map(id=>KNOWLEDGE_SOURCES[id]):(custom.value?.sources??[]).map(source=>({...source,language:'',level:'学习资料'}))})
watch(()=>props.lessonId,()=>{expanded.value=false;error.value=''})
async function openSource(url:string){
 error.value=''
 try{await openUrl(url)}catch(cause){error.value=`未能打开链接：${String(cause)}`}
}
</script>
<template><section class="learning-brief knowledge-card">
 <div class="card-heading"><div class="card-intro"><span class="eyebrow">本节目标</span><p>{{card?.knowledge.join('；')??fallback}}</p><button v-if="card" class="card-toggle" :aria-expanded="expanded" :aria-controls="contentId" @click="expanded=!expanded"><i class="codicon" :class="expanded?'codicon-chevron-up':'codicon-chevron-down'" aria-hidden="true" />知识卡片 · 验收标准 · 学习资料</button></div><div class="exercise-progress"><strong>{{done}}<small> / {{total}}</small></strong><span>练习已完成</span></div></div>
 <div v-if="card" v-show="expanded" :id="contentId" class="card-body">
  <section><h3>学习要点</h3><ul><li v-for="item in card.knowledge" :key="item">{{item}}</li></ul><p class="practice">建议动手方式：{{card.practice.join('、')}}</p></section>
  <section><h3>验收标准</h3><ul><li v-for="item in card.acceptance" :key="item">{{item}}</li></ul></section>
  <section><h3>推荐学习资料</h3><p class="reading-hint">{{card.readingHint}}</p><div class="source-list"><a v-for="source in sources" :key="source.url" :href="source.url" target="_blank" rel="noopener noreferrer" @click.prevent="openSource(source.url)">{{source.title}} ↗<small>{{source.language}} {{source.level}}</small></a><p v-if="!sources.length">暂无推荐资料。</p></div></section>
  <p v-if="error" class="error" role="alert">{{error}}</p>
 </div>
</section></template>
<style scoped>
.knowledge-card.learning-brief{display:block;padding:14px 20px;border:1px solid var(--color-border);border-radius:10px;background:var(--color-bg-panel);margin-bottom:18px;flex-shrink:0}
.card-heading{display:flex;align-items:center;justify-content:space-between;gap:20px}.card-intro{min-width:0;flex:1}.eyebrow{font-size:11px;color:var(--color-text-muted)}.card-intro>p{margin:7px 0;font-size:13px;line-height:1.7;color:var(--color-text-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card-toggle{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:var(--color-accent-text);padding:5px 0;font:inherit;font-size:12px;cursor:pointer}.card-toggle:focus-visible,a:focus-visible{outline:2px solid var(--color-accent);outline-offset:3px}
.exercise-progress{flex-shrink:0;text-align:right}.exercise-progress strong{display:block;font-size:23px;color:var(--color-accent-text)}.exercise-progress small,.exercise-progress>span{font-size:11px;color:var(--color-text-muted)}
.card-body{border-top:1px solid var(--color-border);margin-top:12px;padding-top:12px;max-height:min(32vh,300px);overflow:auto;display:grid;grid-template-columns:1fr 1fr;gap:12px 24px;font-size:12px;line-height:1.8}.card-body>section:last-of-type{grid-column:1/-1}h3{font-size:13px;margin:0 0 6px}ul{margin:0;padding-inline-start:20px}li{margin:4px 0;overflow-wrap:anywhere}.practice,.reading-hint{color:var(--color-text-muted);margin:8px 0}.source-list{display:flex;gap:12px;flex-wrap:wrap}a{display:flex;flex-direction:column;color:var(--color-accent-text);text-decoration:none}a:hover{text-decoration:underline}a small{color:var(--color-text-muted);font-size:10px}.error{color:var(--color-danger);grid-column:1/-1}@media(max-width:700px){.knowledge-card{padding:12px}.card-body{grid-template-columns:1fr}.exercise-progress{display:none}}
</style>
