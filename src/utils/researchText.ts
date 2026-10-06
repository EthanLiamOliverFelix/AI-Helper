// AI list entries may already contain markers. The UI supplies its own markers.
// Do not remove decimal values such as 0.1 or 1.5.
export function stripResearchListMarker(text: string): string {
  return text.replace(/^(?:\s*(?:\d+[.．](?!\d)\s*|\d+[、)]\s*|[（(]\d+[）)]\s*|[-*•]\s+))+/, '').trim()
}

export function researchTextParts(text: string) {
  return text.split(/(`[^`\n]+`)/g).filter(Boolean).map(part => ({
    code: part.startsWith('`') && part.endsWith('`'),
    text: part.startsWith('`') && part.endsWith('`') ? part.slice(1, -1) : part,
  }))
}
