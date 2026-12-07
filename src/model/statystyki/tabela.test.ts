// Testy tabeli porównawczej na fikcyjnych grach; oczekiwane teksty policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import type { KluczStatystyki } from './opisy.ts'
import { policzStatystyki } from './silnik.ts'
import { bezSekcji, tabelaGraczy } from './tabela.ts'
import { przygotujGry } from './zbiorGier.ts'

const tabela = (gry: OpisGry[]) => {
  const dane = zbudujDane(gry)
  return tabelaGraczy(policzStatystyki(przygotujGry(dane)), dane)
}

const gra = (id: string, gracze: string[], rundy: (number | null)[][]): OpisGry => ({
  id, grupa: 'gr_1', data: '2024-06-01', miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
})

// A i D po 15 rund (próg 3). C: 2 rundy, B: 1 runda, E: w składzie bez rund
const t = tabela([
  gra('ga_1', ['d', 'a'], Array.from({ length: 15 }, () => [40, 40])),
  gra('ga_2', ['c', 'b', 'e'], [[-100, 20, null], [-100, null, null]]),
])
const wiersz = (klucz: KluczStatystyki) => t.sekcje.flatMap((s) => s.wiersze).find((w) => w.opis.klucz === klucz)!

describe('tabelaGraczy', () => {
  it('kolumny: pozycja, przy remisie alfabetycznie, poniżej progu na końcu wg średniej, bez rund ostatni', () => {
    expect(t.gracze.map((g) => [g.imie, g.pozycja, g.porownywalny])).toEqual([
      ['Gracz A', 1, true],
      ['Gracz D', 1, true],
      ['Gracz C', null, false],
      ['Gracz B', null, false],
      ['Gracz E', null, false],
    ])
  })

  it('sekcje i liczba wierszy', () => {
    expect(t.sekcje.map((s) => [s.tytul, s.wiersze.length])).toEqual([
      ['Podsumowanie', 5],
      ['Forma', 6],
      ['Zakończenia rund', 5],
      ['Średnie', 3],
      ['Rekordy', 3],
      ['Pozycje w grach', 6],
      ['Przy stole', 6],
      ['Passy (z rzędu)', 7],
    ])
  })

  it('komórki idą w kolejności kolumn; pozycja poniżej progu to „—”', () => {
    expect(wiersz('pozycja').komorki.map((k) => k.tekst)).toEqual(['1', '1', '—', '—', '—'])
    expect(wiersz('srednia').komorki.map((k) => k.tekst)).toEqual(['40,0', '40,0', '−100,0', '20,0', '—'])
  })

  it('udział: procent i liczba; bez rund samo „—”', () => {
    const [a, , c, , e] = wiersz('super_win').komorki
    expect([a.tekst, a.liczba]).toEqual(['0,0%', 0])
    expect([c.tekst, c.liczba]).toEqual(['100,0%', 2])
    expect([e.tekst, e.liczba]).toEqual(['—', undefined])
  })

  it('rekord gry ze szczegółami: data, miejsce, liczba rund', () => {
    expect(wiersz('max_gra').komorki[0]).toMatchObject({
      tekst: '600', // 15 × 40
      rekord: { punkty: '600', data: '01.06.2024', miejsce: 'Miejsce X', rundGry: 15 },
    })
    // Bez rekordu komórka nie ma czego pokazać po dotknięciu
    expect(wiersz('max_gra').komorki[4].tekst).toBe('—')
    expect(wiersz('max_gra').komorki[4].rekord).toBeUndefined()
  })

  it('najmniej w grze: te same szczegóły; mniej lepiej', () => {
    // A i D grali tylko 15-rundową grę (600), więc ich minimum to ten sam wynik
    expect(wiersz('min_gra').komorki[0]).toMatchObject({ tekst: '600', rekord: { rundGry: 15 } })
    expect(wiersz('min_gra').komorki[2]).toMatchObject({ tekst: '−200', rekord: { rundGry: 2 } }) // Gracz C
    expect(wiersz('min_gra').komorki[4].rekord).toBeUndefined()
  })

  it('wyróżnienia tylko wśród porównywalnych: A i D równi, więc brak, mimo skrajnych szarych kolumn', () => {
    expect(wiersz('srednia').komorki.map((k) => k.wyroznienie)).toEqual(Array(5).fill(undefined))
  })

  it('passa: długość z datami; z rundami bez takiej passy „0”, bez rund „—”', () => {
    // Kolumny A, D, C, B, E: tylko C wygrywał (2 rundy)
    expect(wiersz('passa_wygrane').komorki.map((k) => k.tekst)).toEqual(['0', '0', '2', '0', '—'])
    expect(wiersz('passa_wygrane').komorki[2].passa).toMatchObject({ od: '01.06.2024', do: '01.06.2024', okres: '01.06.2024' })
    expect(wiersz('passa_wygrane').komorki[0].passa).toBeUndefined()
  })

  it('MIEJSCE: tabela bez sekcji pass', () => {
    expect(bezSekcji(t, 'passy').sekcje.map((s) => s.sekcja)).toEqual([
      'podsumowanie', 'forma', 'zakonczenia', 'srednie', 'rekordy', 'pozycje', 'stol',
    ])
  })

  it('Joker w grach z historii: same „—”', () => {
    expect(wiersz('joker_losowal').komorki.map((k) => k.tekst)).toEqual(Array(5).fill('—'))
  })
})

describe('„k z n” na Karcie gracza', () => {
  const kZN = (klucz: KluczStatystyki) =>
    wiersz(klucz).komorki.map((k) => (k.ranking ? `${k.ranking.pozycja} z ${k.ranking.z}` : null))

  it('porównywalni mają pozycję (remis wspólna), poniżej progu bez pozycji', () => {
    expect(kZN('srednia')).toEqual(['1 z 2', '1 z 2', null, null, null])
  })

  it('statystyka neutralna bez pozycji', () => {
    expect(kZN('suma')).toEqual([null, null, null, null, null])
  })
})

describe('nowe wiersze (4h-2)', () => {
  // 8 gier 2-osobowych: A przegrywa 3 pierwsze i wygrywa 5 ostatnich, B odwrotnie. Gra z aplikacji: A siedzi 1.
  const gry = Array.from({ length: 8 }, (_, i): OpisGry => ({
    ...gra(`ga_${i + 1}`, ['a', 'b'], [i < 3 ? [40, -50] : [-50, 40]]),
    data: `2024-06-0${i + 1}`,
    przyStole: true,
  }))
  const wynik = tabela(gry)
  const komorki = (klucz: KluczStatystyki) =>
    wynik.sekcje.flatMap((s) => s.wiersze).find((w) => w.opis.klucz === klucz)!.komorki

  it('trend: strzałka, dwie średnie i kolor ze strzałki; bez „k z n”', () => {
    // A: pozycje 2,2,2,1,1,1,1,1 → ostatnie 5 = 1,0; wszystkie 11/8 = 1,4 → lepiej. B odwrotnie: 2,0 / 1,6
    expect(komorki('trend').map((k) => [k.tekst, k.liczba, k.wyroznienie, k.ranking])).toEqual([
      ['▲', '1,0 / 1,4', 'najlepszy', undefined],
      ['▼', '2,0 / 1,6', 'najgorszy', undefined],
    ])
  })

  it('forma: kropki i rozbicie wygranych z 3 ostatnich gier, z „k z n”', () => {
    expect(komorki('forma_pozycje')[0].forma?.map((p) => p?.pozycja)).toEqual([1, 1, 1])
    expect(komorki('forma_win').map((k) => k.tekst)).toEqual(['3', '0'])
    expect(komorki('forma_win')[0].ranking).toEqual({ pozycja: 1, z: 2 })
  })

  it('gdy rozdawał: imię i liczba rund; kto nie rozdawał, ma „—”', () => {
    // Jedna runda na grę, więc zawsze rozdaje A; B wygrywa 3 rundy, A 5
    expect(komorki('rozdawal').map((k) => k.tekst)).toEqual(['8', '—'])
    expect(komorki('rozdawal_wygrywa').map((k) => [k.tekst, k.liczba])).toEqual([['Gracz A', '5×'], ['—', undefined]])
  })

  it('trend poniżej 8 gier to „—”', () => {
    expect(wiersz('trend').komorki.map((k) => k.tekst)).toEqual(Array(5).fill('—'))
  })
})
