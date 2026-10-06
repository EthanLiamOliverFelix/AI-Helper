import { normalizeAiMarkdown } from './aiMarkdown'

/** Older generated statements often put every requirement in one paragraph. */
export function formatExerciseStatement(text: string) {
  const markdown = normalizeAiMarkdown(text)
  if (markdown.includes('\n')) return markdown
  return markdown.split(/(`[^`\n]*`)/g).map((part, index) => index % 2 ? part : part.replace(/([。；])\s*(?=\S)/g, '$1\n\n')).join('')
}
