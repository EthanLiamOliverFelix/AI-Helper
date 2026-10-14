import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { initializeDataCenter } from '../dataCenter'
import '../styles/global.css'
import './mobile.css'
import MobileApp from './MobileApp.vue'

async function bootstrap() {
  await initializeDataCenter()
  createApp(MobileApp).use(createPinia()).mount('#app')
}
void bootstrap()
