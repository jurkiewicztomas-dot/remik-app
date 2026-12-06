// Fikcyjne dane do testów statystyk (Gracz A–F, Grupa 1–2, Miejsce X–Y). Żadnych prawdziwych danych.
// Gra opisana zwięźle: wiersz = runda, kolumna = gracz z listy `gracze`; status wynika z punktów.
import { statusZPunktow } from '../reguly.ts'
import type { DaneRemika, ProgiPunktow, RundaWynik, StatusGry } from '../typy.ts'
import { losujacyRundy, rozdajacyRundy } from '../wpisRundy.ts'

export const PROGI: ProgiPunktow = { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }

const czas = (data: string) => ({ utworzono: `${data}T18:00:00.000Z`, zmieniono: `${data}T18:00:00.000Z`, usunieto: false })

export interface OpisGry {
  id: string
  grupa: string
  data: string
  miejsce: string | null
  gracze: string[] // ID graczy; przy `przyStole` – w kolejności miejsc przy stole
  /** rundy[i][j] = punkty gracza j w rundzie i + 1; null = brak wiersza (gracz bez wyniku) */
  rundy: (number | null)[][]
  status?: StatusGry
  usunieta?: boolean
  /** Gra z aplikacji: znana kolejność przy stole, `rozdawal` i `joker` wypełnione */
  przyStole?: boolean
  /** Dla gry z aplikacji: czy losujący wylosował Jokera w rundzie i + 1 (domyślnie false) */
  joker?: boolean[]
  /** Dodatkowa runda oznaczona jako usunięta (np. cofnięta) – nie może wpływać na statystyki */
  usunietaRunda?: number[]
  /** Kolejna gra tego dnia: `utworzono` później (godzina 18 + `godzina`) */
  godzina?: number
}

export function zbudujGre(opis: OpisGry): Pick<DaneRemika, 'gry' | 'graGracze' | 'rundyWyniki'> {
  const c = czas(opis.data)
  if (opis.godzina) c.utworzono = c.zmieniono = `${opis.data}T${String(18 + opis.godzina).padStart(2, '0')}:00:00.000Z`
  const rundyWyniki: RundaWynik[] = []
  const wiersze = [...opis.rundy, ...(opis.usunietaRunda ? [opis.usunietaRunda] : [])]
  wiersze.forEach((runda, i) => {
    const nr = i + 1
    const usunieto = Boolean(opis.usunietaRunda) && i === opis.rundy.length
    runda.forEach((punkty, j) => {
      if (punkty === null) return
      const graczId = opis.gracze[j]
      rundyWyniki.push({
        id: `${opis.id}:${nr}:${graczId}`,
        graId: opis.id,
        nrRundy: nr,
        graczId,
        punkty,
        status: statusZPunktow(punkty, PROGI)!,
        rozdawal: opis.przyStole ? rozdajacyRundy(opis.gracze, nr) === graczId : null,
        joker: opis.przyStole ? (opis.joker?.[i] ?? false) && losujacyRundy(opis.gracze, nr) === graczId : null,
        ...c,
        usunieto: usunieto || Boolean(opis.usunieta),
      })
    })
  })
  return {
    gry: [
      {
        id: opis.id,
        grupaId: opis.grupa,
        data: opis.data,
        lokalizacjaId: opis.miejsce,
        status: opis.status ?? 'zakonczona',
        ...c,
        usunieto: Boolean(opis.usunieta),
      },
    ],
    graGracze: opis.gracze.map((graczId, i) => ({
      id: `${opis.id}:${graczId}`,
      graId: opis.id,
      graczId,
      miejscePrzyStole: opis.przyStole ? i + 1 : null,
      ...c,
      usunieto: Boolean(opis.usunieta),
    })),
    rundyWyniki,
  }
}

/** Słowniki wspólne dla testów: 6 graczy, 2 grupy (Gracz A w obu), 2 miejsca */
export function zbudujDane(gry: OpisGry[]): DaneRemika {
  const c = czas('2024-01-01')
  const czesci = gry.map(zbudujGre)
  return {
    grupy: [
      { id: 'gr_1', nazwa: 'Grupa 1', progi: PROGI, ...c },
      { id: 'gr_2', nazwa: 'Grupa 2', progi: PROGI, ...c },
    ],
    gracze: ['a', 'b', 'c', 'd', 'e', 'f'].map((x) => ({ id: `gc_${x}`, imie: `Gracz ${x.toUpperCase()}`, ...c })),
    grupaGracze: [
      ...['gc_a', 'gc_b', 'gc_c', 'gc_d'].map((g, i) => ({ id: `gr_1:${g}`, grupaId: 'gr_1', graczId: g, kolejnosc: i + 1, ...c })),
      ...['gc_a', 'gc_e', 'gc_f'].map((g, i) => ({ id: `gr_2:${g}`, grupaId: 'gr_2', graczId: g, kolejnosc: i + 1, ...c })),
    ],
    lokalizacje: [
      { id: 'lk_x', nazwa: 'Miejsce X', ...c },
      { id: 'lk_y', nazwa: 'Miejsce Y', ...c },
    ],
    gry: czesci.flatMap((x) => x.gry),
    graGracze: czesci.flatMap((x) => x.graGracze),
    rundyWyniki: czesci.flatMap((x) => x.rundyWyniki),
  }
}
