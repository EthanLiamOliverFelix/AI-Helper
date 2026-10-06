<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { useResearchStore } from '../stores/researchStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useAiStore } from '../stores/aiStore'
import { knowledgeGenerationPrompt, parsePlanJson, parsePlanResponse, parseKnowledgePoint } from '../utils/learningPlanGeneration'
import { requestResearchGeneration } from '../utils/researchGeneration'
const plans=useLearningPlanStore(),research=useResearchStore(),workspace=useResearchWorkspaceStore(),ai=useAiStore()
const name=ref(''),requirement=ref(''),customPrompt=ref(''),generateStructure=ref(true),busy=ref(false),error=ref(''),treeLesson=ref(''),prerequisites=ref<string[]>([])
const kind=computed(()=>plans.manager?.kind??'overview')
const title=computed(()=>({plan:'创建学习计划',module:'添加大模块',point:'生成知识点教程与题单',tree:'手动添加知识树节点',overview:plans.selectedPlan?.name??'学习计划'})[kind.value])
watch(treeLesson,id=>{prerequisites.value=[...(plans.selectedPlan?.tree.find(node=>node.lessonId===id)?.prerequisites??[])]})
const points=computed(()=>plans.selectedPlan?.modules.flatMap(module=>module.points)??[])
function prompt(){return knowledgeGenerationPrompt(requirement.value,kind.value==='plan'?'plan':'point',name.value)}
async function submit(){
  if(busy.value)return
  const planId=plans.selectedPlanId,moduleId=plans.manager?.moduleId,scope=kind.value
  busy.value=true;error.value=''
  try{
    if(scope==='tree'){await plans.setTreeNode(planId,treeLesson.value,prerequisites.value)}
    else if(scope==='module'){await plans.addModule(planId,name.value)}
    else {
      if(!name.value.trim()||name.value.length>100)throw new Error('请输入 1 至 100 字的名称。')
      if(scope==='plan'&&!generateStructure.value){await plans.addPlan({id:`user-plan:${crypto.randomUUID()}`,name:name.value.trim(),requirement:requirement.value,prompt:'',modules:[],tree:[]})}
      else {
        if(!requirement.value.trim())throw new Error('请描述学习目标、现有基础和想补充的知识。')
        const usedPrompt=customPrompt.value.trim()||prompt(),raw=await requestResearchGeneration(usedPrompt)
        if(scope==='plan')await plans.addPlan(parsePlanResponse(raw,name.value.trim(),requirement.value,usedPrompt))
        else {const module=plans.plans.find(plan=>plan.id===planId)?.modules.find(module=>module.id===moduleId);if(!module)throw new Error('模块不存在。');const point=parseKnowledgePoint(parsePlanJson(raw),module.name,requirement.value,usedPrompt);await plans.addPoint(planId,module.id,point);research.selectedId=point.lesson.id;workspace.selectedPracticeNodeId=point.lesson.id;workspace.practicePage='detail';plans.manager=null;return}
      }
    }
    plans.manager={kind:'overview'}
  }catch(cause){error.value=String(cause)}finally{busy.value=false}
}
function readPoint(id:string){research.selectedId=id;workspace.selectedPracticeNodeId=id;workspace.practicePage='detail';plans.manager=null}
</script>
<template>
<main class="plan-manager"><header><small>学习计划 · 教程与配套题单</small><h1>{{title}}</h1><button v-if="kind!=='overview'" :disabled="busy" @click="plans.manager={kind:'overview'}">返回计划</button></header>
<template v-if="kind==='overview' && !plans.selectedPlan"><p>推荐计划保持只读。请选择一个自建计划，或创建新的学习计划。</p><button @click="plans.manager=null">返回推荐计划</button></template><template v-else-if="kind==='overview'"><p>按模块补充需要学习的知识点。教程与题单使用同一层级，知识树由你手动添加。</p><div class="actions"><button @click="plans.manager={kind:'module'}">＋ 添加大模块</button><button @click="plans.manager={kind:'tree'}">＋ 添加知识树节点</button></div><section v-for="module in plans.selectedPlan?.modules" :key="module.id"><h2>{{module.name}}</h2><button @click="plans.manager={kind:'point',moduleId:module.id}">＋ 生成小知识点</button><button v-for="point in module.points" :key="point.lesson.id" class="point" @click="readPoint(point.lesson.id)">{{point.lesson.name}} →</button></section><p v-if="!plans.selectedPlan?.modules.length">尚未添加模块。</p></template>
<form v-else @submit.prevent="submit">
<template v-if="kind==='tree'"><p v-if="!points.length">请先生成一个小知识点，再将它添加到知识树。</p><label>知识点<select v-model="treeLesson" required :disabled="busy"><option value="">选择知识点</option><option v-for="point in points" :key="point.lesson.id" :value="point.lesson.id">{{point.lesson.name}}</option></select></label><fieldset><legend>前置知识（可不选）</legend><label v-for="point in points.filter(point=>point.lesson.id!==treeLesson)" :key="point.lesson.id" class="check"><input v-model="prerequisites" type="checkbox" :value="point.lesson.id" :disabled="busy" />{{point.lesson.name}}</label></fieldset></template>
<template v-else><label>{{kind==='plan'?'计划名称':kind==='module'?'模块名称':'知识点名称'}}<input v-model="name" maxlength="100" required :disabled="busy" /></label><label v-if="kind==='plan'" class="check"><input v-model="generateStructure" type="checkbox" :disabled="busy" />根据学习需求生成模块结构与教程</label><template v-if="kind==='point'||kind==='plan'&&generateStructure"><label>我想学习什么<textarea v-model="requirement" rows="5" required :disabled="busy" placeholder="例如：我熟悉 Python，想学习时间序列预测，从数据窗口、基线模型到一个小型训练实验。" @input="customPrompt=''" /></label><details><summary @click="customPrompt ||= prompt()">调整 AI 生成提示词</summary><textarea v-model="customPrompt" rows="12" :disabled="busy" aria-label="教程生成提示词" /></details><p v-if="!ai.isConfigured">请先在设置中配置导师模型。</p></template></template>
<button class="primary" :disabled="busy">{{busy?'生成与保存中…':kind==='module'?'创建模块':kind==='tree'?'保存节点':kind==='plan'&&!generateStructure?'创建空白计划':'生成并保存教程与题单'}}</button><p v-if="error" class="error" role="alert">{{error}}</p>
</form></main>
</template>
<style scoped>
.plan-manager{height:100%;overflow:auto;box-sizing:border-box;padding:32px;color:var(--color-text-primary);background:var(--color-bg-deep)}header small{color:var(--color-accent-text)}h1{font-size:26px}p{color:var(--color-text-secondary);line-height:1.8}form{max-width:850px}label{display:flex;flex-direction:column;gap:8px;margin:18px 0}.check{flex-direction:row;align-items:center}input:not([type=checkbox]),textarea,select{box-sizing:border-box;width:100%;padding:12px;border:1px solid var(--color-border);border-radius:6px;background:var(--color-bg-panel);color:var(--color-text-primary);font:inherit}textarea{resize:vertical}button{border:1px solid var(--color-border);border-radius:5px;padding:9px 14px;background:var(--color-bg-panel);color:var(--color-text-primary);cursor:pointer}.primary{background:var(--color-accent-strong);color:var(--color-text-on-accent)}button:disabled{opacity:.5;cursor:default}section{padding:18px 0;border-bottom:1px solid var(--color-border)}.actions{display:flex;gap:12px}.point{display:block;margin-top:12px}.error{color:var(--color-danger)}summary{cursor:pointer;color:var(--color-accent-text);margin:14px 0}fieldset{border:1px solid var(--color-border)}
</style>
