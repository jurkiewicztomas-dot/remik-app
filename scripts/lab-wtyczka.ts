// Wtyczki Vite Laboratorium wyglądu (etap 8L). Działają WYŁĄCZNIE na serwerze deweloperskim (`apply: 'serve'`),
// więc nie ma ich w buildzie na GitHub Pages.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { czyPoprawnaNotatka, dopiszNotatke } from './lab-notatka.ts'
import { zastosujZmianyStylu } from './lab-style.ts'
import type { ZmianaStylu } from './lab-style.ts'
import { czytajTokeny, zapiszTokeny } from './lab-tokeny.ts'

const PLIK_TOKENOW = new URL('../src/wyglad/tokeny.css', import.meta.url)
const PLIK_STYLOW = new URL('../src/wyglad/komponenty.css', import.meta.url)
const PLIK_NOTATEK = new URL('../docs/design/prosby-ukladu.md', import.meta.url)
const MAX_ZMIAN_STYLU = 300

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

type Obsluga = (req: IncomingMessage, res: ServerResponse) => Promise<void>

/** Wspólna otoczka endpointu: kontrola zaufania i obsługa błędów (błąd walidacji = 400, nic nie zapisane) */
function endpoint(obsluga: Obsluga): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    void (async () => {
      try {
        if (!czyZaufane(req)) return odpowiedz(res, 403, { blad: 'Laboratorium zapisuje tylko z tego komputera (localhost).' })
        await obsluga(req, res)
      } catch (blad) {
        odpowiedz(res, 400, { blad: blad instanceof Error ? blad.message : String(blad) })
      }
    })()
  }
}

async function czytajJson<T>(req: IncomingMessage): Promise<T> {
  return JSON.parse(await czytajCialo(req)) as T
}

/**
 * Endpointy Laboratorium (`<base>__lab/…`), tylko localhost:
 * - `tokeny`: GET = tokeny z tokeny.css, POST `{ zmiany: { "--nazwa": "wartość" } }` = zapis (L2),
 * - `style`: POST `{ zmiany: [{ selektor, wlasciwosc, wartosc }] }` = zapis do komponenty.css (L3),
 * - `notatka`: POST = dopisanie wpisu do docs/design/prosby-ukladu.md (L3).
 * Każdy zapis jest „wszystko albo nic”: błąd walidacji nie zmienia żadnego pliku.
 */
export function zapisLaboratorium(base: string): Plugin {
  return {
    name: 'lab-zapis',
    apply: 'serve',
    configureServer(serwer) {
      serwer.middlewares.use(
        `${base}__lab/tokeny`,
        endpoint(async (req, res) => {
          if (req.method === 'GET') {
            return odpowiedz(res, 200, { tokeny: czytajTokeny(readFileSync(PLIK_TOKENOW, 'utf-8')) })
          }
          if (req.method !== 'POST') return odpowiedz(res, 405, { blad: 'Dozwolone: GET, POST' })
          const { zmiany } = await czytajJson<{ zmiany?: Record<string, string> }>(req)
          if (!zmiany || typeof zmiany !== 'object') return odpowiedz(res, 400, { blad: 'Brak pola „zmiany”.' })
          const nowy = zapiszTokeny(readFileSync(PLIK_TOKENOW, 'utf-8'), zmiany)
          writeFileSync(PLIK_TOKENOW, nowy, 'utf-8')
          odpowiedz(res, 200, { tokeny: czytajTokeny(nowy), zapisano: Object.keys(zmiany).length })
        }),
      )

      serwer.middlewares.use(
        `${base}__lab/style`,
        endpoint(async (req, res) => {
          if (req.method !== 'POST') return odpowiedz(res, 405, { blad: 'Dozwolone: POST' })
          const { zmiany } = await czytajJson<{ zmiany?: ZmianaStylu[] }>(req)
          if (!Array.isArray(zmiany) || zmiany.length === 0 || zmiany.length > MAX_ZMIAN_STYLU) {
            return odpowiedz(res, 400, { blad: `„zmiany” musi być listą 1–${MAX_ZMIAN_STYLU} pozycji.` })
          }
          const wynik = zastosujZmianyStylu(readFileSync(PLIK_STYLOW, 'utf-8'), zmiany)
          writeFileSync(PLIK_STYLOW, wynik.css, 'utf-8')
          odpowiedz(res, 200, { zmienione: wynik.zmienione, nowe: wynik.nowe })
        }),
      )

      serwer.middlewares.use(
        `${base}__lab/notatka`,
        endpoint(async (req, res) => {
          if (req.method !== 'POST') return odpowiedz(res, 405, { blad: 'Dozwolone: POST' })
          const notatka = await czytajJson<Record<string, unknown>>(req)
          if (!czyPoprawnaNotatka(notatka)) return odpowiedz(res, 400, { blad: 'Notatka musi mieć treść (do 2000 znaków).' })
          const istniejacy = existsSync(PLIK_NOTATEK) ? readFileSync(PLIK_NOTATEK, 'utf-8') : null
          writeFileSync(PLIK_NOTATEK, dopiszNotatke(istniejacy, notatka, new Date()), 'utf-8')
          odpowiedz(res, 200, { zapisano: true })
        }),
      )
    },
  }
}
