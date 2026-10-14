import { expect, it } from 'vitest'
import { splitCodingStatement } from './codingStatement'

it('moves old help sections while retaining required task conditions and acceptance', () => {
  const result = splitCodingStatement('实现 make_array(data)。\n\n约束：\n- 空列表抛出 ValueError。\n\n易错点：\n- np.array([]) 是一维的。\n\n提示：\n- 可以比较各行长度。\n\n验收标准：\n- 返回二维数组。')
  expect(result.statement).toContain('空列表抛出 ValueError')
  expect(result.statement).toContain('返回二维数组')
  expect(result.statement).not.toContain('np.array([])')
  expect(result.statement).not.toContain('比较各行长度')
  expect(result.hints).toHaveLength(2)
  expect(result.hints.join('\n')).toContain('比较各行长度')
})

it('keeps Markdown help subsections together until the next task section', () => {
  const result = splitCodingStatement('## 任务\n返回总和。\n## 解题思路\n遍历输入。\n### 辅助说明\n逐项累加。\n## 输出\n一个整数。')
  expect(result.hints[0]).toContain('逐项累加')
  expect(result.statement).toContain('一个整数')
  expect(result.statement).not.toContain('遍历输入')
})

it('preserves code examples including headings and blank lines inside fenced strings', () => {
  const statement = '输入示例：\n```python\ntext = """\n提示：\n\n\n这是输入数据。\n"""\n```\n\n约束：\n保留输入字符串。'
  expect(splitCodingStatement(statement)).toEqual({ statement, hints: [] })
})
