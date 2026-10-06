import { afterEach, describe, expect, it, vi } from 'vitest'

const backend = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: backend.invoke }))
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

describe('AI Helper data isolation', () => {
  it('does not import or remove ACM browser settings and migrates only AI settings', async () => {
    const values = new Map([
      ['acm-helper-settings', JSON.stringify({ toolchainPaths: { pythonInterpreter: 'ACM/python.exe' } })],
      ['ai-helper-settings', JSON.stringify({ toolchainPaths: { pythonInterpreter: 'AI/python.exe' } })],
    ])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      removeItem: (key: string) => { values.delete(key) },
      setItem: (key: string, value: string) => { values.set(key, value) },
    })
    backend.invoke.mockReset()
    backend.invoke.mockImplementation(async command => command === 'get_data_center_info'
      ? { path: 'AI/data', defaultPath: 'AI/data', isCustom: false, fileCount: 0, totalBytes: 0 }
      : null)
    const data = await import('./dataCenter')
    await data.initializeDataCenter()
    expect(data.getDataCenterValue('settings', {})).toEqual({ toolchainPaths: { pythonInterpreter: 'AI/python.exe' } })
    expect(values.has('acm-helper-settings')).toBe(true)
    expect(values.has('ai-helper-settings')).toBe(false)
    expect(backend.invoke).toHaveBeenCalledWith('write_data_center_value', { key: 'settings', value: { toolchainPaths: { pythonInterpreter: 'AI/python.exe' } } })
    expect(backend.invoke.mock.calls.some(([, args]) => JSON.stringify(args ?? {}).includes('ACM/python.exe'))).toBe(false)
  })
})
