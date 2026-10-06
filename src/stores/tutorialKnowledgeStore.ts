import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getDataCenterValue,saveDataCenterValue } from '../dataCenter'
import { requestResearchGeneration } from '../utils/researchGeneration'
import type { ResearchLesson } from '../data/researchCurriculum'
import type { ResearchTutorial } from '../data/researchTutorials'
import { KNOWLEDGE_VERSION,knowledgeChunks,knowledgeExtractionPrompt,knowledgeSynthesisPrompt,parseKnowledgeContent,tutorialKnowledgeKey,tutorialKnowledgeSource,type TutorialKnowledge,type KnowledgeContent } from '../utils/tutorialKnowledge'

export const useTutorialKnowledgeStore=defineStore('tutorial-knowledge',()=>{
  const saved=getDataCenterValue<{records?:Record<string,TutorialKnowledge>}>('tutorial-knowledge',{})
  const records=ref<Record<string,TutorialKnowledge>>(saved.records??{})
  const status=ref<Record<string,{busy:boolean;phase:'extract'|'synthesize'|'ready'|'error';completed:number;total:number;error:string}>>({})
  const requests=new Map<string,Promise<TutorialKnowledge>>()
  const latest=new Map<string,string>()
  const latestSources=new Map<string,string>()
  let writes=Promise.resolve()
  async function cachedFor(lesson:ResearchLesson,tutorial:ResearchTutorial){
    const record=records.value[lesson.id]
    return record?.version===KNOWLEDGE_VERSION&&record.sourceKey===await tutorialKnowledgeKey(tutorialKnowledgeSource(lesson,tutorial))?record:undefined
  }
  function persist(record:TutorialKnowledge){
    const operation=writes.catch(()=>{}).then(async()=>{
      if(latest.get(record.lessonId)!==record.sourceKey)return
      const next={...records.value,[record.lessonId]:record}
      await saveDataCenterValue('tutorial-knowledge',{version:KNOWLEDGE_VERSION,records:next})
      if(latest.get(record.lessonId)===record.sourceKey)records.value=next
    });writes=operation;return operation
  }
  async function ensure(lesson:ResearchLesson,tutorial:ResearchTutorial):Promise<TutorialKnowledge>{
    // Freeze the source before any await so edits during extraction cannot contaminate its cache.
    const source=tutorialKnowledgeSource(lesson,tutorial)
    latestSources.set(lesson.id,source)
    const snapshot=JSON.parse(source) as {name:string;explanation:string;prerequisites:string[];tutorial:ResearchTutorial}
    const frozen={...lesson,...snapshot}
    const key=await tutorialKnowledgeKey(source),id=lesson.id,requestKey=`${id}:${key}`
    if(latestSources.get(id)!==source)throw new Error('教程已更新，请使用新版摘要。')
    latest.set(id,key)
    const isCurrent=()=>latest.get(id)===key&&latestSources.get(id)===source
    const cached=records.value[id]
    if(cached?.sourceKey===key&&cached.version===KNOWLEDGE_VERSION){status.value[id]={busy:false,phase:'ready',completed:0,total:0,error:''};return cached}
    const pending=requests.get(requestKey);if(pending)return pending
    let chunks:string[]
    try{chunks=knowledgeChunks(frozen,snapshot.tutorial)}catch(error){status.value[id]={busy:false,phase:'error',completed:0,total:0,error:String(error)};throw error}
    const operation=(async()=>{
      const progress={busy:true,phase:'extract' as 'extract'|'synthesize'|'ready'|'error',completed:0,total:chunks.length,error:''}
      status.value[id]=progress
      try{
        const parts:KnowledgeContent[]=[]
        for(const chunk of chunks){parts.push(parseKnowledgeContent(await requestResearchGeneration(knowledgeExtractionPrompt(chunk))));if(!isCurrent())throw new Error('教程已更新，正在为新版本提取摘要。');status.value[id].completed=parts.length}
        status.value[id].phase='synthesize'
        const content=parseKnowledgeContent(await requestResearchGeneration(knowledgeSynthesisPrompt(parts)))
        if(!content.concepts.length||!content.competencies.length)throw new Error('知识摘要缺少核心概念或掌握目标，请重试。')
        if(!isCurrent())throw new Error('教程已更新，请使用新版摘要。')
        const record:TutorialKnowledge={...content,lessonId:id,sourceKey:key,version:KNOWLEDGE_VERSION,createdAt:Date.now(),sources:snapshot.tutorial.sections.map((section,index)=>({section:index+1,title:section.title}))}
        await persist(record)
        if(!isCurrent())throw new Error('教程已更新，请使用新版摘要。')
        status.value[id].phase='ready'
        return record
      }catch(error){if(isCurrent()){status.value[id].phase='error';status.value[id].error=String(error)}throw error}
      finally{if(isCurrent())status.value[id].busy=false;requests.delete(requestKey)}
    })()
    requests.set(requestKey,operation);return operation
  }
  return {records,status,ensure,cachedFor}
})
