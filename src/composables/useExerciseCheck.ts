import { computed, ref } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { useProblemStore } from '../stores/problemStore'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useSettingsStore } from '../stores/settingsStore'
import { hasAutomaticCheck, type ExerciseCheckResult } from '../utils/exerciseVerification'

export function useExerciseCheck() {
  const problems = useProblemStore(), workspace = useResearchWorkspaceStore(), settings = useSettingsStore()
  const workbench = useWorkbenchStore()
  const busy = ref(false), result = ref<ExerciseCheckResult>(), resultPath = ref('')
  const normalize = (path: string) => path.replace(/\\/g, '/').toLowerCase()
  const exercise = computed(() => workspace.data.exercises.find(item => item.path && normalize(item.path) === normalize(problems.draftPath) && (item.source !== 'builtin'||item.id.startsWith('foundation:mvp:'))))
  const available = computed(() => problems.currentLanguage === 'python' && !!exercise.value && hasAutomaticCheck(exercise.value))
  const visibleResult = computed(() => normalize(resultPath.value) === normalize(problems.draftPath) ? result.value : undefined)

  async function check() {
    const target = exercise.value ? {...exercise.value} : undefined
    if (busy.value || !target?.path || !available.value) return
    const path = target.path, code = problems.currentCode
    busy.value = true; result.value = undefined; resultPath.value = path
    const report = (checked: ExerciseCheckResult | {status:'running';output:string}) => workbench.publishCheckReport({title:target.title || '练习',path,...checked})
    report({status:'running',output:'正在保存代码并检查答案…'})
    try {
      await problems.persistDraft()
      const checked = await invoke<ExerciseCheckResult>('check_learning_answer', { path, checkCode:target.tests, expectedCode:code, interpreter:settings.toolchainPaths.pythonInterpreter })
      if (normalize(problems.draftPath) === normalize(path) && problems.currentCode !== code) {
        result.value = {status:'error', output:'检查期间代码已修改，请重新检查。'}
        return
      }
      if (!workspace.data.exercises.some(item => item.id === target.id && item.path === path && item.tests === target.tests)) {
        result.value = {status:'error', output:'检查期间题目已删除或修改，此次结果不计入完成状态。'}
        return
      }
      if (checked.status !== 'error') await workspace.setExerciseCompleted(target.id, checked.status === 'passed')
      result.value = checked
    } catch (cause) { result.value = {status:'error', output:String(cause)} }
    finally { if(result.value) report(result.value); busy.value = false }
  }
  return { available, busy, visibleResult, check }
}
