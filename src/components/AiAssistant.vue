<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useAiStore } from '../stores/aiStore'
import DOMPurify from 'dompurify'
import { renderLuoguMarkdown } from '../utils/luoguMarkdown'
import { normalizeAiMarkdown } from '../utils/aiMarkdown'
import { experimentContextTitle } from '../workbench/researchTabTitle'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import { useProblemStore } from '../stores/problemStore'
import 'katex/dist/katex.min.css'

const ai = useAiStore()
const problems = useProblemStore()
const workspace = useResearchWorkspaceStore()
const experimentName = computed(() => experimentContextTitle(problems.draftPath, problems.currentProblem?.title || problems.contextFileName, workspace.data.exercises))
const messagesEl = ref<HTMLElement | null>(null)
watch(
  () => [ai.messages.length, ai.messages[ai.messages.length - 1]?.content.length],
  async () => { await nextTick(); messagesEl.value?.scrollTo({ top: messagesEl.value.scrollHeight, behavior: 'smooth' }) },
)
function quickAsk(text: string) { ai.draft = text; ai.send() }
function renderMessage(content: string) {
  const html = renderLuoguMarkdown(normalizeAiMarkdown(content))
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, ADD_ATTR: ['target'] })
}
</script>

<template>
  <div class="ai-view">
    <header class="ai-header">
      <div class="ai-header__intro"><div class="ai-header__title"><h1>AI 科研导师</h1><span class="context-file" :title="experimentName"><small>当前上下文</small><b>{{ experimentName }}</b></span></div><p>结合当前学习节点、代码与本地运行结果提供指导。</p></div>
      <button @click="ai.clear">清空对话</button>
    </header>
    <div class="ai-layout">
      <main class="chat">
        <div ref="messagesEl" class="chat__messages">
          <div v-if="!ai.messages.length" class="chat-empty"><strong>从哪里卡住了？</strong><p>你可以让我解释张量维度、给一个实现提示，或检查当前代码中的梯度问题。</p></div>
          <div v-if="!ai.messages.length" class="quick-actions">
            <button @click="quickAsk('结合当前 Tensor 学习节点，给我一个适合巩固的小实验，并说明要观察什么现象、如何解释结果。')">推荐巩固实验</button>
            <button @click="quickAsk('检查我当前的代码，先只指出最可能的问题位置，不要直接重写代码。')">检查当前代码</button>
            <button @click="quickAsk('解释当前学习节点需要哪些前置知识，重点说明张量维度和梯度关系。')">分析知识缺口</button>
          </div>
          <article v-for="(message, index) in ai.messages" :key="index" class="message" :class="`message--${message.role}`">
            <div class="message__body">
              <div v-if="message.content" class="message__content" v-html="renderMessage(message.content)" />
              <div v-else class="message__content message__content--thinking">正在思考…</div>

            </div>
          </article>
        </div>
        <div v-if="ai.error" class="chat-error">{{ ai.error }}</div>
        <div class="composer">
          <textarea v-model="ai.draft" placeholder="描述你卡住的位置；Ctrl + Enter 发送" @keydown.ctrl.enter.prevent="ai.send" />
          <button :disabled="ai.isSending || !ai.draft.trim() || !ai.model.trim() || !ai.apiKey.trim()" @click="ai.send">发送</button>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
.ai-view { flex: 1; height: 100%; min-width: 0; background: var(--color-bg-deep); color: var(--color-text-primary); display: flex; flex-direction: column; }
.ai-header { display: flex; justify-content: space-between; align-items: center; gap: 18px; padding: 22px 28px; border-bottom: 1px solid var(--color-bg-subtle); &__intro { min-width: 0; flex: 1; } &__title { display: flex; min-width: 0; align-items: center; gap: 14px; } h1 { flex: 0 0 auto; margin: 0 0 4px; font-size: 23px; } p { margin: 0; color: var(--color-text-muted); font-size: 12px; } > button { flex: 0 0 auto; background: transparent; border: 1px solid var(--color-border-control); color: var(--color-text-soft); border-radius: 4px; padding: 6px 10px; cursor: pointer; } }
.context-file { display: flex; min-width: 0; max-width: min(500px, 48vw); align-items: center; gap: 7px; overflow: hidden; padding: 6px 10px; border: 1px solid var(--color-tone-3f5363); border-radius: 5px; background: var(--color-tone-202a31); color: var(--color-tone-c7e7fb); font: 11px Consolas, monospace; white-space: nowrap; small { flex: 0 0 auto; color: var(--color-tone-7895a8); font: 9px 'Segoe UI', sans-serif; } b { min-width: 0; overflow: hidden; font-weight: 400; text-overflow: ellipsis; } }
.ai-layout { flex: 1; display: flex; min-height: 0; }
.ai-settings { width: 285px; padding: 20px; border-right: 1px solid var(--color-bg-subtle); overflow-y: auto; h2 { margin: 0 0 12px; font-size: 13px; color: var(--color-tone-ccc); } label { display: block; margin-bottom: 11px; color: var(--color-text-muted); font-size: 11px; } input, select { width: 100%; margin-top: 5px; padding: 8px; border: 1px solid var(--color-border); border-radius: 4px; background: var(--color-bg-app); color: var(--color-text-strong); outline: none; } input:focus, select:focus { border-color: var(--color-accent); } }
.privacy { padding: 8px; border-radius: 4px; background: var(--color-bg-panel); color: var(--color-text-muted); font-size: 10px; line-height: 1.5; }
.levels { display: flex; flex-direction: column; gap: 6px; margin-bottom: 18px; button { padding: 8px 10px; text-align: left; border: 1px solid var(--color-border); background: var(--color-bg-app); color: var(--color-text-secondary); border-radius: 5px; cursor: pointer; span { display: block; color: var(--color-text-faint); font-size: 10px; margin-top: 2px; } } button.active { border-color: var(--color-accent); background: var(--color-selection); color: var(--color-text-on-accent); span { color: var(--color-text-secondary); } } }
.context-card { display: flex; flex-direction: column; gap: 5px; padding: 10px; border-left: 3px solid var(--color-success); background: var(--color-bg-panel); font-size: 11px; span { color: var(--color-text-muted); } }
.chat { flex: 1; display: flex; flex-direction: column; min-width: 0; }.chat__messages { flex: 1; overflow-y: auto; padding: 24px max(24px, calc((100% - 760px)/2)); }.chat-empty { margin: 15vh auto; max-width: 480px; text-align: center; color: var(--color-text-muted); strong { color: var(--color-text-strong); font-size: 18px; } p { line-height: 1.7; } }
.message { max-width: 760px; margin: 0 auto 24px; &__content { min-width: 0; font: 13px/1.65 'Segoe UI', sans-serif; word-break: break-word; } &--user .message__content { padding: 14px 16px; border-radius: 10px; background: var(--color-bg-panel); } &--assistant .message__content { padding: 4px 0; background: transparent; } }
.message__body { min-width: 0; }
.message__content :deep(ul), .message__content :deep(ol) { margin: 9px 0; padding-inline-start: 1.8em; list-style-position: outside; }
.message__content :deep(ul) { list-style-type: disc; }
.message__content :deep(ol) { list-style-type: decimal; }
.message__content :deep(ul ul) { list-style-type: circle; }
.message__content :deep(ul ul ul) { list-style-type: square; }
.message__content :deep(li) { display: list-item; padding-inline-start: .2em; margin: .35em 0; }
.message__content :deep(li::marker) { color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.message__content :deep(li > p) { margin: .35em 0; }
.message__content :deep(li > ul), .message__content :deep(li > ol) { margin: .35em 0; }
.message__content :deep(p) { margin: 0 0 9px; }.message__content :deep(p:last-child) { margin-bottom: 0; }.message__content :deep(pre) { overflow: auto; margin: 9px 0; padding: 10px; border: 1px solid var(--color-tone-3a3a3a); border-radius: 5px; background: var(--color-bg-deep); font: 12px/1.5 Consolas, monospace; white-space: pre; }.message__content :deep(code) { padding: 1px 4px; border-radius: 3px; background: var(--color-bg-deep); font-family: Consolas, monospace; }.message__content :deep(pre code) { padding: 0; background: transparent; }.message__content :deep(table) { width: 100%; border-collapse: collapse; }.message__content :deep(th), .message__content :deep(td) { padding: 5px 8px; border: 1px solid var(--color-border-strong); }.message__content :deep(blockquote) { margin: 8px 0; padding-left: 10px; border-left: 3px solid var(--color-accent); color: var(--color-text-soft); }.message__content :deep(.katex-display) { overflow-x: auto; overflow-y: hidden; padding: 4px 0; }
.quick-actions { max-width: 620px; margin: -11vh auto 30px; display: flex; justify-content: center; gap: 7px; button { padding: 7px 10px; border: 1px solid var(--color-border-control); border-radius: 5px; background: var(--color-bg-panel); color: var(--color-text-secondary); font-size: 11px; cursor: pointer; } button:hover { border-color: var(--color-accent); } }
.chat-error { margin: 0 24px 8px; padding: 8px 10px; background: var(--color-tone-3a1b1b); color: var(--color-danger); border-radius: 4px; font-size: 11px; }
.composer { display: flex; gap: 8px; padding: 14px max(24px, calc((100% - 760px)/2)); border-top: 1px solid var(--color-bg-subtle); textarea { flex: 1; min-height: 62px; max-height: 160px; resize: vertical; padding: 10px; background: var(--color-bg-panel); color: var(--color-text-strong); border: 1px solid var(--color-border-control); border-radius: 6px; outline: none; } textarea:focus { border-color: var(--color-accent); } button { width: 76px; border: 0; border-radius: 6px; background: var(--color-accent-strong); color: var(--color-text-on-accent); cursor: pointer; } button:disabled { opacity: .4; cursor: not-allowed; } }
</style>
