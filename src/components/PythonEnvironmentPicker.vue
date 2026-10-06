<script setup lang="ts">
import { ref } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { useSettingsStore } from '../stores/settingsStore'
import { useProblemStore } from '../stores/problemStore'
import { getDataCenterValue, pickToolchainExecutable } from '../dataCenter'

const settings = useSettingsStore()
const problems = useProblemStore()
const open = ref(false)
const busy = ref(false)
const error = ref('')
const warnings = ref<string[]>([])
const environments = ref<Array<{ name: string; interpreter: string; kind: string }>>([])
const inspection = ref<{ version: string; executable: string; torchAvailable: boolean } | null>(null)
const pythonPath = ref('')
const condaPath = ref('')

async function discover() {
  busy.value = true
  error.value = ''
  try {
    const projectPath = getDataCenterValue<string>('workspace-active-root', '') || problems.draftPath || null
    const result = await invoke<{ environments: typeof environments.value; condaExecutable: string | null; warnings: string[] }>('discover_python_environments', { condaExecutable: condaPath.value || null, projectPath, interpreter: pythonPath.value || null })
    environments.value = result.environments
    warnings.value = result.warnings
    if (!condaPath.value && result.condaExecutable) condaPath.value = result.condaExecutable
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
async function show() {
  open.value = true
  pythonPath.value = settings.toolchainPaths.pythonInterpreter
  condaPath.value = settings.toolchainPaths.condaExecutable
  inspection.value = null
  await discover()
}
async function browse(kind: 'python' | 'conda') {
  const path = await pickToolchainExecutable(kind === 'python' ? '选择 Python 解释器' : '选择 Conda 可执行文件（conda.exe）')
  if (!path) return
  if (kind === 'python') { pythonPath.value = path; inspection.value = null }
  else { condaPath.value = path; await discover() }
}
async function apply() {
  busy.value = true
  error.value = ''
  try {
    inspection.value = await invoke('inspect_python_environment', { interpreter: pythonPath.value })
    const previousPython = settings.toolchainPaths.pythonInterpreter
    const previousConda = settings.toolchainPaths.condaExecutable
    settings.toolchainPaths.pythonInterpreter = inspection.value!.executable
    pythonPath.value = inspection.value!.executable
    settings.toolchainPaths.condaExecutable = condaPath.value.trim()
    try { await settings.save() }
    catch (cause) {
      settings.toolchainPaths.pythonInterpreter = previousPython
      settings.toolchainPaths.condaExecutable = previousConda
      throw cause
    }
  } catch (cause) { error.value = String(cause) }
  finally { busy.value = false }
}
</script>
<template>
  <button class="environment-entry" :title="settings.toolchainPaths.pythonInterpreter || '使用系统 PATH 中的 Python'" @click="show">环境</button>
  <Teleport to="body">
    <div v-if="open" class="environment-overlay" @click.self="open = false">
      <section class="environment-card" role="dialog" aria-modal="true" aria-label="Python 环境">
        <header><h2>Python 与 Conda 环境</h2><button aria-label="关闭" @click="open = false">×</button></header>
        <p>运行按钮使用所选 Python；新终端初始化对应环境。已有终端保留原环境。</p>
        <label>Conda 可执行文件<div class="path-row"><input v-model="condaPath" placeholder="自动发现，或指定安装目录下 Scripts/conda.exe" /><button :disabled="busy" @click="browse('conda')">浏览</button></div></label>
        <div class="discovery"><strong>可用环境</strong><button :disabled="busy" @click="discover">{{ busy ? '检查中…' : '刷新环境' }}</button></div>
        <select v-model="pythonPath" :disabled="busy" @change="inspection = null"><option value="">系统 Python（PATH）</option><option v-if="pythonPath && !environments.some(env => env.interpreter === pythonPath)" :value="pythonPath">手动指定 · {{ pythonPath }}</option><option v-for="env in environments" :key="env.interpreter" :value="env.interpreter">{{ env.name }} · {{ env.interpreter }}</option></select>
        <label>Python 解释器<div class="path-row"><input v-model="pythonPath" placeholder="留空使用系统 Python" @input="inspection = null" /><button :disabled="busy" @click="browse('python')">浏览</button></div></label>
        <p v-for="warning in warnings" :key="warning" class="warning">{{ warning }}</p>
        <p v-if="inspection" class="result">已保存 · Python {{ inspection.version }} · {{ inspection.torchAvailable ? '检测到 PyTorch' : '未检测到 PyTorch，请在此环境安装后运行 Tensor 练习' }}<br />{{ inspection.executable }}</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <footer><button :disabled="busy" @click="apply">检查并使用此环境</button></footer>
      </section>
    </div>
  </Teleport>
</template>
<style scoped>
.environment-entry { height:29px; padding:0 11px; border:0; border-radius:4px; background:transparent; color:var(--color-text-secondary); font-size:14px; cursor:pointer; }.environment-entry:hover { background:var(--color-tone-353535); color:var(--color-text-on-accent); }
.environment-overlay { position:fixed; inset:0; z-index:3000; background:var(--color-overlay); display:grid; place-items:center; padding:24px; }.environment-card { width:min(660px,90vw); max-height:85vh; overflow:auto; padding:24px; border:1px solid var(--color-border); border-radius:10px; background:var(--color-bg-panel); color:var(--color-text-primary); }header,.discovery,.path-row { display:flex; align-items:center; gap:10px; }header h2,.discovery strong { flex:1; }h2 { font-size:19px; margin:0; }p { font-size:12px; line-height:1.7; color:var(--color-text-secondary); }label { display:block; font-size:12px; margin-top:18px; }.path-row { margin-top:8px; }input,select { min-width:0; width:100%; box-sizing:border-box; padding:9px; border:1px solid var(--color-border); border-radius:4px; background:var(--color-bg-deep); color:var(--color-text-primary); }button { padding:7px 11px; border:1px solid var(--color-border); border-radius:4px; background:var(--color-bg-control); color:var(--color-text-primary); cursor:pointer; white-space:nowrap; }button:disabled { opacity:.5; }.discovery { margin:20px 0 9px; }.warning { color:var(--color-warning); }.error { color:var(--color-danger); }.result { color:var(--color-success); overflow-wrap:anywhere; }footer { margin-top:20px; text-align:right; }footer button { background:var(--color-accent-strong); color:var(--color-text-on-accent); }
</style>
