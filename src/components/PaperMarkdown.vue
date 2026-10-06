<script setup lang="ts">
import {nextTick,onBeforeUnmount,ref,watch} from 'vue'
import DOMPurify from 'dompurify'
import {renderLuoguMarkdown} from '../utils/luoguMarkdown'
import {normalizeAiMarkdown} from '../utils/aiMarkdown'
import 'katex/dist/katex.min.css'
const props=defineProps<{content:string}>()
const emit=defineEmits<{rendered:[];source:[paperId:string,blockId:string]}>()
const rendered=ref('');let timer:ReturnType<typeof setTimeout>|undefined
function render(){try{rendered.value=DOMPurify.sanitize(renderLuoguMarkdown(normalizeAiMarkdown(props.content)))}catch{rendered.value='<p>'+props.content.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>')+'</p>'}void nextTick(()=>emit('rendered'))}
watch(()=>props.content,()=>{if(!timer)timer=setTimeout(()=>{timer=undefined;render()},70)},{immediate:true})
onBeforeUnmount(()=>clearTimeout(timer))
function openSource(event:MouseEvent){
  const link=(event.target as Element)?.closest('a')
  const href=link?.getAttribute('href')
  if(!href?.startsWith('#paper='))return
  event.preventDefault()
  const params=new URLSearchParams(href.slice(1)),paperId=params.get('paper'),blockId=params.get('source')
  if(paperId&&blockId)emit('source',paperId,blockId)
}
</script>
<template><div class="paper-markdown-output" @click="openSource" v-html="rendered" /></template>
<style scoped>
.paper-markdown-output{font-size:15px;line-height:1.85;overflow-wrap:anywhere}.paper-markdown-output :deep(p){margin:0 0 1em}.paper-markdown-output :deep(h1){font-size:1.5em}.paper-markdown-output :deep(h2){font-size:1.3em}.paper-markdown-output :deep(h3){font-size:1.12em}.paper-markdown-output :deep(h1),.paper-markdown-output :deep(h2),.paper-markdown-output :deep(h3){margin:1em 0 .5em}.paper-markdown-output :deep(code){font-family:Consolas,monospace;color:var(--color-accent-text)}.paper-markdown-output :deep(pre){overflow:auto;padding:12px;background:var(--color-bg-deep);border:1px solid var(--color-border);border-radius:6px}.paper-markdown-output :deep(pre code){white-space:pre;overflow-wrap:normal}.paper-markdown-output :deep(table){display:block;max-width:100%;overflow:auto;border-collapse:collapse;margin:12px 0}.paper-markdown-output :deep(th),.paper-markdown-output :deep(td){border:1px solid var(--color-border);padding:6px 10px}.paper-markdown-output :deep(blockquote){border-left:3px solid var(--color-accent);margin-left:0;padding-left:12px;color:var(--color-text-secondary)}.paper-markdown-output :deep(a){color:var(--color-accent-text)}.paper-markdown-output :deep(img){max-width:100%}.paper-markdown-output :deep(.katex-display){overflow:auto;padding:4px 0}.paper-markdown-output :deep(ul),.paper-markdown-output :deep(ol){padding-left:24px}
</style>
