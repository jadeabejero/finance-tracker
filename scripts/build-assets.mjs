import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import sharp from 'sharp'

const root = resolve(import.meta.dirname, '..')
const assetsDir = resolve(root, 'assets')
const iconsDir = resolve(root, 'icons')
mkdirSync(assetsDir, { recursive: true })

const iconSvg = readFileSync(resolve(iconsDir, 'icon.svg'))

// Square full-bleed icon (no rounded corners so iOS/Android mask cleanly)
const fullBleedSvg = Buffer.from(
  iconSvg.toString('utf8').replace('rx="224"', 'rx="0"')
)
// Adaptive icon foreground (centered with safe-zone padding for Android)
const fgSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <g transform="translate(154,154) scale(0.7)">
    ${iconSvg.toString('utf8').replace(/<svg[^>]*>/, '').replace('</svg>', '').replace(/<rect width="1024"[^>]*\/>/, '')}
  </g>
</svg>`)
const bgSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2450c8"/><stop offset="100%" stop-color="#132973"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
</svg>`)

const splashSvg = (bgColor) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2732 2732" width="2732" height="2732">
  <rect width="2732" height="2732" fill="${bgColor}"/>
  <g transform="translate(1066,1066) scale(0.586)">
    ${iconSvg.toString('utf8').replace(/<svg[^>]*>/, '').replace('</svg>', '')}
  </g>
</svg>`)

await Promise.all([
  sharp(fullBleedSvg).resize(1024, 1024).png().toFile(resolve(assetsDir, 'icon-only.png')),
  sharp(fgSvg).resize(1024, 1024).png().toFile(resolve(assetsDir, 'icon-foreground.png')),
  sharp(bgSvg).resize(1024, 1024).png().toFile(resolve(assetsDir, 'icon-background.png')),
  sharp(splashSvg('#1b3a9c')).resize(2732, 2732).png().toFile(resolve(assetsDir, 'splash.png')),
  sharp(splashSvg('#0b101d')).resize(2732, 2732).png().toFile(resolve(assetsDir, 'splash-dark.png')),
  sharp(iconSvg).resize(192, 192).png().toFile(resolve(iconsDir, 'icon-192.png')),
  sharp(iconSvg).resize(512, 512).png().toFile(resolve(iconsDir, 'icon-512.png')),
])
console.log('Generated icon and splash PNG assets.')
