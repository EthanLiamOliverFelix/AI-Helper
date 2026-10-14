import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './styles/global.css'
import { getDataCenterValue, initializeDataCenter } from './dataCenter'
import { applyResolvedTheme, normalizeThemeMode, resolveThemeMode } from './theme'
import { applyAppZoom } from './appZoom'

async function bootstrap() {
  await initializeDataCenter()
  const savedSettings = getDataCenterValue<{ theme?: unknown; zoomLevel?: unknown }>('settings', {})
  const savedTheme = savedSettings.theme
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true
  applyResolvedTheme(resolveThemeMode(normalizeThemeMode(savedTheme), prefersDark))
  await applyAppZoom(1).catch(error => console.error('初始化界面缩放失败', error))
  const root = window.location.hash === '#mentor-explanation'
    ? (await import('./components/MentorExplanation.vue')).default : App
  const app = createApp(root)

  app.use(createPinia())

  app.mount('#app')
}

void bootstrap()
