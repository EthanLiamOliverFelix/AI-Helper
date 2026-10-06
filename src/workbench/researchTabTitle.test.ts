import { expect, it } from 'vitest'
import type { WorkbenchTab } from '../stores/workbenchStore'
import type { GeneratedExercise } from '../utils/researchGeneration'
import { researchCodeTabTitle } from './researchTabTitle'

it('identifies exercise code by its full path and keeps the real filename intact', () => {
  const tab = { kind:'code', title:'solution.py', context:{ path:'F:\\study\\one\\solution.py' } } as WorkbenchTab
  const exercises = [
    { title:'另一道题', path:'F:/study/two/solution.py' },
    { title:'创建全 1 张量', path:'f:/STUDY/one/solution.py' },
  ] as GeneratedExercise[]
  expect(researchCodeTabTitle(tab, exercises)).toBe('创建全 1 张量')
  expect(tab.title).toBe('solution.py')
  expect(tab.context?.path).toBe('F:\\study\\one\\solution.py')
  exercises[1].title = '更新后的题目名称'
  expect(researchCodeTabTitle(tab, exercises)).toBe('更新后的题目名称')
  expect(researchCodeTabTitle(tab, exercises.slice(0, 1))).toBe('solution.py')
})
