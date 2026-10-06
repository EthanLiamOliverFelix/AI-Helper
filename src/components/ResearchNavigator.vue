<script setup lang="ts">
import ExerciseCompletion from './ExerciseCompletion.vue'
import CurriculumNavigator from './CurriculumNavigator.vue'
import { TENSOR_LESSON_CHAPTERS, curriculumEntry } from '../data/researchCatalog'
import { RESEARCH_PRACTICE_NODES, practiceNodeLocked, type ResearchPracticeNode } from '../data/researchPracticeTree'
import { useLearningPlanStore, BUILTIN_PLAN_ID } from '../stores/learningPlanStore'
import ExerciseDirectoryManager from './ExerciseDirectoryManager.vue'
import UserPlanNavigator from './UserPlanNavigator.vue'
import { computed, ref, watch } from 'vue'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import { useResearchStore } from '../stores/researchStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { openResearchPractice } from '../workbench/researchLayout'

const manageExercises=ref(false)
const plans=useLearningPlanStore()
const research = useResearchStore()
const workbench = useWorkbenchStore()
const workspace = useResearchWorkspaceStore()
const planLessons=computed(()=>plans.selectedPlan?plans.selectedPlan.modules.flatMap(module=>module.points.map(point=>point.lesson)):TENSOR_LESSONS)
const managedLessonIds=computed(()=>[...new Set([...planLessons.value.map(lesson=>lesson.id),...(plans.selectedPlanId===BUILTIN_PLAN_ID?workspace.data.exercises.filter(item=>!item.practiceSetId&&item.quiz&&curriculumEntry(item.lessonId)).map(item=>item.lessonId):[])])])
const props = defineProps<{ practice?: boolean }>()
const tensorNodes=RESEARCH_PRACTICE_NODES.filter(node=>TENSOR_LESSONS.some(lesson=>lesson.id===node.id))
const expanded = ref<Record<string, boolean>>({ tensor: true })

function selectLesson(id: string) {
  const node = RESEARCH_PRACTICE_NODES.find(item => item.id === id)
  if (node && locked(node)) return
  plans.selectedCatalogId=''
  research.selectedId = id
  workspace.selectedPracticeNodeId = id
  if (props.practice) openResearchPractice(workbench)
  else workbench.openLearning()
}
const locked = (node: ResearchPracticeNode) => practiceNodeLocked(node, workspace.passedLessons, workspace.passedNodes, workspace.data.skippedNodes)
const draggedExercise = ref<{ id: string; lessonId: string } | null>(null)
const directoryError = ref('')
watch(() => props.practice, () => { workspace.ensureCatalog().catch(cause => { directoryError.value = String(cause) }) }, { immediate: true })
const dropTarget = ref<{ id: string; placement: 'before' | 'after' } | null>(null)
function dragOver(event: DragEvent, id: string) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  dropTarget.value = { id, placement: event.clientY < rect.top + rect.height / 2 ? 'before' : 'after' }
}

function nodeOpen(id: string) { return expanded.value[id] ?? workspace.selectedPracticeNodeId === id }
function exercisesFor(id: string) { return workspace.data.exercises.filter(item => !item.practiceSetId && item.lessonId === id && item.source !== 'builtin') }
function exerciseProgress(id: string) {
  const exercises = exercisesFor(id)
  const completed = exercises.filter(item => workspace.data.completedExercises.includes(item.id)).length
  return `${completed}/${exercises.length}`
}
function selectExercise(node: ResearchPracticeNode, id: string) {
  selectNode(node); workspace.selectedExerciseId = id; expanded.value[node.id] = true
}
function generateFor(node: ResearchPracticeNode) { selectNode(node); workspace.practicePage = 'generate' }
function dragStart(event: DragEvent, lessonId: string, id: string) {
  draggedExercise.value = { lessonId, id }; event.dataTransfer?.setData('text/plain', id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}
async function dropExercise(lessonId: string, beforeId: string) {
  const dragged = draggedExercise.value; const placement = dropTarget.value?.id === beforeId ? dropTarget.value.placement : 'before'
  draggedExercise.value = null; dropTarget.value = null; directoryError.value = ''
  if (!dragged || dragged.lessonId !== lessonId) return
  try { await workspace.reorderExercise(lessonId, dragged.id, beforeId, placement) } catch (cause) { directoryError.value = String(cause) }
}
function selectNode(node: ResearchPracticeNode) {
  if (locked(node)) return
  plans.selectedCatalogId=''
  workspace.selectedPracticeNodeId = node.id
  workspace.practicePage = 'detail'
  if (node.kind === "lesson") research.selectedId = node.id
  if (node.moduleId) workspace.moduleId = node.moduleId
  openResearchPractice(workbench)
}
function changePlan() {
  plans.selectedCatalogId=''
  manageExercises.value=false
  plans.manager = plans.selectedPlanId===BUILTIN_PLAN_ID?null:{kind:'overview'}
  workspace.selectedPracticeNodeId=''; workspace.selectedExerciseId=''
  const point=plans.selectedPlan?.modules[0]?.points[0]
  research.selectedId=point?.lesson.id??TENSOR_LESSONS[0].id
  if(props.practice)openResearchPractice(workbench);else workbench.openLearning()
}
function newPlan(){plans.manager={kind:'plan'};if(props.practice)openResearchPractice(workbench);else workbench.openLearning()}
function overview() { plans.selectedCatalogId=''; workspace.selectedPracticeNodeId = ""; workspace.practicePage = "detail"; openResearchPractice(workbench) }
</script>

<template>
  <nav class="research-navigator" :aria-label="practice ? '技能树练习与项目目录' : '科研教程目录'">
    <div class="navigator-group"><i class="codicon codicon-library" aria-hidden="true" /><strong>{{ practice ? '练习与项目导航' : '学习计划' }}</strong><button v-if="practice" class="batch-manage" :aria-pressed="manageExercises" @click="manageExercises=!manageExercises"><i class="codicon" :class="manageExercises ? 'codicon-check' : 'codicon-checklist'" aria-hidden="true" />{{manageExercises?'完成管理':'批量管理'}}</button><span v-else>先读后练</span></div>
    <div class="plan-picker"><select v-model="plans.selectedPlanId" aria-label="选择学习计划" @change="changePlan"><option :value="BUILTIN_PLAN_ID">AI 科研学习 · 推荐计划</option><option v-for="plan in plans.plans" :key="plan.id" :value="plan.id">{{plan.name}}</option></select><button title="创建学习计划" aria-label="创建学习计划" @click="newPlan">＋</button></div>

    <ExerciseDirectoryManager v-if="practice && manageExercises" :lesson-ids="managedLessonIds" />
    <UserPlanNavigator v-else-if="plans.selectedPlanId!==BUILTIN_PLAN_ID" :practice="practice" />
    <template v-else>
      <button v-if="practice" class="module-button skill-tree-entry" type="button" @click="overview"><span>知识点技能树展示</span><i class="codicon codicon-arrow-right" aria-hidden="true" /></button>
      <CurriculumNavigator :practice="practice">
        <template #tensor="{chapterId,query}">
          <div v-if="practice" class="tensor-exercises"><div v-for="node in tensorNodes.filter(item=>TENSOR_LESSON_CHAPTERS[item.id]===chapterId&&(!query||item.name.toLocaleLowerCase().includes(query)))" :key="node.id" class="practice-node">
              <div class="node-row"><button v-if="node.kind === 'lesson'" class="expand-node" :aria-label="`展开${node.name}题目`" :aria-expanded="nodeOpen(node.id)" @click="expanded[node.id] = !nodeOpen(node.id)"><i class="codicon" :class="nodeOpen(node.id) ? 'codicon-chevron-down' : 'codicon-chevron-right'" /></button><button class="lesson-button" :disabled="locked(node)" :class="{selected: workspace.selectedPracticeNodeId === node.id}" @click="selectNode(node); expanded[node.id] = true"><span class="lesson-name">{{ node.name }}</span><small :title="node.kind === 'lesson' ? '当前题单：已完成 / 全部习题（不含例题）' : undefined">{{ node.kind === 'lesson' ? exerciseProgress(node.id) : node.kind === 'project' ? '项目' : '规划' }}</small><span v-if="locked(node)">🔒</span></button></div>
              <div v-if="node.kind === 'lesson' && nodeOpen(node.id)" class="exercise-directory">
                <button v-for="(exercise, index) in exercisesFor(node.id)" :key="exercise.id" class="exercise-item" :disabled="locked(node)" :draggable="!locked(node)" :class="{'drop-before': dropTarget?.id === exercise.id && dropTarget.placement === 'before', 'drop-after': dropTarget?.id === exercise.id && dropTarget.placement === 'after', selected: workspace.selectedPracticeNodeId === node.id && workspace.practicePage === 'detail' && (workspace.selectedExerciseId === exercise.id || (!exercisesFor(node.id).some(item => item.id === workspace.selectedExerciseId) && index === 0))}" :title="exercise.title + ' · 拖动到同一知识点中的题目前后排序'" @click="selectExercise(node, exercise.id)" @dragstart.stop="dragStart($event, node.id, exercise.id)" @dragend="draggedExercise = null; dropTarget = null" @dragover.prevent="dragOver($event, exercise.id)" @drop.prevent.stop="dropExercise(node.id, exercise.id)"><span class="lesson-name">{{ exercise.title }}</span><ExerciseCompletion :id="exercise.id" /></button>
                <button class="new-exercise" :disabled="locked(node)" @click="generateFor(node)">＋ 生成新练习</button>
              </div>
          </div></div>
          <div v-else class="lesson-list">
        <button v-for="(lesson, index) in TENSOR_LESSONS.filter(item=>TENSOR_LESSON_CHAPTERS[item.id]===chapterId&&(!query||item.name.toLocaleLowerCase().includes(query)))" :key="lesson.id" type="button" class="lesson-button" :class="{ selected: !plans.selectedCatalog && research.selectedId === lesson.id }" :disabled="locked(RESEARCH_PRACTICE_NODES.find(node => node.id === lesson.id)!)" :aria-current="!plans.selectedCatalog && research.selectedId === lesson.id ? 'page' : undefined" @click="selectLesson(lesson.id)">
          <span class="lesson-index">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="lesson-name">{{ lesson.name }}</span>
          <i class="codicon" :class="workspace.passedLessons.includes(lesson.id) ? 'codicon-check' : research.progress.started.includes(lesson.id) ? 'codicon-circle-filled' : 'codicon-circle-outline'" :title="workspace.passedLessons.includes(lesson.id) ? '已完成三道习题' : research.progress.started.includes(lesson.id) ? '练习中' : '待学习'" aria-hidden="true" />
        </button>
          </div>
        </template>
      </CurriculumNavigator>
      <p v-if="directoryError" class="directory-error" role="alert">{{ directoryError }}</p>
    </template>
  </nav>
</template>

<style scoped>
.batch-manage{display:inline-flex;align-items:center;gap:5px;padding:4px 6px;border:0;border-radius:4px;background:transparent;color:var(--color-accent-text);font-size:11px;white-space:nowrap;cursor:pointer}.batch-manage:hover,.batch-manage[aria-pressed="true"]{background:var(--color-accent-surface)}.batch-manage:focus-visible{outline:1px solid var(--color-accent)}
.plan-picker{display:flex;gap:5px;margin:4px 10px 10px}.plan-picker select{flex:1;min-width:0;padding:7px;border:1px solid var(--color-border);border-radius:4px;background:var(--color-bg-panel);color:var(--color-text-primary);font-size:12px}.plan-picker button{border:0;background:transparent;color:var(--color-accent-text);font-size:20px;cursor:pointer}
.node-row { display:flex; align-items:center; padding-left:18px; }.node-row .lesson-button { padding-left:7px; }.expand-node { width:18px; padding:0; border:0; background:transparent; color:var(--color-text-muted); cursor:pointer; }.exercise-directory { margin:2px 8px 9px 31px; border-left:1px solid var(--color-border); padding-left:6px; }.exercise-item,.new-exercise { width:100%; display:flex; align-items:center; gap:6px; padding:7px 6px; border:0; background:transparent; color:var(--color-text-secondary); text-align:left; font-size:11px; cursor:pointer; }.exercise-item .codicon { font-size:12px; color:var(--color-text-muted); }.exercise-item.drop-before { box-shadow:inset 0 2px var(--color-accent); }.exercise-item.drop-after { box-shadow:inset 0 -2px var(--color-accent); }.exercise-item:hover,.exercise-item.selected { background:var(--color-accent-surface); color:var(--color-accent-text); }.exercise-item:disabled,.new-exercise:disabled { opacity:.45; cursor:default; }.new-exercise { color:var(--color-accent-text); }.stage-label { font-size:10px; color:var(--color-text-muted); }.directory-error { font-size:11px; color:var(--color-danger); padding:8px; }
.research-navigator { height:100%; overflow:auto; padding:8px 0 16px; box-sizing:border-box; color:var(--color-text-primary); }
.navigator-group { display:flex; align-items:center; gap:7px; padding:9px 12px; color:var(--color-text-strong); font-size:12px; }
.navigator-group .codicon { color:var(--color-accent-text); }
.navigator-group strong { flex:1; }
.navigator-group span { color:var(--color-text-muted); font-size:10px; }
.module-button,.lesson-button { display:flex; align-items:center; width:100%; min-height:33px; border:0; background:transparent; color:var(--color-text-secondary); text-align:left; cursor:pointer; }
.module-button { gap:6px; padding:5px 11px; font-size:12px; }
.module-button:hover,.lesson-button:hover { background:var(--color-bg-hover); color:var(--color-text-strong); }
.module-button > .codicon { flex:0 0 16px; color:var(--color-text-muted); }
.module-button span { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.module-button small { flex:0 0 auto; color:var(--color-text-muted); font-size:10px; }
.lesson-list { padding-bottom:5px; }
.lesson-button { gap:7px; padding:5px 10px 5px 32px; font-size:11px; }
.lesson-button:disabled { opacity:.45; cursor:default; }
.lesson-button.selected { background:var(--color-accent-surface); color:var(--color-accent-text); border-left:2px solid var(--color-accent); padding-left:30px; }
.lesson-index { color:var(--color-text-muted); font-variant-numeric:tabular-nums; }
.lesson-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lesson-button > .codicon { flex:0 0 14px; font-size:11px; color:var(--color-text-muted); }
.lesson-button > .codicon-check { color:var(--color-success); }
.skill-tree-entry { width:calc(100% - 20px); margin:2px 10px 8px; padding:8px 10px; border:1px solid transparent; border-radius:5px; color:var(--color-accent-text); }
.skill-tree-entry > .codicon { color:inherit; transition:transform .15s ease; }
.skill-tree-entry:hover { color:var(--color-accent-text); background:var(--color-accent-surface); }
.skill-tree-entry:hover > .codicon { transform:translateX(2px); }
.skill-tree-entry:focus-visible { outline:2px solid var(--color-accent); outline-offset:1px; }
.navigator-note { margin:13px 13px 0; color:var(--color-text-muted); font-size:10px; line-height:1.6; }
.workspace-views { display:flex; gap:6px; padding:5px 12px 12px; }.workspace-views button { flex:1; padding:7px 3px; font-size:11px; background:var(--color-bg-panel); border:1px solid var(--color-border); border-radius:5px; color:var(--color-text-secondary); cursor:pointer; }.workspace-views button.active,.workspace-views button:hover { border-color:var(--color-accent); color:var(--color-accent-text); }
</style>

