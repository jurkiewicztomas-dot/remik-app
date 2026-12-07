// Odczyt odpowiedzi akcji `pobierz` (docs/synchronizacja.md, rozdział 2).
// Czysta logika – bez sieci i bez bazy, dzięki czemu ma testy.
//
// Zasada: odpowiedź bez kompletu tabel to błąd całego pobrania (nic nie wchodzi do telefonu).
// Pojedynczy wiersz, którego nie da się bezpiecznie odczytać, jest pomijany i zgłaszany –
// reszta danych wchodzi, a użytkownik widzi, co pominięto i dlaczego.
import type { Rekord } from '../model/typy.ts'
import { BladApi } from './api.ts'
import type { OdpowiedzOk } from './api.ts'
import { TABELE_ARKUSZA, wierszNaRekord } from './konwersja.ts'
import type { NazwaTabeli } from './konwersja.ts'

export interface PominietyWiersz {
  tabela: string
  id: string
  powod: string
}

export interface Pobrane {
  rekordy: Record<NazwaTabeli, Rekord[]>
  pominiete: PominietyWiersz[]
  czasSerwera: string
}

/** Komunikat po „Aktualizuj” w HISTORII: błąd albo to, co przyszło z arkusza */
export function opisAktualizacji(
  blad: string | null,
  wynik: { nowe: number; zaktualizowane: number; pominiete: PominietyWiersz[] } | null,
): string {
  if (blad !== null || wynik === null) return `Nie udało się zaktualizować: ${blad ?? 'brak odpowiedzi.'}`
  const opis =
    wynik.nowe + wynik.zaktualizowane === 0
      ? 'Dane są aktualne – w arkuszu nie ma nic nowszego.'
      : `Zaktualizowano z arkusza. Nowe: ${wynik.nowe}, zaktualizowane: ${wynik.zaktualizowane}.`
  const pominiete = wynik.pominiete.length
  return pominiete ? `${opis} Pominięte wiersze: ${pominiete} (szczegóły w Ustawieniach).` : opis
}

export function odczytajPobranie(odp: OdpowiedzOk): Pobrane {
  const dane = odp.dane
  if (typeof dane !== 'object' || dane === null || Array.isArray(dane)) {
    throw new BladApi('Odpowiedź serwera nie zawiera danych.')
  }
  const czasSerwera = typeof odp.czasSerwera === 'string' ? odp.czasSerwera : ''
  if (Number.isNaN(Date.parse(czasSerwera))) throw new BladApi('Odpowiedź serwera nie zawiera poprawnego czasu.')

  const rekordy = {} as Record<NazwaTabeli, Rekord[]>
  const pominiete: PominietyWiersz[] = []
  for (const tabela of TABELE_ARKUSZA) {
    const wiersze = (dane as Record<string, unknown>)[tabela]
    if (!Array.isArray(wiersze)) throw new BladApi(`Odpowiedź serwera nie zawiera tabeli „${tabela}”.`)
    rekordy[tabela] = []
    for (const wiersz of wiersze as unknown[]) {
      if (typeof wiersz !== 'object' || wiersz === null || Array.isArray(wiersz)) {
        pominiete.push({ tabela, id: '?', powod: 'wiersz nie jest obiektem' })
        continue
      }
      const pola = wiersz as Record<string, unknown>
      const id = typeof pola.id === 'string' ? pola.id : '?'
      const nieTekst = Object.entries(pola).find(([, v]) => typeof v !== 'string')
      if (nieTekst) {
        pominiete.push({ tabela, id, powod: `pole „${nieTekst[0]}” nie jest tekstem` })
        continue
      }
      const wynik = wierszNaRekord(tabela, pola as Record<string, string>)
      if ('blad' in wynik) pominiete.push({ tabela, id, powod: wynik.blad })
      else rekordy[tabela].push(wynik.rekord)
    }
  }
  return { rekordy, pominiete, czasSerwera }
}
