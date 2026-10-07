import { expect, it } from 'vitest'
import { learningBrief } from './knowledgeWorkspace'

it('shows an existing learning goal without exposing the rest of the archived tutorial', () => {
  const tutorial = '# 文件\n\n## 这一节要学会什么\n\n理解 **文件** 与 `路径`。\n\n## 完整讲解\n\n不应出现在练习页的长篇内容。'
  expect(learningBrief('文件', tutorial)).toBe('理解 文件 与 路径。')
  expect(learningBrief('文件', '# 旧教程\n\n没有学习目标', '识别文件与目录。')).toBe('识别文件与目录。')
})
