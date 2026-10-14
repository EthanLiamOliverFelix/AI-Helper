<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { useAiStore } from '../stores/aiStore'
import { explainMentorSelection, SELECTION_EXPLANATION_QUESTION, type MentorSelection } from '../utils/mentorSelection'
import type { AiMessage } from '../types'
import ResearchStatement from './ResearchStatement.vue'
const props = defineProps<{ selection?: MentorSelection }>()
const ai = useAiStore(), current = ref<MentorSelection | null>(null), error = ref(''), busy = ref(false)
const messages = ref<AiMessage[]>([]), draft = ref('')
const title = computed(() => current.value?.text ?? '术语解释')
let request = 0, disposed = false, unlisten: UnlistenFn | undefined
async function explain(selection: MentorSelection, force = false) {
  if (!force && JSON.stringify(current.value) === JSON.stringify(selection)) return
  const token = ++request
  current.value = selection; draft.value = ''
  messages.value = [{ role: 'user', content: SELECTION_EXPLANATION_QUESTION, timestamp: Date.now() }]
  await respond(selection, token)
}
async function respond(selection: MentorSelection, token: number) {
  const history = messages.value.map(({ role, content }) => ({ role, content }))
  messages.value.push({ role: 'assistant', content: '', timestamp: Date.now() })
  const reply = messages.value[messages.value.length - 1]!
  error.value = ''; busy.value = true
  try {
    const result = await explainMentorSelection(selection, { endpoint: ai.endpoint, apiKey: ai.apiKey, model: ai.model, protocol: ai.protocol }, delta => {
      if (!disposed && token === request) reply.content += delta
    }, history)
    if (!disposed && token === request && !reply.content) reply.content = result.text
  } catch (cause) {
    if (!disposed && token === request) {
      error.value = String(cause)
      if (!reply.content) messages.value.pop()
    }
  }
  finally { if (!disposed && token === request) busy.value = false }
}
async function ask() {
  const question = draft.value.trim(), selection = current.value
  if (!question || busy.value || !selection) return
  messages.value.push({ role: 'user', content: question, timestamp: Date.now() })
  draft.value = ''
  await respond(selection, ++request)
}
watch(() => props.selection, selection => { if (selection) void explain(selection) }, { immediate: true })
onMounted(async () => {
  if (props.selection) return
  try {
    unlisten = await listen<MentorSelection>('mentor-explanation-selection', event => { void explain(event.payload) })
    if (disposed) { unlisten(); return }
    const selection = await invoke<MentorSelection | null>('get_mentor_explanation')
    if (selection && !disposed) void explain(selection)
  } catch (cause) { error.value = String(cause) }
})
onUnmounted(() => { disposed = true; request++; unlisten?.() })
</script>
<template>
  <section class="mentor-explanation">
    <header><span class="explanation-label"><i class="codicon codicon-sparkle" aria-hidden="true" />独立解释</span><small>不写入主对话</small></header>
    <div class="explanation-scroll">
      <p class="source">{{current?.sourceLabel}}</p>
      <blockquote>{{title}}</blockquote>
      <template v-for="(message, index) in messages" :key="index">
        <article v-if="index > 0" class="explanation-message" :class="`explanation-message--${message.role}`">
          <small>{{ message.role === 'user' ? '追问' : '导师' }}</small>
          <ResearchStatement v-if="message.content" :text="message.content" />
          <p v-else class="pending" role="status">正在思考…</p>
        </article>
      </template>
      <p v-if="error" class="explanation-error" role="alert">{{error}}</p>
    </div>
    <div class="explanation-composer">
      <textarea v-model="draft" :disabled="!current" rows="2" placeholder="继续追问；Ctrl + Enter 发送" aria-label="悬浮窗追问" @keydown.ctrl.enter.prevent="ask" />
      <button :disabled="busy || !current || !draft.trim()" @click="ask">{{ busy ? '生成中…' : '发送' }}</button>
    </div>
    <footer><span>{{busy?'正在生成…':'可拖动窗口标题栏移动，拖动边缘调整大小'}}</span><button :disabled="busy || !current" @click="current && explain(current,true)">重新解释</button></footer>
  </section>
</template>
<style scoped>
.explanation-scroll{overflow-anchor:none}
.explanation-message{margin-bottom:18px}.explanation-message>small{display:block;margin-bottom:6px}.explanation-message--user{padding:10px 12px;border-radius:7px;background:var(--color-bg-panel)}.explanation-composer{display:flex;align-items:flex-end;gap:8px;padding:12px 14px;border-top:1px solid var(--color-border)}.explanation-composer textarea{flex:1;min-width:0;min-height:54px;max-height:130px;resize:vertical;box-sizing:border-box;padding:9px 10px;border:1px solid var(--color-border);border-radius:6px;background:var(--color-bg-panel);color:var(--color-text-primary);font:inherit;line-height:1.5;outline:none}.explanation-composer textarea:focus{border-color:var(--color-accent)}.explanation-composer button{min-height:38px;color:var(--color-text-on-accent);background:var(--color-accent-strong)}
.mentor-explanation{height:100%;min-height:0;display:flex;flex-direction:column;background:var(--color-bg-deep);color:var(--color-text-primary);font:13px/1.7 var(--font-ui)}header{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:14px 18px;border-bottom:1px solid var(--color-border)}.explanation-label{display:flex;align-items:center;gap:7px;font-weight:600;color:var(--color-accent-text)}small,.source,footer span{color:var(--color-text-muted);font-size:11px}.explanation-scroll{flex:1;min-height:0;overflow:auto;padding:16px 18px;overflow-wrap:anywhere}.source{margin:0 0 12px}blockquote{white-space:pre-wrap;margin:0 0 18px;padding:10px 12px;border-left:3px solid var(--color-accent);background:var(--color-bg-panel);max-height:150px;overflow:auto}.pending{color:var(--color-text-muted)}.explanation-error{color:var(--color-danger)}footer{padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid var(--color-border)}button{white-space:nowrap;background:var(--color-bg-panel);color:var(--color-text-primary);border:1px solid var(--color-border);border-radius:5px;padding:6px 9px;cursor:pointer}button:disabled{opacity:.5;cursor:default}
</style>
