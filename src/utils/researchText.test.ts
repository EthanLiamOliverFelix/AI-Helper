import { describe, expect, it } from 'vitest'
import { researchTextParts, stripResearchListMarker } from './researchText'

describe('research reading text', () => {
  it.each(['1. 1. 阅读教程', '2.阅读教程', '（3）阅读教程', '4、阅读教程', '- 阅读教程'])('removes redundant list markers from %s', text => {
    expect(stripResearchListMarker(text)).toBe('阅读教程')
  })
  it.each(['0.1 是学习率', '1.5 倍', '-1 是索引', '(2, 3) 是形状', 'torch.ones(2, 3)'])('preserves numeric and code content: %s', text => {
    expect(stripResearchListMarker(text)).toBe(text)
  })
  it('separates inline code without interpreting HTML', () => {
    expect(researchTextParts('观察 `x.shape` 与 <script>')).toEqual([
      { code:false, text:'观察 ' }, { code:true, text:'x.shape' }, { code:false, text:' 与 <script>' },
    ])
  })
})
