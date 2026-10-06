<script setup lang="ts">
import {computed,ref,onMounted} from 'vue'
import {usePaperStore} from '../stores/paperStore'
import {useWorkbenchStore} from '../stores/workbenchStore'
import {canMovePaper,type PaperEntry} from '../utils/paperReading'
const papers=usePaperStore(),workbench=useWorkbenchStore()
onMounted(()=>void papers.recover())
const search=ref(''),selected=ref<string[]>([]),bulk=ref(false),confirmDelete=ref(false),deleting=ref(false)
const closed=ref<string[]>([]),focus=ref(''),editing=ref<{id:string;parentId:string|null;name:string}|null>(null)
const destination=ref('')
const current=computed(()=>papers.data.entries.find(e=>e.id===focus.value))
const rows=computed(()=>{
  const rows:{entry:PaperEntry;depth:number}[]=[]
  function walk(parentId:string|null,depth:number){for(const entry of papers.data.entries.filter(e=>e.parentId===parentId)){
    if(!search.value||entry.name.toLowerCase().includes(search.value.toLowerCase())||entry.kind==='folder')rows.push({entry,depth})
    if(entry.kind==='folder'&&(search.value||!closed.value.includes(entry.id)))walk(entry.id,depth+1)
  }}
  walk(null,0);return rows
})
function open(entry:PaperEntry){focus.value=entry.id;if(entry.kind==='folder'){closed.value=closed.value.includes(entry.id)?closed.value.filter(id=>id!==entry.id):[...closed.value,entry.id]}else{papers.activeId=entry.id;workbench.openPapers(entry.id,entry.name)}}
async function importFiles(){const parent=current.value?.kind==='folder'?current.value.id:current.value?.parentId??null;const added=await papers.importFiles(parent);if(parent)closed.value=closed.value.filter(id=>id!==parent);if(added[0]){papers.activeId=added[0].id;workbench.openPapers(added[0].id,added[0].name)}}
function saveName(){if(!editing.value)return;const {id,name,parentId}=editing.value;if(name.trim()){if(id)papers.rename(id,name);else papers.folder(name,parentId)}editing.value=null}
function drop(event:DragEvent,parentId:string|null){const id=event.dataTransfer?.getData('application/x-ai-paper');if(id)papers.move(id,parentId)}
async function remove(){deleting.value=true;try{const ids=await papers.remove(selected.value);for(const group of [...workbench.groups])for(const tab of [...group.tabs])if(tab.kind==='paper'&&tab.paperId&&ids.includes(tab.paperId))await workbench.closeTab(group.id,tab.id);selected.value=selected.value.filter(id=>!ids.includes(id));confirmDelete.value=false}catch(e){papers.error=String(e)}finally{deleting.value=false}}
function shift(direction:number){const entry=current.value;if(!entry)return;const siblings=papers.data.entries.filter(e=>e.parentId===entry.parentId);const other=siblings[siblings.indexOf(entry)+direction];if(!other)return;const a=papers.data.entries.indexOf(entry),b=papers.data.entries.indexOf(other);[papers.data.entries[a],papers.data.entries[b]]=[papers.data.entries[b],papers.data.entries[a]]}
</script>
<template>
  <section class="paper-nav">
    <div class="tools"><button :disabled="papers.importing" @click="importFiles"><i class="codicon codicon-cloud-upload" />{{ papers.importing?'导入中…':'导入文档' }}</button><button title="新建文件夹" @click="editing={id:'',name:'',parentId:current?.kind==='folder'?current.id:current?.parentId??null}"><i class="codicon codicon-new-folder" /></button><button :class="{active:bulk}" title="批量管理" @click="bulk=!bulk;selected=[];confirmDelete=false"><i class="codicon codicon-checklist" /></button></div>
    <input v-model="search" class="search" placeholder="搜索论文" aria-label="搜索论文" />
    <div v-if="editing" class="editing"><input v-model="editing.name" autofocus aria-label="名称" @keydown.enter="saveName" @keydown.esc="editing=null" /><button @click="saveName">确定</button><button @click="editing=null">取消</button></div>
    <div v-if="bulk" class="bulk"><span>已选 {{selected.length}} 项</span><button :disabled="!selected.length||deleting" @click="confirmDelete=true">删除</button></div>
    <div v-if="confirmDelete" class="confirm">删除所选目录和分析记录；导入的文档副本会移入回收站，原文件保留。<button :disabled="deleting" @click="remove">{{deleting?'删除中…':'确认删除'}}</button><button :disabled="deleting" @click="confirmDelete=false">取消</button></div>
    <div class="tree" @dragover.prevent @drop.stop.prevent="drop($event,null)">
      <div v-for="{entry,depth} in rows" :key="entry.id" class="row" :class="{active:focus===entry.id||papers.activeId===entry.id}" :style="{paddingLeft:`${10+depth*16}px`}" draggable="true" @dragstart="$event.dataTransfer?.setData('application/x-ai-paper',entry.id)" @dragover.prevent @drop.stop.prevent="drop($event,entry.kind==='folder'?entry.id:entry.parentId)" @click="open(entry)">
        <input v-if="bulk" v-model="selected" type="checkbox" :value="entry.id" :aria-label="`选择 ${entry.name}`" @click.stop />
        <i class="codicon" :class="entry.kind==='folder'?(closed.includes(entry.id)?'codicon-folder':'codicon-folder-opened'):entry.format==='pdf'?'codicon-file-pdf':'codicon-file-text'" /><span :title="entry.name">{{entry.name}}</span>
      </div>
      <p v-if="!papers.data.entries.length" class="empty">导入 PDF、DOCX 或 Markdown 开始阅读</p>
    </div>
    <div v-if="current&&!bulk" class="actions"><span>{{current.name}}</span><div><button title="重命名" @click="editing={id:current.id,name:current.name,parentId:current.parentId}"><i class="codicon codicon-edit" /></button><button title="上移" @click="shift(-1)">↑</button><button title="下移" @click="shift(1)">↓</button></div><select v-model="destination" aria-label="移动到文件夹"><option value="">论文库根目录</option><option v-for="folder in papers.data.entries.filter(e=>e.kind==='folder'&&canMovePaper(papers.data.entries,current!.id,e.id))" :key="folder.id" :value="folder.id">{{folder.name}}</option></select><button @click="papers.move(current!.id,destination||null)">移动到</button></div>
    <p v-if="papers.error" class="error" role="alert">{{papers.error}}</p>
  </section>
</template>
<style scoped>
.paper-nav{height:100%;display:flex;flex-direction:column;min-height:0;color:var(--color-text-primary);font-size:13px}.tools{display:flex;gap:5px;padding:10px}.tools button:first-child{flex:1}.paper-nav button{border:1px solid var(--color-border);border-radius:4px;background:var(--color-bg-panel);color:var(--color-accent-text);padding:6px;cursor:pointer}.paper-nav button:disabled{opacity:.5;cursor:default}.search,.editing input,.actions select{min-width:0;box-sizing:border-box;background:var(--color-bg-control);color:var(--color-text-primary);border:1px solid var(--color-border);border-radius:4px;padding:6px}.search{margin:0 10px 8px}.tree{flex:1;overflow:auto;min-height:0;padding-bottom:40px}.row{height:32px;display:flex;align-items:center;gap:7px;cursor:pointer;padding-right:8px}.row:hover,.row.active{background:var(--color-accent-surface)}.row i{color:var(--color-accent-text)}.row span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.editing,.bulk{padding:6px 10px;display:flex;gap:5px}.editing input{flex:1}.bulk span{flex:1}.confirm,.error,.empty{padding:10px;line-height:1.6;white-space:pre-wrap}.confirm button{margin:6px}.error{color:var(--color-danger)}.actions{border-top:1px solid var(--color-border);padding:8px;display:flex;gap:5px;flex-wrap:wrap}.actions>span{width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.actions select{flex:1}.active{color:var(--color-accent-text)}
</style>
