<script setup lang="ts">
import { useLearningPlanStore } from '../stores/learningPlanStore'
import KnowledgeQuizWorkspace from './KnowledgeQuizWorkspace.vue'
import { computed } from 'vue'
import { ref,watch } from 'vue'
import { mvpChapter,MERGED_LEGACY_CHAPTERS } from '../data/mvpLessons'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import TutorialExample from './TutorialExample.vue'
import TutorialSampleCode from './TutorialSampleCode.vue'
import { useProblemStore } from '../stores/problemStore'
import { useResearchStore } from '../stores/researchStore'
import { saveTutorialAssets } from '../utils/researchFiles'
import { FOUNDATION_LESSONS } from '../data/foundationLessons'
import ResearchStatement from './ResearchStatement.vue'
import FoundationDemo from './FoundationDemo.vue'
import { useWorkbenchStore } from '../stores/workbenchStore'
import { openResearchPractice } from '../workbench/researchLayout'
import { tutorialLayout } from '../utils/tutorialLayout'
defineProps<{practice?:boolean}>()
const plans=useLearningPlanStore()
const lesson=computed(()=>FOUNDATION_LESSONS[plans.selectedCatalogId])
const workbench=useWorkbenchStore()
const chapter=computed(()=>mvpChapter(plans.selectedCatalogId)),full=ref(false)
const layout=computed(()=>tutorialLayout(full.value&&chapter.value?chapter.value.text.replace(/^# [^\n]+\n+/,''):lesson.value?.tutorial??'',full.value))
const legacyExample=computed(()=>TENSOR_LESSONS.find(item=>MERGED_LEGACY_CHAPTERS[item.id]===chapter.value?.id))
const exampleOpen=ref(false),samplesOpen=ref(false)
watch(()=>plans.selectedCatalogId,()=>{full.value=false;exampleOpen.value=false;samplesOpen.value=false;assetMessage.value=''})
const assetBusy=ref(false),assetMessage=ref('')
async function saveAssets(){if(!chapter.value||assetBusy.value)return;assetBusy.value=true;assetMessage.value='';try{assetMessage.value=`样例已保存（已有文件保留）：${await saveTutorialAssets(chapter.value,async(oldPath,newPath)=>{useProblemStore().workspacePathChanged(oldPath,newPath);workbench.workspacePathChanged(oldPath,newPath);await useResearchStore().workspacePathChanged(oldPath,newPath)})}`}catch(error){assetMessage.value=String(error)}finally{assetBusy.value=false}}
function navigate(event:MouseEvent){
  const anchor=(event.target as HTMLElement).closest('a'),href=anchor?.getAttribute('href')
  if(href?.startsWith('#knowledge:')||href?.startsWith('#practice:')){
    event.preventDefault();const [kind,id]=href.slice(1).split(':');plans.selectCatalog(id);full.value=false
    if(kind==='practice')openResearchPractice(workbench);else workbench.openLearning()
  }
}
</script>
<template>
  <article v-if="plans.selectedCatalog" class="curriculum-placeholder" :class="{'practice-node':practice}" @click="navigate">
    <nav v-if="!practice" aria-label="知识点路径">{{plans.selectedCatalog.module.stage==='common'?'基础通用知识':'拓展方向'}} · {{plans.selectedCatalog.module.name}}<template v-if="plans.selectedCatalog.group.name!==plans.selectedCatalog.module.name"> · {{plans.selectedCatalog.group.name}}</template></nav>
    <h1 v-if="!practice">{{full&&chapter?chapter.title:plans.selectedCatalog.topic.name}}</h1>
    <span v-if="!lesson&&!practice" class="status">{{practice?'题单待编写':'教程待编写'}}</span>
    <template v-if="lesson&&!practice">
      <div v-if="chapter" class="chapter-navigation"><span>{{chapter.title}}</span><button @click="full=!full">{{full?'仅看当前知识点':'阅读完整小章'}}</button></div>
      <ResearchStatement :key="lesson.id" :text="layout.body" />
      <FoundationDemo v-if="lesson.demo" :key="lesson.id" :kind="lesson.demo" />
      <section v-if="chapter?.assets.length" class="chapter-code">
        <h2>{{chapter.assets.some(asset=>asset.name.endsWith('.py'))?'本章教程代码':'本章样例文件'}}</h2>
        <template v-if="full"><TutorialSampleCode v-for="asset in chapter.assets.filter(item=>item.name.endsWith('.py'))" :key="asset.url" :asset="asset" /></template>
        <details v-else class="example-assets" @toggle="samplesOpen=($event.target as HTMLDetailsElement).open"><summary>本章示例与样例文件</summary><template v-if="samplesOpen"><TutorialSampleCode v-for="asset in chapter.assets.filter(item=>item.name.endsWith('.py'))" :key="asset.url" :asset="asset" /></template></details>
        <div class="asset-footer"><span>{{chapter.assets.map(asset=>asset.name).join('、')}}</span><button :disabled="assetBusy" @click="saveAssets">{{assetBusy?'正在保存…':'保存整章样例 / 整理旧目录'}}</button></div>
        <p v-if="assetMessage" role="status">{{assetMessage}}</p>
      </section>
      <section v-if="legacyExample" class="chapter-example">
        <header class="example-heading"><div><span class="section-label">动手练习</span><h2>本章教程例题</h2></div><button class="example-toggle" :aria-expanded="exampleOpen" aria-controls="chapter-example-content" @click="exampleOpen=!exampleOpen"><span :class="['codicon',exampleOpen?'codicon-chevron-up':'codicon-chevron-down']" aria-hidden="true" />{{exampleOpen?'收起例题':'展开例题'}}</button></header>
        <p class="example-objective">{{legacyExample.objective}}</p>
        <div v-if="exampleOpen" id="chapter-example-content" class="example-content"><TutorialExample :key="legacyExample.id" :lesson="legacyExample" /></div>
      </section>
      <hr class="chapter-divider" />
      <section v-if="layout.summary" class="chapter-summary"><h2>{{full?'本章总结':'复习小结'}}</h2><ResearchStatement :text="layout.summary" /></section>
      <section class="chapter-practice"><h2>课后习题</h2><template v-if="full"><a v-for="topic in plans.selectedCatalog.group.topics" :key="topic.id" class="chapter-practice-link" :href="`#practice:${topic.id}`">{{topic.name}}<span class="codicon codicon-arrow-right" aria-hidden="true" /></a></template><button v-else class="practice-link" @click="openResearchPractice(workbench)">开始本节固定练习 →</button></section>
    </template>
    <KnowledgeQuizWorkspace v-if="practice" :key="plans.selectedCatalog.topic.id" :lesson-id="plans.selectedCatalog.topic.id" />
  </article>
</template>
<style scoped>
.curriculum-placeholder{height:100%;overflow:auto;box-sizing:border-box;padding:32px;background:var(--color-bg-deep);color:var(--color-text-primary)}nav{font-size:12px;line-height:1.8;color:var(--color-accent-text)}h1{font-size:26px;line-height:1.5;margin:20px 0;overflow-wrap:anywhere}.status{display:inline-block;border:1px solid var(--color-border);border-radius:4px;padding:5px 9px;color:var(--color-text-muted);font-size:12px}
.practice-link{padding:12px 18px;margin:10px 0 20px;border:1px solid var(--color-accent);border-radius:5px;background:var(--color-accent-surface);color:var(--color-accent-text);cursor:pointer}
.chapter-navigation{display:flex;justify-content:space-between;gap:12px;margin-bottom:20px;color:var(--color-text-muted)}.chapter-navigation button{background:transparent;border:1px solid var(--color-border);border-radius:4px;padding:6px 10px;color:var(--color-accent-text);cursor:pointer}.example-assets{margin:20px 0}.example-assets summary{cursor:pointer;color:var(--color-accent-text)}.example-assets a{display:block;margin:8px;color:var(--color-accent-text)}

.chapter-code,.chapter-summary,.chapter-practice{margin:28px 0}.chapter-code h2,.chapter-example h2,.chapter-summary h2,.chapter-practice h2{font-size:20px;line-height:1.5;margin:0 0 16px}.chapter-example{border:1px solid var(--color-border);border-radius:10px;background:var(--color-bg-panel);padding:20px;margin:28px 0}.example-heading{display:flex;align-items:center;justify-content:space-between;gap:16px}.example-heading h2{margin:4px 0 0}.section-label{font-size:12px;color:var(--color-text-muted)}.example-toggle,.asset-footer button{display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border:1px solid var(--color-border);border-radius:5px;background:var(--color-bg-deep);color:var(--color-accent-text);cursor:pointer}.example-toggle:hover,.asset-footer button:hover{border-color:var(--color-accent)}.example-toggle:focus-visible{outline:2px solid var(--color-accent);outline-offset:3px}.example-objective{margin:16px 0 0;line-height:1.8}.example-content{margin-top:20px}.asset-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--color-text-muted)}.chapter-divider{border:0;border-top:1px solid var(--color-border);margin:32px 0}.curriculum-placeholder :deep(.exercise-statement hr){border:0;border-top:1px solid var(--color-border);margin:28px 0}.chapter-practice-link{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;margin:8px 0;border:1px solid var(--color-border);border-radius:6px;color:var(--color-accent-text);text-decoration:none;background:var(--color-bg-panel)}.chapter-practice-link:hover{border-color:var(--color-accent);background:var(--color-accent-surface)}
</style>



<style scoped>.curriculum-placeholder.practice-node{display:flex;flex-direction:column;overflow:hidden;padding:24px;height:100%;min-height:0}.practice-node>.knowledge-workspace{flex:1;min-height:0}@media(max-width:700px){.curriculum-placeholder.practice-node{padding:16px}}</style>
