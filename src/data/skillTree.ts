import type { SkillNode } from '../types'
import { TENSOR_LESSONS } from './researchCurriculum'

export const SKILL_TREE: SkillNode[] = TENSOR_LESSONS

export const SKILL_BY_ID = new Map(SKILL_TREE.map((skill) => [skill.id, skill]))

/** 返回指定技能以及其全部递归前置技能，按学习阶段排序。 */
export function skillPrerequisiteClosure(skills: SkillNode[]): SkillNode[] {
  const result = new Map<string, SkillNode>()
  const visiting = new Set<string>()

  function visit(skill: SkillNode) {
    if (result.has(skill.id)) return
    if (visiting.has(skill.id)) throw new Error(`技能树存在循环依赖: ${skill.id}`)
    visiting.add(skill.id)
    for (const prerequisiteId of skill.prerequisites) {
      const prerequisite = SKILL_BY_ID.get(prerequisiteId)
      if (!prerequisite) throw new Error(`技能 ${skill.id} 的前置节点不存在: ${prerequisiteId}`)
      visit(prerequisite)
    }
    visiting.delete(skill.id)
    result.set(skill.id, skill)
  }

  skills.forEach(visit)
  return [...result.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'zh-CN'))
}

// 模块加载时即验证所有前置节点存在且 DAG 无环。
export const SKILL_LEARNING_ORDER = skillPrerequisiteClosure(SKILL_TREE)
