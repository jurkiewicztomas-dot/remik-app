// Liczenie punktów karnych z listy kart (etap 4K). Czysta logika – bez interfejsu, sieci i zdjęć.
// Sumę i dopłatę liczy TYLKO ten moduł, nigdy model rozpoznający karty. Status rundy wynika potem
// z samej liczby punktów (statusZPunktow w reguly.ts).

export const FIGURY = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'JOKER'] as const
export type Figura = (typeof FIGURY)[number]

/** 'brak' = Joker albo kolor nieodczytany */
export type Kolor = 'pik' | 'kier' | 'karo' | 'trefl' | 'brak'

export interface Karta {
  figura: Figura
  kolor?: Kolor
  /** Odczyt do sprawdzenia („?”) – nie wlicza się do sumy, dopóki użytkownik go nie poprawi */
  niepewna: boolean
  /** Krótkie wyjaśnienie przy karcie niepewnej, np. „6 albo 9” */
  uwaga?: string
}

/** Od tylu kart na liście doliczana jest dopłata */
export const PROG_DOPLATY_KART = 13
export const DOPLATA_ZA_KARTY = 50

export function wartoscFigury(figura: Figura): number {
  switch (figura) {
    case 'JOKER':
      return 30
    case 'A':
      return 11
    case 'J':
    case 'Q':
    case 'K':
      return 10
    default:
      return Number(figura)
  }
}

export interface WynikKart {
  /** Wszystkie karty na liście, także niepewne */
  liczbaKart: number
  liczbaNiepewnych: number
  /** Suma pewnych kart, bez dopłaty */
  punktyKart: number
  /** DOPLATA_ZA_KARTY od PROG_DOPLATY_KART kart, inaczej 0 */
  doplata: number
  /** punktyKart + doplata */
  suma: number
}

export function policzKarty(karty: Karta[]): WynikKart {
  const pewne = karty.filter((k) => !k.niepewna)
  const punktyKart = pewne.reduce((s, k) => s + wartoscFigury(k.figura), 0)
  const doplata = karty.length >= PROG_DOPLATY_KART ? DOPLATA_ZA_KARTY : 0
  return {
    liczbaKart: karty.length,
    liczbaNiepewnych: karty.length - pewne.length,
    punktyKart,
    doplata,
    suma: punktyKart + doplata,
  }
}

/** Klucz porównania kart albo null, gdy nie ma czego porównać (nieznany kolor zwykłej karty). */
function kluczDuplikatu(karta: Karta): string | null {
  if (karta.figura === 'JOKER') return 'JOKER' // Joker nie ma koloru
  if (karta.kolor === undefined || karta.kolor === 'brak') return null
  return `${karta.figura}:${karta.kolor}`
}

/**
 * Które karty powtarzają się na liście (ta sama figura i kolor) – tablica zgodna z kolejnością kart.
 * Tylko oznaczenie dla użytkownika: w grze są powtarzające się karty, więc niczego nie usuwamy.
 */
export function oznaczDuplikaty(karty: Karta[]): boolean[] {
  const liczby = new Map<string, number>()
  for (const karta of karty) {
    const klucz = kluczDuplikatu(karta)
    if (klucz !== null) liczby.set(klucz, (liczby.get(klucz) ?? 0) + 1)
  }
  return karty.map((karta) => {
    const klucz = kluczDuplikatu(karta)
    return klucz !== null && liczby.get(klucz)! > 1
  })
}

// --- poprawianie listy przez użytkownika (okno „Karty do poprawy”) ---------------------------------
// Każda funkcja zwraca nową listę – starej nie zmienia.

const podmien = (karty: Karta[], nr: number, zmien: (k: Karta) => Karta) => karty.map((k, i) => (i === nr ? zmien(k) : k))

/** Wybór figury (także Joker) to poprawka użytkownika – karta przestaje być niepewna. Joker nie ma koloru. */
export function zmienFigure(karty: Karta[], nr: number, figura: Figura): Karta[] {
  return podmien(karty, nr, (k) => ({ figura, kolor: figura === 'JOKER' ? 'brak' : k.kolor, niepewna: false }))
}

/** „Dobrze” przy karcie niepewnej: odczyt się zgadza */
export function potwierdzKarte(karty: Karta[], nr: number): Karta[] {
  return podmien(karty, nr, (k) => ({ figura: k.figura, kolor: k.kolor, niepewna: false }))
}

export const usunKarte = (karty: Karta[], nr: number): Karta[] => karty.filter((_, i) => i !== nr)

/** Karta dodana ręcznie: bez koloru, więc nie jest oznaczana jako duplikat (poza Jokerem) */
export const dodajKarte = (karty: Karta[], figura: Figura): Karta[] => [
  ...karty,
  { figura, kolor: 'brak', niepewna: false },
]

/** ZATWIERDŹ: lista niepusta i bez kart „?” (inaczej suma byłaby zaniżona) */
export const czyMoznaZatwierdzic = (karty: Karta[]): boolean => karty.length > 0 && karty.every((k) => !k.niepewna)
