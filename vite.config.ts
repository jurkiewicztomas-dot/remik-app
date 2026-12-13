import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { token } from './scripts/token.ts'

// Kolor paska i ekranu startowego = brzeg tła aplikacji (specyfikacja, rozdz. 10)
const kolorPwa = token('tlo-brzeg')

// Wersja z package.json + krótki skrót commita + data builda.
// Pokazujemy je na ekranie, żeby na telefonie było widać, czy jest już nowa wersja.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  version: string
}

function commitSkrot(): string {
  // W GitHub Actions dostępna jest zmienna GITHUB_SHA; lokalnie pytamy gita.
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'lokalnie'
  }
}

/**
 * Laboratorium wyglądu (tylko serwer deweloperski): przeglądarka na komputerze nie ma notcha, więc
 * `env(safe-area-inset-góra)` zawsze daje 0. Tu przepisujemy je w locie na `var(--lab-safe-góra, env(...))`.
 * Laboratorium ustawia zmienną w ramce telefonu, a zwykła aplikacja (bez zmiennej) bierze `env(...)` jak dotąd.
 * Pliki w repo zostają bez zmian – przepisywany jest tylko CSS wysyłany do przeglądarki.
 */
function wcieciaLaboratorium(): Plugin {
  return {
    name: 'lab-wciecia',
    apply: 'serve',
    enforce: 'pre',
    transform(kod, id) {
      if (!id.split('?')[0].endsWith('.css') || !kod.includes('safe-area-inset')) return null
      return kod.replace(
        /env\(safe-area-inset-(top|bottom|left|right)\)/g,
        (calosc, strona: string) => `var(--lab-safe-${strona}, ${calosc})`,
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Strona na GitHub Pages działa pod adresem https://<użytkownik>.github.io/remik-app/
  base: '/remik-app/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_COMMIT__: JSON.stringify(commitSkrot()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    wcieciaLaboratorium(),
    {
      // Wstawia kolor z tokenu w miejsce %KOLOR_PWA% w index.html
      name: 'kolor-pwa',
      transformIndexHtml: (html: string) => html.replace('%KOLOR_PWA%', kolorPwa),
    },
    VitePWA({
      // Nowa wersja instaluje się i przeładowuje stronę sama, bez pytania użytkownika.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Remik',
        short_name: 'Remik',
        description: 'Wyniki i statystyki gry w remika',
        lang: 'pl',
        display: 'standalone',
        start_url: '/remik-app/',
        scope: '/remik-app/',
        background_color: kolorPwa,
        theme_color: kolorPwa,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Zapisz w pamięci podręcznej wszystkie pliki aplikacji → działa offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
