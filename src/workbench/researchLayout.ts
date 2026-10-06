import type { useWorkbenchStore } from '../stores/workbenchStore'
import { upsertWorkbenchTab } from '../stores/workbenchStore'

export function openResearchPractice(workbench: ReturnType<typeof useWorkbenchStore>) {
  workbench.activity = 'practice'
  workbench.sidebarVisible = true
  const target = workbench.groups.find(group => group.tabs.some(tab => tab.id === 'global:practice'))
    ?? workbench.groups[1] ?? workbench.groups[0]
  upsertWorkbenchTab(target, { id: 'global:practice', kind: 'practice', title: '知识图谱与练习' })
  target.activeTabId = 'global:practice'
  workbench.activeGroupId = target.id
  if (workbench.groups.length === 1 && target.tabs.some(tab => tab.kind === 'code')) {
    workbench.moveTab(target.id, 'global:practice', target.id, 'right')
  }
}

export function showPracticeBesideCode(workbench: ReturnType<typeof useWorkbenchStore>) {
  const codeGroup = workbench.groups[0]
  const codeTab = codeGroup.tabs.find(tab => tab.id === codeGroup.activeTabId && tab.kind === 'code')
  openResearchPractice(workbench)
  const source = workbench.groups.find(group => group.tabs.some(tab => tab.id === 'global:practice'))
  if (source?.id === codeGroup.id && workbench.groups[1]) workbench.moveTab(source.id, 'global:practice', workbench.groups[1].id, 'center')
  if (codeTab) { codeGroup.activeTabId = codeTab.id; workbench.activeGroupId = codeGroup.id }
}

// Legacy lesson links now open exercises beside the code editor.
export function showLessonBesideCode(workbench: ReturnType<typeof useWorkbenchStore>) {
  for(const group of [...workbench.groups])for(const tab of [...group.tabs])if(tab.kind==='learning')workbench.closeTab(group.id,tab.id)
  showPracticeBesideCode(workbench)
}
