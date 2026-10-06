<script setup lang="ts">
import {onBeforeUnmount,onMounted,ref,watch} from 'vue'
import {getDocument,GlobalWorkerOptions,TextLayer,type PDFDocumentProxy,type RenderTask,type PDFDocumentLoadingTask} from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import './paperTextLayer.css'
GlobalWorkerOptions.workerSrc=workerUrl
const props=defineProps<{data:string;page:number}>()
const emit=defineEmits<{pages:[count:number];text:[page:number,text:string];error:[message:string]}>()
const host=ref<HTMLElement|null>(null),surface=ref<HTMLElement|null>(null),scale=ref(1),loading=ref(true)
let doc:PDFDocumentProxy|undefined,task:PDFDocumentLoadingTask|undefined,render:RenderTask|undefined,textLayer:TextLayer|undefined,observer:ResizeObserver|undefined,revision=0,alive=true
async function draw(){
  if(!doc||!host.value||!surface.value)return
  const requested=++revision;render?.cancel();textLayer?.cancel();loading.value=true
  try{
    const pageNumber=Math.max(1,Math.min(props.page,doc.numPages));const page=await doc.getPage(pageNumber)
    if(requested!==revision||!alive)return
    const base=page.getViewport({scale:1}),width=Math.max(240,host.value.clientWidth-32)
    const viewport=page.getViewport({scale:width/base.width*scale.value}),ratio=Math.min(window.devicePixelRatio||1,2)
    const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width*ratio);canvas.height=Math.ceil(viewport.height*ratio);canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`
    const layer=document.createElement('div');layer.className='textLayer';layer.style.setProperty('--scale-round-x','1px');layer.style.setProperty('--scale-round-y','1px');layer.style.setProperty('--total-scale-factor',String(viewport.scale));layer.style.width=`${viewport.width}px`;layer.style.height=`${viewport.height}px`
    surface.value.replaceChildren(canvas,layer);surface.value.style.width=`${viewport.width}px`;surface.value.style.height=`${viewport.height}px`
    const current=page.render({canvas,canvasContext:canvas.getContext('2d')!,viewport,transform:[ratio,0,0,ratio,0,0]});render=current;await current.promise
    if(requested!==revision||!alive)return
    const text=await page.getTextContent();if(requested!==revision||!alive)return
    textLayer=new TextLayer({container:layer,viewport,textContentSource:text});await textLayer.render()
    emit('text',pageNumber,text.items.map(item=>'str'in item?`${item.str}${item.hasEOL?'\n':' '}`:'').join(''))
  }catch(e){if(requested===revision&&alive&&String(e).indexOf('cancel')<0)emit('error',String(e))}finally{if(requested===revision)loading.value=false}
}
async function load(){
  const requested=++revision;doc=undefined;render?.cancel();textLayer?.cancel();const previous=task;task=undefined;await previous?.destroy()
  if(!alive||requested!==revision)return
  try{const bytes=Uint8Array.from(atob(props.data),c=>c.charCodeAt(0));const assetRoot=new URL(import.meta.env.DEV?'/node_modules/pdfjs-dist/':'pdfjs/',document.baseURI).href;const loadingTask=getDocument({data:bytes,cMapUrl:`${assetRoot}cmaps/`,cMapPacked:true,standardFontDataUrl:`${assetRoot}standard_fonts/`,wasmUrl:`${assetRoot}wasm/`});task=loadingTask;const pdf=await loadingTask.promise;if(!alive||requested!==revision){await loadingTask.destroy();return}doc=pdf;emit('pages',pdf.numPages);await draw()}catch(e){if(alive&&requested===revision){loading.value=false;emit('error',String(e))}}
}
watch(()=>props.data,load)
watch([()=>props.page,scale],draw)
onMounted(()=>{observer=new ResizeObserver(()=>{if(doc)void draw()});if(host.value)observer.observe(host.value);void load()})
onBeforeUnmount(()=>{alive=false;revision++;observer?.disconnect();render?.cancel();textLayer?.cancel();void task?.destroy()})
</script>
<template><div class="pdf-reader"><div class="pdf-tools"><button @click="scale=Math.max(.5,scale-.1)" aria-label="缩小 PDF">−</button><span>{{Math.round(scale*100)}}%</span><button @click="scale=Math.min(3,scale+.1)" aria-label="放大 PDF">+</button><button @click="scale=1">适应宽度</button><span v-if="loading" role="status">渲染中…</span></div><div ref="host" class="pdf-scroll"><div ref="surface" class="pdf-page" /></div></div></template>
<style scoped>.pdf-reader{display:flex;flex-direction:column;min-height:0;flex:1}.pdf-tools{display:flex;gap:8px;align-items:center;padding:8px;color:var(--color-text-secondary);font-size:12px}.pdf-tools button{border:1px solid var(--color-border);background:var(--color-bg-panel);color:var(--color-text-primary);border-radius:3px;padding:4px 8px;cursor:pointer}.pdf-scroll{overflow:auto;min-height:0;flex:1;background:var(--color-bg-deep);padding:16px;box-sizing:border-box}.pdf-page{position:relative;margin:auto;background:white;box-shadow:0 2px 8px #0005;line-height:1}:deep(canvas){display:block}</style>
