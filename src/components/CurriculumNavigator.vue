<script setup lang="ts">
import { computed, ref } from 'vue'
import { CURRICULUM_MODULES, CURRICULUM_STAGES, TENSOR_LESSON_CHAPTERS } from '../data/researchCatalog'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import ExerciseCompletion from './ExerciseCompletion.vue'
import { useResearchStore } from '../stores/researchStore'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { openResearchPractice } from '../workbench/researchLayout'
import { FOUNDATION_LESSONS } from '../data/foundationLessons'
import { exerciseCovers, MERGED_LEGACY_CHAPTERS } from '../data/mvpLessons'
const props=defineProps<{practice?:boolean}>()
const plans=useLearningPlanStore(),workbench=useWorkbenchStore(),workspace=useResearchWorkspaceStore()
const research=useResearchStore()
const query=ref('')
const search=computed(()=>query.value.trim().toLocaleLowerCase())
const showTensor=computed(()=>!search.value||TENSOR_LESSONS.some(lesson=>lesson.name.toLocaleLowerCase().includes(search.value)))
const activeTensor=computed(()=>!plans.selectedCatalog&&TENSOR_LESSONS.some(lesson=>lesson.id===(props.practice?workspace.selectedPracticeNodeId:research.selectedId)))
const tensorChapter=computed(()=>activeTensor.value?TENSOR_LESSON_CHAPTERS[props.practice?workspace.selectedPracticeNodeId:research.selectedId]:undefined)
function tensorCount(chapterId:string){return TENSOR_LESSONS.filter(lesson=>!MERGED_LEGACY_CHAPTERS[lesson.id]&&TENSOR_LESSON_CHAPTERS[lesson.id]===chapterId&&(!search.value||lesson.name.toLocaleLowerCase().includes(search.value))).length}
const visible=computed(()=>CURRICULUM_MODULES.map(module=>({...module,groups:module.groups.map(group=>({...group,topics:group.topics.filter(topic=>!search.value||`${module.name} ${group.name} ${topic.name}`.toLocaleLowerCase().includes(search.value))})).filter(group=>group.topics.length||tensorCount(group.id))})).filter(module=>module.groups.length))
function quizzes(id:string){return workspace.data.exercises.filter(item=>!item.practiceSetId&&exerciseCovers(item,id))}
function quizProgress(id:string){const items=quizzes(id);return `${items.filter(item=>workspace.data.completedExercises.includes(item.id)).length}/${items.length}`}
function open(id:string,exerciseId=''){plans.selectCatalog(id);workspace.selectedPracticeNodeId='';workspace.selectedExerciseId=exerciseId;workspace.practicePage='detail';if(props.practice)openResearchPractice(workbench);else workbench.openLearning()}
</script>
<template>
  <div class="curriculum-directory">
    <label class="catalog-search"><i class="codicon codicon-search" aria-hidden="true" /><input v-model="query" type="search" placeholder="查找知识点" aria-label="查找课程知识点" /></label>
    <section v-for="stage in CURRICULUM_STAGES" :key="stage.id">
      <h3>{{stage.name}}</h3>
      <details v-for="module in visible.filter(item=>item.stage===stage.id)" :key="module.id" :open="!!search||plans.selectedCatalog?.module.id===module.id||(module.id==='C04'&&activeTensor)">
        <summary><i class="codicon codicon-chevron-right" aria-hidden="true" /><span>{{module.id}} · {{module.name}}</span><small>{{module.groups.reduce((total,group)=>total+group.topics.length,0)+(module.id==='C04'&&showTensor?TENSOR_LESSONS.filter(lesson=>!MERGED_LEGACY_CHAPTERS[lesson.id]).length:0)}}</small></summary>
        <details v-for="group in module.groups" :key="group.id" class="catalog-group" :open="!!search||plans.selectedCatalog?.group.id===group.id||tensorChapter===group.id">
          <summary><i class="codicon codicon-chevron-right" aria-hidden="true" /><span>{{group.name}}</span><small>{{group.topics.length+tensorCount(group.id)}}</small></summary>
          <div v-if="tensorCount(group.id)" class="existing-lessons"><small class="existing-label">已有练习</small><slot name="tensor" :chapter-id="group.id" :query="search" /></div>
          <div v-for="topic in group.topics" :key="topic.id"><button :class="{selected:plans.selectedCatalogId===topic.id}" :aria-current="plans.selectedCatalogId===topic.id?'page':undefined" :title="`${topic.id} · ${topic.name}`" @click="open(topic.id)"><span>{{topic.name}}</span><small>{{practice&&quizzes(topic.id).length?quizProgress(topic.id):FOUNDATION_LESSONS[topic.id]?'已编写':topic.kind==='optional'?'选学':topic.kind==='advanced'?'进阶':'待编写'}}</small></button><div v-if="practice&&plans.selectedCatalogId===topic.id" class="quiz-directory"><button v-for="exercise in quizzes(topic.id)" :key="exercise.id" :class="{selected:workspace.selectedExerciseId===exercise.id}" @click="open(topic.id,exercise.id)"><span>{{exercise.title}}</span><ExerciseCompletion :id="exercise.id" /></button><button class="new-code-entry" @click="open(topic.id);workspace.practicePage='generate'">＋ 生成编码题</button></div></div>
        </details>
      </details>
    </section>
    <p v-if="!visible.length" class="empty" role="status">没有匹配的知识点。</p>
  </div>
</template>
<style scoped>
.curriculum-directory{color:var(--color-text-secondary);font-size:12px}.catalog-search{display:flex;align-items:center;gap:6px;margin:10px;padding:6px 8px;border:1px solid var(--color-border);border-radius:4px}.catalog-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:var(--color-text-primary);font:inherit}.catalog-search:focus-within{border-color:var(--color-accent)}h3{font-size:11px;color:var(--color-accent-text);padding:10px 12px 5px;margin:0}summary{display:flex;align-items:center;gap:6px;list-style:none;cursor:pointer;padding:8px 10px;line-height:1.5}summary::-webkit-details-marker{display:none}summary>span{flex:1;min-width:0}small{color:var(--color-text-muted);font-size:10px;flex-shrink:0}summary .codicon{font-size:12px}details[open]>summary>.codicon{transform:rotate(90deg)}.catalog-group{margin-left:14px;border-left:1px solid var(--color-border)}.catalog-group summary{font-size:11px}button{width:100%;display:flex;align-items:center;gap:8px;padding:7px 10px 7px 20px;border:0;border-left:2px solid transparent;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit;font-size:11px;line-height:1.5}button span{flex:1;min-width:0;overflow-wrap:anywhere}summary:hover,button:hover{background:var(--color-bg-hover)}button.selected{background:var(--color-accent-surface);color:var(--color-accent-text);border-left-color:var(--color-accent)}button:focus-visible,summary:focus-visible{outline:1px solid var(--color-accent);outline-offset:-1px}.empty{padding:10px;color:var(--color-text-muted)}
</style>
<style scoped>
.existing-lessons{border-bottom:1px solid var(--color-border);padding-bottom:5px;margin-bottom:5px}.existing-label{display:block;color:var(--color-accent-text);padding:5px 10px;font-size:10px}
</style>



