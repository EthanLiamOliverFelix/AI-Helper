import { describe, expect, it } from 'vitest'
import { formatExerciseStatement } from './exerciseStatement'
import { renderLuoguMarkdown } from './luoguMarkdown'
describe('exercise statement paragraphs', () => {
  it('separates older dense requirements without changing code or decimal values', () => {
    expect(formatExerciseStatement('实现 `build_batch`。返回 x；阈值是 0.1。实现 `one_hot`，字符串是 `"a；b。"`。')).toBe('实现 `build_batch`。\n\n返回 x；\n\n阈值是 0.1。\n\n实现 `one_hot`，字符串是 `"a；b。"`。')
  })
  it('preserves explicit Markdown grouping, function signatures and lists', () => {
    const text = '### build_batch\n\n返回 `(x, row_sum)`。\n\n- `x`：形状 `(n, d)`\n- `row_sum`：形状 `(n,)`\n\n### one_hot\n\n返回标签编码。'
    expect(formatExerciseStatement(text)).toBe(text)
    const html = renderLuoguMarkdown(formatExerciseStatement(text))
    expect(html).toContain('<h3>build_batch</h3>')
    expect(html).toContain('<ul>')
    expect(html).toContain('<h3>one_hot</h3>')
  })
})
