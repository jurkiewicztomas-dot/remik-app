import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { wcieciaLaboratorium, zapisLaboratorium } from './scripts/lab-wtyczka.ts'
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

// Strona na GitHub Pages działa pod adresem https://<użytkownik>.github.io/remik-app/
const BASE = '/remik-app/'

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_COMMIT__: JSON.stringify(commitSkrot()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    wcieciaLaboratorium(),
    zapisLaboratorium(BASE),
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
