import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLearningRecord } from './utils/learningRecord'
const backend = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: backend.invoke }))
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })
function storage() {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
  return values
}
describe('learning record persistence', () => {
  it('uses the native import/export interfaces and changes cache only after successful import', async () => {
    storage()
    backend.invoke.mockReset().mockResolvedValue(null)
    backend.invoke.mockImplementation(async command => command === 'get_data_center_info' ? { path: 'data' } : null)
    const data = await import('./dataCenter')
    await data.initializeDataCenter()
    const record = createLearningRecord(() => undefined)
    record.data['research-workspace'].selfMasteredKnowledge = ['tensor-create']
    await data.downloadLearningRecord(record)
    expect(backend.invoke).toHaveBeenCalledWith('export_learning_record', { content: JSON.stringify(record, null, 2) })
    backend.invoke.mockRejectedValueOnce(new Error('disk full'))
    await expect(data.restoreLearningRecord(record)).rejects.toThrow('disk full')
    expect(data.getDataCenterValue('research-workspace', null)).toBeNull()
    await data.restoreLearningRecord(record)
    expect(backend.invoke).toHaveBeenCalledWith('import_learning_record', { data: record.data })
    expect(data.getDataCenterValue('research-workspace', {})).toEqual(record.data['research-workspace'])
  })
  it('keeps a browser recovery snapshot and leaves credentials untouched', async () => {
    const values = storage()
    values.set('ai-helper-ai-config', '{"apiKey":"private"}')
    values.set('ai-helper-learning-plans-v1', '{"plans":[]}')
    backend.invoke.mockReset().mockRejectedValue(new Error('browser'))
    const data = await import('./dataCenter')
    await data.restoreLearningRecord(createLearningRecord(() => undefined))
    expect(values.get('ai-helper-ai-config')).toBe('{"apiKey":"private"}')
    expect(values.get('ai-helper-before-learning-import')).toContain('ai-helper-learning-plans-v1')
  })
  it('rolls back browser writes when storage is full', async () => {
    const values = storage()
    const old = '{"plans":[]}'
    values.set('ai-helper-learning-plans-v1', old)
    let failed = false
    vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, removeItem: (key: string) => values.delete(key), setItem: (key: string, value: string) => { if (key === 'ai-helper-research-learning-v1' && !failed) { failed = true; throw new Error('quota') } values.set(key, value) } })
    const data = await import('./dataCenter')
    await expect(data.restoreLearningRecord(createLearningRecord(() => undefined))).rejects.toThrow('quota')
    expect(values.get('ai-helper-learning-plans-v1')).toBe(old)
    expect(values.has('ai-helper-research-learning-v1')).toBe(false)
    expect(data.getDataCenterValue('learning-plans', null)).toBeNull()
  })
})
