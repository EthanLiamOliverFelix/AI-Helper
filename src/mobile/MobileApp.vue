<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { useMobileLearningStore } from './store'
import { LEARNING_OUTCOMES } from '../data/learningOutcomes'
import { QUIZ_LABELS, type QuizKind } from '../utils/knowledgeQuiz'
import ResearchStatement from '../components/ResearchStatement.vue'
import LearningRecordTransfer from '../components/LearningRecordTransfer.vue'
import { modulePoints, customOverviewSnapshot } from '../utils/learningOverview'
const learning = useMobileLearningStore()
type Page = 'study' | 'practice' | 'overview' | 'settings'
const page = ref<Page>('study'), search = ref(''), expanded = ref<string[]>([]), error = ref(''), notice = ref('')
const dialog = ref<'plan' | 'point' | null>(null), planName = ref(''), moduleName = ref(''), pointJson = ref('')
const kind = ref<QuizKind>('single'), direction = ref(''), questionId = ref(''), answer = ref<string[]>([]), fillAnswer = ref(''), saving = ref(false)
const mainScroll = ref<HTMLElement | null>(null)
let backListener: PluginListenerHandle | undefined
onMounted(async () => {
  if (!Capacitor.isNativePlatform()) return
  const { App } = await import('@capacitor/app')
  backListener = await App.addListener('backButton', () => {
    if (dialog.value) dialog.value = null
    else if (page.value !== 'study') switchPage('study')
    else if (learning.lessonId) learning.lessonId = ''
    else void App.exitApp()
  })
})
onUnmounted(() => { void backListener?.remove() })
const navigation = [{ id: 'study', label: '学习', icon: '▤' }, { id: 'practice', label: '练习', icon: '✎' }, { id: 'overview', label: '概览', icon: '▥' }, { id: 'settings', label: '我的', icon: '⚙' }] as const
const percentage = computed(() => learning.totals.total ? Math.round(learning.totals.passed / learning.totals.total * 100) : 0)
const matching = computed(() => learning.modules.filter(module => !search.value || module.name.includes(search.value) || module.points.some(point => point.name.toLowerCase().includes(search.value.toLowerCase()))))
const selectedExercise = computed(() => learning.exercises.find(item => item.id === questionId.value) ?? learning.exercises[0])
const attempts = computed(() => selectedExercise.value ? learning.workspace.quizAttempts?.[selectedExercise.value.id] ?? [] : [])
const latest = computed(() => attempts.value[attempts.value.length - 1])
const snapshot = computed(() => learning.selectedPlan ? customOverviewSnapshot(learning.selectedPlan, id => ({ selfMastered: learning.mastered(id), passed: learning.passed(id), total: learning.exercisesFor(id).length, completed: learning.exercisesFor(id).filter(item => learning.workspace.completedExercises.includes(item.id)).length })) : undefined)
const stale = computed(() => learning.selectedPlan?.overview && JSON.stringify(snapshot.value) !== learning.selectedPlan.overview.snapshot)
const moduleRows = computed(() => learning.modules.filter(module => !module.parentId).map(module => {
  const points = snapshot.value ? modulePoints(snapshot.value, module.id) : module.points
  return { ...module, count: points.length, passed: points.filter(point => learning.passed(point.id)).length, goal: LEARNING_OUTCOMES[module.id], overview: learning.selectedPlan?.overview?.modules.find(item => item.id === module.id) }
}))
function openPoint(id: string, practice = false) { learning.lessonId = id; page.value = practice ? 'practice' : 'study'; error.value = '' }
function switchPage(id: Page) { page.value = id; error.value = ''; notice.value = '' }
function toggleModule(id: string) { expanded.value = expanded.value.includes(id) ? expanded.value.filter(item => item !== id) : [...expanded.value, id] }
function visible(module: typeof learning.modules[number]) {
  if (search.value || !module.parentId) return true
  const seen = new Set<string>(); let parent = module.parentId
  while (parent) { if (seen.has(parent) || !expanded.value.includes(parent)) return false; seen.add(parent); parent = learning.modules.find(item => item.id === parent)?.parentId ?? '' }
  return true
}
function depth(module: typeof learning.modules[number]) { const seen = new Set<string>(); let parent = module.parentId; while (parent && !seen.has(parent)) { seen.add(parent); parent = learning.modules.find(item => item.id === parent)?.parentId ?? '' } return Math.min(seen.size, 5) }
function groupsFor(module: typeof learning.modules[number]) { return module.groups.filter(group => !search.value || module.name.includes(search.value) || group.topics.some(point => point.name.toLowerCase().includes(search.value.toLowerCase()))) }
async function action(operation: () => Promise<unknown>, message = '') {
  if (saving.value) return
  saving.value = true; error.value = ''; notice.value = ''
  try { await operation(); notice.value = message } catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause) }
  finally { saving.value = false }
}
async function submit() {
  const exercise = selectedExercise.value
  if (!exercise) return
  await action(() => learning.submit(exercise, exercise.quiz?.kind === 'fill' ? fillAnswer.value : [...answer.value]))
}
async function generate() { await action(async () => { const id = await learning.generate(kind.value, direction.value); if (id) questionId.value = id }) }
async function create() { await action(async () => { if (dialog.value === 'plan') await learning.createPlan(planName.value); else await learning.importPoint(pointJson.value, moduleName.value); dialog.value = null; page.value = 'study' }) }
watch(() => learning.planId, () => { learning.lessonId = ''; expanded.value = []; search.value = ''; questionId.value = '' })
watch(() => selectedExercise.value?.id, () => { answer.value = []; fillAnswer.value = ''; error.value = '' })
watch(() => learning.exercises.map(item => item.id).join(','), () => { if (!learning.exercises.some(item => item.id === questionId.value)) questionId.value = learning.exercises[0]?.id ?? '' }, { immediate: true })
watch([page, () => learning.lessonId], () => { mainScroll.value?.scrollTo({ top: 0 }) }, { flush: 'post' })
</script>
<template>
  <div class="mobile-shell">
    <header class="mobile-header"><a href="/mobile.html" class="mobile-brand"><span class="brand-icon">A</span><span>AI Helper<small>随身学习</small></span></a><span class="local-badge"><i />本地记录</span></header>
    <main ref="mainScroll" class="mobile-content">
      <div class="plan-picker"><label for="mobile-plan">当前学习计划</label><div><select id="mobile-plan" v-model="learning.planId" :disabled="saving || learning.busy"><option value="builtin-research">AI 科研学习 · 推荐计划</option><option v-for="plan in learning.plans" :key="plan.id" :value="plan.id">{{ plan.name }}</option></select><button aria-label="新建学习计划" @click="dialog = 'plan'; planName = ''">＋</button></div></div>
      <p v-if="error" class="mobile-alert" role="alert">{{ error }}</p><p v-if="notice" class="mobile-notice" role="status">{{ notice }}</p>
      <template v-if="page === 'study' && !learning.selectedPoint">
        <section class="mobile-hero"><span class="eyebrow">一步一步，理解算法</span><h1>{{ learning.selectedPlan?.name ?? '今天，从一个概念开始' }}</h1><p>读懂知识要点，用一道练习检验理解。</p><div class="hero-progress"><strong>{{ percentage }}<small>%</small></strong><span>{{ learning.totals.passed }} / {{ learning.totals.total }} 知识点通过</span></div><div class="mobile-track"><i :style="{ width: percentage + '%' }" /></div><button class="hero-link" @click="switchPage('overview')">查看学习概况 <span>→</span></button></section>
        <div class="mobile-section-heading"><h2>学习目录</h2><button v-if="learning.selectedPlan" @click="dialog = 'point'">＋ 添加知识点</button><span v-else>推荐计划</span></div>
        <input v-model="search" type="search" class="mobile-search" aria-label="查找知识点" placeholder="查找模块或知识点…" />
        <section v-if="!learning.points.length" class="mobile-empty"><div class="empty-icon">▤</div><h2>你的学习空间已经准备好</h2><p>添加第一个知识点，或在“我的”中导入电脑端学习记录。</p><button class="primary" @click="dialog = 'point'">添加知识点</button></section>
        <div class="mobile-directory"><template v-for="module in matching" :key="module.id"><section v-if="visible(module)" class="mobile-module" :style="{ marginLeft: depth(module) * 12 + 'px' }"><button class="mobile-module-heading" :aria-expanded="expanded.includes(module.id) || !!search" @click="toggleModule(module.id)"><span class="folder-chevron">{{ expanded.includes(module.id) || search ? '⌄' : '›' }}</span><span>▱</span><strong>{{ module.name }}</strong><small>{{ module.points.length }}</small></button><div v-if="expanded.includes(module.id) || search" class="mobile-module-body"><template v-if="module.groups.length"><details v-for="group in groupsFor(module)" :key="group.id" :open="!!search"><summary>{{ group.name }}<small>{{ group.topics.length }}</small></summary><button v-for="point in group.topics.filter(point => !search || module.name.includes(search) || point.name.toLowerCase().includes(search.toLowerCase()))" :key="point.id" class="mobile-point" @click="openPoint(point.id)"><span>{{ point.name }}</span><b v-if="learning.passed(point.id)" class="mastery-check" aria-label="已通过">✓</b><span v-else class="point-arrow">›</span></button></details></template><template v-else><button v-for="point in module.points.filter(point => !search || module.name.includes(search) || point.name.toLowerCase().includes(search.toLowerCase()))" :key="point.id" class="mobile-point" @click="openPoint(point.id)"><span>{{ point.name }}</span><b v-if="learning.passed(point.id)" class="mastery-check">✓</b><span v-else class="point-arrow">›</span></button><p v-if="!module.points.length" class="muted">此模块暂无知识点</p></template></div></section></template></div>
        <p v-if="search && !matching.length" class="mobile-empty">没有找到相关知识点。</p>
      </template>
      <template v-else-if="page === 'study' && learning.selectedPoint">
        <button class="mobile-back" @click="learning.lessonId = ''">‹ 返回学习目录</button><div class="mobile-section-heading"><h1>{{ learning.selectedPoint.name }}</h1><button class="mastery-button" :class="{ mastered: learning.mastered(learning.lessonId) }" :disabled="saving" @click="action(() => learning.toggleMastered(learning.lessonId))">{{ learning.mastered(learning.lessonId) ? '✓ 已掌握' : '自查掌握' }}</button></div>
        <section class="mobile-card"><span class="eyebrow">知识卡片</span><h2>学习要点</h2><ul><li v-for="(item, index) in learning.card.knowledge" :key="index"><ResearchStatement :text="item" /></li></ul></section>
        <section class="mobile-card"><h2>验收标准</h2><ul><li v-for="(item, index) in learning.card.acceptance" :key="index">{{ item }}</li></ul><p v-if="!learning.card.acceptance.length" class="muted">暂无验收标准。</p></section>
        <section class="mobile-card"><h2>推荐学习资料</h2><a v-for="source in learning.card.sources" :key="source.url" class="mobile-source" :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }} <span>↗</span></a><p v-if="!learning.card.sources.length" class="muted">暂无推荐资料。</p></section>
        <button class="primary wide" @click="switchPage('practice')">开始练习 · {{ learning.exercises.length }} 道概念题 →</button>
      </template>
      <template v-else-if="page === 'practice'">
        <div class="mobile-section-heading"><h1>概念练习</h1><span>{{ learning.selectedPoint?.name ?? '先选一个知识点' }}</span></div>
        <section v-if="!learning.selectedPoint" class="mobile-empty"><div class="empty-icon">✎</div><h2>把理解变成一次作答</h2><p>从学习目录选择知识点，进入对应的概念练习。</p><button class="primary" @click="switchPage('study')">前往学习目录</button></section>
        <template v-else>
          <details class="mobile-card mobile-generator"><summary>＋ AI 生成练习</summary><label>题目类型<select v-model="kind" :disabled="saving"><option value="single">单选题</option><option value="multiple">多选题</option><option value="boolean">判断题</option><option value="fill">填空题</option></select></label><label>想巩固什么<textarea v-model="direction" rows="2" placeholder="可留空，让 AI 根据知识卡片出题" :disabled="saving" /></label><button class="primary wide" :disabled="saving || learning.busy" @click="generate">{{ saving ? '正在生成并复核…' : '生成一道题' }}</button><p class="muted">在“我的”中配置模型后可生成新题。</p></details>
          <template v-if="selectedExercise?.quiz"><label class="mobile-question-picker">选择题目<select v-model="questionId" :disabled="saving"><option v-for="(exercise, index) in learning.exercises" :key="exercise.id" :value="exercise.id">{{ index + 1 }}. {{ exercise.title }}{{ learning.workspace.completedExercises.includes(exercise.id) ? ' ✓' : '' }}</option></select></label><article class="mobile-card question-card"><span class="eyebrow">{{ QUIZ_LABELS[selectedExercise.quiz.kind] }}</span><h2>{{ selectedExercise.title }}</h2><ResearchStatement :text="selectedExercise.statement" /><fieldset v-if="!['short', 'fill'].includes(selectedExercise.quiz.kind)" :disabled="saving"><legend class="sr-only">选择答案</legend><label v-for="option in selectedExercise.quiz.options" :key="option.id" class="mobile-option" :class="{ chosen: answer.includes(option.id) }"><input v-if="selectedExercise.quiz.kind === 'multiple'" v-model="answer" type="checkbox" :value="option.id" /><input v-else type="radio" name="mobile-answer" :value="option.id" :checked="answer.includes(option.id)" @change="answer = [option.id]" /><ResearchStatement :text="option.text" /></label></fieldset><input v-else-if="selectedExercise.quiz.kind === 'fill'" v-model="fillAnswer" aria-label="填写答案" placeholder="填写你的答案" /><p v-else class="muted">这是一道简答题，请在电脑端提交。手机端可以查看已有提交记录。</p><button v-if="selectedExercise.quiz.kind !== 'short'" class="primary wide" :disabled="saving" @click="submit">{{ saving ? '正在提交…' : '提交答案' }}</button></article>
          <section v-if="latest" class="mobile-card mobile-result"><strong :class="{ 'mastery-check': latest.passed }">{{ latest.score }} / 100 · {{ latest.passed ? '已通过' : '继续练习' }}</strong><ResearchStatement :text="latest.feedback" /><details><summary>提交记录 · {{ attempts.length }}</summary><p v-for="(attempt, index) in [...attempts].reverse()" :key="index"><small>{{ new Date(attempt.createdAt).toLocaleString() }} · {{ attempt.score }} 分</small><br />作答：{{ Array.isArray(attempt.answer) ? attempt.answer.join('、') : attempt.answer }}</p></details></section></template>
          <section v-else class="mobile-empty"><h2>还没有概念题</h2><p>可以生成一道新题，或导入电脑端保存的题目。</p></section>
        </template>
      </template>
      <template v-else-if="page === 'overview'">
        <div class="mobile-section-heading"><h1>学习情况概览</h1></div><section class="mobile-hero"><span class="eyebrow">你的学习进度</span><div class="hero-progress"><strong>{{ percentage }}<small>%</small></strong><span>{{ learning.totals.passed }} / {{ learning.totals.total }} 知识点通过</span></div><div class="mobile-track"><i :style="{ width: percentage + '%' }" /></div><div class="mobile-metrics"><span><b>{{ learning.totals.mastered }}</b>自查掌握</span><span><b>{{ learning.totals.questions }}</b>概念题</span><span><b>{{ moduleRows.length }}</b>大模块</span></div></section><p class="muted">自查掌握或习题达标，满足任一条件就算通过。</p>
        <section class="mobile-card"><h2>总体学习概况</h2><template v-if="learning.selectedPlan?.overview"><h3>当前能力与缺口</h3><p>{{ learning.selectedPlan.overview.overall.current }}</p><h3>学完后的能力</h3><p>{{ learning.selectedPlan.overview.overall.outcome }}</p><h3>建议最终实践</h3><p>{{ learning.selectedPlan.overview.overall.practice }}</p><p v-if="stale" class="muted">学习进度或模块已变化，可以重新分析。</p></template><p v-else-if="!learning.selectedPlan">逐步掌握工具、Python、数学与模型训练，最终完成一个包含数据处理、基线模型、评测和实验记录的小项目。</p><p v-else class="muted">根据现有模块与完成情况，生成能力分析和实践建议。</p><button v-if="learning.selectedPlan" class="primary wide" :disabled="saving || !learning.points.length" @click="action(() => learning.analyze())">{{ saving ? '正在分析…' : 'AI 分析学习概况' }}</button></section>
        <h2>模块学习概况</h2><section v-for="module in moduleRows" :key="module.id" class="mobile-card"><div class="mobile-section-heading"><h2>{{ module.name }}</h2><span>{{ module.passed }} / {{ module.count }}</span></div><template v-if="module.overview || module.goal"><h3>学完后的能力</h3><p>{{ module.overview?.outcome ?? module.goal?.outcome }}</p><h3>建议实践</h3><p>{{ module.overview?.practice ?? module.goal?.practice }}</p></template><p v-else class="muted">添加知识点后，可使用 AI 分析此模块。</p></section>
      </template>
      <template v-else>
        <div class="mobile-section-heading"><h1>我的学习空间</h1></div><section class="mobile-card"><h2>学习记录</h2><p class="muted">电脑和手机通过 JSON 文件迁移进度。导入会替换当前学习数据，请先导出本机记录。</p><LearningRecordTransfer :disabled="saving || learning.busy" :before-export="learning.persistForExport" /></section><section class="mobile-card"><h2>导师模型</h2><p class="muted">已有题目和知识卡片可以离线阅读。生成新题、分析自建计划需要联网。</p><label>API 地址<input v-model="learning.config.endpoint" type="url" placeholder="https://api.example.com/v1" /></label><label>模型名称<input v-model="learning.config.model" placeholder="填写服务提供方的模型名称" /></label><label>接口协议<select v-model="learning.config.protocol"><option value="responses">Responses</option><option value="chat_completions">Chat Completions</option></select></label><label>API Key<input v-model="learning.config.apiKey" type="password" autocomplete="off" placeholder="输入密钥" /></label><label class="remember-key"><input v-model="learning.rememberKey" type="checkbox" />在此设备保存密钥</label><button class="primary wide" :disabled="saving" @click="action(() => learning.saveModel(), '模型设置已保存')">保存模型设置</button></section><p class="mobile-footnote">AI Helper · 随身学习预览<br />学习记录保存在当前设备，不会自动同步。</p>
      </template>
    </main>
    <nav class="mobile-bottom-nav" aria-label="主导航"><button v-for="item in navigation" :key="item.id" :class="{ active: page === item.id }" :aria-current="page === item.id ? 'page' : undefined" @click="switchPage(item.id)"><span aria-hidden="true">{{ item.icon }}</span>{{ item.label }}</button></nav>
    <div v-if="dialog" class="mobile-dialog-backdrop" @click.self="dialog = null"><section class="mobile-dialog" role="dialog" aria-modal="true" :aria-label="dialog === 'plan' ? '新建学习计划' : '添加知识点'"><header><h2>{{ dialog === 'plan' ? '新建学习计划' : '添加知识点' }}</h2><button aria-label="关闭" :disabled="saving" @click="dialog = null">×</button></header><template v-if="dialog === 'plan'"><p class="muted">先创建一个学习空间，再逐个添加具体知识点。</p><label>计划名称<input v-model="planName" maxlength="100" placeholder="例如：卷积神经网络" /></label></template><template v-else><p class="muted">使用知识卡片 JSON 添加一个具体知识点。完整学习记录请在“我的”中导入。</p><label>模块名称<input v-model="moduleName" placeholder="例如：卷积基础" /></label><label>知识点 JSON<textarea v-model="pointJson" rows="9" spellcheck="false" placeholder='{"name":"二维卷积","tier":"function","knowledge":["局部感受野"],"acceptance":["计算输出尺寸"],"sources":[]}' /></label></template><p v-if="error" class="mobile-alert" role="alert">{{ error }}</p><button class="primary wide" :disabled="saving" @click="create">{{ saving ? '正在保存…' : dialog === 'plan' ? '创建学习计划' : '检查并添加' }}</button></section></div>
  </div>
</template>
