import { invoke } from '@tauri-apps/api/core'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { LEARNING_RECORD_KEYS, type LearningRecord } from './utils/learningRecord'

export interface DataCenterInfo {
  path: string
  defaultPath: string
  isCustom: boolean
  fileCount: number
  totalBytes: number
}

export interface DataCenterMigrationResult {
  info: DataCenterInfo
  migratedFiles: number
  migratedBytes: number
  cleanupWarning?: string | null
}

export interface DataCenterBackup {
  id: string
  createdAt: number
  reason: string
  fileCount: number
  totalBytes: number
}

export interface DataCenterOperationResult {
  path: string
  fileCount: number
  totalBytes: number
}

export type DataCenterKey =
  | 'tutorial-knowledge'
  | 'paper-library'
  | 'note-tree-order'
  | 'learning-plans'
  | 'research-learning'
  | 'research-workspace'
  | 'settings'
  | 'ai-config'
  | 'mentor-history'
  | 'practice-review'
  | 'problem-sets'
  | 'problem-set-groups'
  | 'contest-favorites'
  | 'local-test-cases'
  | 'ui-layout'
  | 'ui-workbench'
  | 'workspace-tree-state'
  | 'workspace-active-root'
  | 'submit-pane-sizes'
  | 'show-problem-tags'
  | 'problem-catalog'
  | 'qoj-archive'

const legacyKeys: Record<DataCenterKey, string> = {
  'tutorial-knowledge':'ai-helper-tutorial-knowledge-v1',
  'paper-library':'ai-helper-paper-library-v1',
  'note-tree-order':'ai-helper-note-tree-order-v1',
  'learning-plans': 'ai-helper-learning-plans-v1',
  'research-learning': 'ai-helper-research-learning-v1',
  'research-workspace': 'ai-helper-research-workspace-v1',
  settings: 'ai-helper-settings',
  'ai-config': 'ai-helper-ai-config',
  'mentor-history': 'ai-helper-mentor-history',
  'practice-review': 'ai-helper-practice-review-v1',
  'problem-sets': 'ai-helper-problem-sets-v1',
  'problem-set-groups': 'ai-helper-problem-set-groups-v1',
  'contest-favorites': 'ai-helper-contest-favorites-v1',
  'local-test-cases': 'ai-helper-local-test-cases-v1',
  'ui-layout': 'ai-helper-layout',
  'ui-workbench': 'ai-helper-workbench-v1',
  'workspace-tree-state': 'ai-helper-workspace-tree-state-v1',
  'workspace-active-root': 'ai-helper-workspace-active-root-v1',
  'submit-pane-sizes': 'ai-helper-submit-pane-sizes',
  'show-problem-tags': 'ai-helper-show-problem-tags',
  'problem-catalog': 'ai-helper-problem-catalog-v1',
  'qoj-archive': 'ai-helper-qoj-archive-v1',
}

const cache = new Map<DataCenterKey, unknown>()
let runtimeInfo: DataCenterInfo | null = null
let backendAvailable = false
let androidAvailable = false
let writeQueue: Promise<void> = Promise.resolve()

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readLegacy(key: DataCenterKey): unknown {
  const raw = localStorage.getItem(legacyKeys[key])
  if (raw == null) return undefined
  try { return JSON.parse(raw) }
  catch { return undefined }
}

export async function initializeDataCenter() {
  if (Capacitor.isNativePlatform()) {
    androidAvailable = true
    for (const key of Object.keys(legacyKeys) as DataCenterKey[]) {
      const stored = await Preferences.get({ key })
      if (stored.value !== null) cache.set(key, JSON.parse(stored.value))
      else {
        const legacy = readLegacy(key)
        if (legacy !== undefined) { await Preferences.set({ key, value: JSON.stringify(legacy) }); cache.set(key, legacy) }
      }
    }
    return
  }
  try {
    runtimeInfo = await invoke<DataCenterInfo>('get_data_center_info')
    backendAvailable = true
    for (const key of Object.keys(legacyKeys) as DataCenterKey[]) {
      let value = await invoke<unknown | null>('read_data_center_value', { key })
      if (value == null) {
        const legacy = readLegacy(key)
        if (legacy !== undefined) {
          await invoke('write_data_center_value', { key, value: legacy })
          value = legacy
          localStorage.removeItem(legacyKeys[key])
        }
      } else {
        // 数据中心已经接管该项目，清理旧副本，避免两套状态再次分叉。
        localStorage.removeItem(legacyKeys[key])
      }
      if (value != null) cache.set(key, value)
    }
    void invoke('ensure_daily_data_center_backup').catch((error) => console.warn('自动备份失败', error))
  } catch (error) {
    console.error('数据中心初始化失败，临时使用 AI Helper 浏览器存储', error)
    backendAvailable = false
    for (const key of Object.keys(legacyKeys) as DataCenterKey[]) {
      const value = readLegacy(key)
      if (value !== undefined) cache.set(key, value)
    }
  }
}

export function getDataCenterValue<T>(key: DataCenterKey, fallback: T): T {
  const value = cache.get(key)
  return value === undefined ? fallback : value as T
}

export function saveDataCenterValue(key: DataCenterKey, value: unknown): Promise<void> {
  const snapshot = cloneJson(value)
  cache.set(key, snapshot)
  if (androidAvailable) {
    writeQueue = writeQueue.catch(() => undefined).then(() => Preferences.set({ key, value: JSON.stringify(snapshot) }))
    return writeQueue
  }
  if (!backendAvailable) {
    localStorage.setItem(legacyKeys[key], JSON.stringify(snapshot))
    return Promise.resolve()
  }
  writeQueue = writeQueue
    .catch(() => undefined)
    .then(() => invoke<void>('write_data_center_value', { key, value: snapshot }))
  return writeQueue
}

export async function flushDataCenterWrites() {
  await writeQueue
}

export function currentDataCenterInfo() {
  return runtimeInfo
}

export async function refreshDataCenterInfo() {
  runtimeInfo = await invoke<DataCenterInfo>('get_data_center_info')
  backendAvailable = true
  return runtimeInfo
}

export async function pickDataCenterDirectory() {
  return invoke<string | null>('pick_data_center_directory')
}

export async function pickToolchainExecutable(title: string) {
  return invoke<string | null>('pick_toolchain_executable', { title })
}

export async function migrateDataCenter(path: string) {
  await flushDataCenterWrites()
  const result = await invoke<DataCenterMigrationResult>('migrate_data_center', { newPath: path })
  runtimeInfo = result.info
  return result
}

export function listDataCenterBackups() {
  return invoke<DataCenterBackup[]>('list_data_center_backups')
}

export function createDataCenterBackup(reason = 'manual') {
  return invoke<DataCenterBackup>('create_data_center_backup', { reason })
}

export function restoreDataCenterBackup(id: string) {
  return invoke<DataCenterOperationResult>('restore_data_center_backup', { id })
}

export function exportDataCenter() {
  return invoke<DataCenterOperationResult | null>('export_data_center')
}

export function importDataCenter() {
  return invoke<DataCenterOperationResult | null>('import_data_center')
}

export async function downloadLearningRecord(record: LearningRecord) {
  const content = JSON.stringify(record, null, 2)
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
    const filename = `AI-Helper-Learning-${record.exportedAt.replace(/[:.]/g, '-')}.json`
    const result = await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: '导出学习记录', files: [result.uri], dialogTitle: '保存或分享学习记录' })
    return filename
  }
  if (backendAvailable) return invoke<string | null>('export_learning_record', { content })
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = `AI-Helper-学习记录-${record.exportedAt.slice(0, 10)}.json`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return anchor.download
}

export async function restoreLearningRecord(record: LearningRecord) {
  await flushDataCenterWrites()
  if (androidAvailable) {
    const previous = await Promise.all(LEARNING_RECORD_KEYS.map(async key => ({ key, value: (await Preferences.get({ key })).value })))
    await Preferences.set({ key: 'before-learning-import', value: JSON.stringify(previous) })
    try { for (const key of LEARNING_RECORD_KEYS) await Preferences.set({ key, value: JSON.stringify(record.data[key]) }) }
    catch (error) { for (const item of previous) { if (item.value === null) await Preferences.remove({ key: item.key }); else await Preferences.set({ key: item.key, value: item.value }) }; throw error }
  } else if (backendAvailable) {
    await invoke('import_learning_record', { data: record.data })
  } else {
    const previous = LEARNING_RECORD_KEYS.map(key => [legacyKeys[key], localStorage.getItem(legacyKeys[key])] as const)
    // Browser/mobile fallback keeps a recovery snapshot independent of imported state.
    localStorage.setItem('ai-helper-before-learning-import', JSON.stringify(previous))
    try {
      for (const key of LEARNING_RECORD_KEYS) localStorage.setItem(legacyKeys[key], JSON.stringify(record.data[key]))
    } catch (error) {
      for (const [key, value] of previous) { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value) }
      throw error
    }
  }
  for (const key of LEARNING_RECORD_KEYS) cache.set(key, cloneJson(record.data[key]))
}
