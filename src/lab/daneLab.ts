// Fikcyjne dane Laboratorium wyglądu (Gracz A–F, Grupa 1–2, Miejsce X–Y). Żadnych prawdziwych danych.
// Gry są deterministyczne (stały generator liczb), żeby każdy odświeżony ekran wyglądał tak samo.
import type { DaneRemika } from '../model/typy.ts'
import { zbudujDane } from '../model/statystyki/daneTestowe.ts'
import type { OpisGry } from '../model/statystyki/daneTestowe.ts'

/** Mały generator liczb pseudolosowych (mulberry32) – ten sam ziarno = ten sam przebieg */
function generator(ziarno: number) {
  let s = ziarno >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Runda: dokładnie jeden gracz ma win (-50) albo super win (-100), reszta 2–80 (wyjście) lub 81–300 (bez wyjścia) */
function rundy(gracze: number, ile: number, losuj: () => number): number[][] {
  return Array.from({ length: ile }, () => {
    const zwyciezca = Math.floor(losuj() * gracze)
    return Array.from({ length: gracze }, (_, j) => {
      if (j === zwyciezca) return losuj() < 0.2 ? -100 : -50
      return losuj() < 0.8 ? 2 + Math.floor(losuj() * 79) : 81 + Math.floor(losuj() * 220)
    })
  })
}

const dzien = (z: Date, przesuniecie: number) => {
  const d = new Date(z)
  d.setDate(d.getDate() - przesuniecie)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export interface OpcjeDanych {
  /** Dodaje grę w toku (przycisk „Wróć do gry”) */
  graWToku?: boolean
  /** Same grupy, gracze i miejsca – bez żadnej gry (ekrany pustych list) */
  bezGier?: boolean
  /** Całkiem pusta baza: ani grup, ani graczy (np. „Nie ma jeszcze żadnej grupy”) */
  bezGrup?: boolean
}

/** ID gry w toku, ostatniej zakończonej i ostatniej gry partyjki – ekrany gry z tych korzystają */
export const ID_GRY_W_TOKU = 'ga_lab_w_toku'
export const ID_GRY_ZAKONCZONEJ = 'ga_lab_dzis'
export const ID_GRY_PARTYJKI = 'ga_lab_p1_2'
const ID_PARTYJKI = 'gr_lab_p1'

const MINUTA = 60_000
const plusMinuty = (iso: string, minuty: number) => new Date(Date.parse(iso) + minuty * MINUTA).toISOString()

/**
 * Czasy jak z aplikacji (etap 4i): rundy zapisywane co kilka minut od założenia gry, zakończenie chwilę po ostatniej rundzie.
 * Tylko gry z kolejnością przy stole (gry z importu nie mają czasów – „—”). Bez tego karta „Tempo gry” i „Czas gry” są puste.
 */
function zCzasami(dane: DaneRemika): DaneRemika {
  const zApki = new Set(dane.graGracze.filter((gg) => gg.miejscePrzyStole !== null).map((gg) => gg.graId))
  const zapis = (start: string, nr: number) => plusMinuty(start, 4 + 6 * nr + (nr % 3) * 2)
  const ostatniaRunda = new Map<string, number>()
  for (const r of dane.rundyWyniki) ostatniaRunda.set(r.graId, Math.max(ostatniaRunda.get(r.graId) ?? 0, r.nrRundy))
  const poczatek = new Map(dane.gry.map((g) => [g.id, g.utworzono]))
  return {
    ...dane,
    rundyWyniki: dane.rundyWyniki.map((r) => {
      const start = poczatek.get(r.graId)
      if (!start || !zApki.has(r.graId)) return r
      const t = zapis(start, r.nrRundy)
      return { ...r, utworzono: t, zmieniono: t }
    }),
    gry: dane.gry.map((g) => {
      const n = ostatniaRunda.get(g.id)
      if (!zApki.has(g.id) || g.status !== 'zakonczona' || !n) return g
      const zakonczono = plusMinuty(zapis(g.utworzono, n), 2)
      return { ...g, zakonczono, zmieniono: zakonczono }
    }),
  }
}

/** Partyjka ze znajomymi spoza grup (etap 5): trzy zakończone gry, jeden gracz stałej grupy */
function partyjka(teraz: Date, losuj: () => number): { gry: OpisGry[]; dane: (d: DaneRemika) => DaneRemika } {
  const gracze = ['gc_z1', 'gc_a', 'gc_z2']
  const dniTemu = [20, 8, 1]
  const gry = dniTemu.map((d, i): OpisGry => ({
    id: `ga_lab_p1_${i}`,
    grupa: ID_PARTYJKI,
    data: dzien(teraz, d),
    miejsce: i === 1 ? 'lk_y' : 'lk_x',
    gracze: [...gracze.slice(i), ...gracze.slice(0, i)],
    rundy: rundy(3, 5 + i, losuj),
    przyStole: true,
    joker: Array.from({ length: 8 }, () => losuj() < 0.3),
  }))
  const dane = (d: DaneRemika): DaneRemika => {
    const c = { utworzono: `${gry[0].data}T17:00:00.000Z`, zmieniono: `${gry[0].data}T17:00:00.000Z`, usunieto: false }
    return {
      ...d,
      grupy: [...d.grupy, { id: ID_PARTYJKI, nazwa: `Partyjka ${gry[0].data.split('-').reverse().join('.')}`, progi: d.grupy[0].progi, typ: 'partyjka', ...c }],
      gracze: [...d.gracze, { id: 'gc_z1', imie: 'Znajomy 1', ...c }, { id: 'gc_z2', imie: 'Znajomy 2', ...c }],
      grupaGracze: [...d.grupaGracze, ...gracze.map((g, i) => ({ id: `${ID_PARTYJKI}:${g}`, grupaId: ID_PARTYJKI, graczId: g, kolejnosc: i + 1, ...c }))],
    }
  }
  return { gry, dane }
}

export function zbudujDaneLab(opcje: OpcjeDanych = {}, teraz = new Date()): DaneRemika {
  const losuj = generator(20261212)
  const g1 = ['gc_a', 'gc_b', 'gc_c', 'gc_d']
  const g2 = ['gc_a', 'gc_e', 'gc_f']
  const gry: OpisGry[] = []

  // 18 zakończonych gier Grupy 1 co kilka dni (najstarsze bez kolejności przy stole, jak historia z Excela)
  for (let i = 0; i < 18; i++) {
    const kolejnosc = i < 6 ? g1 : [...g1.slice(i % 4), ...g1.slice(0, i % 4)]
    gry.push({
      id: `ga_lab_g1_${i}`,
      grupa: 'gr_1',
      data: dzien(teraz, 120 - i * 5),
      miejsce: i % 3 === 0 ? 'lk_y' : 'lk_x',
      gracze: kolejnosc,
      rundy: rundy(4, 6 + (i % 5), losuj),
      przyStole: i >= 6,
      joker: Array.from({ length: 12 }, () => losuj() < 0.3),
    })
  }
  // 7 zakończonych gier Grupy 2
  for (let i = 0; i < 7; i++) {
    gry.push({
      id: `ga_lab_g2_${i}`,
      grupa: 'gr_2',
      data: dzien(teraz, 100 - i * 9),
      miejsce: i % 2 === 0 ? 'lk_y' : 'lk_x',
      gracze: g2,
      rundy: rundy(3, 5 + (i % 4), losuj),
      przyStole: i >= 2,
      joker: Array.from({ length: 12 }, () => losuj() < 0.3),
    })
  }
  // Ostatnia gra – zakończona dziś (można ją wznowić)
  gry.push({
    id: ID_GRY_ZAKONCZONEJ,
    grupa: 'gr_1',
    data: dzien(teraz, 0),
    miejsce: 'lk_x',
    gracze: g1,
    rundy: rundy(4, 7, losuj),
    przyStole: true,
    joker: [false, true, false, false, true, false, false],
    godzina: 0,
  })
  if (opcje.graWToku) {
    gry.push({
      id: ID_GRY_W_TOKU,
      grupa: 'gr_1',
      data: dzien(teraz, 0),
      miejsce: 'lk_y',
      gracze: ['gc_b', 'gc_c', 'gc_d', 'gc_a'],
      rundy: rundy(4, 4, losuj),
      status: 'w_toku',
      przyStole: true,
      joker: [false, true, false, false],
      godzina: 2,
    })
  }

  const znajomi = partyjka(teraz, losuj)
  const dane = opcje.bezGier ? zbudujDane([]) : znajomi.dane(zbudujDane([...gry, ...znajomi.gry]))
  return opcje.bezGrup ? { ...dane, grupy: [], gracze: [], grupaGracze: [], lokalizacje: [] } : zCzasami(dane)
}
