<script setup lang="ts">
import {computed,defineAsyncComponent,onBeforeUnmount,onMounted,ref,watch} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import DOMPurify from 'dompurify'
import {usePaperStore} from '../stores/paperStore'
import {useWorkbenchStore} from '../stores/workbenchStore'
import {renderLuoguMarkdown} from '../utils/luoguMarkdown'
import {normalizeAiMarkdown} from '../utils/aiMarkdown'
import {type PaperScope} from '../utils/paperReading'
import PaperAiPanel from './PaperAiPanel.vue'
import 'katex/dist/katex.min.css'
const props=defineProps<{paperId?:string}>()
const papers=usePaperStore(),workbench=useWorkbenchStore()
const PaperPdfReader=defineAsyncComponent(()=>import('./PaperPdfReader.vue'))
const loading=ref(false),error=ref(''),selection=ref(''),scope=ref<PaperScope>('current'),panel=ref(true),search=ref('')
const body=ref<HTMLElement|null>(null),textBody=ref<HTMLElement|null>(null)
const entry=computed(()=>papers.data.entries.find(e=>e.id===props.paperId)),doc=computed(()=>props.paperId?papers.documents[props.paperId]:undefined)
const blocks=computed(()=>doc.value?.blocks??[])
const currentId=computed({get:()=>papers.data.positions[props.paperId??'']??blocks.value[0]?.id??'',set:(id:string)=>{if(props.paperId)papers.data.positions[props.paperId]=id;selection.value='';if(scope.value==='selection')scope.value='current';textBody.value?.scrollTo(0,0)}})
const block=computed(()=>blocks.value.find(b=>b.id===currentId.value)??blocks.value[0])
const index=computed(()=>blocks.value.findIndex(b=>b.id===block.value?.id))
const matches=computed(()=>search.value.trim()?blocks.value.filter(b=>b.text.toLowerCase().includes(search.value.trim().toLowerCase())):[])
function html(text:string){return DOMPurify.sanitize(renderLuoguMarkdown(normalizeAiMarkdown(text)))}
async function load(){if(!props.paperId)return;loading.value=true;error.value='';try{await papers.load(props.paperId);if(!blocks.value.some(b=>b.id===currentId.value))currentId.value=blocks.value[0]?.id??''}catch(e){error.value=String(e)}finally{loading.value=false}}
watch(()=>props.paperId,load,{immediate:true})
onMounted(()=>{if(props.paperId)papers.retain(props.paperId);void papers.recover()})
onBeforeUnmount(()=>{if(props.paperId)papers.release(props.paperId)})
function chooseSelection(){const selected=window.getSelection();if(selected?.rangeCount&&body.value?.contains(selected.getRangeAt(0).commonAncestorContainer)){const text=selected.toString().trim();if(text){selection.value=text;scope.value='selection';panel.value=true}}}
function jump(id:string){if(blocks.value.some(b=>b.id===id))currentId.value=id}
function pages(count:number){if(!doc.value)return;for(let n=1;n<=count;n++)if(!blocks.value.some(b=>b.page===n))doc.value.blocks.push({id:`page:${n}`,page:n,label:`第 ${n} 页`,text:''});doc.value.blocks.sort((a,b)=>(a.page??0)-(b.page??0));if(!currentId.value)currentId.value=blocks.value[0]?.id??''}
function pageText(page:number,text:string){const target=blocks.value.find(b=>b.page===page);if(target&&!target.text.trim())target.text=text}
async function original(){if(!props.paperId)return;try{await invoke('open_paper_source',{id:props.paperId})}catch(e){error.value=String(e)}}
async function importFiles(){const added=await papers.importFiles();if(added[0])workbench.openPapers(added[0].id,added[0].name)}
</script>
<template>
  <section v-if="!paperId" class="paper-welcome"><i class="codicon codicon-file-pdf" /><h2>论文阅读</h2><p>导入文档，在原文旁翻译、提问，并将结果保存到科研笔记。</p><button :disabled="papers.importing" @click="importFiles">导入 PDF / DOCX / Markdown</button><p v-if="papers.error" class="error">{{papers.error}}</p></section>
  <section v-else class="paper-workspace" @pointerdown.capture="papers.activeId=paperId">
    <header><strong>{{entry?.name??'论文'}}</strong><button @click="original">打开原文件</button><button :class="{active:panel}" @click="panel=!panel"><i class="codicon codicon-sparkle" /> AI 辅助</button></header>
    <p v-if="error" class="error" role="alert">{{error}} <button v-if="!doc" @click="load">重新加载</button></p>
    <div v-if="loading" class="loading" role="status">正在解析文档…</div>
    <div v-else-if="doc" class="paper-layout" :class="{'with-ai':panel}">
      <div ref="body" class="reading" @mouseup="chooseSelection" @keyup="chooseSelection">
        <div class="navigation"><button :disabled="index<=0" @click="currentId=blocks[index-1].id">‹</button><select v-model="currentId" aria-label="页码或章节"><option v-for="part in blocks" :key="part.id" :value="part.id">{{part.label}}</option></select><button :disabled="index>=blocks.length-1" @click="currentId=blocks[index+1].id">›</button><span>{{index+1}} / {{blocks.length}}</span></div>
        <div class="search"><input v-model="search" placeholder="搜索文档正文" aria-label="搜索文档正文" /><select v-if="search.trim()" aria-label="搜索结果" @change="jump(($event.target as HTMLSelectElement).value)"><option value="">{{matches.length}} 页 / 节匹配</option><option v-for="part in matches" :key="part.id" :value="part.id">{{part.label}}</option></select></div>
        <p v-if="doc.warning" class="warning">{{doc.warning}}</p>
        <PaperPdfReader v-if="doc.pdf" :data="doc.pdf" :page="block?.page??1" @pages="pages" @text="pageText" @error="error=$event" />
        <div v-else ref="textBody" class="text-reading"><article class="paper-markdown" v-html="html(block?.text??'未解析到正文')" /></div>
      </div>
      <PaperAiPanel v-if="panel" :paper-id="paperId" :current-id="block?.id??''" :selection="selection" v-model:scope="scope" @jump="jump" />
    </div>
  </section>
</template>
<style scoped>
.paper-workspace{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--color-text-primary);container-type:inline-size;font:14px var(--font-ui)}header{display:flex;align-items:center;gap:8px;padding:12px;border-bottom:1px solid var(--color-border)}header>strong{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.paper-workspace button,.paper-welcome button{cursor:pointer;border:1px solid var(--color-border);border-radius:5px;padding:6px 10px;background:var(--color-bg-panel);color:var(--color-text-primary);font:inherit}button:disabled{opacity:.5;cursor:default!important}.primary,.active{color:var(--color-accent-text)!important;background:var(--color-accent-surface)!important}.paper-layout{display:flex;flex:1;min-height:0;overflow:hidden}.reading{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0}.navigation,.search{display:flex;gap:6px;align-items:center;padding:8px 12px}.navigation select{flex:1;min-width:0}.search input{flex:1;min-width:0}input,select,textarea{box-sizing:border-box;background:var(--color-bg-control);color:var(--color-text-primary);border:1px solid var(--color-border);padding:7px;border-radius:4px;font:inherit}.text-reading{flex:1;min-height:0;overflow:auto}.paper-markdown{padding:18px 24px;font-size:17px;line-height:1.9;overflow-wrap:anywhere}.paper-markdown :deep(p){margin:0 0 1em}.paper-markdown :deep(h1){font-size:1.65em}.paper-markdown :deep(h2){font-size:1.35em}.paper-markdown :deep(code){font-family:Consolas,monospace;color:var(--color-accent-text)}.paper-markdown :deep(pre){overflow:auto;padding:12px;background:var(--color-bg-deep)}.paper-markdown :deep(a){color:var(--color-accent-text)}.paper-markdown :deep(table){border-collapse:collapse;max-width:100%;display:block;overflow:auto}.paper-markdown :deep(td),.paper-markdown :deep(th){border:1px solid var(--color-border);padding:5px}.paper-markdown :deep(img){max-width:100%}.warning,.error{margin:0;padding:10px 12px;font-size:12px;line-height:1.6;white-space:pre-wrap}.warning{color:var(--color-text-muted)}.error{color:var(--color-danger)}.loading{padding:24px;color:var(--color-text-muted)}small{color:var(--color-text-muted)}.paper-welcome{height:100%;display:grid;align-content:center;justify-items:center;text-align:center;padding:20px;box-sizing:border-box;color:var(--color-text-primary)}.paper-welcome>i{font-size:42px;color:var(--color-accent-text)}.paper-welcome p{color:var(--color-text-secondary);line-height:1.8}@container (max-width:720px){.paper-layout.with-ai{flex-direction:column;overflow:auto}.with-ai .reading{flex:0 0 65%;min-height:300px}}
</style>
