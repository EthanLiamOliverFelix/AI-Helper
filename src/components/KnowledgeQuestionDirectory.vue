<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GeneratedExercise } from '../utils/researchGeneration'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
const props=defineProps<{items:GeneratedExercise[]}>(),workspace=useResearchWorkspaceStore()
const items=computed(()=>props.items.filter(item=>item.source!=='builtin'))
const checked=ref<string[]>([]),busy=ref(false),confirm=ref(false),error=ref('')
watch(items,()=>{checked.value=checked.value.filter(id=>items.value.some(item=>item.id===id))})
async function act(direction?:number){
  if(busy.value||!checked.value.length)return
  busy.value=true;error.value=''
  try{
    if(direction===undefined){await workspace.removeExercises([...checked.value]);confirm.value=false}
    else{
      const order=items.value.map(item=>item.id),selected=new Set(checked.value)
      const indices=direction<0?order.map((_,i)=>i):order.map((_,i)=>i).reverse()
      for(const i of indices){const j=i+direction;if(selected.has(order[i])&&j>=0&&j<order.length&&!selected.has(order[j]))[order[i],order[j]]=[order[j],order[i]]}
      if(items.value[0])await workspace.reorderKnowledgeExercises(items.value[0].lessonId,order)
    }
  }catch(cause){error.value=String(cause)}finally{busy.value=false}
}
</script>
<template><section class="question-management"><div class="actions"><button :disabled="busy||!items.length" @click="checked=checked.length===items.length?[]:items.map(item=>item.id)">全选</button><button :disabled="busy||!checked.length" aria-label="上移所选题目" @click="act(-1)">↑</button><button :disabled="busy||!checked.length" aria-label="下移所选题目" @click="act(1)">↓</button><button :disabled="busy||!checked.length" @click="confirm=true">删除所选</button></div><div v-if="confirm"><p>删除所选题目？已创建的代码文件保留。</p><button :disabled="busy" @click="act()">确认删除</button><button @click="confirm=false">取消</button></div><label v-for="item in items" :key="item.id"><input v-model="checked" :disabled="busy" type="checkbox" :value="item.id" /><span>{{item.title}}</span></label><p v-if="!items.length">暂无可管理的自建题目。</p><p v-if="error" role="alert">{{error}}</p></section></template>
<style scoped>.question-management{padding:12px;overflow:auto;font-size:12px}.actions{display:flex;gap:5px;flex-wrap:wrap}label{display:flex;gap:8px;padding:12px 0;line-height:1.7}label span{overflow-wrap:anywhere;min-width:0}button{border:1px solid var(--color-border);border-radius:4px;padding:5px 7px;background:transparent;color:var(--color-accent-text);cursor:pointer}button:disabled{opacity:.4}p{font-size:12px;color:var(--color-text-muted);line-height:1.8}input{accent-color:var(--color-accent)}</style>
