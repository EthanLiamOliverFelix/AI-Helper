/** Partition prose without treating headings inside code fences as sections. */
export function tutorialLayout(text:string,wholeChapter=false){
  const body:string[]=[],summary:string[]=[]
  let fence='',inSummary=false,hasSection=false,hasAtomicPoint=false
  for(const line of text.split('\n')){
    const marker=line.trimStart().match(/^(`{3,}|~{3,})/)
    if(marker){if(!fence)fence=marker[1][0];else if(marker[1][0]===fence)fence=''}
    if(!fence&&!marker){
      if(/^#{1,3}\s+(?:复习小结|本章总结|本节小结)\s*$/.test(line)){inSummary=true;continue}
      if(/^复习[：:]/.test(line)){inSummary=true;summary.push(line.replace(/^复习[：:]\s*/,''));continue}
      if(!inSummary&&wholeChapter&&/^(?:##|###)\s/.test(line)){
        if(hasSection)body.push('\n---\n')
        hasSection=true;hasAtomicPoint=false
      }else if(!inSummary&&wholeChapter&&/^\*\*C\d{2}-g\d+-\d+/.test(line)){
        if(hasAtomicPoint)body.push('\n---\n')
        hasAtomicPoint=true
      }
    }
    ;(inSummary?summary:body).push(line)
  }
  return {body:body.join('\n').trim(),summary:summary.join('\n').trim()}
}
