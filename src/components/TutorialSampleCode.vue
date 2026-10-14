<script setup lang="ts">
import { computed,defineAsyncComponent,onMounted,ref } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { useSettingsStore } from '../stores/settingsStore'
import { PYTHON_EDITOR_OPTIONS } from '../utils/pythonEditor'
const props=defineProps<{asset:{name:string;url:string}}>()
const InlineEditor=defineAsyncComponent(()=>import('@guolao/vue-monaco-editor').then(module=>module.VueMonacoEditor))
const settings=useSettingsStore(),source=ref(''),code=ref(''),loading=ref(true),error=ref(''),busy=ref(false)
const result=ref<{status:string;output:string}|null>(null),executed=ref('')
const changed=computed(()=>result.value&&code.value!==executed.value)
const options=computed(()=>({...PYTHON_EDITOR_OPTIONS,automaticLayout:true,fontSize:14,fontFamily:"'Cascadia Code', 'Fira Code', Consolas, monospace",minimap:{enabled:false},scrollBeyondLastLine:false,wordWrap:'on' as const,padding:{top:14,bottom:14},lineNumbers:'on' as const,ariaLabel:`${props.asset.name} 示例代码`}))
const editorHeight=computed(()=>`${Math.min(500,Math.max(220,source.value.split('\n').length*22+28))}px`)
onMounted(async()=>{
  try{const response=await fetch(props.asset.url);if(!response.ok)throw new Error('无法读取示例代码');const text=await response.text();const {configureMonaco}=await import('../monaco');configureMonaco();source.value=text;code.value=text}
  catch(reason){error.value=String(reason)}finally{loading.value=false}
})
async function run(){
  if(busy.value||!code.value.trim())return
  busy.value=true;error.value='';result.value=null;executed.value=code.value
  try{result.value=await invoke('run_tutorial_code',{code:executed.value,interpreter:settings.toolchainPaths.pythonInterpreter})}
  catch(reason){error.value=String(reason)}finally{busy.value=false}
}
</script>
<template>
  <section class="tutorial-code-cell" :aria-label="`可运行示例 ${asset.name}`">
    <header><strong>{{asset.name}}</strong><span>Python · 每次独立运行</span></header>
    <p v-if="loading" role="status">正在加载代码…</p>
    <template v-else-if="source">
      <div class="sample-editor" :style="{height:editorHeight}"><InlineEditor :value="code" language="python" :theme="settings.resolvedTheme==='dark'?'vs-dark':'vs'" :options="options" @change="(value:string)=>code=value" /></div>
      <div class="actions"><button :disabled="busy||!code.trim()" @click="run"><span class="codicon codicon-play" aria-hidden="true" /> {{busy?'正在运行…':'运行示例'}}</button><button :disabled="busy||code===source" @click="code=source">恢复原示例</button></div>
      <p class="environment">使用设置中的 Python 环境；代码修改仅保留在当前页面。</p>
    </template>
    <p v-if="error" role="alert">{{error}}</p>
    <div v-if="result" class="output" aria-live="polite"><div>{{result.status==='completed'?'运行完成':result.status==='failed'?'运行报错':'运行已停止'}}<span v-if="changed"> · 代码已修改，请重新运行</span></div><pre>{{result.output||'（没有输出；可用 print 查看结果）'}}</pre></div>
  </section>
</template>
<style scoped>
.tutorial-code-cell{margin:16px 0;border:1px solid var(--color-border);border-radius:7px;overflow:hidden;background:var(--color-bg-panel)}header{display:flex;justify-content:space-between;gap:12px;padding:12px 14px;flex-wrap:wrap}header span,.environment{font-size:12px;color:var(--color-text-muted)}.sample-editor{min-width:0;resize:vertical;overflow:hidden;min-height:180px;border-top:1px solid var(--color-border);border-bottom:1px solid var(--color-border)}.actions{display:flex;gap:10px;padding:12px 14px 0}button{display:flex;align-items:center;gap:5px;padding:7px 12px;border:1px solid var(--color-border);border-radius:4px;background:var(--color-bg-deep);color:var(--color-accent-text);cursor:pointer}button:disabled{opacity:.5;cursor:default}p{margin:10px 14px}.output{border-top:1px solid var(--color-border);padding:12px 14px;font-size:12px}.output pre{font:13px/1.7 var(--font-code);white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:0}.output span{color:var(--color-text-muted)}
</style>
