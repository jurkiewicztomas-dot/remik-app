// Zamiana wierszy z arkusza (same teksty) z powrotem na rekordy (docs/synchronizacja.md, rozdział 3).
// Serwer zapisuje: liczba → tekst, true/false → TRUE/FALSE, null → pusta komórka,
// obiekt → JSON. Typy zna tylko aplikacja, więc to tu je odtwarzamy – i tu pilnujemy,
// żeby do telefonu nie wszedł rekord, którego nie da się bezpiecznie odczytać.
import type { ProgiPunktow, Rekord } from '../model/typy.ts'

export const TABELE_ARKUSZA = [
  'grupy',
  'gracze',
  'grupa_gracze',
  'lokalizacje',
  'gry',
  'gra_gracze',
  'rundy_wyniki',
] as const
export type NazwaTabeli = (typeof TABELE_ARKUSZA)[number]

type TypPola =
  | 'tekst'
  | 'tekstNull'
  | 'dataNull'
  | 'liczba'
  | 'liczbaNull'
  | 'logiczna'
  | 'logicznaNull'
  | 'progi'
  | 'typGrupy'

const WSPOLNE: Record<string, TypPola> = {
  id: 'tekst',
  utworzono: 'tekst',
  zmieniono: 'tekst',
  usunieto: 'logiczna',
}

/** Pola każdej tabeli (bez wspólnych) – zgodne z src/model/typy.ts */
const SCHEMAT: Record<NazwaTabeli, Record<string, TypPola>> = {
  // typ: brak kolumny / pusta komórka (wiersze sprzed etapu 5) = pole pominięte, czyli grupa stała
  grupy: { nazwa: 'tekst', progi: 'progi', typ: 'typGrupy' },
  gracze: { imie: 'tekst' },
  grupa_gracze: { grupaId: 'tekst', graczId: 'tekst', kolejnosc: 'liczba' },
  lokalizacje: { nazwa: 'tekst' },
  gry: {
    grupaId: 'tekst',
    data: 'tekst',
    lokalizacjaId: 'tekstNull',
    status: 'tekst',
    zakonczono: 'dataNull', // brak kolumny (wiersze sprzed 4i) = null
  },
  gra_gracze: { graId: 'tekst', graczId: 'tekst', miejscePrzyStole: 'liczbaNull' },
  rundy_wyniki: {
    graId: 'tekst',
    nrRundy: 'liczba',
    graczId: 'tekst',
    punkty: 'liczba',
    status: 'tekst',
    rozdawal: 'logicznaNull',
    joker: 'logicznaNull', // brak kolumny (wiersze sprzed 0.8.0) = null
  },
}

const DOZWOLONE_WARTOSCI: Record<string, Partial<Record<string, readonly string[]>>> = {
  gry: { status: ['w_toku', 'zakonczona'] },
  rundy_wyniki: { status: ['super_win', 'win', 'wyjscie', 'bez_wyjscia'] },
}

const POLA_PROGOW: (keyof ProgiPunktow)[] = [
  'superWin',
  'win',
  'wyjscieOd',
  'wyjscieDo',
  'bezWyjsciaOd',
  'bezWyjsciaDo',
]

export type WynikKonwersji = { rekord: Rekord } | { blad: string }

class BladPola extends Error {}

function odczytajPole(typ: TypPola, tekst: string, pole: string): unknown {
  const pusty = tekst === ''
  switch (typ) {
    case 'tekst':
      if (pusty) throw new BladPola(`brak wartości w polu „${pole}”`)
      return tekst
    case 'tekstNull':
      return pusty ? null : tekst
    case 'dataNull':
      // Pole pomocnicze (czas gry): pusta albo niepoprawna data = „brak”, nie błąd – wiersz gry ma się wczytać
      return pusty || Number.isNaN(Date.parse(tekst)) ? null : tekst
    case 'liczba':
    case 'liczbaNull': {
      if (pusty) {
        if (typ === 'liczbaNull') return null
        throw new BladPola(`brak wartości w polu „${pole}”`)
      }
      if (!/^-?\d{1,15}$/.test(tekst)) {
        throw new BladPola(`pole „${pole}”: oczekiwano liczby całkowitej, jest „${tekst}”`)
      }
      return Number(tekst)
    }
    case 'logiczna':
    case 'logicznaNull': {
      if (pusty) {
        if (typ === 'logicznaNull') return null
        throw new BladPola(`brak wartości w polu „${pole}”`)
      }
      const t = tekst.toLowerCase()
      if (t === 'true') return true
      if (t === 'false') return false
      throw new BladPola(`pole „${pole}”: oczekiwano TRUE albo FALSE, jest „${tekst}”`)
    }
    case 'typGrupy':
      // Nieznana wartość = błąd wiersza: błędnie „stała” partyjka mieszałaby się ze statystykami grup
      if (pusty) return undefined
      if (tekst === 'stala' || tekst === 'partyjka') return tekst
      throw new BladPola(`pole „${pole}”: oczekiwano „stala” albo „partyjka”, jest „${tekst}”`)
    case 'progi': {
      let obiekt: unknown
      try {
        obiekt = JSON.parse(tekst)
      } catch {
        throw new BladPola(`pole „${pole}”: to nie jest poprawny JSON`)
      }
      const o = obiekt as Record<string, unknown> | null
      if (!o || typeof o !== 'object' || POLA_PROGOW.some((p) => !Number.isFinite(o[p]))) {
        throw new BladPola(`pole „${pole}”: brakuje którejś z wartości progów`)
      }
      return Object.fromEntries(POLA_PROGOW.map((p) => [p, o[p]]))
    }
  }
}

const dataISO = (t: string) => !Number.isNaN(Date.parse(t))

/**
 * Wiersz z arkusza (nazwa pola → tekst; brak pola = pusta komórka) → rekord.
 * Nieznane kolumny są ignorowane. Zwraca opis błędu, gdy wiersza nie da się bezpiecznie odczytać.
 */
export function wierszNaRekord(tabela: NazwaTabeli, wiersz: Record<string, string>): WynikKonwersji {
  const rekord: Record<string, unknown> = {}
  try {
    for (const [pole, typ] of Object.entries({ ...WSPOLNE, ...SCHEMAT[tabela] })) {
      const tekst = wiersz[pole] ?? ''
      if (typeof tekst !== 'string') throw new BladPola(`pole „${pole}” nie jest tekstem`)
      const wartosc = odczytajPole(typ, tekst, pole)
      if (wartosc !== undefined) rekord[pole] = wartosc
      const dozwolone = DOZWOLONE_WARTOSCI[tabela]?.[pole]
      if (dozwolone && !dozwolone.includes(tekst)) {
        throw new BladPola(`pole „${pole}”: niedozwolona wartość „${tekst}”`)
      }
    }
    if (!dataISO(rekord.zmieniono as string)) throw new BladPola('pole „zmieniono” nie jest datą')
    if (!dataISO(rekord.utworzono as string)) throw new BladPola('pole „utworzono” nie jest datą')
    if (tabela === 'gry' && !/^\d{4}-\d{2}-\d{2}$/.test(rekord.data as string)) {
      throw new BladPola(`pole „data”: oczekiwano RRRR-MM-DD, jest „${String(rekord.data)}”`)
    }
  } catch (blad) {
    if (blad instanceof BladPola) return { blad: blad.message }
    throw blad
  }
  return { rekord: rekord as unknown as Rekord }
}
