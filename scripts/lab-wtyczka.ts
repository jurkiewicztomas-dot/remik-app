// Wtyczki Vite Laboratorium wyglądu (etap 8L). Działają WYŁĄCZNIE na serwerze deweloperskim (`apply: 'serve'`),
// więc nie ma ich w buildzie na GitHub Pages.
import { readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { czytajTokeny, zapiszTokeny } from './lab-tokeny.ts'

const PLIK_TOKENOW = new URL('../src/wyglad/tokeny.css', import.meta.url)

/**
 * Strefy bezpieczne w ramkach laboratorium: przeglądarka na komputerze nie ma notcha, więc
 * `env(safe-area-inset-góra)` zawsze daje 0. Przepisujemy je w locie na `var(--lab-safe-góra, env(...))`.
 * Laboratorium ustawia zmienną w ramce telefonu, a zwykła aplikacja (bez zmiennej) bierze `env(...)` jak dotąd.
 * Pliki w repo zostają bez zmian – przepisywany jest tylko CSS wysyłany do przeglądarki.
 */
export function wcieciaLaboratorium(): Plugin {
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

const ADRESY_LOKALNE = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function odpowiedz(res: ServerResponse, status: number, tresc: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(tresc))
}

/** Zapis do plików projektu tylko z tego samego komputera i tylko z naszej strony (ochrona przed obcymi stronami) */
function czyZaufane(req: IncomingMessage): boolean {
  if (!ADRESY_LOKALNE.has(req.socket.remoteAddress ?? '')) return false
  if (req.headers['x-lab'] !== '1') return false // własny nagłówek: obca strona nie wyśle go bez zgody (CORS)
  const origin = req.headers.origin
  return origin === undefined || new URL(origin).host === req.headers.host
}

function czytajCialo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let tekst = ''
    req.on('data', (kawalek: Buffer) => {
      tekst += kawalek
      if (tekst.length > 100_000) reject(new Error('Za duże żądanie'))
    })
    req.on('end', () => resolve(tekst))
    req.on('error', reject)
  })
}

/**
 * Endpointy `<base>__lab/tokeny`: GET = bieżące tokeny z tokeny.css, POST `{ zmiany: { "--nazwa": "wartość" } }` = zapis.
 * Zapis przepisuje wyłącznie wartości deklaracji w `:root` (scripts/lab-tokeny.ts), reszta pliku zostaje bez zmian.
 */
export function zapisLaboratorium(base: string): Plugin {
  return {
    name: 'lab-zapis',
    apply: 'serve',
    configureServer(serwer) {
      serwer.middlewares.use(`${base}__lab/tokeny`, (req, res) => {
        void (async () => {
          try {
            if (!czyZaufane(req)) return odpowiedz(res, 403, { blad: 'Laboratorium zapisuje tylko z tego komputera (localhost).' })
            if (req.method === 'GET') {
              return odpowiedz(res, 200, { tokeny: czytajTokeny(readFileSync(PLIK_TOKENOW, 'utf-8')) })
            }
            if (req.method !== 'POST') return odpowiedz(res, 405, { blad: 'Dozwolone: GET, POST' })
            const { zmiany } = JSON.parse(await czytajCialo(req)) as { zmiany?: Record<string, string> }
            if (!zmiany || typeof zmiany !== 'object') return odpowiedz(res, 400, { blad: 'Brak pola „zmiany”.' })
            const nowy = zapiszTokeny(readFileSync(PLIK_TOKENOW, 'utf-8'), zmiany) // błąd = nic nie zapisujemy
            writeFileSync(PLIK_TOKENOW, nowy, 'utf-8')
            odpowiedz(res, 200, { tokeny: czytajTokeny(nowy), zapisano: Object.keys(zmiany).length })
          } catch (blad) {
            odpowiedz(res, 400, { blad: blad instanceof Error ? blad.message : String(blad) })
          }
        })()
      })
    },
  }
}
