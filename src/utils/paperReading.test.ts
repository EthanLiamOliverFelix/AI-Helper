import {describe,expect,it} from 'vitest'
import {paperSynthesisPrompt,migratePaperConversations,paperConversationNote,canMovePaper,paperDescendants,paperParts,paperCacheKey,paperResultNote,type PaperEntry,type PaperResult} from './paperReading'
const blocks=[{id:'page:1',label:'第 1 页',page:1,text:'a'.repeat(6500)},{id:'page:2',label:'第 2 页',page:2,text:'Method'}]
describe('paper reading sources',()=>{
  it('exports synthesis with its evidence and bounds oversized synthesis input',()=>{
    const result:PaperResult={id:'r',task:'formulas',scope:'current',question:'维度',prompt:'不要猜测缺失符号',cacheKey:'',parts:[{blockId:'page:2',label:'第 2 页',text:'Original',answer:'Equation'}],summary:'综合公式',summaryCompleted:true,status:'done',error:'',createdAt:'today'}
    const prompt=paperSynthesisPrompt('p',result)
    expect(prompt).toContain('不要猜测缺失符号');expect(prompt).toContain('仅覆盖选定范围');expect(prompt).toContain('#paper=p&source=page%3A2')
    const note=paperResultNote({id:'p',name:'Paper',kind:'paper',parentId:null},result)
    expect(note).toContain('公式凝练');expect(note).toContain('综合公式');expect(note).toContain('Original')
    result.parts[0].answer='a'.repeat(180001)
    expect(()=>paperSynthesisPrompt('p',result)).toThrow('缩小原文范围')
  })
  it('migrates historical questions with their source links without duplication',()=>{
    const result:PaperResult={id:'old',task:'question',scope:'current',question:'历史问题',prompt:'',cacheKey:'',parts:[{blockId:'page:2',label:'第 2 页',text:'原文',answer:'**历史回答**'}],status:'done',error:'',createdAt:'2026-10-05T10:00:00Z'}
    const conversations=migratePaperConversations([result],[])
    expect(migratePaperConversations([result],conversations)).toHaveLength(1)
    expect(conversations[0].messages.map(m=>m.role)).toEqual(['user','assistant'])
    const note=paperConversationNote({id:'p',name:'Paper',kind:'paper',parentId:null},conversations[0])
    expect(note).toContain('#paper=p&source=page%3A2');expect(note).toContain('**历史回答**')
  })
  it('splits long passages while keeping source pages and isolates selections',()=>{
    const parts=paperParts(blocks,'full','page:1','')
    expect(parts.map(p=>p.blockId)).toEqual(['page:1','page:1','page:2'])
    expect(parts.map(p=>p.text).join('')).toBe(blocks.map(b=>b.text).join(''))
    expect(paperParts(blocks,'selection','page:2','chosen')).toEqual([{blockId:'page:2',label:'第 2 页',text:'chosen',answer:''}])
    expect(()=>paperParts(blocks,'selection','page:1','')).toThrow('选取文字')
    expect(()=>paperParts([{...blocks[0],text:'a'.repeat(180001)}],'full','page:1','')).toThrow('分批处理')
  })
  it('does not reuse results after source, scope, model or prompt changes',()=>{
    const config={endpoint:'https://api.example.test',model:'model',protocol:'chat-completions'}
    const parts=paperParts(blocks,'current','page:2','')
    const key=paperCacheKey('v1','translation','','prompt',parts,config)
    expect(paperCacheKey('v1','translation','','prompt',parts,config)).toBe(key)
    for(const other of [paperCacheKey('v2','translation','','prompt',parts,config),paperCacheKey('v1','translation','','changed',parts,config),paperCacheKey('v1','translation','','prompt',parts,{...config,model:'other'}),paperCacheKey('v1','translation','','prompt',paperParts(blocks,'current','page:1',''),config)])expect(other).not.toBe(key)
  })
  it('rejects folder cycles and includes nested papers in removal',()=>{
    const entries:PaperEntry[]=[{id:'a',name:'A',kind:'folder',parentId:null},{id:'b',name:'B',kind:'folder',parentId:'a'},{id:'paper',name:'P',kind:'paper',parentId:'b'}]
    expect(canMovePaper(entries,'a','b')).toBe(false)
    expect(canMovePaper(entries,'b','paper')).toBe(false)
    expect(canMovePaper(entries,'paper','missing')).toBe(false)
    expect(canMovePaper(entries,'paper',null)).toBe(true)
    expect([...paperDescendants(entries,['a'])]).toEqual(['a','b','paper'])
  })
  it('saved notes link each completed result to its original passage',()=>{
    const result:PaperResult={id:'r',task:'question',scope:'current',question:'Why?',prompt:'',cacheKey:'',parts:[{blockId:'page:2',label:'第 2 页',text:'Original',answer:'Answer'},{blockId:'page:3',label:'第 3 页',text:'Pending',answer:''}],status:'stopped',error:'',createdAt:'today'}
    const note=paperResultNote({id:'p',name:'Paper',kind:'paper',parentId:null},result)
    expect(note).toContain('#paper=p&source=page%3A2')
    expect(note).toContain('Original');expect(note).toContain('部分结果');expect(note).not.toContain('Pending')
  })
})
