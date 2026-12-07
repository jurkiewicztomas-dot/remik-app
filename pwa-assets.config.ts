import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'
import { token } from './scripts/token.ts'

// Generuje ikony PNG (w tym apple-touch-icon 180x180) z public/favicon.svg.
// Uruchom: npm run ikony  (tylko po zmianie favicon.svg; wynik commitujemy).
// padding: 0 – favicon.svg ma już tło po same krawędzie i zapas wokół litery.
const naCalyKwadrat = { padding: 0, resizeOptions: { background: token('tlo-brzeg') } }

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, ...naCalyKwadrat },
    apple: { ...minimal2023Preset.apple, ...naCalyKwadrat },
    maskable: { ...minimal2023Preset.maskable, ...naCalyKwadrat },
  },
  images: ['public/favicon.svg'],
})
