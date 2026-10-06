import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useWorkbenchStore, type WorkbenchTab } from './workbenchStore'
import { showLessonBesideCode, openResearchPractice, showPracticeBesideCode } from '../workbench/researchLayout'

vi.mock('../dataCenter', () => ({
  getDataCenterValue: (_key: string, fallback: unknown) => fallback,
  saveDataCenterValue: vi.fn(async () => {}),
}))
beforeEach(() => setActivePinia(createPinia()))

describe('workspace tab paths', () => {
  it('updates active and inactive tabs below a moved folder while retaining problem identity', () => {
    const store = useWorkbenchStore()
    const makeTab = (path: string, problemId: string): WorkbenchTab => ({
      id: `code:file:${path.toLowerCase()}:cpp`, kind: 'code', title: 'before.cpp',
      context: { kind: 'local-file', contextId: `file:${path.toLowerCase()}`, path,
        platform: 'luogu', problemId, title: problemId, language: 'cpp' },
    })
    store.groups[0].tabs = [makeTab('F:\\project\\a.cpp', 'P1596'), makeTab('F:\\project\\nested\\b.cpp', 'P1001'), makeTab('F:\\project-copy\\c.cpp', 'P1002')]
    store.groups[0].activeTabId = store.groups[0].tabs[0].id
    store.workspacePathChanged('F:\\project', 'F:\\renamed')
    expect(store.groups[0].tabs.map(tab => tab.context?.path)).toEqual(['F:\\renamed\\a.cpp', 'F:\\renamed\\nested\\b.cpp', 'F:\\project-copy\\c.cpp'])
    expect(store.groups[0].tabs.map(tab => tab.context?.problemId)).toEqual(['P1596', 'P1001', 'P1002'])
    expect(store.groups[0].activeTabId).toBe(store.groups[0].tabs[0].id)
    expect(store.groups[0].tabs[0].title).toBe('a.cpp')
  })
})

describe('research exercise layout', () => {
  it('runs an embedded example check without changing the active editor tab', () => {
    const store = useWorkbenchStore()
    store.groups[0].tabs = [{ id:'global:practice', kind:'practice', title:'练习' }]
    store.groups[0].activeTabId = 'global:practice'
    store.openTerminal('run', 'F:/study/教程例题/check.py')
    expect(store.terminalRequest).toMatchObject({ action:'run', path:'F:/study/教程例题/check.py' })
    expect(store.groups[0].activeTabId).toBe('global:practice')
    expect(store.groups[0].tabs).toHaveLength(1)
    store.openTerminal('show')
    expect(store.terminalRequest.path).toBeUndefined()
  })
  it('keeps the tree in one split pane alongside the existing code without losing tabs', () => {
    const store = useWorkbenchStore()
    store.groups[0].tabs = [{ id: 'code:experiment', kind: 'code', title: 'experiment.py' }]
    store.groups[0].activeTabId = 'code:experiment'
    openResearchPractice(store)
    const originalLayout = store.layoutTree
    expect(originalLayout).toMatchObject({ type: 'split', direction: 'horizontal' })
    expect(store.groups[0].activeTabId).toBe('code:experiment')
    expect(store.groups[1].activeTabId).toBe('global:practice')
    openResearchPractice(store)
    expect(store.layoutTree).toEqual(originalLayout)
    store.groups[0].activeTabId = 'code:experiment'
    showPracticeBesideCode(store)
    expect(store.groups[0].activeTabId).toBe('code:experiment')
    expect(store.groups[1].activeTabId).toBe('global:practice')
    expect(store.groups.flatMap(group => group.tabs).filter(tab => tab.kind === 'practice')).toHaveLength(1)
    expect(store.layoutTree).toEqual(originalLayout)
  })
  it('redirects old lesson layouts to exercises beside code without retaining tutorial tabs', () => {
    const store = useWorkbenchStore()
    store.groups[0].tabs = [
      { id: 'global:learning', kind: 'learning', title: '科研学习路径' },
      { id: 'code:file:lesson.py:python', kind: 'code', title: 'lesson.py' },
    ]
    store.groups[0].activeTabId = 'code:file:lesson.py:python'

    showLessonBesideCode(store)
    showLessonBesideCode(store)

    expect(store.groups).toHaveLength(2)
    expect(store.groups[0].activeTabId).toBe('code:file:lesson.py:python')
    expect(store.groups[0].tabs.map(tab => tab.kind)).toEqual(['code'])
    expect(store.groups[1].tabs.map(tab => tab.id)).toEqual(['global:practice'])
    expect(store.groups[1].activeTabId).toBe('global:practice')
    expect(store.layoutTree).toMatchObject({ type: 'split', direction: 'horizontal' })
  })
})

it('buffers answer output before the terminal mounts without altering editor tabs', () => {
  const store = useWorkbenchStore(), tabs = JSON.stringify(store.groups)
  store.publishCheckReport({title:'张量',path:'F:/study/solution.py',status:'running',output:'检查中'})
  store.publishCheckReport({title:'张量',path:'F:/study/solution.py',status:'failed',output:'未完成：shape，预期 (2, 3)，实际 (3, 2)'})
  expect(store.terminalVisible).toBe(true)
  expect(store.terminalRequest.action).toBe('check-output')
  expect(store.terminalCheckReports.map(item=>item.sequence)).toEqual([1,2])
  expect(store.terminalCheckReports[1].output).toContain('实际 (3, 2)')
  expect(JSON.stringify(store.groups)).toBe(tabs)
  store.openTerminal('run-existing','F:/study/solution.py')
  expect(store.terminalRequest).toMatchObject({action:'run-existing',path:'F:/study/solution.py'})
})
