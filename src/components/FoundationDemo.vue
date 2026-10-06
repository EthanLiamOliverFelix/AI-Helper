<script setup lang="ts">
import { computed,ref } from 'vue'
defineProps<{kind:'files'|'signed'}>()
const filename=ref('notes.txt'),draft=ref('第一版：这是一份学习笔记。'),saved=ref(draft.value),message=ref('')
const dirty=computed(()=>draft.value!==saved.value)
function save(){saved.value=draft.value;message.value='模拟文件已保存。'}
function reopen(){draft.value=saved.value;message.value='已从保存版本重新读取，未保存的修改已放弃。'}
function rename(){filename.value=filename.value.endsWith('.pdf')?'notes.txt':'notes.pdf';message.value='只改变了名称，正文与格式没有自动转换。'}
const start=ref(2),delta=ref(-5),result=computed(()=>start.value+delta.value)
const ticks=Array.from({length:41},(_,i)=>i-20)
function point(value:number){return 30+(value+20)*15}
</script>
<template>
  <section class="foundation-demo" aria-label="应用实验">
    <h2>{{kind==='files'?'文件保存模拟':'收支与数轴实验'}}</h2>
    <template v-if="kind==='files'">
      <p>页面中的虚拟文件，可安全尝试编辑、保存和重新读取。</p>
      <div class="file-heading"><code>{{filename}}</code><span>{{dirty?'有未保存修改':'与保存版本一致'}}</span></div>
      <label>编辑区<textarea v-model="draft" maxlength="2000" rows="4" /></label>
      <div class="actions"><button @click="save">保存模拟文件</button><button @click="reopen">从已保存版本重新打开</button><button @click="rename">切换 txt / pdf 扩展名</button></div>
      <h3>已保存内容</h3><pre>{{saved||'（空文件）'}}</pre>
      <p role="status">{{message}}</p>
    </template>
    <template v-else>
      <p>收入为正，支出为负；负余额表示欠款。拖动滑块观察加法。</p>
      <div class="controls"><label>原余额 {{start}} 元<input v-model.number="start" type="range" min="-10" max="10" /></label><label>变化量 {{delta>0?'+':''}}{{delta}} 元<input v-model.number="delta" type="range" min="-10" max="10" /></label></div>
      <svg viewBox="0 0 660 160" role="img" :aria-label="`从 ${start} 移动 ${delta}，到达 ${result}`">
        <line x1="30" y1="85" x2="630" y2="85" class="axis" />
        <g v-for="tick in ticks" :key="tick"><line :x1="point(tick)" y1="80" :x2="point(tick)" y2="90" class="axis" /><text v-if="tick%5===0" :x="point(tick)" y="110" text-anchor="middle">{{tick}}</text></g>
        <line :x1="point(start)" y1="55" :x2="point(result)" y2="55" class="move" /><text :x="(point(start)+point(result))/2" y="35" text-anchor="middle">{{delta>0?'向右':delta<0?'向左':'不移动'}} {{Math.abs(delta)}} 单位</text>
        <circle :cx="point(start)" cy="85" r="5" class="initial" /><circle :cx="point(result)" cy="85" r="6" class="result" />
        <text :x="point(start)" y="135" text-anchor="middle">起点 {{start}}</text><text :x="point(result)" y="155" text-anchor="middle">终点 {{result}}</text>
      </svg>
      <p class="equation">{{start}} + ({{delta}}) = {{result}}</p>
      <p>新余额的相反数为 {{-result}}；绝对值为 {{Math.abs(result)}}，表示终点到零的距离。蓝点是起点，绿点是终点。</p>
    </template>
  </section>
</template>
<style scoped>
.foundation-demo{padding:20px;border:1px solid var(--color-border);border-radius:8px;background:var(--color-bg-panel);margin:24px 0;line-height:1.8}h2{font-size:19px;margin:0 0 12px}h3{font-size:14px}p{font-size:13px}label{display:flex;flex-direction:column;gap:6px;font-size:13px}textarea{color:var(--color-text-primary);background:var(--color-bg-deep);border:1px solid var(--color-border);padding:12px;border-radius:5px;resize:vertical;font:inherit}input{accent-color:var(--color-accent)}.file-heading{display:flex;justify-content:space-between;gap:12px;margin:12px 0;font-size:12px}.file-heading span{color:var(--color-text-muted)}.actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}button{padding:8px 12px;background:var(--color-bg-deep);border:1px solid var(--color-border);border-radius:4px;color:var(--color-accent-text);cursor:pointer}button:hover{border-color:var(--color-accent)}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--color-bg-deep);padding:12px}.controls{display:grid;grid-template-columns:1fr 1fr;gap:16px}svg{display:block;width:100%;margin-top:20px;overflow:visible}text{font-size:12px;fill:var(--color-text-secondary)}.axis{stroke:var(--color-text-muted)}.move{stroke:#73d49a;stroke-width:3}.initial{fill:#62b8f3}.result{fill:#73d49a}.equation{font-size:20px;font-family:var(--font-code);text-align:center}
</style>
