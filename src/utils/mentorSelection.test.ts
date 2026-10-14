import { describe, expect, it, vi } from 'vitest'
import { explainMentorSelection, quotedQuestion, selectionPayload, SELECTION_EXPLANATION_QUESTION } from './mentorSelection'
const mock = vi.hoisted(() => ({invoke:vi.fn()}))
vi.mock('@tauri-apps/api/core',()=>({invoke:mock.invoke,Channel:class {onmessage:unknown}}))
describe('mentor selection actions',()=>{
  it('retains a multiline quote and the user question without modifying the original',()=>{
    const quote=selectionPayload(' 卷积核\n滑动窗口 ','二维卷积','原回复','{}')
    expect(quotedQuestion(' 为什么这样？ ',quote)).toBe('引用（二维卷积）：\n> 卷积核\n> 滑动窗口\n\n为什么这样？')
    expect(quotedQuestion('',quote)).toContain('请解释这段引用内容。')
    expect(quotedQuestion('普通问题',null)).toBe('普通问题')
    expect(quote.text).toBe('卷积核\n滑动窗口')
  })
  it('rejects empty or excessive selections and bounds surrounding material',()=>{
    expect(()=>selectionPayload(' ','','','')).toThrow()
    expect(()=>selectionPayload('x'.repeat(8001),'','','')).toThrow()
    expect(selectionPayload('术语','来源','x'.repeat(30000),'x'.repeat(50000)).sourceMessage).toHaveLength(24000)
    expect(selectionPayload('权重共享','来源','x'.repeat(30000)+'权重共享之后的上下文','{}').sourceMessage).toContain('权重共享之后的上下文')
  })
  it('uses an independent request and streams deltas without sending main conversation history',async()=>{
    mock.invoke.mockImplementationOnce(async(_command,args)=>{args.onEvent.onmessage({delta:'通俗解释'});return {text:'通俗解释'}})
    const deltas:string[]=[]
    await explainMentorSelection(selectionPayload('权重共享','卷积','原文：卷积核使用权重共享','知识点：卷积'),{endpoint:'local',apiKey:'test',model:'model',protocol:'responses'},text=>deltas.push(text))
    const args=mock.invoke.mock.calls[0]![1]
    expect(args.messages).toHaveLength(1)
    expect(JSON.parse(args.context).selectedText).toBe('权重共享')
    expect(JSON.parse(args.context).surroundingMessage).toContain('卷积核')
    expect(args.previousResponseId).toBeNull()
    expect(deltas).toEqual(['通俗解释'])
    await expect(explainMentorSelection(selectionPayload('术语','','',''),{endpoint:'',apiKey:'',model:'',protocol:'responses'},()=>{})).rejects.toThrow('模型')
  })
  it('sends the floating conversation history for follow-ups while retaining the selected context', async () => {
    mock.invoke.mockResolvedValueOnce({ text: '继续解释' })
    const history = [
      { role: 'user' as const, content: SELECTION_EXPLANATION_QUESTION },
      { role: 'assistant' as const, content: '权重共享是同一组参数重复使用。' },
      { role: 'user' as const, content: '为什么这样能减少参数？' },
    ]
    const before = JSON.stringify(history)
    await explainMentorSelection(selectionPayload('权重共享', '二维卷积', '卷积核使用权重共享', '{}'), { endpoint: 'local', apiKey: 'test', model: 'model', protocol: 'chat_completions' }, () => {}, history)
    const args = mock.invoke.mock.calls[mock.invoke.mock.calls.length - 1]![1]
    expect(args.messages).toEqual(history)
    expect(args.assistanceLevel).toBe('selection')
    expect(JSON.parse(args.context).selectedText).toBe('权重共享')
    expect(JSON.stringify(history)).toBe(before)
  })
})
