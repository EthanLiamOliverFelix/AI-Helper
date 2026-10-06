import { describe, expect, it } from 'vitest'
import { RESEARCH_PRACTICE_NODES, RESEARCH_PRACTICE_STAGES, practiceNodeLocked } from './researchPracticeTree'
import { knowledgeLayers } from '../utils/researchTopology'
describe('research skill tree progression', () => {
  it('has valid acyclic dependencies and places each project with its concepts', () => {
    expect(new Set(RESEARCH_PRACTICE_NODES.map(node => node.id)).size).toBe(RESEARCH_PRACTICE_NODES.length)
    expect(knowledgeLayers(RESEARCH_PRACTICE_NODES).flat()).toHaveLength(RESEARCH_PRACTICE_NODES.length)
    for (const stage of RESEARCH_PRACTICE_STAGES) for (const area of stage.areas) {
      const project = area.nodes.find(node => node.kind === 'project')
      if (project) expect(project.prerequisites.some(id => area.nodes.some(node => node.id === id))).toBe(true)
    }
  })
  it('unlocks only after every prerequisite is reviewed or explicitly skipped', () => {
    const project = RESEARCH_PRACTICE_NODES.find(node => node.id === 'project-vision')!
    expect(practiceNodeLocked(project, [], [], [])).toBe(true)
    expect(practiceNodeLocked(project, [], ['cnn-network'], [])).toBe(true)
    expect(practiceNodeLocked(project, [], ['cnn-network'], ['deep-learning'])).toBe(false)
    expect(practiceNodeLocked(project, [], ['cnn-network'], [])).toBe(true)
    expect(practiceNodeLocked(project, [], ['project-vision'], [])).toBe(false)
    const shape = RESEARCH_PRACTICE_NODES.find(node => node.id === 'tensor-shape')!
    expect(practiceNodeLocked(shape, ['tensor-create'], [], [])).toBe(false)
  })
})
