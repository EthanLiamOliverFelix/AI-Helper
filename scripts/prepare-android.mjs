import { copyFile } from 'node:fs/promises'
// Capacitor loads index.html; preserve the browser entry as well.
await copyFile(new URL('../dist-mobile/mobile.html', import.meta.url), new URL('../dist-mobile/index.html', import.meta.url))
