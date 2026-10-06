<script setup lang="ts">
import { computed,ref } from 'vue'
import type { GeneratedExercise } from '../utils/researchGeneration'
import { useResearchWorkspaceStore } from '../stores/researchWorkspaceStore'
import ResearchStatement from './ResearchStatement.vue'
const props=defineProps<{exercise:GeneratedExercise}>(),workspace=useResearchWorkspaceStore()
const record=computed(()=>workspace.data.toolEvidence?.[props.exercise.id])
const text=ref(record.value?.text??''),error=ref(''),busy=ref(false)
const unchanged=computed(()=>!!record.value&&text.value===record.value.text)
async function save(){busy.value=true;error.value='';try{await workspace.saveToolEvidence(props.exercise.id,text.value)}catch(e){error.value=String(e)}finally{busy.value=false}}
async function confirm(event:Event){busy.value=true;error.value='';try{await workspace.setExerciseCompleted(props.exercise.id,(event.target as HTMLInputElement).checked)}catch(e){error.value=String(e)}finally{busy.value=false}}
</script>
<template><section class="tool-evidence"><p>请在自己的专用练习目录完成真实操作，记录文件路径、正文、终端命令与输出。这里保存证据说明，按验收表自评核对；不会自动审核截图或电脑文件。</p><textarea v-model="text" rows="9" maxlength="18000" aria-label="工具任务操作证据" placeholder="记录实际操作与结果，支持 Markdown。请省略无关的个人路径信息。" /><button :disabled="busy" @click="save">保存操作证据</button><p v-if="record">证据已保存{{unchanged?'':'，当前修改尚未保存'}}。</p><template v-if="record"><details><summary>验收表与核对依据</summary><ResearchStatement :text="exercise.toolTask!.rubric" /></details><label><input type="checkbox" :disabled="busy||!unchanged" :checked="unchanged&&workspace.data.completedExercises.includes(exercise.id)" @change="confirm" />已按验收表核对真实操作（自评完成）</label><ResearchStatement :text="record.text" /></template><p v-if="error" role="alert">{{error}}</p></section></template>
<style scoped>.tool-evidence{margin:20px 0;line-height:1.8}.tool-evidence textarea{box-sizing:border-box;width:100%;padding:12px;background:var(--color-bg-panel);color:var(--color-text-primary);border:1px solid var(--color-border);border-radius:5px;font:inherit;resize:vertical}.tool-evidence button{margin:12px 0}.tool-evidence summary{cursor:pointer;color:var(--color-accent-text)}.tool-evidence label{display:block;margin:16px 0}[role=alert]{color:var(--color-danger)}</style>
