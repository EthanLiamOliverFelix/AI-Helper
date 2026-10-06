import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useSettingsStore } from './settingsStore'
const storage = vi.hoisted(() => ({ value:{} as Record<string, unknown> }))
vi.mock('../dataCenter', () => ({ getDataCenterValue:() => storage.value, saveDataCenterValue:async (_key:string, value:Record<string, unknown>) => { storage.value = JSON.parse(JSON.stringify(value)) } }))
beforeEach(() => { storage.value = {}; setActivePinia(createPinia()) })
it('persists independent region sizes and migrates a previous whole-window preference once', async () => {
  storage.value = { zoomLevel:1.3 }
  const settings = useSettingsStore()
  expect(settings.regionZoom.tutorial).toBe(1.3)
  expect(settings.zoomLevel).toBe(1)
  settings.regionZoom.tutorial = 1.6
  settings.regionZoom.code = 0.9
  await settings.save()
  setActivePinia(createPinia())
  const restored = useSettingsStore()
  expect(restored.regionZoom.tutorial).toBe(1.6)
  expect(restored.regionZoom.code).toBe(0.9)
  expect(restored.regionZoom.terminal).toBe(1.3)
  expect(restored.zoomLevel).toBe(1)
})
