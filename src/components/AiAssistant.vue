<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { invoke, isTauri } from '@tauri-apps/api/core'
import type { AiMessage } from '../types'
import { selectionPayload, type MentorSelection } from '../utils/mentorSelection'
import MentorExplanation from './MentorExplanation.vue'
import { useAiStore } from '../stores/aiStore'
import { useNoteStore } from '../stores/noteStore'
import DOMPurify from 'dompurify'
import { renderLuoguMarkdown } from '../utils/luoguMarkdown'
import { normalizeAiMarkdown } from '../utils/aiMarkdown'
import 'katex/dist/katex.min.css'

const ai = useAiStore()
const notes = useNoteStore()
const historyOpen = ref(false)
const historyMenu=ref<string|null>(null)
const messageMenu = ref<{ x: number; y: number; index: number } | null>(null)
const branchMenuOpen = ref(false)
const markdownPreview = ref<{ content: string; title: string } | null>(null)
const markdownNotice = ref('')
const importingNote = ref(false)
const sortedConversations = computed(() => [...ai.conversations].sort((a, b) => b.updatedAt - a.updatedAt))
function openMessageMenu(event: MouseEvent, index: number) {
  selectionMenu.value = null
  branchMenuOpen.value = false
  messageMenu.value = messageMenu.value?.index === index ? null : { index, x: Math.max(8, Math.min(event.clientX - 230, window.innerWidth - 250)), y: Math.max(8, Math.min(event.clientY, window.innerHeight - 160)) }
}
function showMarkdown() {
  const message = ai.messages[messageMenu.value?.index ?? -1]
  if (message) markdownPreview.value = { content: message.content, title: ai.activeConversation?.title ?? message.contextLabel ?? '导师回复' }
  markdownNotice.value = ''; messageMenu.value = null
}
async function copyMarkdown() {
  if (!markdownPreview.value) return
  try { await navigator.clipboard.writeText(markdownPreview.value.content); markdownNotice.value = '已复制全部 Markdown' }
  catch { markdownNotice.value = '复制失败，可在下方选取文字复制。' }
}
async function importMarkdownNote() {
  const preview = markdownPreview.value
  if (!preview || importingNote.value) return
  importingNote.value = true
  try {
    await notes.importMentorMarkdown(preview.title, preview.content)
    markdownNotice.value = '已导入笔记 · 未归档'
  } catch (cause) { markdownNotice.value = `导入失败：${String(cause)}` }
  finally { importingNote.value = false }
}
function createBranch(mode: 'history' | 'reply') {
  if (!messageMenu.value) return
  ai.branchConversation(messageMenu.value.index, mode)
  messageMenu.value = null
}
function openHistoryConversation(id: string) {
  const previous=ai.activeConversationId
  ai.openConversation(id)
  if(previous===id&&ai.activeConversationId===id)scrollToOpeningBottom()
  historyMenu.value=null;historyOpen.value = false
}
async function deleteHistoryConversation(id:string){
  try{
    if(typeof ai.deleteConversation!=='function')throw new Error('导师状态尚未更新，请重新打开应用后重试。')
    const deleted=await ai.deleteConversation(id)
    if(deleted)historyMenu.value=null
    else if(!ai.error)ai.error=ai.isSending?'回复正在生成，请等待完成后删除。':'当前记录未能删除，请重试。'
  }catch(cause){ai.error=`删除聊天记录失败：${cause instanceof Error?cause.message:String(cause)}`}
}
const experimentName = computed(() => ai.currentContext.label)
const messagesEl = ref<HTMLElement | null>(null)
function scrollToOpeningBottom(){
  const element=messagesEl.value
  if(element)element.scrollTop=element.scrollHeight
}
// Only opening/switching a conversation moves the viewport. Streamed content
// and additional messages never trigger this watcher.
watch(()=>ai.activeConversationId,scrollToOpeningBottom,{flush:'post'})
const composerEl = ref<HTMLTextAreaElement | null>(null)
const selectionMenu = ref<{x:number;y:number;selection:MentorSelection} | null>(null)
const floatingSelection = ref<MentorSelection | undefined>()
const floatingPosition = ref({x:80,y:60})
let dragOffset: {x:number;y:number} | null = null
function openSelectionMenu(event: MouseEvent, message: AiMessage) {
  const content = (event.target as HTMLElement).closest('.message__content')
  const selection = window.getSelection()
  if (!content || !selection || !content.contains(selection.anchorNode) || !content.contains(selection.focusNode) || !selection.toString().trim()) {
    selectionMenu.value = null; return
  }
  event.preventDefault()
  try {
    selectionMenu.value = {x:Math.max(8,Math.min(event.clientX,window.innerWidth-230)),y:Math.max(8,Math.min(event.clientY,window.innerHeight-105)),selection:selectionPayload(selection.toString(),message.contextLabel??ai.currentContext.label,message.content,ai.buildContext())}
  } catch (cause) { ai.error = String(cause) }
}
async function quoteSelection() {
  if (!selectionMenu.value) return
  ai.draftQuote = selectionMenu.value.selection
  selectionMenu.value = null
  await nextTick(); composerEl.value?.focus()
}
async function explainSelection() {
  const selected = selectionMenu.value?.selection
  selectionMenu.value = null
  if (!selected) return
  try {
    if (isTauri()) await invoke('open_mentor_explanation',{selection:selected})
    else floatingSelection.value = selected
  } catch (cause) { ai.error = String(cause) }
}
function dismissMenu(event: Event) {
  if (!(event.target as HTMLElement | null)?.closest?.('.history-more, .history-record-menu')) historyMenu.value=null
  if (!(event.target as HTMLElement | null)?.closest?.('.mentor-selection-menu')) selectionMenu.value = null
  if (!(event.target as HTMLElement | null)?.closest?.('.mentor-message-menu, .message-more')) messageMenu.value = null
}
function menuKeys(event: KeyboardEvent) { if (event.key === 'Escape') { if(historyMenu.value){historyMenu.value=null;return};selectionMenu.value = null; messageMenu.value = null; historyOpen.value = false; markdownPreview.value = null } }
function startFloatingDrag(event: PointerEvent) {
  if ((event.target as HTMLElement).closest('button') || event.button !== 0) return
  dragOffset={x:event.clientX-floatingPosition.value.x,y:event.clientY-floatingPosition.value.y}
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function moveFloating(event: PointerEvent) {
  if (dragOffset) floatingPosition.value={x:Math.max(0,Math.min(window.innerWidth-160,event.clientX-dragOffset.x)),y:Math.max(0,Math.min(window.innerHeight-40,event.clientY-dragOffset.y))}
}
onMounted(()=>{scrollToOpeningBottom();document.addEventListener('pointerdown',dismissMenu);document.addEventListener('keydown',menuKeys);window.addEventListener('resize',dismissMenu);messagesEl.value?.addEventListener('scroll',dismissMenu)})
onUnmounted(()=>{document.removeEventListener('pointerdown',dismissMenu);document.removeEventListener('keydown',menuKeys);window.removeEventListener('resize',dismissMenu);messagesEl.value?.removeEventListener('scroll',dismissMenu)})
function quickAsk(text: string) { ai.draft = text; ai.send() }
function renderMessage(content: string) {
  const html = renderLuoguMarkdown(normalizeAiMarkdown(content))
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, ADD_ATTR: ['target'] })
}
</script>

<template>
  <div class="ai-view">
    <header class="ai-header">
      <div class="ai-header__intro"><div class="ai-header__title"><h1>AI 科研导师</h1><span class="context-file" :title="experimentName" aria-live="polite"><small>当前上下文</small><b>{{ experimentName }}</b></span></div><p>{{ai.currentContext.knowledgeName?'上下文跟随知识点和所选题目切换；发送时使用当前内容。':'结合当前文件、代码与本地运行结果提供指导。'}}</p></div>
      <div class="ai-header-actions"><button :disabled="ai.isSending || ai.isDeletingConversation" @click="ai.newConversation">新对话</button><button :disabled="ai.isSending || ai.isDeletingConversation" @click="historyOpen = true">历史记录</button><button :disabled="ai.isSending || ai.isDeletingConversation" @click="ai.clear">清空当前记录</button></div>
    </header>
    <div class="ai-layout">
      <main class="chat">
        <div ref="messagesEl" class="chat__messages">
          <div v-if="!ai.messages.length" class="chat-empty"><strong>从哪里卡住了？</strong><p>你可以让我解释当前知识点、梳理题目思路，或检查相关代码。</p></div>
          <div v-if="!ai.messages.length" class="quick-actions">
            <button @click="quickAsk('结合当前知识点，推荐一个适合巩固的小实验，说明要观察什么现象、如何解释结果。')">推荐巩固实验</button>
            <button @click="quickAsk('检查我当前的代码，先只指出最可能的问题位置，不要直接重写代码。')">检查当前代码</button>
            <button @click="quickAsk('解释当前知识点需要哪些前置知识，并指出本题涉及的关键概念。')">分析知识缺口</button>
          </div>
          <article v-for="(message, index) in ai.messages" :key="index" class="message" :class="`message--${message.role}`">
            <div class="message__body" @contextmenu="openSelectionMenu($event,message)"><small v-if="message.contextLabel" class="message-context">{{message.contextLabel}}</small>
              <div v-if="message.content" class="message__content" v-html="renderMessage(message.content)" />
              <div v-else class="message__content message__content--thinking">正在思考…</div>
              <div v-if="message.role === 'assistant' && message.content" class="message-actions"><button class="message-more" aria-label="回复操作" :aria-expanded="messageMenu?.index === index" @click="openMessageMenu($event, index)">···</button></div>
            </div>
          </article>
        </div>
        <div v-if="ai.error" class="chat-error">{{ ai.error }}</div>
        <div v-if="ai.draftQuote" class="draft-quote"><div><small>引用 · {{ai.draftQuote.sourceLabel}}</small><p>{{ai.draftQuote.text}}</p></div><button aria-label="移除引用" @click="ai.draftQuote=null">×</button></div>
        <div class="composer">
          <textarea ref="composerEl" v-model="ai.draft" placeholder="描述你卡住的位置；Ctrl + Enter 发送" @keydown.ctrl.enter.prevent="ai.send" />
          <button :disabled="ai.isSending || ai.isDeletingConversation || (!ai.draft.trim() && !ai.draftQuote) || !ai.model.trim() || !ai.apiKey.trim()" @click="ai.send">发送</button>
        </div>
      </main>
    </div>
  </div>
  <Teleport to="body">
    <div v-if="historyOpen" class="mentor-dialog-backdrop" @click.self="historyOpen = false">
      <section class="mentor-history" role="dialog" aria-modal="true" aria-label="导师历史记录">
        <header><strong>历史记录</strong><button aria-label="关闭历史记录" @click="historyOpen = false">×</button></header>
        <button class="history-new" @click="ai.newConversation(); historyOpen = false">＋ 新对话</button>
        <p v-if="ai.error" class="history-error" role="alert">{{ai.error}}</p>
        <div class="mentor-history-list"><p v-if="!sortedConversations.length">暂无历史记录，发送第一个问题后自动保存。</p><article v-for="conversation in sortedConversations" :key="conversation.id" class="history-record" :class="{ active: conversation.id === ai.activeConversationId }"><button class="history-open" :disabled="ai.isSending||ai.isDeletingConversation" @click="openHistoryConversation(conversation.id)"><strong>{{ conversation.title }}</strong><small>{{ new Date(conversation.updatedAt).toLocaleString() }} · {{ conversation.messages.length }} 条消息</small><span>{{ conversation.messages.find(message => message.role === 'user')?.content.slice(0, 80) || '空白对话' }}</span></button><button class="history-more" @pointerdown.stop :disabled="ai.isSending||ai.isDeletingConversation" :aria-label="`${conversation.title} 的操作菜单`" aria-haspopup="menu" :aria-expanded="historyMenu===conversation.id" @click.stop="historyMenu=historyMenu===conversation.id?null:conversation.id">···</button><div v-if="historyMenu===conversation.id" class="history-record-menu" @pointerdown.stop role="menu" :aria-label="`${conversation.title} 的操作`"><button role="menuitem" :disabled="ai.isSending||ai.isDeletingConversation" @click.stop="deleteHistoryConversation(conversation.id)"><i class="codicon codicon-trash" aria-hidden="true" />{{ai.isDeletingConversation?'正在删除…':'删除'}}</button></div></article></div>
      </section>
    </div>
    <div v-if="messageMenu" class="mentor-message-menu mentor-selection-menu" role="menu" aria-label="回复操作" :style="{ left: `${messageMenu.x}px`, top: `${messageMenu.y}px` }">
      <button role="menuitem" @click="showMarkdown">复制 Markdown</button>
      <button role="menuitem" :disabled="ai.isSending || ai.isDeletingConversation" :aria-expanded="branchMenuOpen" @click="branchMenuOpen = !branchMenuOpen">创建聊天分支 <span>›</span></button>
      <div v-if="branchMenuOpen" class="mentor-branch-menu" :class="{ 'mentor-branch-menu--right': messageMenu.x < 280 }" role="menu" aria-label="聊天分支范围"><button role="menuitem" @click="createBranch('history')">复制全部上文，打开新聊天</button><button role="menuitem" @click="createBranch('reply')">只复制当前回复，打开新聊天</button></div>
    </div>
    <section v-if="markdownPreview" class="mentor-markdown-window" role="dialog" aria-label="Markdown 源代码">
      <header><strong>Markdown 源代码</strong><div><button @click="copyMarkdown">复制全部</button><button :disabled="importingNote" @click="importMarkdownNote">{{ importingNote ? '导入中…' : '导入笔记' }}</button><button aria-label="关闭 Markdown 窗口" @click="markdownPreview = null">×</button></div></header>
      <p v-if="markdownNotice" role="status">{{ markdownNotice }}</p>
      <textarea :value="markdownPreview.content" readonly aria-label="回复 Markdown 源代码" spellcheck="false" />
    </section>
    <div v-if="selectionMenu" class="mentor-selection-menu" role="menu" aria-label="选中文字操作" :style="{left:`${selectionMenu.x}px`,top:`${selectionMenu.y}px`}">
      <button role="menuitem" @click="quoteSelection">引用到对话</button><button role="menuitem" @click="explainSelection">在悬浮窗中解释</button>
    </div>
    <div v-if="floatingSelection" class="mentor-floating" role="dialog" aria-label="独立术语解释" :style="{left:`${floatingPosition.x}px`,top:`${floatingPosition.y}px`}">
      <header @pointerdown="startFloatingDrag" @pointermove="moveFloating" @pointerup="dragOffset=null" @lostpointercapture="dragOffset=null"><strong>术语解释</strong><button aria-label="关闭悬浮解释" @click="floatingSelection=undefined">×</button></header>
      <MentorExplanation :selection="floatingSelection" />
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.chat__messages { overflow-anchor: none; }
.ai-header-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; button { padding: 6px 10px; background: transparent; border: 1px solid var(--color-border-control); color: var(--color-text-soft); border-radius: 5px; cursor: pointer; &:disabled { opacity: .45; cursor: default; } } }
.message-actions { display: flex; justify-content: flex-end; margin-top: 14px; .message-more { padding: 2px 10px; border: 1px solid transparent; border-radius: 5px; background: transparent; color: var(--color-text-muted); font-size: 24px; line-height: 1; cursor: pointer; &:hover, &[aria-expanded='true'] { background: var(--color-bg-panel); border-color: var(--color-border-control); color: var(--color-text-primary); } &:disabled { opacity: .4; cursor: default; } } }
.mentor-message-menu > button { display: flex; align-items: center; justify-content: space-between; }
.mentor-branch-menu { position: absolute; right: calc(100% + 8px); top: 40px; width: 260px; padding: 5px; border: 1px solid var(--color-border); border-radius: 7px; background: var(--color-bg-panel); box-shadow: 0 8px 24px #0006; &--right { right: auto; left: calc(100% + 8px); } }
@media (max-width: 640px) { .mentor-branch-menu { position: static; width: auto; margin-top: 6px; padding-top: 6px; border: 0; border-top: 1px solid var(--color-border); border-radius: 0; box-shadow: none; } .ai-header { flex-wrap: wrap; } .ai-header__intro { flex-basis: 100%; } }
.mentor-dialog-backdrop { position: fixed; inset: 0; z-index: 13000; background: var(--color-overlay); display: flex; justify-content: flex-end; padding: 70px 24px 24px; }
.mentor-history { display: flex; flex-direction: column; width: min(420px, 100%); min-height: 0; border: 1px solid var(--color-border); border-radius: 10px; background: var(--color-bg-panel); color: var(--color-text-primary); box-shadow: 0 14px 40px #0008; header { display: flex; justify-content: space-between; align-items: center; padding: 16px; border-bottom: 1px solid var(--color-border); } button { cursor: pointer; color: inherit; } header button { background: transparent; border: 0; font-size: 24px; } .history-new { margin: 14px; padding: 10px; background: var(--color-accent-surface); border: 1px solid var(--color-accent); border-radius: 6px; } }
 .mentor-history-list { min-height: 0; overflow: auto; padding: 0 14px 14px; > p { color: var(--color-text-muted); font-size: 12px; line-height: 1.7; } }
.history-record { position:relative; margin-bottom:10px; border:1px solid var(--color-border); border-radius:7px; background:var(--color-bg-deep); &.active { border-color:var(--color-accent); } }
.history-open { display:flex; width:100%; flex-direction:column; gap:8px; padding:14px; border:0; border-radius:7px; background:transparent; text-align:left; strong { padding-right:34px; overflow-wrap:anywhere; } small,span { color:var(--color-text-muted); font-size:11px; } span { width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } }
.history-more { position:absolute; top:8px; right:8px; display:grid; place-items:center; width:30px; height:28px; border:0; border-radius:5px; background:transparent; font-size:22px; line-height:1; &:hover,&[aria-expanded=true] { background:var(--color-accent-surface); } }
.history-record-menu { position:absolute; z-index:2; top:38px; right:8px; min-width:110px; padding:5px; border:1px solid var(--color-border); border-radius:6px; background:var(--color-bg-panel); box-shadow:0 5px 14px #0005; button { display:flex; width:100%; align-items:center; gap:8px; padding:8px 12px; border:0; border-radius:4px; background:transparent; color:var(--color-danger); text-align:left; &:hover { background:var(--color-bg-hover); } } }
.history-error { padding:0 14px; font-size:12px; color:var(--color-danger); }
.history-open:disabled,.history-more:disabled,.history-record-menu button:disabled { opacity:.5; cursor:default; }

.mentor-markdown-window { position: fixed; z-index: 15000; left: 12vw; top: 12vh; width: 76vw; height: 70vh; min-width: 300px; min-height: 260px; max-width: 88vw; max-height: 85vh; resize: both; overflow: hidden; display: flex; flex-direction: column; border: 1px solid var(--color-border); border-radius: 9px; background: var(--color-bg-panel); color: var(--color-text-primary); box-shadow: 0 14px 40px #0008; header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding: 14px; border-bottom: 1px solid var(--color-border); > div { display: flex; gap: 8px; } button { border: 1px solid var(--color-border-control); border-radius: 5px; padding: 6px 10px; background: var(--color-bg-deep); color: inherit; cursor: pointer; } } > p { margin: 8px 14px 0; color: var(--color-accent-text); font-size: 12px; } textarea { flex: 1; min-height: 0; margin: 14px; padding: 12px; border: 1px solid var(--color-border-control); border-radius: 5px; resize: none; outline: none; background: var(--color-bg-deep); color: var(--color-text-primary); font: 13px/1.7 Consolas, monospace; } }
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
.message-context{display:block;margin-bottom:8px;font-size:10px;line-height:1.6;color:var(--color-text-muted);overflow-wrap:anywhere}.ai-header__title{flex-wrap:wrap}.context-file{max-width:100%;font-family:inherit}
.draft-quote{display:flex;gap:12px;align-items:flex-start;margin:0 24px 10px;padding:10px 12px;border-left:3px solid var(--color-accent);background:var(--color-bg-panel);border-radius:5px}.draft-quote>div{flex:1;min-width:0}.draft-quote small{color:var(--color-accent-text);font-size:11px}.draft-quote p{margin:5px 0 0;font-size:12px;white-space:pre-wrap;max-height:100px;overflow:auto}.draft-quote button{background:transparent;border:0;color:var(--color-text-muted);font-size:20px;cursor:pointer}
.mentor-selection-menu{position:fixed;z-index:12000;width:220px;padding:5px;border:1px solid var(--color-border);border-radius:7px;background:var(--color-bg-panel);box-shadow:0 8px 24px #0006}.mentor-selection-menu button{width:100%;padding:10px 12px;text-align:left;background:transparent;border:0;color:var(--color-text-primary);border-radius:4px;font-size:12px;cursor:pointer}.mentor-selection-menu button:hover,.mentor-selection-menu button:focus{background:var(--color-accent-surface);color:var(--color-accent-text);outline:none}.mentor-floating{position:fixed;z-index:15000;width:460px;height:520px;min-width:320px;min-height:280px;max-width:100vw;max-height:100vh;resize:both;overflow:hidden;display:flex;flex-direction:column;border:1px solid var(--color-border);border-radius:8px;box-shadow:0 14px 40px #0008;background:var(--color-bg-deep)}.mentor-floating>header{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--color-bg-panel);color:var(--color-text-primary);cursor:move;touch-action:none;user-select:none;font-size:12px}.mentor-floating>header button{border:0;background:transparent;color:var(--color-text-secondary);font-size:20px;cursor:pointer}.mentor-floating>.mentor-explanation{flex:1;height:auto;min-height:0}
</style>
