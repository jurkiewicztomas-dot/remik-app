// Odczyt koloru z src/wyglad/tokeny.css dla miejsc, które nie rozumieją var(--...):
// logo i ikona (SVG), manifest i index.html (vite.config.ts) oraz pwa-assets.config.ts.
import { readFileSync } from 'node:fs'

const tokeny = readFileSync(new URL('../src/wyglad/tokeny.css', import.meta.url), 'utf-8')

export function token(nazwa: string): string {
  const znaleziony = tokeny.match(new RegExp(`--${nazwa}:\\s*([^;]+);`))
  if (!znaleziony) throw new Error(`Brak tokenu --${nazwa} w tokeny.css`)
  return znaleziony[1].trim()
}
