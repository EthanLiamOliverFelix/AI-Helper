<script setup lang="ts">
import { computed,ref } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import type { DraftFileInfo } from '../types'
import { createCatalogExerciseFiles,createGeneratedExerciseFiles } from '../utils/researchFiles'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { exerciseCovers } from '../data/mvpLessons'
import ToolTaskAnswer from './ToolTaskAnswer.vue'
import LearningDemo from './LearningDemo.vue'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import CatalogCodingGenerator from './CatalogCodingGenerator.vue'

import QuizAnswer from './QuizAnswer.vue'
import ResearchStatement from './ResearchStatement.vue'
import { FOUNDATION_LESSONS } from '../data/foundationLessons'
import FoundationDemo from './FoundationDemo.vue'
import { useWorkbenchStore } from '../stores/workbenchStore'
const props=defineProps<{lessonId:string}>(),workspace=useResearchWorkspaceStore()
const demoContext=ref(''),busy=ref(false),error=ref('')
const workbench=useWorkbenchStore(),lesson=computed(()=>FOUNDATION_LESSONS[props.lessonId])
const exercises=computed(()=>workspace.data.exercises.filter(item=>!item.practiceSetId&&exerciseCovers(item,props.lessonId))),selected=computed(()=>exercises.value.find(item=>item.id===workspace.selectedExerciseId)??exercises.value[0])
const sections=computed(()=>[
  {name:'固定知识测验',items:exercises.value.filter(item=>item.quiz)},
  {name:'编码练习',items:exercises.value.filter(item=>!item.quiz&&!item.toolTask)},
  {name:'操作练习',items:exercises.value.filter(item=>item.toolTask)},
])
const fixedDone=computed(()=>sections.value[0].items.filter(item=>workspace.data.completedExercises.includes(item.id)).length)
async function openCode(){
  if(!selected.value||busy.value)return
  const exercise=selected.value;busy.value=true;error.value=''
  try{
    const legacy=TENSOR_LESSONS.find(item=>item.id===exercise.lessonId)
    const file=exercise.path?await invoke<DraftFileInfo>('get_workspace_draft_info',{path:exercise.path}):legacy?await createGeneratedExerciseFiles(legacy,exercise):await createCatalogExerciseFiles(exercise)
    if(!exercise.path)await workspace.setExercisePath(exercise.id,file.path)
    await workbench.openDraftFile(file)
  }catch(e){error.value=String(e)}finally{busy.value=false}
}
</script>
<template><div class="knowledge-quizzes">
<CatalogCodingGenerator v-if="workspace.practicePage==='generate'" :key="lessonId" :lesson-id="lessonId" />
<template v-else><div class="practice-overview"><div><h2>知识点练习</h2><p>固定知识测验 {{fixedDone}} / {{sections[0].items.length}} · 编码练习 {{sections[1].items.length}} 道</p></div><button class="new-code" @click="workspace.practicePage='generate'">＋ 生成编码题</button></div>
<FoundationDemo v-if="lesson?.demo" :key="lessonId" :kind="lesson.demo" /><LearningDemo v-else-if="!lesson" :key="lessonId" :lesson-id="lessonId" @context="demoContext=$event" />
<section v-for="section in sections.filter(item=>item.items.length)" :key="section.name" class="question-section"><h3>{{section.name}}</h3><div class="quiz-list"><button v-for="item in section.items" :key="item.id" :class="{selected:selected?.id===item.id}" @click="workspace.selectedExerciseId=item.id">{{item.title}}{{workspace.data.completedExercises.includes(item.id)?' ✓':''}}</button></div></section>
<p v-if="!exercises.length" class="catalog-note">当前知识点尚无题目，可以先生成一道编码题。</p>
<article v-if="selected"><h2>{{selected.title}}</h2><ResearchStatement :text="selected.statement" /><QuizAnswer v-if="selected.quiz" :key="selected.id" :exercise="selected" /><ToolTaskAnswer v-else-if="selected.toolTask" :key="selected.id" :exercise="selected" /><template v-else><button :disabled="busy" @click="openCode">{{busy?'正在打开…':selected.path?'打开已有代码':'创建练习代码'}}</button><p>保存代码后使用工具栏“检查答案”，结果记录到这道题。普通运行只执行当前文件。</p><details><summary>查看函数模板</summary><pre><code>{{selected.starter}}</code></pre></details></template><p v-if="error" role="alert">{{error}}</p></article></template></div></template>
<style scoped>
.knowledge-quizzes{max-width:1100px}.catalog-note{font-size:12px;color:var(--color-text-muted)}.quiz-list{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}button{background:var(--color-bg-panel);color:var(--color-text-secondary);padding:8px 12px;border:1px solid var(--color-border);border-radius:4px;cursor:pointer}button.selected{border-color:var(--color-accent);color:var(--color-accent-text)}h2{font-size:20px;margin:22px 0}
.practice-overview{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.practice-overview h2{margin:0}.practice-overview p{font-size:13px;color:var(--color-text-muted)}.new-code{color:var(--color-accent-text);border-color:var(--color-accent)}.question-section h3{font-size:14px;color:var(--color-text-secondary);margin:18px 0 8px}.question-section .quiz-list{margin:8px 0 16px}
</style>



