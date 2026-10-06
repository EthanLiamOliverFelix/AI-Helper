<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import TopBar from '../components/TopBar.vue'
import ActivityBar from '../workbench/ActivityBar.vue'
import PrimarySidebar from '../workbench/PrimarySidebar.vue'
import EditorLayoutNode from '../workbench/EditorLayoutNode.vue'
import TerminalWorkbench from '../components/TerminalWorkbench.vue'
import { useProblemStore } from '../stores/problemStore'
import { useLearningStore } from '../stores/learningStore'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { useResearchStore } from '../stores/researchStore'
import { usePointerResize } from '../composables/usePointerResize'
import { useAppZoom } from '../composables/useAppZoom'
import { isToggleSidebarShortcut } from '../workbenchShortcuts'

const problems = useProblemStore()
const learning = useLearningStore()
const workbench = useWorkbenchStore()
const research = useResearchStore()
const { startPointerResize } = usePointerResize()
const { zoomFeedback } = useAppZoom()

function startResize(event: PointerEvent) {
  const startX = event.clientX
  const startValue = workbench.sidebarWidth
  startPointerResize(event, { axis: 'x', onMove: current => workbench.setSidebarWidth(startValue + current.clientX - startX) })
}
function handleWorkbenchShortcut(event: KeyboardEvent) {
  if (event.ctrlKey && !event.altKey && !event.shiftKey && event.code === 'Backquote') {
    event.preventDefault()
    if (workbench.terminalVisible) workbench.terminalVisible = false
    else workbench.openTerminal()
    return
  }
  if (!isToggleSidebarShortcut(event)) return
  if (event.target instanceof Element && event.target.closest('[data-sidebar-shortcut-ignore]')) return
  event.preventDefault()
  event.stopPropagation()
  workbench.toggleSidebar()
}

async function restoreResearchWorkspace() {
  try {
    if (problems.draftDirty) await problems.persistDraft()
    const layout = await invoke<{ modulePath: string; moves: Array<{ oldPath: string; newPath: string }> }>('organize_research_workspace')
    for (const move of layout.moves) {
      problems.workspacePathChanged(move.oldPath, move.newPath)
      workbench.workspacePathChanged(move.oldPath, move.newPath)
      for (const [lessonId, file] of Object.entries(research.progress.files)) {
        if (file.path.replace(/\\/g, '/').toLowerCase() === move.oldPath.replace(/\\/g, '/').toLowerCase()) {
          await research.recordFile(lessonId, { ...file, path: move.newPath })
        }
      }
    }
    window.dispatchEvent(new CustomEvent('research-workspace-organized', { detail: { modulePath: layout.modulePath } }))
  } catch (error) { console.error('整理科研练习目录失败', error) }
  await workbench.restore().catch(error => console.error('恢复上次工作区失败', error))
  await Promise.allSettled([problems.initApp(true), learning.init()])
}

onMounted(() => {
  window.addEventListener('keydown', handleWorkbenchShortcut, true)
  // Let the shell paint and its resize handles become interactive before
  // restoring the last editor context and starting catalog/network initialization.
  // Session restoration must not depend on optional network/account warmups:
  // otherwise one rejected startup request leaves persisted tabs visible while
  // the shared problem/code store is still empty.
  requestAnimationFrame(() => requestAnimationFrame(() => { void restoreResearchWorkspace() }))
})

onBeforeUnmount(() => window.removeEventListener('keydown', handleWorkbenchShortcut, true))
</script>

<template>
  <div class="main-layout">
    <TopBar />
    <div v-if="zoomFeedback" class="zoom-feedback" role="status" aria-live="polite">{{ zoomFeedback }}</div>
    <div class="main-layout__body">
      <ActivityBar />
      <PrimarySidebar v-show="workbench.sidebarVisible" :style="{ width: `${workbench.sidebarWidth}px`, minWidth: `${workbench.sidebarWidth}px` }" />
      <div v-if="workbench.sidebarVisible" class="resize-handle resize-handle--x" @pointerdown="startResize($event)" />
      <div class="workbench-column">
        <main class="workbench-area">
          <EditorLayoutNode :node="workbench.layoutTree" />
        </main>
        <TerminalWorkbench />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.main-layout { width: 100vw; height: 100vh; display: flex; flex-direction: column; overflow: hidden; background: var(--color-bg-app); &__body { min-height: 0; flex: 1; display: flex; overflow: hidden; } }.workbench-column { min-width: 0; min-height: 0; flex: 1; display: flex; flex-direction: column; overflow: hidden; }.workbench-area { min-width: 0; min-height: 0; flex: 1; overflow: hidden; }.resize-handle { position: relative; z-index: 20; flex: 0 0 5px; margin: 0 -2px; background: transparent; cursor: col-resize; touch-action: none; &:hover { background: var(--color-accent); } }
.zoom-feedback { position:fixed; bottom:20px; right:24px; z-index:1000; padding:8px 14px; border:1px solid var(--color-border); border-radius:8px; background:var(--color-bg-panel); color:var(--color-text-primary); font-size:13px; pointer-events:none; box-shadow:0 4px 16px var(--color-shadow); }
</style>
