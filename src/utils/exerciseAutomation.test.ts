import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateReviewedExercise } from './exerciseAutomation'
const mock = vi.hoisted(() => ({request:vi.fn()}))
vi.mock('./researchGeneration', async original => ({...await original<typeof import('./researchGeneration')>(),requestResearchGeneration:mock.request}))
const task = {title:'创建零张量',statement:'实现 `make_zeros`，返回形状 (2,3) 的零张量。',requirements:[],observations:[],acceptance:['返回张量','形状为 (2,3)','元素全为零'],hints:['选择适合的创建 API'],starter:'def make_zeros():\n    # TODO\n    raise NotImplementedError()',verification:'auto',tests:'from solution import make_zeros\nx = make_zeros()\nassert x.shape == (2,3)\nassert (x == 0).all()'}
beforeEach(() => { mock.request.mockReset() })
describe('automatic exercise preparation', () => {
  it('reviews AI-authored acceptance criteria and adopts the corrected package', async () => {
    mock.request.mockResolvedValueOnce(JSON.stringify(task)).mockResolvedValueOnce(JSON.stringify({...task,tests:task.tests+'\nassert x.dtype.is_floating_point'}))
    const progress:string[]=[]
    const result = await generateReviewedExercise('知识范围和教学目标','tensor-create','fill','function',[],stage=>progress.push(stage))
    expect(mock.request).toHaveBeenCalledTimes(2)
    expect(mock.request.mock.calls[1][0]).toContain('独立验收审查者')
    expect(mock.request.mock.calls[1][0]).toContain('acceptance 每一项')
    expect(result.tests).toContain('dtype.is_floating_point')
    expect(result.acceptance).toEqual(task.acceptance)
    expect(progress).toEqual(['design','review'])
  })
  it('repairs missing criteria and self-confirmation for deterministic function tasks', async () => {
    mock.request.mockResolvedValueOnce(JSON.stringify({...task,acceptance:undefined,verification:'self',tests:''})).mockResolvedValue(JSON.stringify(task))
    const progress:string[]=[]
    const result = await generateReviewedExercise('目标','tensor-create','fill','function',[],stage=>progress.push(stage))
    expect(result.verification).toBe('auto')
    expect(progress).toEqual(['design','repair','review'])
    expect(mock.request).toHaveBeenCalledTimes(3)
  })
  it('never publishes after bounded repair failures or missing user-function calls', async () => {
    mock.request.mockResolvedValue(JSON.stringify({...task,tests:'from solution import make_zeros\nassert False'}))
    await expect(generateReviewedExercise('目标','tensor-create','fill','function',[])).rejects.toThrow('没有调用用户函数')
    expect(mock.request).toHaveBeenCalledTimes(4)
  })
  it('does not repeatedly retry a transport failure', async () => {
    mock.request.mockRejectedValue(new Error('network unavailable'))
    await expect(generateReviewedExercise('目标','tensor-create','fill','function',[])).rejects.toThrow('network unavailable')
    expect(mock.request).toHaveBeenCalledTimes(1)
  })
  it('rejects duplicate titles and allows reviewed open projects with AI-defined criteria', async () => {
    mock.request.mockResolvedValue(JSON.stringify(task))
    await expect(generateReviewedExercise('目标','tensor-create','fill','function',[task.title])).rejects.toThrow('重名')
    mock.request.mockResolvedValue(JSON.stringify({...task,verification:'self',starter:'',tests:'',requirements:['比较两种方法'],observations:['分析误差']}))
    expect((await generateReviewedExercise('项目目标','project','blank','project',[])).verification).toBe('self')
  })
})
