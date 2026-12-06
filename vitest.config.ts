import { defineConfig } from 'vitest/config'

// Osobna, prosta konfiguracja testów – bez wtyczek PWA i Reacta z vite.config.ts.
// Testy sprawdzają tylko logikę (bez przeglądarki i bez plików Excel).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'apps-script/**/*.test.ts'],
    environment: 'node',
  },
})
