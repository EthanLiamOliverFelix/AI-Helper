import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLearningRecord } from './utils/learningRecord'

const native = vi.hoisted(() => ({ values: new Map<string, string>(), failKey: '', share: vi.fn(), writeFile: vi.fn() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capacitor/preferences', () => ({ Preferences: {
  get: async ({ key }: { key: string }) => ({ value: native.values.get(key) ?? null }),
  set: async ({ key, value }: { key: string; value: string }) => { if (native.failKey === key) { native.failKey = ''; throw new Error('storage full') }; native.values.set(key, value) },
  remove: async ({ key }: { key: string }) => { native.values.delete(key) },
} }))
vi.mock('@capacitor/filesystem', () => ({ Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' }, Filesystem: { writeFile: native.writeFile } }))
vi.mock('@capacitor/share', () => ({ Share: { share: native.share } }))

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => null }))
afterEach(() => { native.values.clear(); native.failKey = ''; vi.resetModules(); vi.unstubAllGlobals(); vi.clearAllMocks() })
describe('Android learning storage', () => {
  it('loads persistent progress and exports a JSON file through system share', async () => {
    native.values.set('research-workspace', JSON.stringify({ selfMasteredKnowledge: ['tensor-create'] }))
    const data = await import('./dataCenter')
    await data.initializeDataCenter()
    expect(data.getDataCenterValue('research-workspace', {})).toEqual({ selfMasteredKnowledge: ['tensor-create'] })
    const record = createLearningRecord(() => undefined)
    record.data['research-workspace'].selfMasteredKnowledge = ['tensor-create']
    native.writeFile.mockResolvedValue({ uri: 'file:///cache/learning.json' })
    await data.downloadLearningRecord(record)
    expect(native.writeFile).toHaveBeenCalledWith(expect.objectContaining({ data: JSON.stringify(record, null, 2), directory: 'CACHE', encoding: 'utf8' }))
    expect(native.share).toHaveBeenCalledWith(expect.objectContaining({ files: ['file:///cache/learning.json'] }))
  })
  it('restores original progress after an import write fails', async () => {
    const old = JSON.stringify({ plans: [] })
    native.values.set('learning-plans', old)
    const data = await import('./dataCenter')
    await data.initializeDataCenter()
    native.failKey = 'research-learning'
    await expect(data.restoreLearningRecord(createLearningRecord(() => undefined))).rejects.toThrow('storage full')
    expect(native.values.get('learning-plans')).toBe(old)
    expect(native.values.has('research-learning')).toBe(false)
    expect(data.getDataCenterValue('learning-plans', null)).toEqual({ plans: [] })
    expect(native.values.has('before-learning-import')).toBe(true)
  })
})
