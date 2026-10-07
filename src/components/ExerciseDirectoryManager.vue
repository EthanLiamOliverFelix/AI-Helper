<script setup lang="ts">
import ExerciseCompletion from './ExerciseCompletion.vue'
import { curriculumEntry } from '../data/researchCatalog'
import { computed, ref, watch } from 'vue'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { exerciseCategory, type ExerciseCategory } from '../utils/knowledgeWorkspace'
const props=defineProps<{lessonIds:string[];category?:ExerciseCategory}>()
const workspace=useResearchWorkspaceStore(),plans=useLearningPlanStore()
const selected=ref<string[]>([]),busy=ref(false),confirmDelete=ref(false),error=ref('')
const items=computed(()=>workspace.data.exercises.filter(item=>!item.practiceSetId&&item.source!=='builtin'&&props.lessonIds.includes(item.lessonId)&&(!props.category||exerciseCategory(item)===props.category)))
const groups=computed(()=>props.lessonIds.map(id=>({id,name:plans.allLessons.find(lesson=>lesson.id===id)?.name??curriculumEntry(id)?.topic.name??id,items:items.value.filter(item=>!item.practiceSetId&&item.lessonId===id)})).filter(group=>group.items.length))
watch(items,values=>{selected.value=selected.value.filter(id=>values.some(item=>item.id===id))})
watch(()=>props.lessonIds,()=>{selected.value=[];confirmDelete.value=false})
async function apply(action:'delete'|'up'|'down') {
 if(busy.value||!selected.value.length)return
 busy.value=true;error.value=''
 try{if(action==='delete'){await workspace.removeExercises([...selected.value]);selected.value=[];confirmDelete.value=false}else await workspace.shiftExercises([...selected.value],action==='up'?-1:1)}catch(cause){error.value=String(cause)}finally{busy.value=false}
}
</script>
<template><section class="exercise-manager" aria-label="批量管理题目">
 <div class="bulk-actions"><button :disabled="busy||!items.length" @click="selected=selected.length===items.length?[]:items.map(item=>item.id)">{{selected.length===items.length&&items.length?'取消全选':'全选'}}</button><span>已选 {{selected.length}} 项</span><button :disabled="busy||!selected.length" title="在各知识点中上移所选题目" aria-label="上移所选题目" @click="apply('up')"><i class="codicon codicon-arrow-up" /></button><button :disabled="busy||!selected.length" title="在各知识点中下移所选题目" aria-label="下移所选题目" @click="apply('down')"><i class="codicon codicon-arrow-down" /></button><button :disabled="busy||!selected.length" title="删除所选题目" aria-label="删除所选题目" @click="confirmDelete=!confirmDelete"><i class="codicon codicon-trash" /></button></div>
 <div v-if="confirmDelete" class="confirm"><p>删除所选 {{selected.length}} 道题目？代码文件和累计过题记录会保留。</p><button :disabled="busy||!selected.length" @click="apply('delete')">确认删除</button><button :disabled="busy" @click="confirmDelete=false">取消</button></div>
 <p v-if="error" role="alert">{{error}}</p><p v-if="!items.length">暂无可管理的习题。</p>
 <section v-for="group in groups" :key="group.id"><h3>{{group.name}}</h3><label v-for="item in group.items" :key="item.id" :title="item.title"><input v-model="selected" type="checkbox" :value="item.id" :disabled="busy" /><span>{{item.title}}</span><ExerciseCompletion :id="item.id" /></label></section>
 </section></template>
<style scoped>
.exercise-manager{padding:0 10px;color:var(--color-text-secondary);font-size:12px}.bulk-actions{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid var(--color-border)}.bulk-actions span{flex:1;font-size:11px;color:var(--color-text-muted)}button{border:0;background:transparent;color:var(--color-accent-text);border-radius:3px;padding:5px;cursor:pointer}button:hover{background:var(--color-accent-surface)}button:disabled{opacity:.4;cursor:default}h3{font-size:12px;margin:16px 0 6px}label{display:flex;align-items:center;gap:7px;cursor:pointer;padding:7px 3px}label:hover{background:var(--color-bg-hover)}label span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}input{accent-color:var(--color-accent)}.confirm{padding:8px;border:1px solid var(--color-border);border-radius:4px}p{line-height:1.6}
</style>

