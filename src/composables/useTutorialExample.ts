import { prepareResearchExample } from '../utils/researchFiles'
import { PYTHON_EDITOR_OPTIONS } from '../utils/pythonEditor'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import type { ResearchLesson } from '../data/researchCurriculum'
import type { DraftFileInfo } from '../types'
import { useResearchStore } from '../stores/researchStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useProblemStore } from '../stores/problemStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useSettingsStore } from '../stores/settingsStore'

export function useTutorialExample(lesson: ResearchLesson) {
const research = useResearchStore(), workspace = useResearchWorkspaceStore()
const problems = useProblemStore(), workbench = useWorkbenchStore(), settings = useSettingsStore()
const code = ref(lesson.starter), ready = ref(false), saving = ref(false), error = ref('')
const file = ref<DraftFileInfo>()
const savedCode = ref('')
let saveShortcut = 0
let disposed = false, saveTimer: ReturnType<typeof setTimeout> | undefined
let writes: Promise<void> = Promise.resolve()
const dirty = computed(() => ready.value && code.value !== savedCode.value)
const options = computed(() => ({ ...PYTHON_EDITOR_OPTIONS, automaticLayout:true, fontSize:14, fontFamily:"'Cascadia Code', 'Fira Code', Consolas, monospace", minimap:{ enabled:false }, scrollBeyondLastLine:false, wordWrap:'on' as const, padding:{ top:14 }, lineNumbers:'on' as const }))

function save() {
  clearTimeout(saveTimer)
  const target = file.value, snapshot = code.value
  if (!target || !ready.value) return Promise.resolve()
  const operation = writes.catch(() => undefined).then(async () => {
    if (snapshot === savedCode.value) return
    saving.value = true
    try {
      await invoke('save_workspace_text', { path:target.path, text:snapshot, expected:savedCode.value })
      savedCode.value = snapshot
      if (problems.draftPath?.toLowerCase() === target.path.toLowerCase() && !problems.draftDirty) problems.currentCode = snapshot
      error.value = ''
    } finally { saving.value = false }
  })
  writes = operation
  return operation
}
function changed(value: string) {
  code.value = value
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { void save().catch(cause => { error.value = String(cause) }) }, 500)
}
async function verify() {
  error.value = ''
  try {
    await save()
    if (!file.value) return
    const folder = file.value.path.slice(0, Math.max(file.value.path.lastIndexOf('/'), file.value.path.lastIndexOf('\\')))
    // Explicit target keeps inline verification independent of the active code tab,
    // including stores retained by development hot reloads.
    workbench.terminalRequest = { sequence:workbench.terminalRequest.sequence + 1, action:'run', path:`${folder}/check.py` }
    workbench.terminalVisible = true
  } catch (cause) { error.value = String(cause) }
}
async function load() {
  error.value = ''
  try {
    if (problems.draftDirty) await problems.persistDraft()
    const example = workspace.data.exercises.find(item => item.id === `builtin:${lesson.id}`)
    const prepared = await prepareResearchExample(lesson, example?.starter ?? lesson.starter, example?.tests || lesson.check, example?.path ?? research.progress.files[lesson.id]?.path)
    const text = await invoke<string>('read_workspace_file', { path:prepared.path })
    await research.recordFile(lesson.id, prepared)
    if (example) await workspace.setExercisePath(example.id, prepared.path)
    const folder = prepared.path.slice(0, Math.max(prepared.path.lastIndexOf('/'), prepared.path.lastIndexOf('\\')))
    window.dispatchEvent(new CustomEvent('research-workspace-organized', { detail:{ modulePath:folder } }))
    if (disposed) return
    file.value = prepared; code.value = text; savedCode.value = text
    const { configureMonaco, monaco } = await import('../monaco')
    configureMonaco()
    saveShortcut = monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS
    if (!disposed) ready.value = true
  } catch (cause) { if (!disposed) error.value = String(cause) }
}
function mountedEditor(editor: any) {
  editor.addCommand(saveShortcut, () => { void save().catch(cause => { error.value = String(cause) }) })
}
onMounted(() => { void load() })
onBeforeUnmount(() => { disposed = true; clearTimeout(saveTimer); if (dirty.value) void save().catch(cause => console.error('保存教程例题失败', cause)) })

return { code, ready, saving, error, file, dirty, options, settings, verify, changed, mountedEditor, load, save }
}
