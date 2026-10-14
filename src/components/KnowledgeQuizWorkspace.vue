<script setup lang="ts">
import KnowledgeMasteryButton from './KnowledgeMasteryButton.vue'
import { computed, ref, watch, useId } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import type { DraftFileInfo } from '../types'
import { createCatalogExerciseFiles, createGeneratedExerciseFiles } from '../utils/researchFiles'
import { learningBrief } from '../utils/knowledgeWorkspace'
import { hasAutomaticCheck } from '../utils/exerciseVerification'
import { stripResearchListMarker } from '../utils/researchText'
import { showPracticeBesideCode } from '../workbench/researchLayout'
import { QUIZ_LABELS } from '../utils/knowledgeQuiz'
import { EXERCISE_TIER_LABELS, exerciseTier } from '../utils/researchGeneration'
import { splitCodingStatement } from '../utils/codingStatement'
import { curriculumEntry } from '../data/researchCatalog'
import { exerciseCovers } from '../data/mvpLessons'
import { FOUNDATION_LESSONS } from '../data/foundationLessons'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useAiStore } from '../stores/aiStore'
import KnowledgeQuestionGenerator from './KnowledgeQuestionGenerator.vue'
import QuizAnswer from './QuizAnswer.vue'
import ResearchStatement from './ResearchStatement.vue'
import PracticeExerciseEditor from './PracticeExerciseEditor.vue'
import KnowledgeQuestionDirectory from './KnowledgeQuestionDirectory.vue'
import KnowledgeLearningCard from './KnowledgeLearningCard.vue'

const props = defineProps<{ lessonId: string }>()
const workspace = useResearchWorkspaceStore(), plans = useLearningPlanStore(), workbench = useWorkbenchStore(), ai = useAiStore()
const busy = ref(false), error = ref(''), editing = ref(false), managing = ref(false), active = ref<string>('')
const focused=computed({get:()=>!!workspace.knowledgeFocus[props.lessonId],set:(value:boolean)=>{workspace.knowledgeFocus[props.lessonId]=value}}),panelId=useId()
const layout=ref<HTMLElement|null>(null),directoryRatio=ref(28),resizing=ref(false)
function resizeDirectory(event:PointerEvent){
  if(!resizing.value||!layout.value)return
  const bounds=layout.value.getBoundingClientRect()
  directoryRatio.value=Math.max(14,Math.min(60,(event.clientX-bounds.left)/bounds.width*100))
}
function startResize(event:PointerEvent){
  if(event.button!==0)return
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  resizing.value=true
  resizeDirectory(event)
}
function resizeWithKeyboard(event:KeyboardEvent){
  const delta=event.key==='ArrowLeft'?-2:event.key==='ArrowRight'?2:0
  if(!delta&&event.key!=='Home'&&event.key!=='End')return
  event.preventDefault()
  directoryRatio.value=event.key==='Home'?14:event.key==='End'?60:Math.max(14,Math.min(60,directoryRatio.value+delta))
}
watch(focused,()=>{resizing.value=false})
const foundation = computed(() => FOUNDATION_LESSONS[props.lessonId])
const lesson = computed(() => plans.allLessons.find(item => item.id === props.lessonId))
const entry = computed(() => curriculumEntry(props.lessonId))
const title = computed(() => entry.value?.topic.name ?? lesson.value?.name ?? '知识点练习')
const path = computed(() => entry.value ? `${entry.value.module.name} / ${entry.value.group.name}` : lesson.value?.category ?? '自建学习计划')
const brief = computed(() => learningBrief(title.value, foundation.value?.tutorial, lesson.value?.explanation))
const exercises = computed(() => workspace.data.exercises.filter(item => !item.toolTask && (item.lessonId===props.lessonId || (item.source==='builtin'&&exerciseCovers(item,props.lessonId))) && !(item.source === 'builtin' && item.id.startsWith('builtin:'))))
const typeOf=(item:typeof exercises.value[number])=>item.quiz?.kind??'code'
const categories=computed(()=>[...Object.entries(QUIZ_LABELS).map(([id,name])=>({id,name,icon:'checklist',items:exercises.value.filter(item=>typeOf(item)===id)})),{id:'code',name:'编码题',icon:'code',items:exercises.value.filter(item=>!item.quiz)}].filter(item=>item.items.length))
const current = computed(() => categories.value.find(category => category.id === active.value) ?? categories.value[0])
const selected = computed(() => current.value?.items.find(item => item.id === workspace.selectedExerciseId) ?? current.value?.items[0])
const codingContent = computed(() => splitCodingStatement(selected.value?.statement ?? ''))
const codingHints = computed(() => [...(selected.value?.hints ?? []), ...codingContent.value.hints])
const completed = (id: string) => workspace.data.completedExercises.includes(id)
const done = computed(() => exercises.value.filter(item => completed(item.id)).length)
const index = computed(() => current.value?.items.findIndex(item => item.id === selected.value?.id) ?? -1)
watch(() => categories.value.map(category => category.id).join(','), () => {
  if (!categories.value.some(category => category.id === active.value)) active.value = categories.value[0]?.id??''
})
watch(() => workspace.selectedExerciseId, id => {
  const exercise = exercises.value.find(item => item.id === id)
  if (exercise) active.value = typeOf(exercise)
  editing.value = false
})
watch(() => props.lessonId, () => {
  const first = exercises.value.find(item => item.id === workspace.selectedExerciseId) ?? exercises.value[0]
  active.value = first ? typeOf(first) : ''
  editing.value = false; managing.value = false; error.value = ''
}, { immediate: true })
watch(() => selected.value?.id, id => { if (workspace.practicePage !== 'generate') workspace.selectedExerciseId = id ?? '' }, { immediate: true })
function selectCategory(id: string) {
  active.value = id; editing.value = false; managing.value = false; workspace.practicePage = 'detail'
  workspace.selectedExerciseId = categories.value.find(category => category.id === id)?.items[0]?.id ?? ''
}
function select(id: string) { workspace.selectedExerciseId = id; workspace.practicePage = 'detail'; editing.value = false; error.value = '' }
function generate(){editing.value=false;managing.value=false;workspace.practicePage='generate'}
function generated(id:string){workspace.practicePage='detail';select(id)}
function askAi() {
  ai.draft = '请结合当前知识点和题目，解释关键概念，并给我逐步思考提示。'
  workbench.openAi()
}
async function openCode() {
  if (!selected.value || busy.value) return
  const exercise = selected.value; busy.value = true; error.value = ''
  try {
    const sourceLesson = plans.allLessons.find(item => item.id === exercise.lessonId)
    const create=()=>sourceLesson?createGeneratedExerciseFiles(sourceLesson,exercise):createCatalogExerciseFiles(exercise)
    let file:DraftFileInfo
    if(exercise.path){
      try{file=await invoke<DraftFileInfo>('get_workspace_draft_info',{path:exercise.path})}
      catch(cause){if(!/os error [23]\b|系统找不到指定的(?:文件|路径)|No such file/i.test(String(cause)))throw cause;file=await create()}
    }else file=await create()
    if(exercise.path!==file.path)await workspace.setExercisePath(exercise.id,file.path)
    await workbench.openDraftFile(file)
    focused.value=true
    showPracticeBesideCode(workbench)
  } catch (cause) { error.value = String(cause) } finally { busy.value = false }
}
async function saveEdit(raw: string) {
  if (!selected.value || busy.value) return
  busy.value = true; error.value = ''
  try { await workspace.editExercise(selected.value.id, raw, selected.value.mode); editing.value = false }
  catch (cause) { error.value = String(cause) } finally { busy.value = false }
}
async function confirmComplete() {
  if (!selected.value || busy.value) return
  busy.value = true; error.value = ''
  try { await workspace.setExerciseCompleted(selected.value.id, !completed(selected.value.id)) }
  catch (cause) { error.value = String(cause) } finally { busy.value = false }
}
</script>

<template>
  <div class="knowledge-workspace" :class="{focused}">
    <header class="knowledge-heading"><div><p class="breadcrumb">{{ path }}</p><h1>{{ title }}</h1></div><div class="heading-actions"><KnowledgeMasteryButton :lesson-id="lessonId" /><button @click="workbench.openNotes()"><i aria-hidden="true" class="codicon codicon-notebook" />笔记</button><button @click="askAi"><i aria-hidden="true" class="codicon codicon-sparkle" />问 AI</button></div></header>
    <KnowledgeLearningCard :lesson-id="lessonId" :fallback="brief" :done="done" :total="exercises.length" />
    <div class="exercise-toolbar"><div v-if="categories.length" class="exercise-tabs" role="tablist" aria-label="题型分类"><button v-for="category in categories" :id="`${panelId}-${category.id}`" :key="category.id" role="tab" :aria-selected="active===category.id" :aria-controls="panelId" :class="{active:active===category.id}" @click="selectCategory(category.id)"><i aria-hidden="true" class="codicon" :class="`codicon-${category.icon}`" />{{category.name}}<small>{{category.items.length}}</small></button></div><div class="toolbar-actions"><button class="new-question" @click="generate"><i aria-hidden="true" class="codicon codicon-add" />生成新题目</button><button :aria-pressed="focused" @click="focused=!focused"><i aria-hidden="true" class="codicon" :class="focused?'codicon-layout-sidebar-left':'codicon-layout-sidebar-left-off'" />{{focused?'展开题目目录':'聚焦模式'}}</button></div></div>
    <div :id="panelId" ref="layout" class="exercise-layout" :class="{focused,resizing}" :style="{'--directory-ratio':`${directoryRatio}%`}" :role="categories.length?'tabpanel':undefined" :aria-labelledby="categories.length?`${panelId}-${active}`:undefined">
      <aside v-show="!focused" class="exercise-directory" aria-label="当前知识点题目目录">
        <div class="directory-heading"><strong>{{current?.name??'题目目录'}}</strong><button v-if="managing||current?.items.some(item=>item.source!=='builtin')" :aria-pressed="managing" aria-label="管理当前知识点题目" @click="managing=!managing">{{managing?'完成':'管理'}}</button></div>
        <KnowledgeQuestionDirectory v-if="managing" :items="current?.items??[]" />
        <template v-else><div class="question-rows"><button v-for="(item,position) in current?.items" :key="item.id" class="question-row" :class="{selected:selected?.id===item.id&&workspace.practicePage!=='generate'}" :aria-current="selected?.id===item.id?'true':undefined" @click="select(item.id)"><span class="number">{{String(position+1).padStart(2,'0')}}</span><span class="question-name">{{item.title}}</span><i aria-hidden="true" class="codicon" :class="completed(item.id)?'codicon-check':'codicon-circle-outline'" :aria-label="completed(item.id)?'已完成':'未完成'" /></button><p v-if="!current?.items.length" class="directory-empty">暂无题目</p></div></template>
      </aside>
      <div v-if="!focused" class="directory-divider" role="separator" tabindex="0" aria-label="调整题目目录与题面宽度" aria-orientation="vertical" aria-valuemin="14" aria-valuemax="60" :aria-valuenow="Math.round(directoryRatio)" title="拖动调整左右宽度" @pointerdown="startResize" @pointermove="resizeDirectory" @pointerup="resizing=false" @pointercancel="resizing=false" @lostpointercapture="resizing=false" @keydown="resizeWithKeyboard" />
      <main class="exercise-content">
        <KnowledgeQuestionGenerator v-if="workspace.practicePage==='generate'" :key="lessonId" :lesson-id="lessonId" @created="generated" @cancel="workspace.practicePage='detail'" />
        <template v-else-if="selected">
          <div class="question-heading"><div><span class="eyebrow">{{selected.quiz?QUIZ_LABELS[selected.quiz.kind]:EXERCISE_TIER_LABELS[exerciseTier(selected)]}} · {{selected.source==='builtin'?'推荐练习':'自建练习'}}</span><h2>{{selected.title}}</h2></div><button v-if="selected.source!=='builtin'" :disabled="busy" @click="editing=!editing">{{editing?'取消编辑':'编辑题目'}}</button></div>
          <PracticeExerciseEditor v-if="editing" :key="selected.id" :exercise="selected" :busy="busy" @save="saveEdit" @cancel="editing=false" />
          <template v-else>
            <ResearchStatement :text="selected.quiz ? selected.statement : codingContent.statement" />
            <QuizAnswer v-if="selected.quiz" :key="selected.id" :exercise="selected" />
            <template v-else>
              <section v-if="selected.requirements.length"><h3>实现要求</h3><ol><li v-for="(requirement, i) in selected.requirements" :key="i"><ResearchStatement :text="stripResearchListMarker(requirement)" /></li></ol></section>
              <div class="code-actions"><button class="primary" :disabled="busy" @click="openCode"><i aria-hidden="true" class="codicon codicon-code" />{{busy?'正在打开…':selected.path?'打开练习代码':'创建练习代码'}}</button><span>{{completed(selected.id)?'✓ 已完成':'保存代码后，使用工具栏“检查答案”验收。'}}</span></div>
              <button v-if="!hasAutomaticCheck(selected)" :disabled="busy" @click="confirmComplete">{{completed(selected.id)?'取消完成确认':'我已完成实验并能解释结果'}}</button>
              <details v-if="selected.acceptance?.length" class="support"><summary>本题验收要求</summary><ul><li v-for="(item,i) in selected.acceptance" :key="i"><ResearchStatement :text="item" /></li></ul></details>
              <section v-if="selected.observations?.length"><h3>观察与解释</h3><ul><li v-for="(item,i) in selected.observations" :key="i"><ResearchStatement :text="item" /></li></ul></section>
              <details class="support"><summary>提示，代码模板和易错点</summary><ul v-if="codingHints.length"><li v-for="(hint,i) in codingHints" :key="i"><ResearchStatement :text="stripResearchListMarker(hint)" /></li></ul><pre><code>{{selected.starter||'# 从空白文件开始实现'}}</code></pre></details>
            </template>
            <footer class="question-footer"><span>第 {{index+1}} / {{current?.items.length}} 题</span><div><button :disabled="index<=0" @click="select(current!.items[index-1].id)">上一题</button><button :disabled="index+1>=(current?.items.length??0)" @click="select(current!.items[index+1].id)">下一题</button></div></footer>
          </template>
        </template>
        <section v-else class="empty-state"><i aria-hidden="true" class="codicon codicon-code" /><h2>从一道练习开始</h2><p>当前知识点还没有题目，可以选择题型生成。</p><button class="primary" @click="generate">生成新题目</button></section>
        <p v-if="error" role="alert" class="error">{{error}}</p>
        <p v-if="workspace.generationStatus[lessonId]?.phase==='ready'&&workspace.generationStatus[lessonId]?.error" role="alert" class="error">{{workspace.generationStatus[lessonId].error}}</p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.knowledge-workspace{width:100%;min-width:0;box-sizing:border-box;margin:0;color:var(--color-text-primary)}.knowledge-heading,.heading-actions,.question-heading,.directory-heading,.question-footer,.code-actions{display:flex;align-items:center;justify-content:space-between;gap:12px}.knowledge-heading{margin-bottom:24px}.breadcrumb{font-size:12px;color:var(--color-text-muted);margin:0 0 9px;line-height:1.7}h1{font-size:26px;line-height:1.4;margin:0}h2{font-size:21px;line-height:1.5;margin:7px 0 18px}h3{font-size:14px}button{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:8px 12px;border:1px solid var(--color-border);border-radius:6px;background:var(--color-bg-panel);color:var(--color-text-secondary);font:inherit;font-size:12px;cursor:pointer}button:hover{border-color:var(--color-accent);color:var(--color-accent-text)}button:focus-visible,summary:focus-visible{outline:2px solid var(--color-accent);outline-offset:2px}button:disabled{opacity:.45;cursor:default}.learning-brief{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:20px 24px;border:1px solid var(--color-border);border-radius:10px;background:var(--color-bg-panel);margin-bottom:24px}.eyebrow{font-size:11px;color:var(--color-text-muted)}.learning-brief p{font-size:13px;line-height:1.9;margin:7px 0 0;max-width:850px;color:var(--color-text-secondary)}.exercise-progress{flex-shrink:0;text-align:right}.exercise-progress strong{display:block;font-size:23px;color:var(--color-accent-text)}.exercise-progress small,.exercise-progress>span{font-size:11px;color:var(--color-text-muted)}.exercise-tabs{display:flex;gap:6px;border-bottom:1px solid var(--color-border);margin-bottom:22px}.exercise-tabs button{border:0;border-bottom:2px solid transparent;border-radius:5px 5px 0 0;background:transparent;padding:12px 16px}.exercise-tabs button.active{border-bottom-color:var(--color-accent);color:var(--color-accent-text);background:var(--color-accent-surface)}.exercise-tabs small{padding:1px 6px;border-radius:10px;background:var(--color-bg-panel);font-size:10px}.exercise-layout{display:grid;grid-template-columns:230px minmax(0,1fr);gap:24px;align-items:start}.exercise-directory{border:1px solid var(--color-border);border-radius:8px;overflow:hidden;background:var(--color-bg-panel)}.directory-heading{padding:12px;border-bottom:1px solid var(--color-border);font-size:12px}.directory-heading button{padding:3px 6px;border:0;background:transparent;color:var(--color-accent-text)}.question-row{display:flex;width:100%;align-items:start;justify-content:start;text-align:left;border:0;border-left:2px solid transparent;border-radius:0;background:transparent;padding:12px 10px;line-height:1.6}.question-row.selected{border-left-color:var(--color-accent);background:var(--color-accent-surface);color:var(--color-accent-text)}.number{color:var(--color-text-muted);font-size:10px;margin-top:2px}.question-name{flex:1;min-width:0;overflow-wrap:anywhere}.question-row .codicon{font-size:11px;margin-top:3px}.codicon-check{color:var(--color-success)}.directory-action{border:0;border-top:1px solid var(--color-border);border-radius:0;width:100%;padding:13px;background:transparent;color:var(--color-accent-text)}.directory-empty{padding:18px;font-size:12px;color:var(--color-text-muted)}.exercise-content{min-width:0;border:1px solid var(--color-border);border-radius:10px;padding:24px;background:var(--color-bg-deep)}.question-heading{align-items:start}.question-heading button{flex-shrink:0}.code-actions{justify-content:start;flex-wrap:wrap;margin:24px 0}.code-actions>span{font-size:12px;color:var(--color-text-muted)}button.primary{background:var(--color-accent-strong);color:var(--color-text-on-accent);border-color:var(--color-accent)}.support{border:1px solid var(--color-border);border-radius:7px;padding:14px 16px;margin:16px 0}.support summary,.demo-section summary{cursor:pointer;font-size:12px;color:var(--color-text-secondary)}pre{overflow:auto;font-family:var(--font-code);font-size:12px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--color-bg-panel);padding:16px;border-radius:5px}.question-footer{border-top:1px solid var(--color-border);padding-top:18px;margin-top:28px;font-size:11px;color:var(--color-text-muted)}.question-footer>div{display:flex;gap:8px}.empty-state{text-align:center;padding:42px 16px}.empty-state>.codicon{font-size:30px;color:var(--color-accent-text)}.empty-state h2{margin-top:16px}.empty-state p{font-size:13px;color:var(--color-text-muted);line-height:1.8}.demo-section{margin-top:24px;border-top:1px solid var(--color-border);padding-top:18px}.error{font-size:13px;color:var(--color-danger)}@media(max-width:900px){.exercise-layout{grid-template-columns:1fr}.exercise-directory{max-height:300px;overflow:auto}.exercise-content{padding:18px}.learning-brief{padding:16px}.knowledge-heading{flex-wrap:wrap}.exercise-tabs button{padding:10px}.exercise-progress{display:none}}
</style>

<style scoped>
.knowledge-workspace{height:100%;min-height:0;display:flex;flex-direction:column;max-width:none;overflow:hidden}.knowledge-heading,.learning-brief,.exercise-toolbar{flex-shrink:0}.knowledge-heading{margin-bottom:18px}.learning-brief{margin-bottom:18px;padding:14px 20px}.exercise-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--color-border);margin-bottom:18px;min-height:46px}.exercise-tabs{margin:0;border:0;flex-wrap:wrap}.toolbar-actions{display:flex;gap:8px;margin-left:auto;flex-shrink:0}.new-question{color:var(--color-accent-text)}.exercise-layout{flex:1;min-height:0;align-items:stretch;grid-template-columns:minmax(200px,28%) minmax(0,1fr);gap:20px}.exercise-layout.focused{grid-template-columns:minmax(0,1fr)}.exercise-directory{min-height:0;display:flex;flex-direction:column}.question-rows{flex:1;overflow:auto;min-height:0}.exercise-content{height:100%;min-height:0;overflow:auto;box-sizing:border-box}.empty-state{height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center}.focused .learning-brief{display:none}@media(max-width:900px){.exercise-layout{grid-template-columns:minmax(160px,32%) minmax(0,1fr)}.exercise-directory{max-height:none}.exercise-toolbar{flex-wrap:wrap}.toolbar-actions{margin-bottom:8px}.exercise-content{padding:16px}}@media(max-width:600px){.exercise-layout{grid-template-columns:140px minmax(0,1fr);gap:10px}.question-row{padding:9px 6px}.number{display:none}.heading-actions{gap:6px}.knowledge-heading h1{font-size:21px}}
</style>
<style scoped>
.exercise-layout{grid-template-columns:clamp(min(140px,25%),var(--directory-ratio,28%),calc(100% - min(240px,45%) - 20px)) 20px minmax(0,1fr);gap:0}
.exercise-layout.focused{grid-template-columns:minmax(0,1fr)}
.exercise-directory{min-width:0}
.directory-divider{position:relative;cursor:col-resize;touch-action:none;outline:none}
.directory-divider::after{content:'';position:absolute;top:4px;bottom:4px;left:9px;width:2px;border-radius:2px;background:var(--color-border);transition:background .15s}
.directory-divider:hover::after,.directory-divider:focus-visible::after,.resizing .directory-divider::after{background:var(--color-accent)}
.exercise-layout.resizing{user-select:none;cursor:col-resize}
.knowledge-workspace{overflow-y:auto;overflow-x:hidden}
.exercise-layout{flex:1 0 75vh;min-height:75vh}
.exercise-layout.focused{flex-basis:75vh}
</style>
