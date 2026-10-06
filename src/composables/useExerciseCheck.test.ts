import { beforeEach, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useExerciseCheck } from './useExerciseCheck'
const mock = vi.hoisted(() => ({ invoke:vi.fn(), persist:vi.fn(), complete:vi.fn(), report:vi.fn(), problems:{} as any, workspace:{} as any }))
vi.mock('@tauri-apps/api/core', () => ({ invoke:mock.invoke }))
vi.mock('../stores/workbenchStore', () => ({useWorkbenchStore:() => ({publishCheckReport:mock.report})}))
vi.mock('../stores/problemStore', () => ({ useProblemStore:() => mock.problems }))
vi.mock('../stores/researchWorkspaceStore', () => ({ useResearchWorkspaceStore:() => mock.workspace }))
vi.mock('../stores/settingsStore', () => ({ useSettingsStore:() => ({toolchainPaths:{pythonInterpreter:'selected-python'}}) }))
beforeEach(() => {
  mock.report.mockReset(); mock.invoke.mockReset(); mock.persist.mockReset(); mock.complete.mockReset()
  mock.problems = reactive({currentLanguage:'python',draftPath:'F:\\study\\first\\solution.py',currentCode:'return 42',persistDraft:mock.persist})
  mock.workspace = reactive({data:{exercises:[{id:'first',path:'F:/study/first/solution.py',tests:'assert answer() == 42'}, {id:'second',path:'F:/study/second/solution.py',tests:'assert True'}]},setExerciseCompleted:mock.complete})
})
it('saves before checking and marks the file-associated exercise, not the selected statement', async () => {
  mock.invoke.mockResolvedValue({status:'passed',output:'检查通过'})
  const control = useExerciseCheck()
  expect(control.available.value).toBe(true)
  await control.check()
  expect(mock.persist).toHaveBeenCalledOnce()
  expect(mock.invoke).toHaveBeenCalledWith('check_learning_answer', {path:'F:/study/first/solution.py',checkCode:'assert answer() == 42',expectedCode:'return 42',interpreter:'selected-python'})
  expect(mock.persist.mock.invocationCallOrder[0]).toBeLessThan(mock.invoke.mock.invocationCallOrder[0])
  expect(mock.complete).toHaveBeenCalledWith('first',true)
  expect(control.visibleResult.value?.status).toBe('passed')
  expect(mock.report).toHaveBeenNthCalledWith(1,expect.objectContaining({status:'running',path:'F:/study/first/solution.py'}))
  expect(mock.report).toHaveBeenLastCalledWith(expect.objectContaining({status:'passed',output:'检查通过',path:'F:/study/first/solution.py'}))
})
it('checks built-in MVP coding tasks while keeping old tutorial examples on their existing control',async()=>{
 mock.workspace.data.exercises[0].source='builtin'
 mock.workspace.data.exercises[0].id='builtin:tensor-create'
 const control=useExerciseCheck()
 expect(control.available.value).toBe(false)
 mock.workspace.data.exercises[0].id='foundation:mvp:1:PY-C01'
 expect(control.available.value).toBe(true)
 mock.invoke.mockResolvedValue({status:'passed',output:'通过'})
 await control.check()
 expect(mock.complete).toHaveBeenCalledWith('foundation:mvp:1:PY-C01',true)
})
it('updates failures but preserves completion on infrastructure errors', async () => {
  const control = useExerciseCheck()
  mock.invoke.mockResolvedValue({status:'failed',output:'AssertionError'})
  await control.check()
  expect(mock.complete).toHaveBeenCalledWith('first',false)
  mock.complete.mockClear()
  mock.invoke.mockResolvedValue({status:'error',output:'Python unavailable'})
  await control.check()
  expect(mock.complete).not.toHaveBeenCalled()
})
it('does not check observational exercises or unrelated files', async () => {
  const control = useExerciseCheck()
  mock.workspace.data.exercises[0].tests = 'print(42)'
  expect(control.available.value).toBe(false)
  await control.check()
  expect(mock.invoke).not.toHaveBeenCalled()
  mock.problems.draftPath = 'F:/unrelated.py'
  expect(control.available.value).toBe(false)
})
it('ignores stale results when the code changes during a check', async () => {
  let finish!: (result: unknown) => void
  mock.invoke.mockImplementation(() => new Promise(resolve => {finish=resolve}))
  const control = useExerciseCheck(), checking = control.check()
  await vi.waitFor(() => expect(mock.invoke).toHaveBeenCalledOnce())
  mock.problems.currentCode = 'return 0'
  finish({status:'passed',output:'检查通过'})
  await checking
  expect(mock.complete).not.toHaveBeenCalled()
  expect(control.visibleResult.value?.status).toBe('error')
})
it('keeps the original exercise identity when switching code tabs', async () => {
  let finish!: (result: unknown) => void
  mock.invoke.mockImplementation(() => new Promise(resolve => {finish=resolve}))
  const control = useExerciseCheck(), checking = control.check()
  await vi.waitFor(() => expect(mock.invoke).toHaveBeenCalledOnce())
  mock.problems.draftPath = 'F:/study/second/solution.py'
  finish({status:'passed',output:'检查通过'})
  await checking
  expect(mock.complete).toHaveBeenCalledWith('first',true)
  expect(control.visibleResult.value).toBeUndefined()
})
