<script setup lang="ts">
import TutorialKnowledgeSummary from './TutorialKnowledgeSummary.vue'
import CurriculumPlaceholder from './CurriculumPlaceholder.vue'
import QuizGenerator from './QuizGenerator.vue'
import QuizAnswer from './QuizAnswer.vue'
import { QUIZ_LABELS } from '../utils/knowledgeQuiz'
import type { GeneratedExercise } from '../utils/researchGeneration'
import { splitCodingStatement } from '../utils/codingStatement'
import { useTutorialKnowledgeStore } from '../stores/tutorialKnowledgeStore'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { hasAutomaticCheck } from '../utils/exerciseVerification'
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { useResearchStore } from '../stores/researchStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useAiStore } from '../stores/aiStore'
import { openResearchPractice, showPracticeBesideCode } from '../workbench/researchLayout'
import type { DraftFileInfo } from '../types'
import { useNoteStore } from '../stores/noteStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { defaultExerciseTier, exerciseTier, EXERCISE_TIER_LABELS, exercisePrompt, type ExerciseTier, type ExerciseKnowledgeScope, type ExerciseMode } from '../utils/researchGeneration'
import { createGeneratedExerciseFiles, getResearchNote } from '../utils/researchFiles'
import { openUrl } from '@tauri-apps/plugin-opener'
import { practiceNodeLocked } from '../data/researchPracticeTree'
import ResearchText from './ResearchText.vue'
import { GENERATION_PHASE_LABELS } from '../utils/exerciseAutomation'
import ResearchStatement from './ResearchStatement.vue'
import { stripResearchListMarker } from '../utils/researchText'

const props = defineProps<{ practice?: boolean }>()
const TutorialExample = defineAsyncComponent(() => import('./TutorialExample.vue'))
function showCodeDescription() { showPracticeBesideCode(workbench) }
function enterPractice() {
  workspace.selectedPracticeNodeId = research.selectedId
  workspace.practicePage = 'detail'
  openResearchPractice(workbench)
}

const plans = useLearningPlanStore()
const knowledge = useTutorialKnowledgeStore()
const research = useResearchStore()
const workbench = useWorkbenchStore()
const ai = useAiStore()
const busy = ref(false)
const error = ref('')
const notes = useNoteStore()
const workspace = useResearchWorkspaceStore()
const locked = computed(() => practiceNodeLocked((plans.practiceNodes.find(node=>node.id===research.selectedId) ?? { ...research.selectedLesson, kind: "lesson", summary: research.selectedLesson.objective }), workspace.passedLessons, workspace.passedNodes, workspace.data.skippedNodes))
const tutorial = computed(() => plans.tutorialFor(research.selectedId))
const tier = ref<ExerciseTier>((plans.tierFor(research.selectedId) ?? defaultExerciseTier(research.selectedLesson)))
const mode = computed<ExerciseMode>(() => tier.value === 'function' ? 'fill' : 'blank')
const difficulty = ref('')
const knowledgeScope = ref<ExerciseKnowledgeScope>('current')
const learnedLessons = computed(() => plans.allLessons.filter(item => research.progress.reviewed.includes(item.id) || workspace.passedLessons.includes(item.id)).map(({ id, name, objective }) => ({ id, name, objective })))
function generationPrompt() { const current=knowledge.status[research.selectedId]?.phase==='ready'?knowledge.records[research.selectedId]:undefined;return exercisePrompt(research.selectedLesson, mode.value, difficulty.value, tier.value, tutorial.value, knowledgeScope.value, learnedLessons.value,current?{current,learned:plans.allLessons.filter(item=>learnedLessons.value.some(learned=>learned.id===item.id)&&knowledge.records[item.id]).map(item=>({name:item.name,knowledge:knowledge.records[item.id]}))}:undefined) }
const generation = computed(() => workspace.generationStatus[research.selectedId])
const generating = computed(() => !!generation.value?.busy)
const tierChoice = ref<ExerciseTier | 'auto'>('auto')
const customPrompt = ref('')
const selectedExerciseId = computed({ get: () => workspace.selectedExerciseId, set: (id: string) => { workspace.selectedExerciseId = id } })
const editDraft = ref({ title: '', statement: '', requirements: '', observations: '', hints: '', starter: '', tests: '', mode: 'fill' as ExerciseMode })
const quizEdit=ref('')
function quizCreated(exercise:GeneratedExercise){selectedExerciseId.value=exercise.id;workspace.practicePage='detail'}
function startEdit() {
  const item = selectedExercise.value
  if (!item) return
  quizEdit.value=item.quiz?JSON.stringify(item.quiz,null,2):''
  editDraft.value = { ...item, requirements: item.requirements.join('\n'), observations: (item.observations ?? []).join('\n'), hints: item.hints.join('\n') }
  workspace.practicePage = 'edit'; error.value = ''
}
async function saveEdit() {
  const item = selectedExercise.value
  if (!item) return
  busy.value = true; error.value = ''
  const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean)
  try {
    await workspace.editExercise(item.id, JSON.stringify({ ...editDraft.value,quiz:item.quiz?JSON.parse(quizEdit.value):undefined,requirements: lines(editDraft.value.requirements), observations: lines(editDraft.value.observations), hints: lines(editDraft.value.hints) }), editDraft.value.mode)
    workspace.practicePage = 'detail'
  } catch (cause) { error.value = `无法保存：${String(cause)}` } finally { busy.value = false }
}
function returnDetail() { workspace.practicePage = 'detail'; error.value = '' }
const exercises = computed(() => workspace.data.exercises.filter(item => !item.practiceSetId && item.lessonId === research.selectedId && item.source !== 'builtin'))
const selectedExercise = computed(() => exercises.value.find(item => item.id === selectedExerciseId.value) ?? exercises.value[0])
const codingContent = computed(() => splitCodingStatement(selectedExercise.value?.statement ?? ''))
const codingHints = computed(() => [...(selectedExercise.value?.hints ?? []), ...codingContent.value.hints])
watch(() => research.selectedId, () => { error.value = ''; customPrompt.value = ''; tierChoice.value = 'auto'; tier.value = (plans.tierFor(research.selectedId) ?? defaultExerciseTier(research.selectedLesson)) })
watch(tierChoice, value => { tier.value = value === 'auto' ? (plans.tierFor(research.selectedId) ?? defaultExerciseTier(research.selectedLesson)) : value; customPrompt.value = '' })
watch([difficulty, knowledgeScope, tierChoice], () => { customPrompt.value = '' })
const initialStatus = computed(() => workspace.initialGeneration[research.selectedId])
function initializeExercises() {
  if (props.practice && !plans.selectedCatalog && !locked.value && ai.isConfigured) void workspace.ensureInitialExercises(research.selectedId)
}
onMounted(() => {
  initializeExercises()
  watch([() => research.selectedId, () => props.practice, () => ai.isConfigured, locked], initializeExercises)
})

async function generateExercise() {
  if (generating.value || locked.value) return
  const lesson = research.selectedLesson
  error.value = ''
  try {
    const exercise = await workspace.generateExercise(lesson.id, {tier:tierChoice.value === 'auto' ? undefined : tierChoice.value,scope:knowledgeScope.value,direction:difficulty.value,learnedLessons:learnedLessons.value,customPrompt:customPrompt.value})
    if (research.selectedId === lesson.id) { selectedExerciseId.value = exercise.id; workspace.practicePage = 'detail' }
  } catch (cause) { error.value = `生成未完成：${String(cause)}` }
}

async function openCode() {
  if (locked.value) return
  if (!selectedExercise.value) return
  const exercise = selectedExercise.value
  const lesson = research.selectedLesson
  busy.value = true; error.value = ''
  try {
    const file = exercise.path
      ? await invoke<DraftFileInfo>('get_workspace_draft_info', { path: exercise.path })
      : await createGeneratedExerciseFiles(lesson, exercise)
    if (!exercise.path) await workspace.setExercisePath(exercise.id, file.path)
    await workbench.openDraftFile(file)
    showCodeDescription()
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
async function openNote() {
  busy.value = true; error.value = ''
  try {
    await notes.saveActive()
    const note = await getResearchNote(research.selectedLesson)
    await notes.openPath(note.path)
    workbench.openNotes()
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}

async function review() {
  if (busy.value) return
  error.value = ''
  if (!selectedExercise.value) return
  busy.value = true
  try { await workspace.setExerciseCompleted(selectedExercise.value.id, !(workspace.data.completedExercises ?? []).includes(selectedExercise.value.id)) }
  catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
function askTutor() {
  ai.draft = `我正在学习「${research.selectedLesson.name}」。\n当前练习：${selectedExercise.value?.statement || research.selectedLesson.objective}\n请结合本节教程解释关键概念，再给局部提示，不直接给完整实现。`
  workbench.openAi()
}
</script>
<template>
  <CurriculumPlaceholder v-if="plans.selectedCatalog" :practice="practice" />
  <div v-else class="research-learning">

    <header>
      <div class="lesson-heading"><div><small>{{ practice ? '学习计划 · 专项练习' : '学习路径 · 概念教程' }} · {{ plans.pointFor(research.selectedId) ? research.selectedLesson.category : 'TENSOR 基础' }}</small><h1>{{ practice ? (workspace.practicePage === 'generate' ? '生成新练习' : workspace.practicePage === 'edit' ? '编辑题目' : selectedExercise?.title ?? research.selectedLesson.name) : research.selectedLesson.name }}</h1></div>
        <div class="lesson-tags" tabindex="0" aria-label="学习标签与提示"><span>学习标签</span><i class="codicon codicon-chevron-down" aria-hidden="true" /><div class="tags-popup" role="tooltip"><div class="tag-list"><span>{{plans.pointFor(research.selectedId)?'自建知识点':'PyTorch'}}</span><span>CPU</span><span>{{ research.selectedLesson.name }}</span></div><p>环境：{{plans.pointFor(research.selectedId)?'Python · 按教程使用依赖':'Python + PyTorch'}}</p><p>前置：{{ research.selectedLesson.prerequisites.map(id => plans.allLessons.find(item => item.id === id)?.name).join('、') || '无' }}</p><p>{{ research.selectedLesson.hint }}</p></div></div>
      </div>
      <p v-if="workspace.practicePage !== 'generate' || !practice" class="page-purpose">{{ practice ? '在这里独立实现、对比结果并复盘。遇到困难时可以咨询 AI 导师。' : '先读概念讲解、示例与思考问题，再用页末的一道例题巩固理解。' }}</p>
      
      <div v-if="practice && !locked && workspace.practicePage === 'detail' && selectedExercise" class="actions primary-actions exercise-actions"><button v-if="!selectedExercise.quiz" :disabled="busy" @click="openCode">{{ selectedExercise.path || (selectedExercise.source === 'builtin' && research.progress.files[research.selectedId]) ? '打开已有代码' : '创建练习代码' }}</button><button :disabled="busy" @click="openNote">记录实验笔记</button><button @click="askTutor">咨询这道题</button></div>
      <div v-if="!practice" class="actions primary-actions tutorial-actions"><button :disabled="busy" @click="openNote">记录学习笔记</button><button @click="askTutor">请导师讲解</button></div>
    </header>
    <main><p v-if="locked" class="workflow">前置知识尚未完成。请从左侧目录完成前置知识点。</p>
        <article v-if="!practice && !locked" class="tutorial-content">
          <h2>概念讲解</h2><p class="overview"><ResearchText :text="research.selectedLesson.explanation" /></p>
          <section v-for="(section, index) in tutorial.sections" :key="`${research.selectedId}:${section.title}`" class="tutorial-section"><h3><span>{{ String(index + 1).padStart(2, '0') }}</span>{{ section.title }}</h3><p><ResearchText :text="section.body" /></p><pre v-if="section.example"><code>{{ section.example }}</code></pre><details v-if="section.question" class="reflection"><summary><i class="codicon codicon-chevron-right" aria-hidden="true" /><span>想一想 · {{ section.question }}</span><small class="answer-expand">查看答案</small><small class="answer-collapse">收起答案</small></summary><div class="reflection-answer"><strong>参考答案</strong><p><ResearchText :text="section.answer" /></p></div></details></section>
          <section class="pitfalls"><h3>常见易错点</h3><ul><li v-for="pitfall in tutorial.pitfalls" :key="pitfall"><ResearchText :text="stripResearchListMarker(pitfall)" /></li></ul></section>
          <details class="sources"><summary>延伸阅读与内容来源</summary><p>{{plans.pointFor(research.selectedId)?'本教程由导师模型根据学习需求生成。':'本页为本项目编写的简明教程。'}} 以下链接用于核对 API 与进一步学习。</p><button v-for="source in tutorial.sources" :key="source.url" @click="openUrl(source.url).catch(cause => error = String(cause))">{{ source.title }} ↗</button></details>
          <hr class="tutorial-practice-divider" aria-label="教程与练习分隔" />
          <section class="lesson-example"><small>读完后试一试</small><h2>课后例题</h2><p>{{ research.selectedLesson.objective }}</p><TutorialExample :key="research.selectedId" :lesson="research.selectedLesson" /></section>
          <hr class="tutorial-practice-divider" aria-label="例题与总结分隔" />
          <TutorialKnowledgeSummary v-if="tutorial" :lesson="research.selectedLesson" :tutorial="tutorial" />
          <section class="practice-entry"><h2>更多练习</h2><button @click="enterPractice">练习本节知识点 →</button></section>
        </article>
        <section v-if="practice && !locked" class="practice-section">
          <div class="initial-exercises" aria-live="polite">
            <p v-if="initialStatus?.busy" class="workflow">正在生成初始习题（{{ workspace.data.initialExerciseCounts?.[research.selectedId] ?? 0 }}/3），新题会依次追加到左侧题单。</p>
            <template v-else-if="initialStatus?.error"><p class="error" role="alert">{{ initialStatus.error }}</p><button @click="initializeExercises">重试生成剩余习题</button></template>
            <p v-else-if="!ai.isConfigured && (workspace.data.initialExerciseCounts?.[research.selectedId] ?? 0) < 3" class="workflow">配置导师模型后，首次进入本知识点会自动生成三道习题。</p>
          </div>
          <template v-if="workspace.practicePage === 'generate'">
            <QuizGenerator :key="research.selectedId" :lesson-id="research.selectedId" @created="quizCreated" />
            <div class="generation-layout">
              <section class="generation-card">
                <div class="generation-heading"><i class="codicon codicon-sparkle" aria-hidden="true" /><div><h2>让 AI 为你准备下一题</h2><p>根据本节内容设计任务，自动制定验收标准并复核检查脚本。</p></div></div>
                <div class="generation-context"><span>当前知识点</span><strong>{{ research.selectedLesson.name }}</strong><small>{{ research.selectedLesson.explanation }}</small></div>
                <label class="generation-field">学习范围<select v-model="knowledgeScope" :disabled="generating"><option value="current">巩固本节知识点</option><option value="learned">综合本节与已学知识点</option></select></label>
                <label class="generation-field">想练什么？<span class="optional">可选</span><textarea v-model="difficulty" :disabled="generating" rows="3" placeholder="例如：换一组输入练习，或把已学操作组合起来。不填写也能自动出题。" /></label>
                <details class="generation-advanced"><summary>更多设置</summary><label class="generation-field">练习形式<select v-model="tierChoice" :disabled="generating"><option value="auto">自动选择 · {{ EXERCISE_TIER_LABELS[tier] }}</option><option value="function">函数补全</option><option value="training">模型训练</option><option value="project">项目复现</option></select></label><details><summary>调整生成要求</summary><p>补充你的学习需求，知识摘要和验收逻辑会自动加入。</p><textarea v-model="customPrompt" :disabled="generating" aria-label="实验提示词" rows="4" placeholder="可选：希望侧重哪些能力或应用场景" /><details><summary>查看通用出题提示词与知识摘要</summary><textarea :value="generationPrompt()" readonly rows="8" aria-label="通用出题提示词" /></details></details></details>
                <div v-if="generating" class="generation-progress" role="status"><i class="codicon codicon-loading generation-spinner" />{{ GENERATION_PHASE_LABELS[generation!.phase] }}…</div>
                <p v-if="generation?.phase === 'error'" class="generation-error" role="alert">{{ generation.error }}</p>
                <div class="generation-footer"><button class="generation-primary" :disabled="generating || !ai.isConfigured" @click="generateExercise"><i class="codicon codicon-sparkle" />{{ generating ? '正在准备练习…' : generation?.phase === 'error' ? '重新生成' : '一键生成练习' }}</button><button :disabled="generating" @click="returnDetail">返回题面</button></div>
                <p v-if="!ai.isConfigured" class="generation-config">请先在设置中配置导师模型。</p>
              </section>
              <aside class="generation-guide"><h3>自动完成出题准备</h3><ol><li><strong>读取知识摘要</strong><span>复用本节小结，教程更新后重新提取。</span></li><li><strong>设计任务</strong><span>参考知识点和已有题目，减少重复。</span></li><li><strong>制定并复核验收</strong><span>AI 推导标准，检查题面、接口与验证脚本的一致性。</span></li><li><strong>准备练习文件</strong><span>加入题单，创建代码与检查脚本，即可开始练习。</span></li></ol></aside>
            </div>
          </template>
          <template v-else-if="workspace.practicePage === 'edit' && selectedExercise">
            <div class="section-heading"><h2>编辑题目</h2><button :disabled="busy" @click="returnDetail">取消编辑</button></div>
            <div class="edit-form"><label>题目名称<input v-model="editDraft.title" maxlength="100" /></label><label>题目描述<textarea v-model="editDraft.statement" rows="4" /></label><label v-if="selectedExercise.quiz">答案与评分设置（JSON）<textarea v-model="quizEdit" rows="12" /></label><template v-else><label>实验步骤（每行一项）<textarea v-model="editDraft.requirements" rows="4" /></label><label>观察与解释（每行一项）<textarea v-model="editDraft.observations" rows="3" /></label><label>提示（每行一项）<textarea v-model="editDraft.hints" rows="3" /></label><label>练习方式<select v-model="editDraft.mode"><option value="fill">函数填空</option><option value="blank">独立实现</option></select></label><label v-if="editDraft.mode === 'fill'">初始代码模板<textarea v-model="editDraft.starter" rows="9" /></label><label>辅助观测脚本（可留空）<textarea v-model="editDraft.tests" rows="5" /></label></template><p class="workflow">只更新题面和初始模板，不覆盖已经创建的代码文件。</p><button :disabled="busy" @click="saveEdit">校验并保存</button></div>
          </template>
          <article v-else-if="selectedExercise" class="exercise-detail">
            <p v-if="generation?.phase === 'ready' && generation?.error" class="error" role="alert">{{ generation.error }}</p>
            <div class="exercise-title"><div><small>{{ selectedExercise.source === 'builtin' ? '基础练习' : 'AI 生成练习' }} · {{ selectedExercise.quiz ? QUIZ_LABELS[selectedExercise.quiz.kind] : EXERCISE_TIER_LABELS[exerciseTier(selectedExercise)] }}</small></div><div class="actions minor-actions"><button :disabled="busy" @click="startEdit">编辑</button></div></div>

            <section class="experiment-intro"><h3>{{ selectedExercise.quiz ? '题目描述' : exerciseTier(selectedExercise) === 'function' ? '题目描述' : exerciseTier(selectedExercise) === 'training' ? '训练目标' : '项目目标' }}</h3><ResearchStatement :text="selectedExercise.quiz ? selectedExercise.statement : codingContent.statement" /></section>
            <QuizAnswer v-if="selectedExercise.quiz" :key="selectedExercise.id" :exercise="selectedExercise" /><details v-if="selectedExercise.acceptance?.length" class="exercise-hints acceptance-targets"><summary>验收目标 · AI 自动制定</summary><ul><li v-for="item in selectedExercise.acceptance" :key="item"><ResearchText :text="item" /></li></ul></details>
            <section v-if="exerciseTier(selectedExercise) !== 'function' && selectedExercise.requirements?.length" class="experiment-block"><h3>{{ exerciseTier(selectedExercise) === 'training' ? '训练步骤' : '实施步骤' }}</h3><ol class="experiment-steps"><li v-for="(item, index) in selectedExercise.requirements" :key="index"><ResearchText :text="stripResearchListMarker(item)" /></li></ol></section>
            <section v-if="exerciseTier(selectedExercise) === 'project' && selectedExercise.observations?.length" class="experiment-block"><h3>观察与解释</h3><ul class="observation-list"><li v-for="(item, index) in selectedExercise.observations" :key="index"><ResearchText :text="stripResearchListMarker(item)" /></li></ul></section>
            <details v-if="!selectedExercise.quiz" class="exercise-hints"><summary>提示，代码模板和易错点</summary><ul><li v-for="hint in codingHints" :key="hint"><ResearchText :text="stripResearchListMarker(hint)" /></li></ul><pre><code>{{ selectedExercise.starter || '# 独立实现：从空白文件开始' }}</code></pre><template v-if="selectedExercise.tests"><h4>{{ hasAutomaticCheck(selectedExercise) ? '验证脚本' : '辅助观测脚本' }}</h4><pre><code>{{ selectedExercise.tests }}</code></pre></template></details>
          </article>
          <div v-else class="empty-exercises"><h2>这个知识点还没有练习</h2><p>点击左侧题单中的「生成新练习」添加一道题目。</p></div>
        </section>
        <footer v-if="practice && !locked && workspace.practicePage === 'detail'" class="review">
          <label v-if="selectedExercise && !selectedExercise.quiz && !hasAutomaticCheck(selectedExercise)"><input type="checkbox" :checked="(workspace.data.completedExercises ?? []).includes(selectedExercise.id)" :disabled="busy" @change="review" />我已完成这道题，并能解释结果（自评确认）</label>
          <p v-else-if="selectedExercise && !selectedExercise.quiz" class="automatic-completion">{{ workspace.data.completedExercises.includes(selectedExercise.id) ? '✓ 检查通过，已完成' : '使用代码工具栏的“检查答案”，通过后自动标记完成。' }}</p>
          <p class="workflow">本知识点累计完成 {{ workspace.completedCount(research.selectedId) }}/3 道习题 · {{ workspace.passedLessons.includes(research.selectedId) ? '已通过' : '完成任意三道非例题习题后通过' }}。例题不计入，删除题目保留已完成记录。</p>
        </footer>
        <p v-if="error && !(workspace.practicePage === 'generate' && generation?.phase === 'error')" role="alert" class="error">{{ error }}</p>
    </main>
  </div>
</template>
<style scoped>
.generation-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(210px,.42fr);gap:24px;align-items:start}
.generation-error{font-size:14px;color:var(--color-danger);line-height:1.8;margin:16px 0}
.generation-card{padding:24px;border:1px solid var(--color-border);border-radius:12px;background:var(--color-bg-panel)}
.generation-heading{display:flex;align-items:flex-start;gap:12px}.generation-heading>i{font-size:25px;color:var(--color-accent-text);margin-top:3px}.generation-heading h2{margin:0 0 8px;font-size:21px}.generation-heading p{font-size:14px;margin:0;color:var(--color-text-muted)}
.generation-context{display:grid;gap:5px;padding:16px;margin:22px 0;background:var(--color-bg-deep);border-radius:8px}.generation-context>span{font-size:12px;color:var(--color-text-muted)}.generation-context strong{font-size:16px}.generation-context small{font-size:13px;line-height:1.7;color:var(--color-text-secondary)}
.generation-card .generation-field{display:flex;flex-direction:column;align-items:stretch;gap:9px;font-size:14px;margin:18px 0;position:relative}.generation-field .optional{position:absolute;right:0;top:0;color:var(--color-text-muted);font-size:12px}.generation-card select,.generation-card textarea{width:100%;box-sizing:border-box;border:1px solid var(--color-border);border-radius:7px;background:var(--color-bg-deep);color:var(--color-text-primary);padding:11px 12px;font:inherit;line-height:1.65}.generation-card select:focus,.generation-card textarea:focus{outline:1px solid var(--color-accent)}.generation-card textarea{resize:vertical}.generation-advanced{border-top:1px solid var(--color-border);margin-top:18px;padding-top:4px}.generation-footer{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}.generation-card .generation-primary{display:flex;align-items:center;gap:8px;background:var(--color-accent-strong);color:var(--color-text-on-accent);border-color:var(--color-accent-strong);padding:11px 18px}.generation-progress{display:flex;gap:8px;align-items:center;padding:12px 0;color:var(--color-accent-text);font-size:14px}.generation-spinner{animation:gen-spin 1s linear infinite}.generation-config{font-size:13px;margin:14px 0 0}.generation-guide{padding:20px 0}.generation-guide h3{margin:0 0 20px;font-size:16px}.generation-guide ol{padding-left:24px}.generation-guide li{margin-bottom:22px}.generation-guide strong,.generation-guide span{display:block}.generation-guide strong{font-size:14px;color:var(--color-text-primary)}.generation-guide span{font-size:13px;color:var(--color-text-muted);margin-top:5px;line-height:1.8}@keyframes gen-spin{to{transform:rotate(360deg)}}
@container (max-width:850px){.generation-layout{grid-template-columns:1fr}.generation-guide{display:none}.generation-card{padding:18px}}
.research-learning { height:100%; overflow:auto; padding:28px; box-sizing:border-box; color:var(--color-text-primary); background:var(--color-bg-deep); }
header,main { width:100%; min-width:0; margin:0; } header { margin-bottom:20px; } header small { color:var(--color-accent-text); letter-spacing:2px; } h1 { font-size:26px; margin:10px 0; } p { line-height:1.7; color:var(--color-text-secondary); }
.page-purpose { font-size:13px; color:var(--color-text-muted); }.primary-actions.tutorial-actions { grid-template-columns:repeat(2,minmax(0,1fr)); }.lesson-example { margin-top:28px; padding:20px; border:1px solid var(--color-border); border-radius:9px; background:var(--color-bg-panel); }.lesson-example h2 { margin:10px 0; }.practice-entry h2 { margin:0; }.lesson-example small,.practice-entry small { color:var(--color-accent-text); font-size:12px; }.practice-entry { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin-top:20px; padding:18px 22px; border:1px solid var(--color-accent); border-radius:9px; background:var(--color-accent-surface); }
.primary-actions { grid-template-columns:repeat(2,minmax(0,1fr)); }.edit-form label { display:flex; flex-direction:column; align-items:stretch; margin:16px 0; }.edit-form input { padding:10px; color:var(--color-text-primary); background:var(--color-bg-panel); border:1px solid var(--color-border); border-radius:6px; }.exercise-title { display:flex; align-items:flex-start; gap:12px; justify-content:space-between; }.exercise-title small { color:var(--color-text-muted); }.exercise-title h2 { margin-top:10px; }.minor-actions button { font-size:12px; padding:6px 10px; }.delete-confirm { padding:12px; border:1px solid var(--color-danger); border-radius:6px; margin-bottom:18px; }.delete-confirm button { margin-right:8px; }
.context-actions { margin-top:12px; }.context-actions button { padding:0; border:0; color:var(--color-accent-text); background:transparent; font-size:12px; }.primary-actions.exercise-actions { grid-template-columns:repeat(3,minmax(0,1fr)); }.exercise-actions button { font-size:12px; padding:10px 6px; }
.lesson-summary { margin:28px 0; }.lesson-summary h2 { margin:0 0 16px; }.lesson-summary dl { margin:0; display:grid; gap:14px; }.lesson-summary dl > div { display:flex; align-items:baseline; gap:18px; }.lesson-summary dt { flex:0 0 3em; font-weight:600; color:var(--color-text-primary); }.lesson-summary dd { margin:0; min-width:0; color:var(--color-text-secondary); }
.tutorial-practice-divider { border:0; height:1px; background:color-mix(in srgb,var(--color-text-primary) 24%,transparent); margin:28px 0; }
.workflow { font-size:12px; color:var(--color-text-muted); } h2 { font-size:20px; margin-top:0; } h3 { font-size:16px; margin-top:24px; }
button { border:1px solid var(--color-border); background:var(--color-bg-panel); color:var(--color-text-primary); border-radius:6px; padding:9px 12px; cursor:pointer; } button:hover { border-color:var(--color-accent); background:var(--color-accent-surface); }button:disabled { opacity:.5; cursor:wait; }.lesson-detail { padding:20px; border:1px solid var(--color-border); border-radius:9px; background:var(--color-bg-panel); }.lesson-detail h3 { margin-top:0; }.actions { display:flex; flex-wrap:wrap; gap:8px; }.actions button:first-child { background:var(--color-accent-strong); color:var(--color-text-on-accent); } label { display:flex; align-items:center; gap:8px; font-size:12px; }.error { color:var(--color-danger); }
.lesson-heading { display:flex; justify-content:space-between; align-items:center; gap:16px; }.lesson-heading > div:first-child { min-width:0; }.primary-actions { margin-top:18px; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }.lesson-tags { display:inline-flex; align-items:center; gap:6px; line-height:1; position:relative; flex-shrink:0; border:1px solid var(--color-border); border-radius:20px; padding:9px 13px; color:var(--color-text-secondary); font-size:12px; cursor:default; }.lesson-tags > .codicon { display:block; font-size:14px; line-height:1; } .tags-popup { position:absolute; z-index:40; top:calc(100% + 8px); right:0; width:280px; max-width:65vw; padding:14px 16px; background:var(--color-bg-panel); border:1px solid var(--color-border); border-radius:10px; box-shadow:0 10px 28px var(--color-shadow); opacity:0; visibility:hidden; transform:translateY(-5px); transition:.14s; }.lesson-tags:hover .tags-popup,.lesson-tags:focus-within .tags-popup { opacity:1; visibility:visible; transform:translateY(0); }.tag-list { display:flex; flex-wrap:wrap; gap:7px; }.tag-list span { padding:3px 9px; border-radius:4px; background:var(--color-accent-strong); color:var(--color-text-on-accent); }.tags-popup p { margin:9px 0 0; }.tutorial-content { border-top:1px solid var(--color-border); padding-top:26px; }.tutorial-section { margin:28px 0; }.tutorial-section h3 { display:flex; gap:10px; }.tutorial-section h3 span { color:var(--color-accent-text); font-size:12px; padding-top:3px; }pre { overflow:auto; padding:16px; border:1px solid var(--color-border); border-radius:7px; background:var(--color-bg-panel); font-size:13px; line-height:1.7; } .reflection { border-left:3px solid var(--color-accent); background:var(--color-accent-surface); font-size:13px; }.reflection > summary { display:flex; align-items:center; gap:8px; padding:12px 14px; list-style:none; }.reflection > summary::-webkit-details-marker { display:none; }.reflection > summary > span { flex:1; }.reflection > summary > .codicon { flex-shrink:0; transition:transform .15s; }.reflection[open] > summary > .codicon { transform:rotate(90deg); }.reflection small { flex-shrink:0; font-size:11px; color:var(--color-accent-text); }.reflection .answer-collapse { display:none; }.reflection[open] .answer-expand { display:none; }.reflection[open] .answer-collapse { display:block; }.reflection-answer { padding:14px 16px; border-top:1px solid var(--color-border); background:var(--color-bg-panel); }.reflection-answer strong { color:var(--color-accent-text); font-size:12px; }.reflection-answer p { margin:8px 0 0; font-size:13px; }li { line-height:1.8; color:var(--color-text-secondary); font-size:13px; }.sources button { display:block; margin-top:8px; }.sources p { font-size:12px; }summary { cursor:pointer; font-size:13px; color:var(--color-text-secondary); padding:10px 0; }.practice-section { margin-top:30px; border-top:1px solid var(--color-border); padding-top:26px; }.section-heading { display:flex; flex-wrap:wrap; gap:8px; align-items:baseline; }.section-heading span { color:var(--color-text-muted); font-size:12px; }.exercise-list { display:flex; flex-wrap:wrap; gap:6px; margin:8px 0 14px; }.exercise-list button { font-size:12px; }.exercise-list .selected { border-color:var(--color-accent); color:var(--color-accent-text); background:var(--color-accent-surface); }.generator { padding:6px 0 20px; }.generator p { font-size:13px; }.generator-options { display:flex; flex-wrap:wrap; gap:12px; }.generator-options label { flex:1; flex-direction:column; align-items:stretch; }select,textarea { box-sizing:border-box; width:100%; padding:9px; border:1px solid var(--color-border); border-radius:6px; background:var(--color-bg-panel); color:var(--color-text-primary); }textarea { resize:vertical; }.generator small { display:block; color:var(--color-text-muted); margin-top:8px; }.review { padding:18px 0; border-top:1px solid var(--color-border); }@media(max-width:600px) { .research-learning { padding:18px; }h1 { font-size:23px; }.primary-actions button { padding:9px 4px; } }
/* Shared reading typography for tutorials and exercise descriptions. */
.research-learning {
  container-type:inline-size;
  font-family:var(--font-research);
  font-size:16px;
  line-height:1.9;
  padding:32px;
  -webkit-font-smoothing:antialiased;
}
header,main { max-width:none; }
.research-learning button,.research-learning input,.research-learning select,.research-learning textarea { font-family:inherit; }
h1 { font-size:28px; line-height:1.35; font-weight:650; margin:12px 0 18px; }
h2 { font-size:21px; line-height:1.5; margin:0 0 18px; font-weight:650; }
h3 { font-size:18px; line-height:1.5; margin:0 0 14px; font-weight:600; }
p { font-size:16px; line-height:1.95; margin:0 0 18px; overflow-wrap:anywhere; }
li { font-size:16px; line-height:1.95; overflow-wrap:anywhere; }
ul,ol { padding-left:24px; margin:12px 0 22px; }
li + li { margin-top:12px; }
li::marker { color:var(--color-text-muted); }
.page-purpose { font-size:14px; margin-bottom:20px; }
.workflow { font-size:13px; line-height:1.8; margin:8px 0 0; }
.tutorial-content { padding-top:32px; }
.tutorial-section { margin:36px 0; }
.tutorial-section h3 { align-items:baseline; gap:12px; }
.tutorial-section h3 > span { padding:0; font-variant-numeric:tabular-nums; }
.pitfalls { margin:36px 0 18px; }
pre { font-family:var(--font-code); font-size:14px; line-height:1.8; padding:18px 20px; margin:18px 0; }
pre code { font-family:inherit; }
.reflection { border-radius:0 8px 8px 0; overflow:hidden; margin-top:16px; }
.reflection > summary { padding:14px 16px; font-size:15px; line-height:1.8; }
.reflection-answer { padding:18px; }
.reflection-answer p { font-size:16px; margin:8px 0 0; }
.practice-section { padding-top:24px; margin-top:24px; }
.exercise-title { align-items:center; margin-bottom:24px; }
.experiment-intro { padding:20px 22px; background:var(--color-bg-panel); border:1px solid var(--color-border); border-radius:10px; margin-bottom:32px; }
.experiment-intro h3 { font-size:12px; color:var(--color-accent-text); margin-bottom:10px; }
.experiment-intro p { margin:0; }
.experiment-block { margin:32px 0; }
.experiment-steps { list-style:none; padding:0; counter-reset:experiment-step; margin:0; }
.experiment-steps > li { position:relative; counter-increment:experiment-step; padding:16px 16px 16px 54px; margin:0; border-bottom:1px solid var(--color-border); }
.experiment-steps > li::before { content:counter(experiment-step); position:absolute; left:8px; top:18px; width:26px; height:26px; display:flex; align-items:center; justify-content:center; border-radius:7px; background:var(--color-accent-surface); color:var(--color-accent-text); font-size:12px; font-weight:600; line-height:1; font-variant-numeric:tabular-nums; }
.experiment-steps > li:last-child { border-bottom:0; }
.observation-list { padding-left:22px; }
.observation-list > li { padding-left:6px; }
.exercise-hints { border:1px solid var(--color-border); border-radius:8px; padding:2px 18px; margin:28px 0; }
.exercise-hints summary { padding:14px 0; font-size:13px; }
.review { padding:22px 0; margin-top:28px; }
.review label { align-items:flex-start; font-size:14px; line-height:1.8; }
.primary-actions.exercise-actions button,.primary-actions.tutorial-actions button { font-size:14px; }
.review input { margin-top:5px; flex-shrink:0; }
@container (max-width:520px) {
  .primary-actions.exercise-actions { grid-template-columns:1fr; }
  .lesson-heading { flex-wrap:wrap; }
  .experiment-intro { padding:16px; }
  .experiment-steps > li { padding-right:0; }
  .reflection > summary { flex-wrap:wrap; }
  .reflection > summary > span { flex-basis:calc(100% - 30px); }
  .reflection small { margin-left:22px; }
}
@media(max-width:600px) { .research-learning { padding:20px; } }
</style>

