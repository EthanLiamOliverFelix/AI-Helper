import {beforeEach,describe,expect,it,vi} from 'vitest'
import {createPinia,setActivePinia} from 'pinia'
import {getDataCenterValue} from '../dataCenter'
import {invoke} from '@tauri-apps/api/core'
import {usePaperStore} from './paperStore'
import {useAiStore} from './aiStore'
import {normalizeWorkbenchState,useWorkbenchStore} from './workbenchStore'
import type {PaperDocument} from '../utils/paperReading'
vi.mock('@tauri-apps/api/core',()=>({invoke:vi.fn(),Channel:class {onmessage=(_event:{delta:string})=>{}}}))
vi.mock('../dataCenter',()=>({getDataCenterValue:vi.fn((_key:string,fallback:unknown)=>fallback),saveDataCenterValue:vi.fn(async()=>{})}))
const doc=(id:string):PaperDocument=>({source:{id,name:id,format:'md',version:'v1'},blocks:[{id:'section:1',label:'Introduction',page:null,text:`${id} Intro`},{id:'section:2',label:'Method',page:null,text:`${id} Method`}],pdf:null,warning:''})
function seed(){const papers=usePaperStore();for(const id of ['p','q']){papers.data.entries.push({...doc(id).source,kind:'paper',parentId:null});papers.documents[id]=doc(id)}return papers}
beforeEach(()=>{
  setActivePinia(createPinia());vi.mocked(invoke).mockReset();vi.mocked(getDataCenterValue).mockImplementation((_key,fallback)=>fallback)
  const ai=useAiStore();Object.assign(ai,{endpoint:'https://mentor.test',model:'mentor',apiKey:'secret',translationEndpoint:'https://translate.test',translationModel:'translate',translationApiKey:'secret'})
  vi.mocked(invoke).mockImplementation(async command=>{if(command==='list_papers')return [];if(command==='ai_chat_stream')return {text:'Answer'};return undefined})
})
describe('independent paper analysis',()=>{
  it.each(['outline','formulas','innovations'] as const)('extracts sources and synthesizes %s with the mentor model',async task=>{
    const papers=seed();let count=0
    vi.mocked(invoke).mockImplementation(async(command,args)=>{
      if(command!=='ai_chat_stream')return []
      count++;const channel=(args as {onEvent:{onmessage:(event:{delta:string})=>void}}).onEvent
      channel.onmessage({delta:count===3?'## 综合报告':'分段依据'})
      return {text:count===3?'## 综合报告':'分段依据'}
    })
    await papers.analyze('p',task,'full','section:1','','关注假设')
    const result=papers.data.results.p[0]
    expect(result).toMatchObject({task,status:'done',summary:'## 综合报告',summaryCompleted:true})
    expect(result.parts.every(p=>p.completed)).toBe(true)
    const calls=vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream')
    expect(calls).toHaveLength(3)
    expect(calls[2][1]).toMatchObject({endpoint:'https://mentor.test',model:'mentor'})
    const request=calls[2][1] as {messages:{content:string}[]}
    expect(request.messages[0].content).toContain('#paper=p&source=section%3A1')
    expect(request.messages[0].content).toContain('关注假设')
    await papers.analyze('p',task,'full','section:1','','关注假设')
    expect(vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream')).toHaveLength(3)
  })
  it('stops during synthesis, preserves partial text and retries only the report',async()=>{
    const papers=seed();let count=0,finish!:(value:unknown)=>void,stream!:{onmessage:(event:{delta:string})=>void}
    vi.mocked(invoke).mockImplementation(async(command,args)=>{
      if(command!=='ai_chat_stream')return []
      if(++count<3)return {text:'已提取依据'}
      stream=(args as {onEvent:typeof stream}).onEvent
      return new Promise(resolve=>{finish=resolve})
    })
    const pending=papers.analyze('p','outline','full','section:1','','')
    await vi.waitFor(()=>expect(stream).toBeDefined());stream.onmessage({delta:'部分综合报告'})
    papers.stop('p');stream.onmessage({delta:'迟到内容'});finish({text:'迟到内容'});await pending
    const result=papers.data.results.p[0]
    expect(result).toMatchObject({status:'stopped',summary:'部分综合报告'})
    vi.mocked(invoke).mockImplementation(async command=>command==='ai_chat_stream'?{text:'完整综合报告'}:[])
    await papers.analyze('p','outline','full','section:1','','',result.id)
    expect(result).toMatchObject({status:'done',summary:'完整综合报告',summaryCompleted:true})
    expect(vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream')).toHaveLength(4)
    await papers.deleteResult('p',result.id);expect(papers.data.results.p).toEqual([])
  })
  it('retains extracted evidence on synthesis failure and can delete a running report',async()=>{
    const papers=seed();let count=0
    vi.mocked(invoke).mockImplementation(async command=>{if(command!=='ai_chat_stream')return [];if(++count===3)throw new Error('network');return {text:'依据'}})
    await papers.analyze('p','innovations','full','section:1','','')
    const result=papers.data.results.p[0];expect(result.status).toBe('error');expect(result.parts.every(p=>p.completed)).toBe(true)
    let finish!:(value:unknown)=>void
    vi.mocked(invoke).mockImplementation(async command=>command==='ai_chat_stream'?new Promise(resolve=>{finish=resolve}):[])
    const pending=papers.analyze('p','innovations','full','section:1','','',result.id)
    await vi.waitFor(()=>expect(finish).toBeDefined());await papers.deleteResult('p',result.id);finish({text:'late'});await pending
    expect(papers.data.results.p).toEqual([]);expect(papers.busy.p).toBe(false)
  })
  it('restores saved conversations and turns interrupted responses into stopped messages',()=>{
    const papers=seed();const conversation=papers.newConversation('p');conversation.title='Saved title';conversation.titleState='pending';
    conversation.messages.push({id:'u',role:'user',content:'Question',createdAt:1,status:'done',error:'',sources:[]},{id:'a',role:'assistant',content:'partial',createdAt:2,status:'running',error:'',sources:[]})
    const snapshot=JSON.parse(JSON.stringify(papers.data))
    vi.mocked(getDataCenterValue).mockImplementation((key,fallback)=>key==='paper-library'?snapshot:fallback)
    setActivePinia(createPinia());const restored=usePaperStore()
    expect(restored.data.activeConversations.p).toBe(conversation.id)
    expect(restored.data.conversations.p[0]).toMatchObject({title:'Saved title',titleState:'fallback'})
    expect(restored.data.conversations.p[0].messages[1]).toMatchObject({content:'partial',status:'stopped'})
    expect(restored.busy.p).toBeUndefined()
  })
  it('updates translated Markdown during streaming and does not append the final body twice',async()=>{
    const papers=seed();let finish!:(value:unknown)=>void;let stream!:{onmessage:(event:{delta:string})=>void}
    vi.mocked(invoke).mockImplementation(async(command,args)=>{if(command==='list_papers')return [];if(command==='ai_chat_stream'){stream=(args as {onEvent:typeof stream}).onEvent;return new Promise(resolve=>{finish=resolve})}return undefined})
    const pending=papers.analyze('p','translation','current','section:1','','')
    await vi.waitFor(()=>expect(stream).toBeDefined())
    stream.onmessage({delta:'## 方法\n\n'});stream.onmessage({delta:'这是翻译。'})
    expect(papers.data.results.p[0].parts[0].answer).toBe('## 方法\n\n这是翻译。')
    expect(papers.data.results.p[0].status).toBe('running')
    finish({text:'## 方法\n\n这是翻译。'});await pending
    expect(papers.data.results.p[0].parts[0]).toMatchObject({answer:'## 方法\n\n这是翻译。',completed:true})
  })
  it('streams a multi-turn conversation, names it with AI and keeps new conversations isolated',async()=>{
    const papers=seed();const conversation=papers.newConversation('p')
    vi.mocked(invoke).mockImplementation(async(command,args)=>{
      if(command==='list_papers')return []
      if(command==='ai_chat')return {text:'模型方法与假设'}
      if(command==='ai_chat_stream'){const channel=(args as {onEvent:{onmessage:(event:{delta:string})=>void}}).onEvent;channel.onmessage({delta:'**模型回答**'});return {text:'**模型回答**'}}
      return undefined
    })
    await papers.sendQuestion('p',conversation.id,'这个模型的假设是什么？','current','section:1','')
    await vi.waitFor(()=>expect(conversation.title).toBe('模型方法与假设'))
    await papers.sendQuestion('p',conversation.id,'假设不成立会怎样？','current','section:2','')
    const requests=vi.mocked(invoke).mock.calls.filter(([command])=>command==='ai_chat_stream')
    const messages=(requests[1][1] as {messages:{role:string;content:string}[]}).messages
    expect(messages.map(m=>m.role)).toEqual(['user','assistant','user'])
    expect(messages[0].content).toContain('这个模型的假设是什么');expect(messages[1].content).toBe('**模型回答**');expect(messages[2].content).toContain('Markdown')
    expect(conversation.messages).toHaveLength(4)
    const fresh=papers.newConversation('p');await papers.sendQuestion('p',fresh.id,'新问题','current','section:1','')
    const latest=vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream').slice(-1)[0][1] as {messages:unknown[]}
    expect(latest.messages).toHaveLength(1)
    expect(papers.data.conversations.p).toHaveLength(2);expect(papers.data.conversations.q??[]).toHaveLength(0)
    expect(useAiStore().messages).toHaveLength(0)
  })
  it('retains partial replies on failure and retries without adding duplicate user messages',async()=>{
    const papers=seed();const conversation=papers.newConversation('p')
    vi.mocked(invoke).mockImplementation(async(command,args)=>{if(command==='list_papers')return [];if(command==='ai_chat_stream'){(args as {onEvent:{onmessage:(e:{delta:string})=>void}}).onEvent.onmessage({delta:'partial'});throw new Error('network interruption')}return {text:'标题'}})
    await papers.sendQuestion('p',conversation.id,'解释方法','current','section:1','')
    expect(conversation.messages[1]).toMatchObject({content:'partial',status:'error'})
    vi.mocked(invoke).mockImplementation(async command=>command==='ai_chat_stream'?{text:'完整回答'}:{text:'标题'})
    await papers.sendQuestion('p',conversation.id,'','current','section:2','',true)
    expect(conversation.messages).toHaveLength(2);expect(conversation.messages[1]).toMatchObject({content:'完整回答',status:'done'})
    const request=vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream').slice(-1)[0][1] as {messages:{content:string}[]}
    expect(request.messages[0].content).toContain('p Intro');expect(request.messages[0].content).not.toContain('p Method')
  })
  it('deleting a streaming conversation ignores subsequent chunks and never recreates it',async()=>{
    const papers=seed();const conversation=papers.newConversation('p');let finish!:(value:unknown)=>void;let stream!:{onmessage:(e:{delta:string})=>void}
    vi.mocked(invoke).mockImplementation(async(command,args)=>{if(command==='list_papers')return [];if(command==='ai_chat_stream'){stream=(args as {onEvent:typeof stream}).onEvent;return new Promise(resolve=>{finish=resolve})}return {text:'title'}})
    const request=papers.sendQuestion('p',conversation.id,'为什么','current','section:1','')
    await vi.waitFor(()=>expect(stream).toBeDefined());stream.onmessage({delta:'早期内容'})
    await papers.deleteConversation('p',conversation.id);stream.onmessage({delta:'迟到内容'});finish({text:'迟到内容'});await request
    expect(papers.data.conversations.p).toEqual([]);expect(papers.busy.p).toBe(false);expect(papers.data.activeConversations.p).toBe('')
    expect(conversation.messages[1].content).toBe('早期内容')
  })
  it('isolates paper records, uses the translation model, and caches identical requests',async()=>{
    const papers=seed()
    await papers.analyze('p','translation','current','section:1','','')
    await papers.analyze('p','translation','current','section:1','','')
    expect(vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream')).toHaveLength(1)
    expect(vi.mocked(invoke).mock.calls.find(([c])=>c==='ai_chat_stream')?.[1]).toMatchObject({endpoint:'https://translate.test',model:'translate'})
    await papers.analyze('q','question','current','section:2','','Why?')
    expect(papers.data.results.p).toHaveLength(1);expect(papers.data.results.q[0].question).toBe('Why?')
    expect(useAiStore().messages).toHaveLength(0)
  })
  it('stops future chunks and discards a late answer, then resumes completed chunks only',async()=>{
    const papers=seed();let finish!:(value:unknown)=>void
    vi.mocked(invoke).mockImplementation(async command=>{if(command==='list_papers')return [];if(command==='ai_chat_stream')return new Promise(resolve=>{finish=resolve});return undefined})
    const pending=papers.analyze('p','translation','full','section:1','','')
    await vi.waitFor(()=>expect(finish).toBeTypeOf('function'))
    papers.stop('p');finish({text:'late'});await pending
    expect(papers.data.results.p[0]).toMatchObject({status:'stopped'});expect(papers.data.results.p[0].parts.every(p=>!p.answer)).toBe(true)
    const previous=papers.data.results.p[0];previous.parts[0].answer='already translated';previous.parts[0].completed=true
    vi.mocked(invoke).mockImplementation(async command=>command==='ai_chat_stream'?{text:'continued'}:[])
    await papers.analyze('p','translation','current','section:2','','',previous.id)
    expect(previous.status).toBe('done');expect(previous.parts.map(p=>p.answer)).toEqual(['already translated','continued'])
  })
  it('allows only one in-flight request for the same paper',async()=>{
    const papers=seed();let finish!:(value:unknown)=>void
    vi.mocked(invoke).mockImplementation(async command=>{if(command==='list_papers')return [];return new Promise(resolve=>{finish=resolve})})
    const first=papers.analyze('p','translation','current','section:1','','')
    const second=papers.analyze('p','translation','current','section:1','','')
    await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));finish({text:'answer'});await Promise.all([first,second])
    expect(vi.mocked(invoke).mock.calls.filter(([c])=>c==='ai_chat_stream')).toHaveLength(1)
  })
  it('keeps a failed deletion and its parent while removing successful sibling copies',async()=>{
    const papers=seed();papers.data.entries.unshift({id:'folder',name:'Folder',kind:'folder',parentId:null});papers.data.entries.filter(e=>e.kind==='paper').forEach(e=>e.parentId='folder')
    vi.mocked(invoke).mockImplementation(async(command,args)=>{if(command==='delete_paper'&&(args as {id:string}).id==='p')throw new Error('locked');return []})
    expect(await papers.remove(['folder'])).toEqual(['q'])
    expect(papers.data.entries.map(e=>e.id)).toEqual(['folder','p']);expect(papers.error).toContain('locked')
  })
  it('restores distinct paper tabs without a problem context',()=>{
    const workbench=useWorkbenchStore();workbench.openPapers('p','Paper P');workbench.openPapers('q','Paper Q');workbench.openPapers('p','Paper P')
    expect(workbench.groups[0].tabs).toHaveLength(2)
    const restored=normalizeWorkbenchState({version:1,activity:'papers',groups:workbench.groups})
    expect(restored.activity).toBe('papers');expect(restored.groups[0].tabs[0]).toMatchObject({kind:'paper',paperId:'p',title:'Paper P'})
    expect(restored.groups[0].tabs[0].context).toBeUndefined()
  })
})
