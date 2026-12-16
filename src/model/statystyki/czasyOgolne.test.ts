// Rekordy czasu gry i rundy na ekranie „Rekordy i passy” (etap 4i-4). Dane fikcyjne (Gracz A–B, Miejsce X–Y).
import { describe, expect, it } from 'vitest'
import { czasyZbioru } from './czasy.ts'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { zestawienieOgolne } from './ogolne.ts'
import { policzStatystyki } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

// Każda gra założona o 18:00 swojego dnia; `zapisy` = czasy zapisu rund (HH:MM), `koniec` = zakonczono.
interface Opis { id: string; data: string; miejsce?: string; zapisy: string[]; koniec: string | null; przyStole?: boolean }
const zestaw = (opisy: Opis[]) => {
  const dane = zbudujDane(
    opisy.map((o): OpisGry => ({
      id: o.id, grupa: 'gr_1', data: o.data, miejsce: o.miejsce ?? 'lk_x', gracze: ['gc_a', 'gc_b'],
      przyStole: o.przyStole ?? true, rundy: o.zapisy.map(() => [-50, 10]),
    })),
  )
  const po = new Map(opisy.map((o) => [o.id, o]))
  dane.gry = dane.gry.map((g) => ({ ...g, zakonczono: po.get(g.id)!.koniec === null ? null : `${g.data}T${po.get(g.id)!.koniec}:00.000Z` }))
  dane.rundyWyniki = dane.rundyWyniki.map((w) => ({ ...w, utworzono: `${po.get(w.graId)!.data}T${po.get(w.graId)!.zapisy[w.nrRundy - 1]}:00.000Z` }))
  const gry = przygotujGry(dane)
  return zestawienieOgolne(policzStatystyki(gry), dane, czasyZbioru(gry)).czasy
}
const pobierz = (c: ReturnType<typeof zestaw>, klucz: string) => c.find((r) => r.klucz === klucz)!

const A: Opis = { id: 'ga_a', data: '2024-01-10', zapisy: ['18:10', '18:30', '18:35'], koniec: '18:40' } // gra 40 min; rundy 10/20/5
const B: Opis = { id: 'ga_b', data: '2024-01-11', miejsce: 'lk_y', zapisy: ['18:05', '18:15'], koniec: '18:20' } // gra 20 min; rundy 5/10
const C: Opis = { id: 'ga_c', data: '2024-01-12', zapisy: ['18:04', '18:09'], koniec: '18:10' } // gra 10 min; rundy 4/5
const H: Opis = { id: 'ga_h', data: '2024-01-13', zapisy: ['18:03', '18:50'], koniec: '19:00', przyStole: false } // import: bez czasów

describe('rekordy czasu na ekranie Rekordy i passy', () => {
  const c = zestaw([A, B, C, H])

  it('cztery karty w stałej kolejności, wartość w formacie „N min”', () => {
    expect(c.map((r) => [r.klucz, r.tytul, r.wartosc])).toEqual([
      ['czas_najdluzsza_gra', 'Najdłuższa gra (czas)', '40 min'],
      ['czas_najkrotsza_gra', 'Najkrótsza gra (czas)', '10 min'],
      ['czas_najdluzsza_runda', 'Najdłuższa runda (czas)', '20 min'],
      ['czas_najkrotsza_runda', 'Najkrótsza runda (czas)', '4 min'],
    ])
  })

  it('wpis: data, miejsce i liczba rund; dla rundy także jej numer', () => {
    expect(pobierz(c, 'czas_najdluzsza_gra').wpisy.lista).toEqual([{ id: 'ga_a', kto: '10.01.2024', opis: 'Miejsce X · rund: 3' }])
    expect(pobierz(c, 'czas_najdluzsza_runda').wpisy.lista).toEqual([{ id: 'ga_a:2', kto: '10.01.2024 · runda 2', opis: 'Miejsce X · rund: 3' }])
    expect(pobierz(c, 'czas_najkrotsza_runda').wpisy.lista[0]).toMatchObject({ id: 'ga_c:1', kto: '12.01.2024 · runda 1' })
  })

  it('miejsce innej gry jest jej własne (Miejsce Y)', () => {
    const d = zestaw([B, C])
    expect(pobierz(d, 'czas_najdluzsza_gra').wpisy.lista[0].opis).toBe('Miejsce Y · rund: 2')
  })

  it('remis po dokładnych ms: wszystkie gry, od najnowszej', () => {
    const X: Opis = { id: 'ga_x', data: '2024-01-10', zapisy: ['18:05', '18:10'], koniec: '18:10' }
    const Y: Opis = { id: 'ga_y', data: '2024-01-11', zapisy: ['18:05', '18:10'], koniec: '18:10' }
    const d = zestaw([X, Y])
    expect(pobierz(d, 'czas_najdluzsza_gra').wpisy.lista.map((w) => w.id)).toEqual(['ga_y', 'ga_x'])
    expect(pobierz(d, 'czas_najkrotsza_runda').wpisy.lista.map((w) => w.id)).toEqual(['ga_y:2', 'ga_y:1', 'ga_x:2']) // do 3 wpisów, czwarty w „+N”
    expect(pobierz(d, 'czas_najkrotsza_runda').wpisy.reszta).toBe(1)
  })

  it('brak czasu = „—”, bez błędu: same gry z importu i pusty zbiór', () => {
    for (const d of [zestaw([H]), zestaw([])]) {
      expect(d.map((r) => r.wartosc)).toEqual(['—', '—', '—', '—'])
      expect(d.every((r) => r.wpisy.lista.length === 0 && r.wpisy.reszta === 0)).toBe(true)
    }
  })

  it('gra bez zakonczono: karty gry „—”, ale rundy mają czasy', () => {
    const bezKonca = zestaw([{ ...A, koniec: null }])
    expect(pobierz(bezKonca, 'czas_najdluzsza_gra')).toMatchObject({ wartosc: '—', wpisy: { lista: [], reszta: 0 } })
    expect(pobierz(bezKonca, 'czas_najdluzsza_runda').wartosc).toBe('20 min') // rundy mają czasy mimo braku zakonczono
  })

  it('bez trzeciego argumentu (inne testy) karty są puste, ale istnieją', () => {
    const dane = zbudujDane([{ id: 'ga_1', grupa: 'gr_1', data: '2024-01-10', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], rundy: [[-50, 10]] }])
    const o = zestawienieOgolne(policzStatystyki(przygotujGry(dane)), dane)
    expect(o.czasy.map((r) => r.wartosc)).toEqual(['—', '—', '—', '—'])
  })
})
