export function knowledgeLayers<T extends { id: string; prerequisites: string[] }>(nodes: T[]): T[][] {
  const remaining = new Map(nodes.map(node => [node.id, node]))
  if (remaining.size !== nodes.length) throw new Error('知识点 ID 不能重复。')
  const known = new Set(remaining.keys())
  if (nodes.some(node => node.prerequisites.some(id => !known.has(id)))) throw new Error('知识依赖引用了不存在的节点。')
  const done = new Set<string>()
  const layers: T[][] = []
  while (remaining.size) {
    const ready = [...remaining.values()].filter(node => node.prerequisites.every(id => done.has(id)))
    if (!ready.length) throw new Error('知识依赖存在循环。')
    layers.push(ready)
    for (const node of ready) { remaining.delete(node.id); done.add(node.id) }
  }
  return layers
}
