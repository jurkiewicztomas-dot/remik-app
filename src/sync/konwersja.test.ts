import { describe, expect, it } from 'vitest'
import { TABELE_ARKUSZA, wierszNaRekord } from './konwersja.ts'
import type { NazwaTabeli } from './konwersja.ts'
import { PRZYKLADY } from './przyklady-testowe.ts'

/** Jak serwer zapisuje komórki (apps-script/remik-api.gs, naTekst): to, co wraca z `pobierz` */
function jakWArkuszu(rekord: Record<string, unknown>): Record<string, string> {
  const wynik: Record<string, string> = {}
  for (const [pole, v] of Object.entries(rekord)) {
    const tekst =
      v === null || v === undefined
        ? ''
        : typeof v === 'boolean'
          ? v
            ? 'TRUE'
            : 'FALSE'
          : typeof v === 'object'
            ? JSON.stringify(v)
            : String(v)
    if (tekst !== '') wynik[pole] = tekst // serwer pomija puste komórki
  }
  return wynik
}

describe('wierszNaRekord – odtwarzanie typów', () => {
  for (const tabela of TABELE_ARKUSZA) {
    it(`${tabela}: zapis jak w arkuszu i odczyt dają to samo`, () => {
      for (const rekord of PRZYKLADY[tabela]) {
        const w = wierszNaRekord(tabela, jakWArkuszu(rekord))
        expect(w).toEqual({ rekord })
      }
    })
  }

  it('puste komórki dają null tylko tam, gdzie wolno (lokalizacja, miejsce, rozdawal)', () => {
    const w = wierszNaRekord('gry', jakWArkuszu(PRZYKLADY.gry[1]))
    expect(w).toMatchObject({ rekord: { lokalizacjaId: null } })
  })

  it('wiersz rundy bez kolumny `joker` (sprzed 0.8.0) → joker: null', () => {
    const { joker: _pominiety, ...bezJokera } = jakWArkuszu(PRZYKLADY.rundy_wyniki[2])
    expect(wierszNaRekord('rundy_wyniki', bezJokera)).toMatchObject({ rekord: { joker: null, rozdawal: true } })
  })

  it('ignoruje nieznane kolumny', () => {
    const w = wierszNaRekord('gracze', { ...jakWArkuszu(PRZYKLADY.gracze[0]), notatka: 'ręczna' })
    expect(w).toEqual({ rekord: PRZYKLADY.gracze[0] })
  })

  it('akceptuje true/false małymi literami (ręczna edycja)', () => {
    const w = wierszNaRekord('gracze', { ...jakWArkuszu(PRZYKLADY.gracze[0]), usunieto: 'true' })
    expect(w).toMatchObject({ rekord: { usunieto: true } })
  })
})

describe('wierszNaRekord – błędne wiersze są odrzucane z opisem', () => {
  const dobry = () => jakWArkuszu(PRZYKLADY.rundy_wyniki[0])
  const blad = (tabela: NazwaTabeli, wiersz: Record<string, string>) => {
    const w = wierszNaRekord(tabela, wiersz)
    return 'blad' in w ? w.blad : null
  }

  it('liczba całkowita: tekst, ułamek, spacja', () => {
    expect(blad('rundy_wyniki', { ...dobry(), punkty: 'abc' })).toMatch(/punkty.*liczby całkowitej/)
    expect(blad('rundy_wyniki', { ...dobry(), punkty: '12.5' })).toMatch(/punkty/)
    expect(blad('rundy_wyniki', { ...dobry(), nrRundy: '1 ' })).toMatch(/nrRundy/)
  })

  it('brak wymaganych wartości', () => {
    expect(blad('rundy_wyniki', { ...dobry(), punkty: '' })).toMatch(/punkty/)
    const bezId = { ...dobry() }
    delete bezId.id
    expect(blad('rundy_wyniki', bezId)).toMatch(/„id”/)
    expect(blad('gracze', { ...jakWArkuszu(PRZYKLADY.gracze[0]), imie: '' })).toMatch(/imie/)
  })

  it('zła wartość logiczna, status spoza listy, zła data', () => {
    expect(blad('gracze', { ...jakWArkuszu(PRZYKLADY.gracze[0]), usunieto: 'tak' })).toMatch(/TRUE albo FALSE/)
    expect(blad('rundy_wyniki', { ...dobry(), status: 'wygrana' })).toMatch(/niedozwolona/)
    expect(blad('gry', { ...jakWArkuszu(PRZYKLADY.gry[0]), status: 'koniec' })).toMatch(/niedozwolona/)
    expect(blad('gracze', { ...jakWArkuszu(PRZYKLADY.gracze[0]), zmieniono: 'wczoraj' })).toMatch(/zmieniono/)
    expect(blad('gry', { ...jakWArkuszu(PRZYKLADY.gry[0]), data: '01.03.2024' })).toMatch(/RRRR-MM-DD/)
  })

  it('progi: zły JSON i brakujące wartości', () => {
    const g = jakWArkuszu(PRZYKLADY.grupy[0])
    expect(blad('grupy', { ...g, progi: '{nie json' })).toMatch(/JSON/)
    expect(blad('grupy', { ...g, progi: '{"win":-50}' })).toMatch(/progów/)
    expect(blad('grupy', { ...g, progi: '' })).toMatch(/progi/)
  })
})

describe('wierszNaRekord – gry.zakonczono (krok 4i)', () => {
  const wiersz = jakWArkuszu(PRZYKLADY.gry[0])
  const zakonczono = (w: Record<string, string>) => {
    const wynik = wierszNaRekord('gry', w)
    if ('blad' in wynik) throw new Error(wynik.blad)
    return (wynik.rekord as { zakonczono?: string | null }).zakonczono
  }

  it('wiersz sprzed 4i (brak kolumny i pusta komórka) = null, gra wczytuje się normalnie', () => {
    const { zakonczono: _, ...bezKolumny } = wiersz
    expect(zakonczono(bezKolumny)).toBeNull()
    expect(zakonczono({ ...wiersz, zakonczono: '' })).toBeNull()
  })

  it('poprawna data wraca bez zmian', () => {
    expect(zakonczono(wiersz)).toBe('2024-03-01T20:30:00.000Z')
  })

  it('niepoprawna data (np. ręczna edycja) = null, a nie błąd całego wiersza gry', () => {
    expect(zakonczono({ ...wiersz, zakonczono: 'wczoraj wieczorem' })).toBeNull()
  })
})

describe('wierszNaRekord – grupy.typ (etap 5, partyjka)', () => {
  const wiersz = jakWArkuszu(PRZYKLADY.grupy[0])
  const odczyt = (w: Record<string, string>) => wierszNaRekord('grupy', w)

  it('brak kolumny albo pusta komórka (wiersze sprzed etapu 5) = grupa stała: pole `typ` pominięte', () => {
    const { typ: _brak, ...bezKolumny } = wiersz
    expect(odczyt(bezKolumny)).toEqual({ rekord: PRZYKLADY.grupy[0] })
    const wynik = odczyt({ ...wiersz, typ: '' })
    expect(wynik).toEqual({ rekord: PRZYKLADY.grupy[0] })
    expect('rekord' in wynik && 'typ' in wynik.rekord).toBe(false)
  })

  it('stala i partyjka wchodzą bez zmian', () => {
    expect(odczyt({ ...wiersz, typ: 'stala' })).toMatchObject({ rekord: { typ: 'stala' } })
    expect(odczyt({ ...wiersz, typ: 'partyjka' })).toMatchObject({ rekord: { typ: 'partyjka' } })
  })

  it('nieznana wartość = odrzucony wiersz (partyjka nie może po cichu stać się grupą stałą)', () => {
    const wynik = odczyt({ ...wiersz, typ: 'Partyjka' })
    expect('blad' in wynik && wynik.blad).toMatch(/typ.*stala.*partyjka/)
  })
})
