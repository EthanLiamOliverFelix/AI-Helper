import type { CapacitorConfig } from '@capacitor/cli'
const config: CapacitorConfig = {
  appId: 'com.aihelper.mobile',
  appName: 'AI Helper 随身学习',
  webDir: 'dist-mobile',
  android: { backgroundColor: '#121b26', allowMixedContent: false },
  plugins: { SystemBars: { style: 'DARK', insetsHandling: 'css' } },
  server: { androidScheme: 'https' },
}
export default config
