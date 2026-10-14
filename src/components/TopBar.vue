<script setup lang="ts">
import { ref } from 'vue'
import { ZOOM_REGIONS } from '../appZoom'
import PythonEnvironmentPicker from './PythonEnvironmentPicker.vue'
import LearningRecordTransfer from './LearningRecordTransfer.vue'
import { invoke } from '@tauri-apps/api/core'
import { useAiStore } from '../stores/aiStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useProblemStore } from '../stores/problemStore'
import { useNoteStore } from '../stores/noteStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { getCurrentWindow } from '@tauri-apps/api/window'
import {
  currentDataCenterInfo,
  flushDataCenterWrites,
  createDataCenterBackup,
  exportDataCenter,
  importDataCenter,
  listDataCenterBackups,
  migrateDataCenter,
  pickDataCenterDirectory,
  refreshDataCenterInfo,
  restoreDataCenterBackup,
  type DataCenterBackup,
  type DataCenterInfo,
} from '../dataCenter'

const ai = useAiStore()
const settings = useSettingsStore()
const problems = useProblemStore()
const notes = useNoteStore()
const workbench = useWorkbenchStore()
const appWindow = getCurrentWindow()
const settingsOpen = ref(false)
const settingsPage = ref<'main' | 'translation' | 'solution'>('main')
const savedNotice = ref('')
const mentorFunctions = [{ id: 'question', name: '题目讲解' }, { id: 'code', name: '代码生成' }, { id: 'concept', name: '概念解析' }] as const
type MentorFunction = typeof mentorFunctions[number]['id']
const mentorPromptOpen = ref<Record<MentorFunction, boolean>>({ question: false, code: false, concept: false })
const mentorDefaults = ref<Record<MentorFunction, string> | null>(null)
const mentorDefaultsError = ref('')
async function toggleMentorPrompt(id: MentorFunction) {
  mentorPromptOpen.value[id] = !mentorPromptOpen.value[id]
  if (!mentorPromptOpen.value[id] || mentorDefaults.value) return
  mentorDefaultsError.value = ''
  try { mentorDefaults.value = await invoke<Record<MentorFunction, string>>('mentor_function_prompts') }
  catch (error) { mentorDefaultsError.value = `默认提示词读取失败：${String(error)}` }
}
type AiModelKind = 'translation' | 'solution'
const availableModels = ref<Record<AiModelKind, string[]>>({ translation: [], solution: [] })
const modelListLoading = ref<Record<AiModelKind, boolean>>({ translation: false, solution: false })
const modelListError = ref<Record<AiModelKind, string>>({ translation: '', solution: '' })
const dataCenterInfo = ref<DataCenterInfo | null>(currentDataCenterInfo())
const dataCenterPath = ref(dataCenterInfo.value?.path ?? '')
const dataCenterBusy = ref(false)
const dataCenterMessage = ref('')
const dataCenterError = ref('')
const dataCenterBackups = ref<DataCenterBackup[]>([])
async function minimizeWindow() { await appWindow.minimize() }
async function toggleWindowSize() { await appWindow.toggleMaximize() }
async function closeWindow() { await appWindow.close() }

async function saveSettings() {
  await Promise.all([settings.save(), ai.saveConfig()])
  savedNotice.value = '设置已保存'
  window.setTimeout(() => { savedNotice.value = '' }, 1800)
}
function modelConnection(kind: AiModelKind) {
  return kind === 'translation'
    ? { endpoint: ai.translationEndpoint, apiKey: ai.translationApiKey, model: ai.translationModel }
    : { endpoint: ai.endpoint, apiKey: ai.apiKey, model: ai.model }
}
async function loadAiModels(kind: AiModelKind) {
  const connection = modelConnection(kind)
  modelListError.value[kind] = ''
  if (!connection.endpoint.trim() || !connection.apiKey.trim()) {
    availableModels.value[kind] = []
    modelListError.value[kind] = '填写 API 地址和 API Key 后才能读取模型。'
    return
  }
  modelListLoading.value[kind] = true
  try {
    availableModels.value[kind] = await invoke<string[]>('list_ai_models', {
      endpoint: connection.endpoint,
      apiKey: connection.apiKey,
    })
  } catch (cause) {
    availableModels.value[kind] = []
    modelListError.value[kind] = String(cause)
  } finally {
    modelListLoading.value[kind] = false
  }
}
function ensureAiModels(kind: AiModelKind) {
  if (!availableModels.value[kind].length && !modelListLoading.value[kind]) void loadAiModels(kind)
}
function modelIsUnavailable(kind: AiModelKind) {
  const selected = modelConnection(kind).model.trim()
  return Boolean(selected && availableModels.value[kind].length && !availableModels.value[kind].includes(selected))
}
async function openSettings() {
  settingsPage.value = 'main'
  settingsOpen.value = true
  try {
    dataCenterInfo.value = await refreshDataCenterInfo()
    dataCenterPath.value = dataCenterInfo.value.path
    dataCenterBackups.value = await listDataCenterBackups()
  } catch (cause) { dataCenterError.value = String(cause) }
}
async function prepareDataCenterOperation() {
  await problems.persistDraft()
  await notes.saveActive()
  await Promise.all([settings.save(), ai.saveConfig()])
  await flushDataCenterWrites()
}
async function createBackup() {
  dataCenterBusy.value = true; dataCenterError.value = ''; dataCenterMessage.value = ''
  try {
    await prepareDataCenterOperation()
    const backup = await createDataCenterBackup()
    dataCenterBackups.value = await listDataCenterBackups()
    dataCenterMessage.value = `备份完成：${new Date(backup.createdAt * 1000).toLocaleString()}`
  } catch (cause) { dataCenterError.value = String(cause) }
  finally { dataCenterBusy.value = false }
}
async function restoreBackup(backup: DataCenterBackup) {
  if (!window.confirm(`恢复 ${new Date(backup.createdAt * 1000).toLocaleString()} 的备份？\n当前数据会先自动生成保护备份。`)) return
  dataCenterBusy.value = true; dataCenterError.value = ''; dataCenterMessage.value = ''
  try {
    await prepareDataCenterOperation()
    await restoreDataCenterBackup(backup.id)
    dataCenterMessage.value = '恢复完成，程序即将重新载入'
    window.setTimeout(() => window.location.reload(), 1200)
  } catch (cause) { dataCenterError.value = String(cause) }
  finally { dataCenterBusy.value = false }
}
async function exportAllData() {
  dataCenterBusy.value = true; dataCenterError.value = ''; dataCenterMessage.value = ''
  try {
    await prepareDataCenterOperation()
    const result = await exportDataCenter()
    if (result) dataCenterMessage.value = `已导出 ${result.fileCount} 个文件到 ${result.path}`
  } catch (cause) { dataCenterError.value = String(cause) }
  finally { dataCenterBusy.value = false }
}
async function importAllData() {
  if (!window.confirm('从外部数据中心导出目录导入？\n当前数据会先自动生成保护备份，导入完成后应用将重新载入。')) return
  dataCenterBusy.value = true; dataCenterError.value = ''; dataCenterMessage.value = ''
  try {
    await prepareDataCenterOperation()
    const result = await importDataCenter()
    if (result) {
      dataCenterMessage.value = `已导入 ${result.fileCount} 个文件，程序即将重新载入`
      window.setTimeout(() => window.location.reload(), 1200)
    }
  } catch (cause) { dataCenterError.value = String(cause) }
  finally { dataCenterBusy.value = false }
}
function formatBytes(value = 0) {
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}
async function browseDataCenter() {
  const selected = await pickDataCenterDirectory()
  if (selected) dataCenterPath.value = selected
}
function restoreDefaultDataCenter() {
  if (dataCenterInfo.value) dataCenterPath.value = dataCenterInfo.value.defaultPath
}
async function moveDataCenter() {
  const target = dataCenterPath.value.trim()
  dataCenterError.value = ''
  dataCenterMessage.value = ''
  if (!target) { dataCenterError.value = '请选择数据中心目录'; return }
  if (dataCenterInfo.value && target.toLowerCase() === dataCenterInfo.value.path.toLowerCase()) {
    dataCenterMessage.value = '当前已经使用这个目录'
    return
  }
  if (!window.confirm(`将全部业务数据迁移到：\n${target}\n\n迁移会在完整校验后切换目录，并清理旧目录中的业务文件。是否继续？`)) return
  dataCenterBusy.value = true
  try {
    await prepareDataCenterOperation()
    const result = await migrateDataCenter(target)
    dataCenterInfo.value = result.info
    dataCenterPath.value = result.info.path
    dataCenterMessage.value = result.cleanupWarning
      ? `迁移完成，但旧目录清理未完全成功：${result.cleanupWarning}`
      : `已迁移 ${result.migratedFiles} 个文件（${formatBytes(result.migratedBytes)}），程序即将重新载入`
    window.setTimeout(() => window.location.reload(), 1500)
  } catch (cause) {
    dataCenterError.value = String(cause)
  } finally {
    dataCenterBusy.value = false
  }
}
</script>

<template>
  <header class="topbar" data-tauri-drag-region @dblclick.self="toggleWindowSize">
    <div class="topbar__brand" data-tauri-drag-region>AI Helper</div>
    <div class="topbar__menu">
      <button @click="openSettings">设置</button>
      <button title="打开终端 (Ctrl+`)" @click="workbench.openTerminal()">终端</button>
      <PythonEnvironmentPicker />
    </div>
    <div class="topbar__hint">{{ savedNotice }}</div>
    <div class="window-controls">
      <button title="最小化" aria-label="最小化" @click="minimizeWindow">—</button>
      <button title="最大化或还原" aria-label="最大化或还原" @click="toggleWindowSize">□</button>
      <button class="close" title="关闭" aria-label="关闭" @click="closeWindow">×</button>
    </div>
  </header>

  <div v-if="settingsOpen" class="settings-modal" @click.self="settingsOpen = false">
    <section class="settings-card">
      <header><button v-if="settingsPage !== 'main'" class="settings-back" @click="settingsPage = 'main'">‹</button><div><h2>{{ settingsPage === 'main' ? '设置' : settingsPage === 'translation' ? '论文翻译模型' : '导师模型' }}</h2><p>{{ settingsPage === 'main' ? '外观、AI 与数据管理' : settingsPage === 'translation' ? '用于后续论文拆解学习模块的论文翻译，模块尚未开放' : '用于科研学习、代码解释与实现提示' }}</p></div><button class="settings-close" @click="settingsOpen = false">×</button></header>
      <div v-if="settingsPage === 'main'" class="settings-grid">
        <section>
          <h3>代码格式化</h3>
          <label class="checkbox-label"><input v-model="settings.formatOnSave" type="checkbox" />每次按 Ctrl+S 保存时自动格式化</label>
          <h3 class="account-title">外观</h3>
          <label>色彩模式<select v-model="settings.theme"><option value="system">跟随系统</option><option value="dark">深色</option><option value="light">浅色</option></select></label>
          <details class="region-font-settings"><summary>各区域文字大小</summary><p>点击区域后，用 Ctrl+Shift+加号／减号或 Ctrl+滚轮调整；Ctrl+Shift+0 恢复该类区域的默认大小。</p><label v-for="(label, region) in ZOOM_REGIONS" :key="region"><span>{{ label }}</span><input v-model.number="settings.regionZoom[region]" type="range" min="0.5" max="2" step="0.1" :aria-label="`${label}文字大小`" /><output>{{ Math.round(settings.regionZoom[region] * 100) }}%</output><button type="button" @click="settings.regionZoom[region] = 1">重置</button></label></details>
        </section>
        <section>
          <h3>AI 模型</h3>
          <div class="ai-entry-list">
            <button @click="settingsPage = 'translation'"><span>译</span><div><strong>论文翻译模型</strong><small>论文翻译 · {{ ai.translationConfigured ? ai.translationModel : '未配置' }}</small></div><b>进入 ›</b></button>
            <button @click="settingsPage = 'solution'"><span>解</span><div><strong>导师模型</strong><small>科研学习与代码指导 · {{ ai.isConfigured ? ai.model : '未配置' }}</small></div><b>进入 ›</b></button>
          </div>
        </section>
      </div>
      <section v-else class="ai-model-settings">
        <template v-if="settingsPage === 'translation'">
          <label>API 地址<input v-model="ai.translationEndpoint" placeholder="https://api.openai.com/v1" @change="loadAiModels('translation')" /></label>
          <label>协议<select v-model="ai.translationProtocol"><option value="responses">Responses API</option><option value="chat_completions">Chat Completions</option></select></label>
          <label>模型<div class="model-picker"><input v-model="ai.translationModel" list="translation-model-options" placeholder="输入或搜索模型 ID" @focus="ensureAiModels('translation')" /><button type="button" :disabled="modelListLoading.translation || !ai.translationEndpoint.trim() || !ai.translationApiKey.trim()" @click="loadAiModels('translation')">{{ modelListLoading.translation ? '读取中…' : '刷新列表' }}</button></div><datalist id="translation-model-options"><option v-for="model in availableModels.translation" :key="model" :value="model" /></datalist></label>
          <label>API Key<input v-model="ai.translationApiKey" type="password" autocomplete="off" placeholder="输入 API Key" @change="loadAiModels('translation')" /></label>
          <p v-if="modelListError.translation" class="model-list-status error">{{ modelListError.translation }}</p>
          <p v-else-if="modelIsUnavailable('translation')" class="model-list-status warning">当前模型不在接口返回的列表中，可能是模型 ID 错误或此 Key 没有权限。</p>
          <p v-else-if="availableModels.translation.length" class="model-list-status success">已读取 {{ availableModels.translation.length }} 个可用模型；可输入关键字搜索。</p>
          <label class="checkbox-label"><input v-model="ai.translationRememberApiKey" type="checkbox" />将论文翻译模型的 API Key 保存在这台电脑</label>
          <p class="privacy">翻译只使用这一套接口，不会调用导师模型。旧版本的 AI 配置已自动复制到这里作为初始值。</p>
        </template>
        <template v-else>
          <label>API 地址<input v-model="ai.endpoint" placeholder="https://api.openai.com/v1" @change="loadAiModels('solution')" /></label>
          <label>协议<select v-model="ai.protocol"><option value="responses">Responses API</option><option value="chat_completions">Chat Completions</option></select></label>
          <label>模型<div class="model-picker"><input v-model="ai.model" list="solution-model-options" placeholder="输入或搜索模型 ID" @focus="ensureAiModels('solution')" /><button type="button" :disabled="modelListLoading.solution || !ai.endpoint.trim() || !ai.apiKey.trim()" @click="loadAiModels('solution')">{{ modelListLoading.solution ? '读取中…' : '刷新列表' }}</button></div><datalist id="solution-model-options"><option v-for="model in availableModels.solution" :key="model" :value="model" /></datalist></label>
          <label>API Key<input v-model="ai.apiKey" type="password" autocomplete="off" placeholder="输入 API Key" @change="loadAiModels('solution')" /></label>
          <p v-if="modelListError.solution" class="model-list-status error">{{ modelListError.solution }}</p>
          <p v-else-if="modelIsUnavailable('solution')" class="model-list-status warning">当前模型不在接口返回的列表中，可能是模型 ID 错误或此 Key 没有权限。</p>
          <p v-else-if="availableModels.solution.length" class="model-list-status success">已读取 {{ availableModels.solution.length }} 个可用模型；可输入关键字搜索。</p>
          <label class="checkbox-label"><input v-model="ai.rememberApiKey" type="checkbox" />将导师模型的 API Key 保存在这台电脑</label>
          <div class="mentor-guidance-settings">
          <h3>导师功能提示词</h3>
          <p class="mentor-settings-note">三种功能同时可用，导师按具体问题自动选用或组合。点击下方按钮查看并补充对应提示词。</p>
          <div class="mentor-guidance-toolbar">
          <button v-for="item in mentorFunctions" :key="item.id" class="mentor-prompt-toggle" type="button" :aria-expanded="mentorPromptOpen[item.id]" :aria-controls="`mentor-prompt-${item.id}`" @click="toggleMentorPrompt(item.id)">{{ item.name }}<span class="mentor-prompt-chevron" aria-hidden="true"></span></button>
          </div>
          <div class="mentor-prompt-settings">
            <template v-for="item in mentorFunctions" :key="item.id">
              <div v-if="mentorPromptOpen[item.id]" :id="`mentor-prompt-${item.id}`">
                <div class="mentor-prompt-heading"><strong>{{ item.name }}</strong><button type="button" :disabled="!ai.mentorFunctionSupplements[item.id]" @click="ai.mentorFunctionSupplements[item.id] = ''">恢复默认</button></div>
                <p class="mentor-settings-note">后端默认提示词</p>
                <p v-if="mentorDefaults" class="mentor-default-prompt">{{ mentorDefaults[item.id] }}</p>
                <p v-else class="mentor-settings-note">{{ mentorDefaultsError || '正在读取默认提示词…' }}</p>
                <label :for="`mentor-prompt-input-${item.id}`" class="mentor-supplement-label">自定义补充提示词</label>
                <textarea :id="`mentor-prompt-input-${item.id}`" v-model="ai.mentorFunctionSupplements[item.id]" rows="5" placeholder="输入本功能的补充要求，例如讲解风格、代码规范或示例偏好。" />
                <p class="mentor-settings-note">留空使用默认提示词，点击“保存设置”保存。此处展开状态不会改变导师使用的功能。</p>
              </div>
            </template>
          </div>
          <p class="mentor-settings-note mentor-settings-scope">用于导师对话、代码解释与学习建议。论文翻译使用独立配置。</p>
          </div>
        </template>
      </section>
      <section v-if="settingsPage === 'main'" class="data-center-settings">
        <div class="data-center-settings__heading"><div><h3>数据中心</h3><p>项目、科研笔记、学习记录和应用设置保存在 AI Helper 独立数据中心。</p></div><span v-if="dataCenterInfo">{{ dataCenterInfo.fileCount }} 个文件 · {{ formatBytes(dataCenterInfo.totalBytes) }}</span></div>
        <label>最终存储地址<div class="path-picker"><input v-model="dataCenterPath" spellcheck="false" /><button type="button" :disabled="dataCenterBusy" @click="browseDataCenter">选择目录</button></div></label>
        <div class="data-center-settings__actions"><button v-if="dataCenterInfo?.isCustom" class="secondary" :disabled="dataCenterBusy" @click="restoreDefaultDataCenter">恢复默认地址</button><button class="migrate" :disabled="dataCenterBusy || !dataCenterPath.trim()" @click="moveDataCenter">{{ dataCenterBusy ? '正在复制并校验…' : '迁移全部数据并切换' }}</button></div>
        <div class="data-center-tools"><button :disabled="dataCenterBusy" @click="createBackup">立即备份</button><button :disabled="dataCenterBusy" @click="exportAllData">导出全部</button><button :disabled="dataCenterBusy" @click="importAllData">导入数据</button></div>
        <LearningRecordTransfer :disabled="dataCenterBusy || ai.isSending" />
        <div v-if="dataCenterBackups.length" class="backup-list"><span>最近备份（自动保留 10 份）</span><button v-for="backup in dataCenterBackups.slice(0, 5)" :key="backup.id" :disabled="dataCenterBusy" @click="restoreBackup(backup)"><b>{{ new Date(backup.createdAt * 1000).toLocaleString() }}</b><small>{{ backup.reason }} · {{ backup.fileCount }} 个文件 · {{ formatBytes(backup.totalBytes) }}</small></button></div>
        <p class="privacy">默认地址是 %APPDATA%\\com.aihelper.desktop。迁移成功前不会切换；WebView2 网页缓存仍由系统管理，不属于业务数据中心。</p>
        <p v-if="dataCenterMessage" class="data-center-settings__success">{{ dataCenterMessage }}</p><p v-if="dataCenterError" class="data-center-settings__error">{{ dataCenterError }}</p>
      </section>

      <footer><span>{{ savedNotice }}</span><button v-if="settingsPage !== 'main'" class="secondary" @click="settingsPage = 'main'">返回设置</button><button class="primary" @click="saveSettings">保存设置</button></footer>
    </section>
  </div>
</template>

<style scoped lang="scss">
.topbar { height: 39px; flex: 0 0 39px; display: flex; align-items: center; padding: 0 11px; border-bottom: 1px solid var(--color-border-soft); background: var(--color-bg-deep); color: var(--color-tone-ccc); user-select: none; &__brand { margin-right: 17px; color: var(--color-tone-75bfff); font-size: 14px; font-weight: 700; } &__menu { position: relative; display: flex; height: 100%; align-items: center; > button { height: 29px; padding: 0 11px; border: 0; border-radius: 4px; background: transparent; color: var(--color-text-secondary); font-size: 14px; cursor: pointer; } > button:hover, > button.active { background: var(--color-tone-353535); color: var(--color-text-on-accent); } } &__hint { margin-left: auto; color: var(--color-tone-68c58e); font-size: 12px; } }
.window-controls { height: 39px; display: flex; align-self: stretch; margin: 0 -11px 0 12px; button { width: 46px; height: 100%; display: grid; place-items: center; border: 0; border-radius: 0; background: transparent; color: var(--color-text-secondary); font-size: 17px; line-height: 1; cursor: pointer; &:hover { background: var(--color-bg-hover); color: var(--color-text-on-accent); } &.close:hover { background: var(--color-danger-strong); color: white; } } }
.settings-modal { position: fixed; inset: 0; z-index: 1800; display: flex; align-items: center; justify-content: center; padding: 24px; background: var(--color-overlay); }
.settings-card { width: min(1080px, 96vw); max-height: 92vh; overflow: auto; border: 1px solid var(--color-border-input); border-radius: 10px; background: var(--color-bg-panel); color: var(--color-text-strong); box-shadow: 0 20px 70px var(--color-overlay-strong); > header { display: flex; align-items: center; gap: 10px; padding: 17px 20px; border-bottom: 1px solid var(--color-tone-3b3b3b); > div { min-width: 0; flex: 1; } h2 { margin: 0; font-size: 19px; } p { margin: 4px 0 0; color: var(--color-text-muted); font-size: 11px; } button { border: 0; background: transparent; color: var(--color-text-soft); font-size: 24px; cursor: pointer; } .settings-back { width: 30px; padding: 0; color: var(--color-accent-text); font-size: 29px; }.settings-close { margin-left: auto; } } > footer { display: flex; justify-content: flex-end; align-items: center; gap: 15px; padding: 13px 20px; border-top: 1px solid var(--color-tone-3b3b3b); span { color: var(--color-tone-68c58e); font-size: 11px; } } }
.settings-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 24px; padding: 20px; section { min-width: 0; } h3 { margin: 0 0 12px; font-size: 13px; } label { display: block; margin-bottom: 10px; color: var(--color-tone-999); font-size: 10px; } input, select, textarea { box-sizing: border-box; width: 100%; margin-top: 4px; padding: 8px; border: 1px solid var(--color-border-control); border-radius: 4px; outline: none; background: var(--color-bg-deep); color: var(--color-text-strong); } textarea { height: 330px; resize: vertical; font: 11px/1.5 Consolas, monospace; } input:focus, select:focus, textarea:focus { border-color: var(--color-accent); } }
.mentor-guidance-settings { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--color-border-soft); h3 { margin: 0 0 14px; } }
.mentor-guidance-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.mentor-default-prompt { margin: 8px 0 18px; padding: 12px; border-radius: 5px; background: var(--color-bg-deep); color: var(--color-text-secondary); font-size: 12px; line-height: 1.8; }
.mentor-supplement-label { margin: 0 !important; }
.mentor-prompt-toggle, .mentor-prompt-heading button { padding: 7px 10px; border: 1px solid var(--color-border-control); border-radius: 5px; background: var(--color-bg-app); color: var(--color-accent-text); cursor: pointer; &:disabled { opacity: .45; cursor: default; } }
.mentor-prompt-toggle { display: inline-flex; align-items: center; gap: 10px; .mentor-prompt-chevron { width: 10px; height: 10px; flex: 0 0 10px; position: relative; &::before { content: ''; position: absolute; inset: 2px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: translateY(-1.5px) rotate(45deg); } } &[aria-expanded='true'] .mentor-prompt-chevron::before { transform: translateY(1.5px) rotate(225deg); } }
.mentor-prompt-settings { > div { margin-top: 20px; padding: 16px; border: 1px solid var(--color-border-soft); border-radius: 7px; } textarea { display: block; box-sizing: border-box; width: 100%; min-height: 160px; margin: 12px 0 0; padding: 12px; border: 1px solid var(--color-border-control); border-radius: 5px; background: var(--color-bg-deep); color: var(--color-text-strong); resize: vertical; font: inherit; line-height: 1.6; &:focus { outline: none; border-color: var(--color-accent); } } }
.mentor-prompt-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; label { margin: 0; } }
.mentor-settings-note { margin: 12px 0 0; color: var(--color-text-muted); font-size: 11px; line-height: 1.7; }
.mentor-settings-scope { margin-top: 18px; }
.ai-entry-list { display: grid; gap: 8px; margin-bottom: 20px; > button { display: grid; grid-template-columns: 34px 1fr auto; align-items: center; gap: 10px; padding: 12px; border: 1px solid var(--color-tone-465968); border-radius: 7px; background: var(--color-tone-1d2931); color: var(--color-text-strong); text-align: left; cursor: pointer; &:hover { border-color: var(--color-accent); background: var(--color-accent-surface); } > span { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 7px; background: var(--color-selection); color: var(--color-tone-d8efff); font-size: 13px; font-weight: 700; } > div { display: flex; min-width: 0; flex-direction: column; gap: 4px; } strong { font-size: 12px; } small { overflow: hidden; color: var(--color-tone-8295a3); font-size: 9px; text-overflow: ellipsis; white-space: nowrap; } b { color: var(--color-accent-text); font-size: 10px; } } }
.ai-model-settings { max-width: 720px; min-height: 390px; margin: 0 auto; padding: 28px 24px; label { display: block; margin-bottom: 13px; color: var(--color-tone-999); font-size: 10px; } input, select { box-sizing: border-box; width: 100%; margin-top: 5px; padding: 9px; border: 1px solid var(--color-border-control); border-radius: 4px; outline: none; background: var(--color-bg-deep); color: var(--color-text-strong); &:focus { border-color: var(--color-accent); } } h3 { margin: 22px 0 10px; font-size: 13px; } }
.model-picker { display: flex; gap: 7px; margin-top: 5px; input { min-width: 0; margin-top: 0 !important; } button { flex: 0 0 auto; padding: 0 12px; border: 1px solid var(--color-tone-4b6274); border-radius: 4px; background: var(--color-accent-surface); color: var(--color-accent-text); cursor: pointer; &:disabled { cursor: default; opacity: .45; } } }
.model-list-status { margin: -3px 0 13px; padding: 8px 10px; border-radius: 4px; font-size: 10px; line-height: 1.45; &.success { background: var(--color-tone-173126); color: var(--color-tone-73d49f); } &.warning { background: var(--color-tone-3b321d); color: var(--color-tone-e8c56b); } &.error { background: var(--color-tone-3f2020); color: var(--color-danger); } }
.privacy { padding: 8px; background: var(--color-bg-app); color: var(--color-text-muted); font-size: 10px; line-height: 1.5; }.primary, .secondary { padding: 7px 13px; border: 0; border-radius: 4px; color: var(--color-text-on-accent); cursor: pointer; }.primary { background: var(--color-accent-strong); }.secondary { background: var(--color-border-control); font-size: 10px; }
.checkbox-label { display: flex !important; align-items: center; gap: 7px; color: var(--color-tone-ccc) !important; input { width: auto; margin: 0; } }.account-title { margin-top: 20px !important; }.account-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 9px; border-bottom: 1px solid var(--color-tone-3b3b3b); background: var(--color-bg-app); font-size: 11px; > div { display: flex; min-width: 0; flex-direction: column; gap: 3px; } strong { overflow: hidden; color: var(--color-success); text-overflow: ellipsis; white-space: nowrap; } strong.offline { color: var(--color-text-muted); font-weight: 400; } button { flex: 0 0 auto; padding: 5px 8px; border: 1px solid var(--color-tone-4b6274); border-radius: 4px; background: var(--color-accent-surface); color: var(--color-accent-text); font-size: 9px; cursor: pointer; &:disabled { opacity: .4; } } }
.path-picker { display: flex; gap: 6px; margin-top: 4px; input { min-width: 0; margin-top: 0 !important; } button { flex: 0 0 auto; padding: 0 10px; border: 1px solid var(--color-tone-4b6274); border-radius: 4px; background: var(--color-accent-surface); color: var(--color-accent-text); cursor: pointer; &:disabled { opacity: .45; } } }
.data-center-settings { margin: 0 20px 20px; padding: 15px; border: 1px solid var(--color-tone-3f5260); border-radius: 7px; background: var(--color-tone-1d252b); label { display: block; color: var(--color-text-soft); font-size: 10px; } input { box-sizing: border-box; width: 100%; padding: 8px; border: 1px solid var(--color-border-control); border-radius: 4px; outline: none; background: var(--color-bg-deep); color: var(--color-text-strong); } &__heading { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 12px; h3 { margin: 0 0 4px; font-size: 14px; } p { margin: 0; color: var(--color-tone-8d9aa3); font-size: 10px; } span { flex: 0 0 auto; color: var(--color-tone-7fc8f3); font-size: 10px; } } &__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }.migrate { padding: 7px 12px; border: 0; border-radius: 4px; background: var(--color-accent-strong); color: var(--color-text-on-accent); cursor: pointer; &:disabled { opacity: .45; cursor: default; } } &__success { margin: 8px 0 0; color: var(--color-tone-65c68b); font-size: 10px; } &__error { margin: 8px 0 0; color: var(--color-danger); font-size: 10px; } }
.data-center-tools { display: flex; gap: 7px; margin-top: 10px; button { padding: 6px 10px; border: 1px solid var(--color-tone-4b6274); border-radius: 4px; background: var(--color-accent-surface); color: var(--color-accent-text); cursor: pointer; &:disabled { opacity: .45; } } }
.backup-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 6px; margin-top: 10px; > span { grid-column: 1 / -1; color: var(--color-tone-8d9aa3); font-size: 10px; } button { display: flex; min-width: 0; flex-direction: column; gap: 2px; padding: 7px 9px; border: 1px solid var(--color-tone-3d4b54); border-radius: 4px; background: var(--color-tone-182027); color: var(--color-tone-ccc); text-align: left; cursor: pointer; b { overflow: hidden; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; } small { color: var(--color-tone-7f929e); font-size: 9px; } } }
.diagnostic-settings { display: grid; grid-template-columns: 1fr auto; gap: 10px 20px; margin: 0 20px 20px; padding: 15px; border: 1px solid var(--color-border-control); border-radius: 7px; background: var(--color-bg-panel-alt); h3 { margin: 0 0 4px; font-size: 14px; } p { margin: 0; color: var(--color-tone-8d8d8d); font-size: 10px; } &__actions { display: flex; gap: 6px; button { padding: 6px 9px; border: 1px solid var(--color-tone-4b6274); border-radius: 4px; background: var(--color-accent-surface); color: var(--color-accent-text); cursor: pointer; &:disabled { opacity: .4; } } } }
.diagnostic-list { grid-column: 1 / -1; display: grid; gap: 4px; div { display: grid; grid-template-columns: 140px 160px 1fr; gap: 8px; padding: 6px 8px; border-left: 3px solid var(--color-success); background: var(--color-bg-deep); color: var(--color-text-soft); font-size: 9px; &.error { border-left-color: var(--color-danger); } b { color: var(--color-tone-ccc); } em { overflow: hidden; color: var(--color-tone-8d9aa3); font-style: normal; text-overflow: ellipsis; white-space: nowrap; } } }
@media (max-width: 720px) { .settings-grid { grid-template-columns: 1fr; } }
.region-font-settings { margin-top:20px; } .region-font-settings summary { cursor:pointer; color:var(--color-text-secondary); font-size:14px; } .region-font-settings p { font-size:12px; color:var(--color-text-muted); line-height:1.8; } .region-font-settings label { display:flex; align-items:center; gap:10px; margin:12px 0; } .region-font-settings label span { flex:0 0 90px; } .region-font-settings input[type="range"] { flex:1; min-width:40px; width:auto; padding:0; } .region-font-settings output { flex:0 0 40px; font-size:12px; text-align:right; } .region-font-settings button { padding:4px 8px; font-size:12px; }
</style>
