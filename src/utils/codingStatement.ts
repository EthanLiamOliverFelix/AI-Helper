/** Keep named help sections out of the visible problem, including older generated exercises. */
export function splitCodingStatement(statement: string) {
  const body: string[] = [], hints: string[] = []
  let help: string[] | null = null, helpLevel = 0, fence = ''
  const flush = () => { if (help?.length) hints.push(help.join('\n').trim()); help = null }
  for (const line of statement.split('\n')) {
    const delimiter = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (fence) {
      ;(help ?? body).push(line)
      if (delimiter && delimiter[1][0] === fence[0] && delimiter[1].length >= fence.length) fence = ''
      continue
    }
    if (delimiter) { fence = delimiter[1]; (help ?? body).push(line); continue }
    const heading = line.trim().replace(/\*\*/g, '')
    const markdown = heading.match(/^(#{1,6})\s+/)
    const label = heading.replace(/^#{1,6}\s+/, '')
    const isHelp = /^(?:提示|解题提示|思路|解题思路|实现思路|算法思路|易错点|常见错误|Hints?|Pitfalls?)(?:\s*[：:].*)?$/i.test(label)
    const isTaskHeading = /^(?:函数签名|输入|输出|返回值|约束|边界条件|验收标准|实现要求|任务描述|目标|示例|说明|背景|数据|环境|提交要求)\s*[：:]\s*$/.test(label)
    const level = markdown?.[1].length ?? 0
    if (isHelp) { flush(); help = [line]; helpLevel = level; continue }
    if (help && (isTaskHeading || (markdown && (helpLevel === 0 || level <= helpLevel)))) flush()
    ;(help ?? body).push(line)
  }
  flush()
  return { statement: body.join('\n').trim(), hints }
}
