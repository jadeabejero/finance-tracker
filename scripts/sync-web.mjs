import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const out = resolve(root, 'www')

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

for (const entry of ['index.html', 'export.js', 'privacy.html', 'manifest.webmanifest', 'sw.js', 'icons']) {
  const src = resolve(root, entry)
  if (existsSync(src)) cpSync(src, resolve(out, entry), { recursive: true })
}
console.log('Synced web assets to www/')
