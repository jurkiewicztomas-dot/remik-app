// Próba odczytu kart ze zdjęcia na arkuszu TEST (etap 4K) – zanim w aplikacji powstanie przycisk 📷.
// Użycie: npm run test-karty -- "C:\Projekty\remik-dane\zdjecie.jpg"
// Adres API i klucz są w pliku POZA repo (domyślnie C:\Projekty\remik-dane\test-api.json):
//   {"adresApi": "https://script.google.com/macros/s/…/exec", "klucz": "…"}
// Skrypt niczego nie zapisuje; zdjęcie tylko czyta i wysyła.
import { readFileSync } from 'node:fs'
import { oznaczDuplikaty, policzKarty } from '../src/model/punktyKart.ts'
import type { Karta } from '../src/model/punktyKart.ts'

const PLIK_USTAWIEN = process.env.REMIK_TEST_API ?? 'C:\\Projekty\\remik-dane\\test-api.json'
const MAX_BAJTOW_ZDJECIA = 2 * 1024 * 1024
/** Cennik claude-sonnet-5-5 w USD za milion tokenów (stan: grudzień 2026) */
const CENA_WEJSCIA = 2
const CENA_WYJSCIA = 10

interface Odpowiedz {
  ok: boolean
  blad?: string
  arkusz?: string
  model?: string
  karty?: (Karta & { uwaga?: string })[]
  zuzycie?: { wejscie: number; wyjscie: number }
}

/** Komunikat dla użytkownika zamiast śladu stosu */
class BladProby extends Error {}

function wczytajUstawienia(): { adresApi: string; klucz: string } {
  let tekst: string
  try {
    tekst = readFileSync(PLIK_USTAWIEN, 'utf8')
  } catch {
    throw new BladProby(`Nie mogę odczytać pliku ${PLIK_USTAWIEN}.`)
  }
  let ustawienia: { adresApi?: unknown; klucz?: unknown }
  try {
    ustawienia = JSON.parse(tekst.replace(/^\uFEFF/, ''))
  } catch {
    // Komunikatu z JSON.parse nie pokazujemy – zawiera fragment pliku z kluczem
    throw new BladProby(`Plik ${PLIK_USTAWIEN} nie jest poprawnym JSON-em (sprawdź cudzysłowy i przecinek).`)
  }
  const { adresApi, klucz } = ustawienia
  if (typeof adresApi !== 'string' || !adresApi.startsWith('https://') || typeof klucz !== 'string' || !klucz) {
    throw new BladProby(`W pliku ${PLIK_USTAWIEN} brakuje pola „adresApi” albo „klucz”.`)
  }
  return { adresApi: adresApi.trim(), klucz: klucz.trim() }
}

function wczytajZdjecie(sciezka: string): Buffer {
  let zdjecie: Buffer
  try {
    zdjecie = readFileSync(sciezka)
  } catch {
    throw new BladProby(`Nie mogę odczytać zdjęcia ${sciezka}.`)
  }
  if (zdjecie[0] !== 0xff || zdjecie[1] !== 0xd8) throw new BladProby('To nie jest plik JPEG.')
  if (zdjecie.length > MAX_BAJTOW_ZDJECIA) {
    throw new BladProby('Zdjęcie ma ponad 2 MB – zmniejsz je (dłuższy bok około 1600 px).')
  }
  return zdjecie
}

async function wyslij(ustawienia: { adresApi: string; klucz: string }, akcja: string, dane: unknown) {
  let tekst: string
  try {
    const odp = await fetch(ustawienia.adresApi, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ wersja: 1, klucz: ustawienia.klucz, urzadzenie: 'ur_testkarty0', akcja, dane }),
      signal: AbortSignal.timeout(90_000),
    })
    tekst = await odp.text()
  } catch {
    throw new BladProby('Brak odpowiedzi serwera (internet, adres albo ponad 90 s).')
  }
  try {
    return JSON.parse(tekst) as Odpowiedz
  } catch {
    throw new BladProby('Serwer nie zwrócił JSON-a – sprawdź adres i czy wdrożenie ma dostęp „Każdy”.')
  }
}

function wypiszZuzycie({ wejscie, wyjscie }: { wejscie: number; wyjscie: number }) {
  const usd = (wejscie * CENA_WEJSCIA + wyjscie * CENA_WYJSCIA) / 1_000_000
  console.log(`Tokeny: wejście ${wejscie}, wyjście ${wyjscie}.`)
  console.log(`Szacowany koszt zdjęcia: $${usd.toFixed(4)} (ok. ${(usd * 100).toFixed(1)} centa USD).`)
}

function wypiszKarty(karty: (Karta & { uwaga?: string })[]) {
  const duplikaty = oznaczDuplikaty(karty)
  karty.forEach((k, i) => {
    const znaki = [k.niepewna ? `? ${k.uwaga ?? ''}`.trim() : '', duplikaty[i] ? 'DUPLIKAT' : '']
    console.log(`${String(i + 1).padStart(2)}. ${k.figura.padEnd(5)} ${(k.kolor ?? '').padEnd(5)} ${znaki.join(' ')}`)
  })
  const w = policzKarty(karty)
  console.log(`\nKart: ${w.liczbaKart} (niepewnych: ${w.liczbaNiepewnych}).`)
  console.log(`Punkty z kart: ${w.punktyKart}, dopłata: +${w.doplata}, SUMA: ${w.suma}.`)
}

async function proba() {
  const sciezka = process.argv[2]
  if (!sciezka) throw new BladProby('Podaj ścieżkę do zdjęcia: npm run test-karty -- "C:\\…\\zdjecie.jpg"')
  const zdjecie = wczytajZdjecie(sciezka)
  const ustawienia = wczytajUstawienia()

  const ping = await wyslij(ustawienia, 'ping', null)
  if (!ping.ok) throw new BladProby(`Serwer: ${ping.blad}`)
  console.log(`Arkusz: „${ping.arkusz}”. Wysyłam zdjęcie (${Math.round(zdjecie.length / 1024)} KB)…`)

  const start = Date.now()
  const odp = await wyslij(ustawienia, 'karty', { zdjecie: zdjecie.toString('base64') })
  console.log(`Odpowiedź po ${((Date.now() - start) / 1000).toFixed(1)} s.\n`)
  if (odp.ok && odp.karty) wypiszKarty(odp.karty)
  if (odp.zuzycie) {
    console.log('')
    wypiszZuzycie(odp.zuzycie)
  }
  if (!odp.ok) throw new BladProby(`Serwer: ${odp.blad}`)
}

try {
  await proba()
} catch (blad) {
  if (!(blad instanceof BladProby)) throw blad
  console.error(blad.message)
  process.exitCode = 1
}
