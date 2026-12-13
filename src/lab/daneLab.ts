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

/** ID gry w toku i ostatniej zakończonej – ekrany gry z tych dwóch korzystają */
export const ID_GRY_W_TOKU = 'ga_lab_w_toku'
export const ID_GRY_ZAKONCZONEJ = 'ga_lab_dzis'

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

  const dane = zbudujDane(opcje.bezGier ? [] : gry)
  return opcje.bezGrup ? { ...dane, grupy: [], gracze: [], grupaGracze: [], lokalizacje: [] } : dane
}
