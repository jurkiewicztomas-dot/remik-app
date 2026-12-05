import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generuje ikony PNG (w tym apple-touch-icon 180x180) z public/favicon.svg.
// Uruchom: npm run ikony  (tylko po zmianie favicon.svg; wynik commitujemy).
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // iOS nie lubi przezroczystości – tło w kolorze sukna.
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#0f5132' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#0f5132' } },
  },
  images: ['public/favicon.svg'],
})
