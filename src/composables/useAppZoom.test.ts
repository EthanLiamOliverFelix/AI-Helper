import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { normalizeRegionZoom } from '../appZoom'
import { useAppZoom } from './useAppZoom'

const state = vi.hoisted(() => ({ mount: [] as (() => void)[], cleanup: [] as (() => void)[], settings: { regionZoom:{} as Record<string, number>, save:vi.fn(async () => {}) }, apply:vi.fn(async () => {}) }))
vi.mock('vue', async original => ({ ...await original<typeof import('vue')>(), onMounted:(fn:() => void) => state.mount.push(fn), onBeforeUnmount:(fn:() => void) => state.cleanup.push(fn) }))
vi.mock('../stores/settingsStore', () => ({ useSettingsStore:() => state.settings }))
vi.mock('../appZoom', async original => ({ ...await original<typeof import('../appZoom')>(), applyAppZoom:state.apply }))
class Scope {
  isConnected = true
  dataset: { zoomRegion?:string }
  constructor(region?:string) { this.dataset = { zoomRegion:region } }
  closest() { return this.dataset.zoomRegion ? this : null }
}
let handlers: Record<string, (event:any) => void>
function key(target:Scope, code = 'Equal') {
  const event = { target, code, key:'', ctrlKey:true, shiftKey:true, altKey:false, metaKey:false, preventDefault:vi.fn(), stopPropagation:vi.fn() }
  handlers.keydown(event)
  return event
}
beforeEach(() => {
  vi.useFakeTimers()
  state.mount = []; state.cleanup = []; state.settings.regionZoom = normalizeRegionZoom(undefined)
  state.settings.save.mockClear(); state.apply.mockClear(); handlers = {}
  vi.stubGlobal('Element', Scope)
  vi.stubGlobal('window', { addEventListener:(name:string, handler:any) => { handlers[name] = handler }, removeEventListener:vi.fn(), setTimeout, clearTimeout })
  useAppZoom(); state.mount.forEach(fn => fn())
})
afterEach(() => { state.cleanup.forEach(fn => fn()); vi.unstubAllGlobals(); vi.useRealTimers() })
it('zooms only the focused category, follows dynamic tab changes and resets independently', () => {
  const panel = new Scope('tutorial')
  handlers.pointerdown({ target:panel })
  key(new Scope())
  expect(state.settings.regionZoom.tutorial).toBe(1.1)
  expect(state.settings.regionZoom.exercise).toBe(1)
  panel.dataset.zoomRegion = 'exercise' // switch the tab in the same split
  key(new Scope())
  expect(state.settings.regionZoom.exercise).toBe(1.1)
  key(panel, 'Digit0')
  expect(state.settings.regionZoom.exercise).toBe(1)
  expect(state.settings.regionZoom.tutorial).toBe(1.1)
  expect(state.apply).toHaveBeenCalledTimes(1) // initialization only, never on regional zoom
  vi.advanceTimersByTime(250)
  expect(state.settings.save).toHaveBeenCalledTimes(1)
})
it('keeps Ctrl+wheel within the focused pane and ignores other panes and settings', () => {
  const tutorial = new Scope('tutorial'), code = new Scope('code')
  handlers.focusin({ target:tutorial })
  const wheel = (target:Scope) => ({ target, ctrlKey:true, altKey:false, metaKey:false, deltaY:-120, preventDefault:vi.fn(), stopPropagation:vi.fn() })
  handlers.wheel(wheel(code))
  expect(state.settings.regionZoom.code).toBe(1)
  handlers.wheel(wheel(tutorial))
  expect(state.settings.regionZoom.tutorial).toBe(1.1)
  handlers.pointerdown({ target:new Scope() })
  key(new Scope())
  expect(state.settings.regionZoom.tutorial).toBe(1.1)
})
