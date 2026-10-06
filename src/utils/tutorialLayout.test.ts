import {describe,expect,it} from 'vitest'
import {tutorialLayout} from './tutorialLayout'
describe('tutorial prose layout',()=>{
  it('separates knowledge sections and moves the summary without altering fenced code',()=>{
    const code='```python\n## 复习小结\nprint("---")\n```'
    const result=tutorialLayout(`# 章\n## 点一\n${code}\n## 点二\n正文\n## 复习小结\n- 要点`,true)
    expect(result.body).toContain(code)
    expect(result.body).toContain('\n---\n\n## 点二')
    expect(result.summary).toBe('- 要点')
    expect(result.body).not.toContain('- 要点')
  })
  it('supports paragraph summaries and separates Python atomic points after their shared heading',()=>{
    const result=tutorialLayout('## 类型\n**C01-g01-01 变量。** 说明\n**C01-g01-02 类型。** 说明\n复习：要点',true)
    expect(result.body).toContain('## 类型\n**C01-g01-01')
    expect(result.body).toContain('\n---\n\n**C01-g01-02')
    expect(result.summary).toBe('要点')
  })
})
