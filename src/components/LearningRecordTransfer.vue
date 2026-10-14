<script setup lang="ts">
import { ref } from 'vue'
import { createLearningRecord, parseLearningRecord, learningRecordSummary, type LearningRecord } from '../utils/learningRecord'
import { downloadLearningRecord, restoreLearningRecord, getDataCenterValue, flushDataCenterWrites } from '../dataCenter'
const props = defineProps<{ disabled?: boolean; beforeExport?: () => Promise<void> }>()
const busy = ref(false), error = ref(''), notice = ref(''), pending = ref<LearningRecord | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
async function exportRecord() {
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await props.beforeExport?.()
    await flushDataCenterWrites()
    const path = await downloadLearningRecord(createLearningRecord(key => getDataCenterValue(key, undefined)))
    if (path) notice.value = `学习记录已导出：${path}`
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
async function readFile(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''; pending.value = null; error.value = ''; notice.value = ''
  if (!file) return
  busy.value = true
  try {
    if (file.size > 50 * 1024 * 1024) throw new Error('学习记录超过 50 MB。')
    pending.value = parseLearningRecord(await file.text())
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
async function importRecord() {
  if (!pending.value || props.disabled || busy.value) return
  busy.value = true; error.value = ''
  try {
    await restoreLearningRecord(pending.value)
    pending.value = null; notice.value = '导入完成，即将重新载入学习数据。'
    window.setTimeout(() => window.location.reload(), 500)
  } catch (cause) { error.value = String(cause); busy.value = false }
}
</script>
<template>
  <section class="learning-transfer">
    <h4>学习记录迁移</h4>
    <p>用一个 JSON 文件迁移学习计划、知识卡片、题目、作答记录和掌握状态。API 密钥、笔记与本机代码文件不包含在内。</p>
    <div class="transfer-actions"><button :disabled="disabled || busy" @click="exportRecord">导出学习记录</button><button :disabled="disabled || busy" @click="fileInput?.click()">导入学习记录</button><input ref="fileInput" hidden type="file" accept=".json,application/json" @change="readFile" /></div>
    <div v-if="pending" class="transfer-preview">
      <strong>导入预览 · {{ new Date(pending.exportedAt).toLocaleString() }}</strong>
      <p>{{ learningRecordSummary(pending).plans }} 个自建计划 · {{ learningRecordSummary(pending).knowledge }} 个自建知识点 · {{ learningRecordSummary(pending).exercises }} 道题目 · {{ learningRecordSummary(pending).mastered }} 个自查掌握</p>
      <p>将替换当前学习数据，导入前保留备份。其他应用数据保留。请先导出本机记录，以免覆盖另一台设备的新进度。</p>
      <div class="transfer-actions"><button :disabled="disabled || busy" @click="importRecord">{{ busy ? '导入中…' : '确认替换学习数据' }}</button><button :disabled="busy" @click="pending = null">取消</button></div>
    </div>
    <p v-if="notice" role="status">{{ notice }}</p><p v-if="error" class="transfer-error" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.learning-transfer{margin-top:20px;padding-top:18px;border-top:1px solid var(--border,#3b3b3b)}
.learning-transfer h4{margin:0 0 10px}.learning-transfer p{color:var(--text-muted,#aaa);font-size:13px;line-height:1.7}
.transfer-actions{display:flex;gap:10px;flex-wrap:wrap}.transfer-preview{margin-top:14px;padding:14px;background:var(--bg,#1c1c1c);border-radius:8px}.learning-transfer .transfer-error{color:#f47760}
</style>
