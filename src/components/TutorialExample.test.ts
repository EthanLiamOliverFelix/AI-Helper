import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useTutorialExample } from '../composables/useTutorialExample'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
const state = vi.hoisted(() => ({ mount:[] as (() => void)[], cleanup:[] as (() => void)[], disk:'', invoke:vi.fn(), terminal:vi.fn(), workbench:{ terminalVisible:false, terminalRequest:{sequence:0,action:'show',path:undefined as string | undefined} }, record:vi.fn(async () => {}), configure:vi.fn() }))
vi.mock('@tauri-apps/api/core', () => ({ invoke:state.invoke }))
vi.mock('../stores/researchStore', () => ({ useResearchStore:() => ({ progress:{files:{}}, recordFile:state.record }) }))
vi.mock('../stores/researchWorkspaceStore', () => ({ useResearchWorkspaceStore:() => ({ data:{exercises:[]} }) }))
vi.mock('../stores/problemStore', () => ({ useProblemStore:() => ({ draftDirty:false, draftPath:'F:/other.py' }) }))
vi.mock('../stores/workbenchStore', () => ({ useWorkbenchStore:() => state.workbench }))
vi.mock('../stores/settingsStore', () => ({ useSettingsStore:() => ({ resolvedTheme:'dark' }) }))
vi.mock('../monaco', () => ({ configureMonaco:state.configure, monaco:{ KeyMod:{CtrlCmd:2048}, KeyCode:{KeyS:49} } }))
vi.mock('vue', async original => ({ ...await original<typeof import('vue')>(), onMounted:(fn:() => void) => state.mount.push(fn), onBeforeUnmount:(fn:() => void) => state.cleanup.push(fn) }))
let editor: ReturnType<typeof useTutorialExample>
beforeEach(() => {
  state.mount=[]; state.cleanup=[]; state.disk='# my saved solution\n'; state.invoke.mockReset(); state.terminal.mockReset(); state.workbench.terminalVisible=false; state.workbench.terminalRequest={sequence:0,action:'show',path:undefined}
  vi.stubGlobal('window',{dispatchEvent:vi.fn()})
  state.invoke.mockImplementation(async (command,args) => {
    if(command==='prepare_learning_exercise') return {path:'F:/study/教程例题/solution.py'}
    if(command==='read_workspace_file') return state.disk
    if(command==='save_workspace_text') {
      if(args.expected!==state.disk) throw new Error('文件已被外部修改')
      state.disk=args.text
    }
  })
})
afterEach(async () => { state.cleanup.forEach(fn => fn()); await Promise.resolve(); vi.useRealTimers(); vi.unstubAllGlobals() })
async function mount() {
  editor = useTutorialExample(TENSOR_LESSONS[0])
  state.mount.forEach(fn => fn())
  await vi.waitFor(() => expect(editor.ready.value).toBe(true))
}
it('loads existing code inline, autosaves and runs check.py without opening a code tab',async () => {
  await mount()
  expect(editor.code.value).toBe('# my saved solution\n')
  vi.useFakeTimers()
  editor.changed('# updated solution\n')
  await vi.advanceTimersByTimeAsync(500)
  expect(state.disk).toBe('# updated solution\n')
  await editor.verify()
  expect(state.workbench.terminalVisible).toBe(true)
  expect(state.workbench.terminalRequest).toEqual({sequence:1,action:'run',path:'F:/study/教程例题/check.py'})
  await editor.verify()
  expect(state.workbench.terminalRequest.sequence).toBe(2)
})
it('preserves externally changed code and blocks verification when saving conflicts',async () => {
  await mount()
  editor.changed('# unsaved edit\n')
  state.disk='# external change\n'
  await editor.verify()
  expect(state.disk).toBe('# external change\n')
  expect(state.workbench.terminalRequest.sequence).toBe(0)
  expect(editor.error.value).toContain('文件已被外部修改')
  editor.code.value = '# my saved solution\n' // avoid another save during cleanup
})
