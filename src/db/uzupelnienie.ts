// Uruchamianie uzupełnienia `gry.zakonczono` (logika: src/model/uzupelnienieZakonczono.ts).
import { zbudujUzupelnienieZakonczono } from '../model/uzupelnienieZakonczono.ts'
import { pobierzDane, zapiszRekordy } from './baza.ts'

let wToku: Promise<number> | null = null

/**
 * Uzupełnia `zakonczono` w zakończonych grach z aplikacji, które go nie mają. Zmiany idą do kolejki
 * (do arkusza) jak każdy zapis. Idempotentne; równoległe wywołania łączą się w jedno.
 * Wywoływane przy starcie aplikacji i po pobraniu z arkusza (pobranie może przynieść gry sprzed 4i).
 * Zwraca liczbę uzupełnionych gier.
 */
export function uzupelnijZakonczono(): Promise<number> {
  wToku ??= (async () => {
    try {
      const zmiany = zbudujUzupelnienieZakonczono(await pobierzDane())
      await zapiszRekordy(zmiany)
      return zmiany.length
    } finally {
      wToku = null
    }
  })()
  return wToku
}
