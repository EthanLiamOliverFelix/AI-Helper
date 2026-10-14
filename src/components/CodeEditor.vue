<script setup lang="ts">
import { computed, shallowRef, watch, onBeforeUnmount } from 'vue'
import { useProblemStore } from '../stores/problemStore'
import { useSettingsStore } from '../stores/settingsStore'
import type { Language } from '../types'
import { monaco } from '../monaco'
import { configureMonaco } from '../monaco'
import { VueMonacoEditor } from '@guolao/vue-monaco-editor'
import { formatCode } from '../utils/codeFormatter'
import { PYTHON_EDITOR_OPTIONS } from '../utils/pythonEditor'
import CodeVersionManager from './CodeVersionManager.vue'
import EditorRunControl from './EditorRunControl.vue'
import EditorAnswerCheck from './EditorAnswerCheck.vue'
import { useWorkbenchStore } from '../stores/workbenchStore'

const store = useProblemStore()
const settings = useSettingsStore()
const workbench = useWorkbenchStore()
configureMonaco()

const LANGUAGE_MAP: Record<Language, string> = {
  cpp: 'cpp',
  python: 'python',
  java: 'java',
}

const editorRef = shallowRef<any>(null)
let formatterDisposables: any[] = []

function registerFormatters() {
  if (formatterDisposables.length) return
  for (const language of ['cpp', 'python', 'java'] as Language[]) {
    formatterDisposables.push(monaco.languages.registerDocumentFormattingEditProvider(language, {
      async provideDocumentFormattingEdits(model: any) {
        store.isFormatting = true
        store.formatError = ''
        try {
          const formatted = await formatCode(model.getValue(), language)
          if (formatted === model.getValue()) return []
          return [{ range: model.getFullModelRange(), text: formatted }]
        } catch (error) {
          store.formatError = `格式化失败：${String(error)}`
          return []
        } finally {
          store.isFormatting = false
        }
      },
    }))
  }
}

async function formatDocument(editor = editorRef.value) {
  if (!editor || store.isFormatting) return
  await editor.getAction('editor.action.formatDocument')?.run()
  store.updateCode(editor.getValue())
}

function handleMount(editor: any) {
  registerFormatters()
  editorRef.value = editor
  editor.updateOptions({ fontSize: 14 * settings.regionZoom.code })
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, async () => {
    if (settings.formatOnSave) await formatDocument(editor)
    await store.persistDraft()
  })
  editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => formatDocument(editor))
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.F5, () => { if (store.currentLanguage === 'python') workbench.openTerminal('run') })
}

function handleChange(value: string) {
  store.updateCode(value ?? '')
}

function confirmResetCode() {
  if (!window.confirm(`确认将 ${store.contextFileName} 恢复为当前语言的初始代码片段吗？现有代码会被覆盖。`)) return
  store.resetCurrentCode()
}

// 当切换题目时清空编辑器内容由 store.selectProblem 处理，
// 但需要同步编辑器 UI —— 用 key 强制重建
const editorKey = shallowRef(0)
watch(
  () => [store.currentProblem?.id, store.currentLanguage, store.currentCode],
  (_next, previous) => {
    if (previous && (_next[0] === previous[0] && _next[1] === previous[1])) return
    editorKey.value++
  }
)
watch(() => settings.resolvedTheme, () => { editorKey.value++ })

watch(() => settings.regionZoom.code, value => { editorRef.value?.updateOptions({ fontSize: 14 * value }); editorRef.value?.layout() })
const editorOptions = computed(() => ({
  ...(store.currentLanguage==='python'?PYTHON_EDITOR_OPTIONS:{}),
  automaticLayout: true,
  fontSize: 14 * settings.regionZoom.code,
  fontFamily: "'Cascadia Code', 'Fira Code', 'Consolas', 'Courier New', monospace",
  minimap: { enabled: true, scale: 1, showSlider: 'mouseover' as const },
  lineNumbers: 'on' as const,
  glyphMargin: false,
  scrollBeyondLastLine: false,
  wordWrap: 'off' as const,
  renderWhitespace: 'selection' as const,
  bracketPairColorization: { enabled: true },
  padding: { top: 12 },
  smoothScrolling: true,
  cursorBlinking: 'smooth' as const,
  cursorSmoothCaretAnimation: 'on' as const,
}))

onBeforeUnmount(() => {
  editorRef.value = null
})
</script>

<template>
  <div class="code-editor">
    <!-- 工具栏 -->
    <div class="code-editor__toolbar">
      <div class="code-editor__lang-select"><span>{{ LANGUAGE_MAP[store.currentLanguage] === 'cpp' ? 'C++ 文件' : LANGUAGE_MAP[store.currentLanguage] === 'java' ? 'Java 文件' : 'Python' }}</span></div>
      <div class="code-editor__actions">
        <span v-if="store.formatError" class="code-editor__format-error" :title="store.formatError">{{ store.formatError }}</span>
        <button class="code-editor__icon" :disabled="store.isFormatting || !store.currentCode.trim()" title="格式化文档 (Shift+Alt+F)" aria-label="格式化文档" :aria-busy="store.isFormatting" @click="formatDocument()"><i class="codicon codicon-code" aria-hidden="true" /></button>
        <button class="code-editor__icon" title="重置代码：恢复初始代码片段" aria-label="重置代码" @click="confirmResetCode"><i class="codicon codicon-discard" aria-hidden="true" /></button>
        <CodeVersionManager />
        <EditorAnswerCheck />
        <EditorRunControl />
      </div>
    </div>

    <!-- 编辑器主体 -->
    <div class="code-editor__editor">
      <VueMonacoEditor
        :key="editorKey"
        :language="LANGUAGE_MAP[store.currentLanguage]"
        :value="store.currentCode"
        :theme="settings.resolvedTheme === 'light' ? 'vs' : 'vs-dark'"
        :options="editorOptions"
        @mount="handleMount"
        @change="handleChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.code-editor {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-app);
  overflow: hidden;

  &__toolbar {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 8px 16px;
    background: var(--color-bg-panel);
    border-bottom: 1px solid var(--color-border);
    flex-shrink: 0;
  }

  &__lang-select {
    display: flex;
    gap: 2px;
    background: var(--color-bg-app);
    border-radius: 4px;
    padding: 2px;
  }

  &__actions { display: flex; align-items: center; gap: 4px; margin-left: auto; min-width: 0; }
  &__icon { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 3px; background: transparent; color: var(--color-text-secondary); cursor: pointer; .codicon { font-size: 18px; } &:hover:not(:disabled) { background: var(--color-bg-hover); color: var(--color-text-primary); } &:disabled { opacity: .4; cursor: not-allowed; } }
  &__format-error { max-width: 160px; overflow: hidden; color: var(--color-danger); font-size: 9px; text-overflow: ellipsis; white-space: nowrap; }

  &__editor {
    flex: 1;
    overflow: hidden;
  }
}

.lang-btn {
  padding: 4px 12px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--color-tone-cccccc);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;

  &:hover {
    background: var(--color-bg-hover);
    color: var(--color-tone-e0e0e0);
  }

  &--active {
    background: var(--color-bg-selected);
    color: var(--color-text-on-accent);
  }

  &:disabled { opacity: .45; cursor: not-allowed; }
}
</style>
