import { isTauri, invoke } from '@tauri-apps/api/core'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
export interface MobileModelConfig { endpoint: string; model: string; apiKey: string; protocol: 'responses' | 'chat_completions' }
export async function mobileGeneration(config: MobileModelConfig, prompt: string) {
  if (!config.model.trim() || !config.apiKey.trim()) throw new Error('请先在“我的”中配置导师模型。')
  const url = new URL(config.endpoint)
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('模型地址必须为 HTTP 或 HTTPS。')
  if (isTauri()) {
    const result = await invoke<{ text: string }>('ai_chat', { ...config, assistanceLevel: 'full', messages: [{ role: 'user', content: prompt }], context: '生成科研学习内容，按用户请求返回 JSON。', previousResponseId: null, requestTimeoutSeconds: 180 })
    return result.text
  }
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 180000)
  try {
    const responses = config.protocol === 'responses'
    const endpoint = config.endpoint.replace(/\/$/, '').replace(/\/(responses|chat\/completions)$/, '')
    const data = responses ? { model: config.model, input: prompt, stream: false } : { model: config.model, messages: [{ role: 'user', content: prompt }], stream: false }
    if (Capacitor.isNativePlatform()) {
      if (url.protocol !== 'https:') throw new Error('安卓版本的模型接口请使用 HTTPS 地址。')
      const result = await CapacitorHttp.post({ url: `${endpoint}/${responses ? 'responses' : 'chat/completions'}`, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` }, data, connectTimeout: 20000, readTimeout: 180000, responseType: 'json' })
      if (result.status < 200 || result.status >= 300) throw new Error(`模型接口返回 HTTP ${result.status}，请检查地址、密钥和模型。`)
      return responseText(result.data, responses)
    }
    const result = await fetch(`${endpoint}/${responses ? 'responses' : 'chat/completions'}`, { method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` }, body: JSON.stringify(responses ? { model: config.model, input: prompt, stream: false } : { model: config.model, messages: [{ role: 'user', content: prompt }], stream: false }) })
    if (!result.ok) throw new Error(`模型接口返回 HTTP ${result.status}，请检查地址、密钥和模型。`)
    const body = await result.json()
    return responseText(body, responses)
  } catch (cause) {
    if (controller.signal.aborted) throw new Error('生成超时，请稍后重试或缩小学习范围。')
    if (cause instanceof TypeError) throw new Error(Capacitor.isNativePlatform() ? '模型接口连接失败，请检查网络和 HTTPS 服务地址。' : '模型接口连接失败。网页预览需要接口允许跨域访问，请检查网络或使用支持浏览器访问的服务。')
    throw cause
  } finally { clearTimeout(timer) }
}
function responseText(body: any, responses: boolean) {
  const text = responses ? body.output_text ?? body.output?.flatMap((item: any) => item.content ?? []).filter((item: any) => item.type === 'output_text').map((item: any) => item.text).join('\n') : body.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) throw new Error('模型没有返回文本内容。')
  return text
}
