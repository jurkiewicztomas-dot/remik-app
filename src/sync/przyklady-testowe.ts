// Fikcyjne rekordy do testów (bez prawdziwych danych) – używane w testach konwersji i serwera.
import type { NazwaTabeli } from './konwersja.ts'

const T = '2026-12-01T10:00:00.000Z'
const wspolne = { utworzono: T, zmieniono: T, usunieto: false }

/** Po jednym przykładowym rekordzie każdej tabeli (fikcyjne dane) */
export const PRZYKLADY: Record<NazwaTabeli, Record<string, unknown>[]> = {
  grupy: [
    {
      id: 'gr_aaaaaaaaaa',
      nazwa: 'Paczka A',
      progi: { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 },
      ...wspolne,
    },
  ],
  gracze: [{ id: 'gc_aaaaaaaaaa', imie: 'Ala', ...wspolne }, { id: 'gc_bbbbbbbbbb', imie: 'Bartek', ...wspolne, usunieto: true }],
  grupa_gracze: [{ id: 'gr_aaaaaaaaaa:gc_aaaaaaaaaa', grupaId: 'gr_aaaaaaaaaa', graczId: 'gc_aaaaaaaaaa', kolejnosc: 0, ...wspolne }],
  lokalizacje: [{ id: 'lk_aaaaaaaaaa', nazwa: 'Kawiarnia Testowa', ...wspolne }],
  gry: [
    { id: 'ga_aaaaaaaaaa', grupaId: 'gr_aaaaaaaaaa', data: '2024-03-01', lokalizacjaId: 'lk_aaaaaaaaaa', status: 'zakonczona', zakonczono: '2024-03-01T20:30:00.000Z', ...wspolne },
    { id: 'ga_bbbbbbbbbb', grupaId: 'gr_aaaaaaaaaa', data: '2024-03-02', lokalizacjaId: null, status: 'w_toku', zakonczono: null, ...wspolne },
  ],
  gra_gracze: [
    { id: 'ga_aaaaaaaaaa:gc_aaaaaaaaaa', graId: 'ga_aaaaaaaaaa', graczId: 'gc_aaaaaaaaaa', miejscePrzyStole: null, ...wspolne },
    { id: 'ga_bbbbbbbbbb:gc_aaaaaaaaaa', graId: 'ga_bbbbbbbbbb', graczId: 'gc_aaaaaaaaaa', miejscePrzyStole: 3, ...wspolne },
  ],
  rundy_wyniki: [
    { id: 'ga_aaaaaaaaaa:1:gc_aaaaaaaaaa', graId: 'ga_aaaaaaaaaa', nrRundy: 1, graczId: 'gc_aaaaaaaaaa', punkty: -50, status: 'win', rozdawal: null, joker: null, ...wspolne },
    { id: 'ga_aaaaaaaaaa:2:gc_aaaaaaaaaa', graId: 'ga_aaaaaaaaaa', nrRundy: 2, graczId: 'gc_aaaaaaaaaa', punkty: 85, status: 'bez_wyjscia', rozdawal: false, joker: false, ...wspolne },
    { id: 'ga_aaaaaaaaaa:3:gc_aaaaaaaaaa', graId: 'ga_aaaaaaaaaa', nrRundy: 3, graczId: 'gc_aaaaaaaaaa', punkty: -100, status: 'super_win', rozdawal: true, joker: true, ...wspolne },
  ],
}
