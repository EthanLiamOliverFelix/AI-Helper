import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useNoteStore } from './noteStore'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('@tauri-apps/api/core', () => ({ invoke }))
vi.mock('../dataCenter', () => ({ getDataCenterValue: (_key: string, fallback: unknown) => fallback, saveDataCenterValue: vi.fn().mockResolvedValue(undefined) }))
beforeEach(() => {
  setActivePinia(createPinia())
  invoke.mockReset().mockImplementation(async (command: string, args: any) => {
    if (command === 'notes_root_path') return 'F:/notes'
    if (command === 'list_note_entries') return []
    if (command === 'create_note_file') return { path: `F:/notes/未归档/${args.name}`, name: args.name, content: '# 初始内容' }
    if (command === 'save_note') return { ...args, name: 'saved.md' }
  })
})

it('imports exact Markdown into an independent unfiled note without changing the current draft', async () => {
  const notes = useNoteStore()
  notes.activeNote = { path: 'F:/notes/current.md', name: 'current.md', content: '正在编辑的笔记' } as any
  notes.dirty = true
  const content = '## 概念\n\n**权重共享**\n\n```python\nprint(1)\n```'
  const saved = await notes.importMentorMarkdown('CNN/卷积', content)
  const create = invoke.mock.calls.find(([command]) => command === 'create_note_file')![1]
  expect(create.parentPath).toBe('F:/notes/未归档')
  expect(create.name).not.toContain('/')
  expect(saved.content).toBe(content)
  expect(notes.activeNote?.content).toBe('正在编辑的笔记')
  expect(notes.dirty).toBe(true)
})

it('reports a failed write instead of claiming the note was imported', async () => {
  invoke.mockImplementation(async (command: string) => {
    if (command === 'notes_root_path') return 'F:/notes'
    if (command === 'create_note_file') return { path: 'F:/notes/未归档/new.md' }
    if (command === 'save_note') throw new Error('磁盘写入失败')
  })
  await expect(useNoteStore().importMentorMarkdown('回复', '内容')).rejects.toThrow('磁盘写入失败')
})
