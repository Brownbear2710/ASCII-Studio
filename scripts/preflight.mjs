import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const configPath = fileURLToPath(new URL('../vite.config.ts', import.meta.url))

if (!existsSync(configPath)) {
  process.stderr.write(
    'Missing vite.config.ts.\n' +
      'Copy the example first:  copy vite.config.ts.example vite.config.ts   (Windows)\n' +
      '                         cp vite.config.ts.example vite.config.ts     (macOS/Linux)\n' +
      'See README.md → Setup.\n',
  )
  process.exit(1)
}
