// Partyjka (etap 5, docs/partyjka.md): gry ze znajomymi spoza grup, z własnymi wynikami i statystykami.
// Partyjka to grupa z `typ: 'partyjka'`. Czysta logika (bez bazy i Reacta): rozróżnianie grup, lista graczy do wyboru
// i domyślna grupa stała. Silnik statystyk nic o partyjkach nie wie – dostaje po prostu zbiór gier.
import { listaGier } from './listaGier.ts'
import type { DaneRemika, Gracz, Grupa, TypGrupy } from './typy.ts'

/** Co zakłada ekran „Nowa gra”: grę w grupie stałej albo w partyjce */
export type TrybNowejGry = 'grupa' | 'partyjka'

const alfabetycznie = (a: { nazwa: string }, b: { nazwa: string }) => a.nazwa.localeCompare(b.nazwa, 'pl')

/** Brak pola `typ` (stare rekordy, import) = grupa stała */
export const typGrupy = (grupa: Grupa): TypGrupy => (grupa.typ === 'partyjka' ? 'partyjka' : 'stala')

export const czyPartyjka = (grupa: Grupa): boolean => typGrupy(grupa) === 'partyjka'

/** Grupy stałe alfabetycznie */
export function grupyStale(dane: DaneRemika): Grupa[] {
  return dane.grupy.filter((g) => !czyPartyjka(g)).sort(alfabetycznie)
}

/** Partyjki od najnowszej (wg `utworzono`, przy remisie alfabetycznie) */
export function partyjki(dane: DaneRemika): Grupa[] {
  return dane.grupy
    .filter(czyPartyjka)
    .sort((a, b) => b.utworzono.localeCompare(a.utworzono) || alfabetycznie(a, b))
}

/**
 * Gracze „partyjkowi”: należą do jakiejś partyjki i do żadnej grupy stałej (znajomi dopisani w partyjce).
 * Gracz grupy stałej, który zagrał w partyjce, NIE jest partyjkowy.
 */
export function graczePartyjkowi(dane: DaneRemika): Set<string> {
  const typy = new Map(dane.grupy.map((g) => [g.id, typGrupy(g)]))
  const wPartyjce = new Set<string>()
  const wStalej = new Set<string>()
  for (const gg of dane.grupaGracze) {
    const typ = typy.get(gg.grupaId)
    if (typ === 'partyjka') wPartyjce.add(gg.graczId)
    else if (typ === 'stala') wStalej.add(gg.graczId)
  }
  return new Set([...wPartyjce].filter((id) => !wStalej.has(id)))
}

/**
 * Gracze do wyboru w „Nowej grze”, alfabetycznie:
 * - tryb `grupa`: wszyscy poza partyjkowymi;
 * - tryb `partyjka`: jak wyżej, a przy kontynuacji (`partyjkaId`) także znajomi właśnie tej partyjki
 *   (znajomi innych partyjek nie są oferowani).
 */
export function graczeDoWyboru(dane: DaneRemika, tryb: TrybNowejGry, partyjkaId: string | null = null): Gracz[] {
  const partyjkowi = graczePartyjkowi(dane)
  const tejPartyjki = new Set(
    tryb === 'partyjka' && partyjkaId
      ? dane.grupaGracze.filter((gg) => gg.grupaId === partyjkaId).map((gg) => gg.graczId)
      : [],
  )
  return dane.gracze
    .filter((g) => !partyjkowi.has(g.id) || tejPartyjki.has(g.id))
    .sort((a, b) => a.imie.localeCompare(b.imie, 'pl'))
}

/** Domyślna grupa stała: grupa ostatniej gry stałej; bez takich gier – pierwsza alfabetycznie; bez grup – null */
export function domyslnaGrupaStala(dane: DaneRemika): string | null {
  const stale = new Set(grupyStale(dane).map((g) => g.id))
  for (const pozycja of listaGier(dane, null)) {
    const grupaId = dane.gry.find((g) => g.id === pozycja.graId)?.grupaId
    if (grupaId && stale.has(grupaId)) return grupaId
  }
  return grupyStale(dane)[0]?.id ?? null
}

/** Tryb startowy „Nowej gry”: typ grupy ostatniej gry (bez gier – grupa) */
export function trybStartowy(dane: DaneRemika): TrybNowejGry {
  const ostatnia = listaGier(dane, null)[0]
  const grupaId = ostatnia ? dane.gry.find((g) => g.id === ostatnia.graId)?.grupaId : undefined
  const grupa = dane.grupy.find((g) => g.id === grupaId)
  return grupa && czyPartyjka(grupa) ? 'partyjka' : 'grupa'
}

/** Domyślna nazwa nowej partyjki: „Partyjka 16.12.2026” (data z formularza, RRRR-MM-DD) */
export const domyslnaNazwaPartyjki = (data: string): string => `Partyjka ${data.split('-').reverse().join('.')}`

/** Nazwa do porównań: bez nadmiarowych spacji i wielkości liter (jak nazwy miejsc) */
const nazwaDoPorownania = (nazwa: string) => nazwa.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl-PL')

/** Czy jest już partyjka o tej nazwie (bez względu na wielkość liter i nadmiarowe spacje) */
export function nazwaPartyjkiZajeta(dane: DaneRemika, nazwa: string): boolean {
  const szukana = nazwaDoPorownania(nazwa)
  return szukana !== '' && partyjki(dane).some((p) => nazwaDoPorownania(p.nazwa) === szukana)
}

/** Co ekran „Nowa gra” ma wypełnić na starcie (np. po KOLEJNEJ GRZE) */
export interface PropozycjaNowejGry {
  partyjkaId: string
  /** Gracze w kolejności przy stole */
  gracze: string[]
  lokalizacjaId: string | null
}

/** Skład i miejsce istniejącej gry jako propozycja następnej gry tej samej partyjki (null – to nie gra partyjki) */
export function propozycjaZGry(dane: DaneRemika, graId: string): PropozycjaNowejGry | null {
  const gra = dane.gry.find((g) => g.id === graId)
  const grupa = gra && dane.grupy.find((g) => g.id === gra.grupaId)
  if (!gra || !grupa || !czyPartyjka(grupa)) return null
  const istnieja = new Set(dane.gracze.map((g) => g.id))
  const gracze = dane.graGracze
    .filter((gg) => gg.graId === graId && istnieja.has(gg.graczId))
    .sort((a, b) => (a.miejscePrzyStole ?? Infinity) - (b.miejscePrzyStole ?? Infinity) || a.graczId.localeCompare(b.graczId))
    .map((gg) => gg.graczId)
  return { partyjkaId: grupa.id, gracze, lokalizacjaId: gra.lokalizacjaId }
}

/** Propozycja z ostatniej gry partyjki (przy wyborze istniejącej partyjki w „Nowej grze”); null – brak gier */
export function propozycjaDlaPartyjki(dane: DaneRemika, partyjkaId: string): PropozycjaNowejGry | null {
  const ostatnia = dane.gry
    .filter((g) => g.grupaId === partyjkaId)
    .sort((a, b) => b.data.localeCompare(a.data) || b.utworzono.localeCompare(a.utworzono))[0]
  return ostatnia ? propozycjaZGry(dane, ostatnia.id) : null
}

/** Czy jest już grupa stała o tej nazwie (bez względu na wielkość liter i nadmiarowe spacje); partyjki nie liczą się */
export function nazwaGrupyStalejZajeta(dane: DaneRemika, nazwa: string): boolean {
  const szukana = nazwaDoPorownania(nazwa)
  return szukana !== '' && grupyStale(dane).some((g) => nazwaDoPorownania(g.nazwa) === szukana)
}
