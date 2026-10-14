import { afterEach, describe, expect, it, vi } from 'vitest'
import { mobileGeneration } from './ai'
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => false, invoke: vi.fn() }))
const native = vi.hoisted(() => ({ enabled: false, post: vi.fn() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.enabled }, CapacitorHttp: { post: native.post } }))
const config = { endpoint: 'https://example.test/v1', model: 'test', apiKey: 'test-key', protocol: 'chat_completions' as const }
afterEach(() => { vi.unstubAllGlobals(); native.enabled = false; native.post.mockReset() })
describe('mobile model transport', () => {
  it('sends non-streaming chat requests and reads returned text', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ choices: [{ message: { content: 'question' } }] }) })
    vi.stubGlobal('fetch', fetch)
    expect(await mobileGeneration(config, 'prompt')).toBe('question')
    expect(fetch).toHaveBeenCalledWith('https://example.test/v1/chat/completions', expect.objectContaining({ body: JSON.stringify({ model: 'test', messages: [{ role: 'user', content: 'prompt' }], stream: false }) }))
  })
  it('reads nested Responses text and normalizes a full endpoint', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ output: [{ content: [{ type: 'output_text', text: 'result' }] }] }) })
    vi.stubGlobal('fetch', fetch)
    expect(await mobileGeneration({ ...config, protocol: 'responses', endpoint: 'https://example.test/v1/responses' }, 'prompt')).toBe('result')
    expect(fetch.mock.calls[0][0]).toBe('https://example.test/v1/responses')
  })
  it('reports HTTP and browser connection errors without echoing credentials', async () => {
    const fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 401 }).mockRejectedValueOnce(new TypeError('fetch failed'))
    vi.stubGlobal('fetch', fetch)
    await expect(mobileGeneration(config, 'prompt')).rejects.toThrow('HTTP 401')
    await expect(mobileGeneration(config, 'prompt')).rejects.toThrow('跨域')
  })
  it('uses Android HTTP without browser fetch and rejects unencrypted endpoints', async () => {
    native.enabled = true
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    native.post.mockResolvedValue({ status: 200, data: { choices: [{ message: { content: 'native result' } }] } })
    expect(await mobileGeneration(config, 'question')).toBe('native result')
    expect(native.post).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://example.test/v1/chat/completions', readTimeout: 180000, data: expect.objectContaining({ stream: false }) }))
    expect(fetch).not.toHaveBeenCalled()
    await expect(mobileGeneration({ ...config, endpoint: 'http://example.test/v1' }, 'question')).rejects.toThrow('HTTPS')
  })
  it('checks Android HTTP errors before parsing the model response', async () => {
    native.enabled = true
    native.post.mockResolvedValue({ status: 403, data: {} })
    await expect(mobileGeneration(config, 'question')).rejects.toThrow('HTTP 403')
  })
})
