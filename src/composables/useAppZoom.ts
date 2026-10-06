import { onBeforeUnmount, onMounted, ref } from 'vue'
import { appZoomShortcutDirection, applyAppZoom, isZoomRegion, offsetAppZoom, ZOOM_REGIONS } from '../appZoom'
import { useSettingsStore } from '../stores/settingsStore'

export function useAppZoom() {
  const settings = useSettingsStore()
  const zoomFeedback = ref('')
  let focusedScope: HTMLElement | null = null
  let saveTimer: number | undefined
  let feedbackTimer: number | undefined

  function scopeFor(target: EventTarget | null) {
    return target instanceof Element ? target.closest<HTMLElement>('[data-zoom-region]') : null
  }
  function rememberFocus(event: Event) { focusedScope = scopeFor(event.target) }
  function changeZoom(scope: HTMLElement | null, direction: number, reset = false) {
    const region = scope?.dataset.zoomRegion
    if (!scope?.isConnected || !isZoomRegion(region)) return false
    settings.regionZoom[region] = reset ? 1 : offsetAppZoom(settings.regionZoom[region], direction)
    zoomFeedback.value = `${ZOOM_REGIONS[region]} · ${Math.round(settings.regionZoom[region] * 100)}%`
    window.clearTimeout(feedbackTimer)
    feedbackTimer = window.setTimeout(() => { zoomFeedback.value = '' }, 1800)
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => { saveTimer = undefined; void settings.save().catch(error => console.error('保存区域字号失败', error)) }, 250)
    return true
  }
  function handleKeydown(event: KeyboardEvent) {
    const direction = appZoomShortcutDirection(event)
    const reset = event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && (event.code === 'Digit0' || event.code === 'Numpad0')
    if (!direction && !reset) return
    event.preventDefault()
    event.stopPropagation()
    changeZoom(scopeFor(event.target) ?? focusedScope, direction, reset)
  }
  function handleWheel(event: WheelEvent) {
    if (!event.ctrlKey || event.altKey || event.metaKey) return
    // Block the WebView's whole-window zoom, including when no content is focused.
    event.preventDefault()
    const hoveredScope = scopeFor(event.target)
    if (hoveredScope !== focusedScope || !event.deltaY) return
    changeZoom(focusedScope, event.deltaY < 0 ? 1 : -1)
    event.stopPropagation()
  }
  onMounted(() => {
    settings.zoomLevel = 1
    void applyAppZoom(1).catch(error => console.error('初始化区域缩放失败', error))
    window.addEventListener('pointerdown', rememberFocus, true)
    window.addEventListener('focusin', rememberFocus, true)
    window.addEventListener('keydown', handleKeydown, true)
    window.addEventListener('wheel', handleWheel, { capture:true, passive:false })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('pointerdown', rememberFocus, true)
    window.removeEventListener('focusin', rememberFocus, true)
    window.removeEventListener('keydown', handleKeydown, true)
    window.removeEventListener('wheel', handleWheel, true)
    if (saveTimer !== undefined) void settings.save().catch(error => console.error('保存区域字号失败', error))
    window.clearTimeout(saveTimer)
    window.clearTimeout(feedbackTimer)
  })
  return { zoomFeedback }
}
