// Zakładanie gry w partyjce (etap 5, docs/partyjka.md): nowa albo istniejąca partyjka, znajomi wpisywani samym imieniem,
// skład i kolejność przy stole. Czysta logika; rekordy partyjki, nowych graczy i samej gry powstają razem, więc ekran
// zapisuje je jedną transakcją (`zapiszRekordy`). Samą grę buduje `zbudujNowaGre` (nowaGra.ts).
import { idGrupaGracz, losoweId } from './id.ts'
import type { PrzedrostekId } from './id.ts'
import { sprawdzNowaGre, zbudujNowaGre } from './nowaGra.ts'
import type { BudowaNowejGry, WyborMiejsca, ZmianaNowejGry } from './nowaGra.ts'
import { czyPartyjka, graczeDoWyboru, nazwaPartyjkiZajeta } from './partyjka.ts'
import { DOMYSLNE_PROGI } from './typy.ts'
import type { DaneRemika, Gracz, Grupa, GrupaGracz } from './typy.ts'

export const MAX_DLUGOSC_NAZWY_PARTYJKI = 60
export const MAX_DLUGOSC_IMIENIA = 30

/** Kto jest w składzie: gracz z bazy albo znajomy wpisany imieniem (nowy rekord powstanie przy zapisie) */
export type PozycjaSkladu = { rodzaj: 'istniejacy'; id: string } | { rodzaj: 'nowy'; imie: string }

export type WyborPartyjki = { rodzaj: 'nowa'; nazwa: string } | { rodzaj: 'istniejaca'; id: string }

export interface WejscieNowejPartyjki {
  partyjka: WyborPartyjki
  data: string // RRRR-MM-DD
  miejsce: WyborMiejsca
  /** W kolejności przy stole, w kierunku rozdawania – pierwszy rozdaje w rundzie 1 */
  sklad: PozycjaSkladu[]
}

/** Bez nadmiarowych spacji na brzegach i w środku */
export const normalizujTekst = (tekst: string): string => tekst.trim().replace(/\s+/g, ' ')
const kluczImienia = (imie: string) => normalizujTekst(imie).toLocaleLowerCase('pl-PL')

const idPartyjkiZWyboru = (p: WyborPartyjki): string | null => (p.rodzaj === 'istniejaca' ? p.id : null)

/**
 * Czy imienia nowego znajomego nie da się dodać (null = można). Zablokowane: puste, za długie, równe graczowi, którego
 * można wybrać z listy (grupy stałe i ta partyjka), albo znajomemu już dopisanemu do składu. Znajomi INNYCH partyjek nie
 * blokują – to osobne osoby (docs/partyjka.md, rozdz. 3).
 */
export function bladNowegoImienia(
  dane: DaneRemika,
  imie: string,
  partyjkaId: string | null,
  sklad: PozycjaSkladu[],
): string | null {
  const czyste = normalizujTekst(imie)
  if (czyste === '') return 'Wpisz imię znajomego.'
  if (czyste.length > MAX_DLUGOSC_IMIENIA) return `Imię jest za długie (najwyżej ${MAX_DLUGOSC_IMIENIA} znaków).`
  const klucz = kluczImienia(czyste)
  if (graczeDoWyboru(dane, 'partyjka', partyjkaId).some((g) => kluczImienia(g.imie) === klucz)) {
    return `„${czyste}” jest już na liście graczy – wybierz z listy.`
  }
  if (sklad.some((p) => p.rodzaj === 'nowy' && kluczImienia(p.imie) === klucz)) {
    return `„${czyste}” jest już w składzie.`
  }
  return null
}

interface Przygotowanie {
  bledy: string[]
  /** Dane z doliczoną nową partyjką, graczami i członkostwem – to, na czym waliduje i buduje się samą grę */
  rozszerzone: DaneRemika
  /** Rekordy partyjki i graczy (bez samej gry) */
  nowe: ZmianaNowejGry[]
  grupaId: string | null
  gracze: string[]
}

function przygotuj(
  dane: DaneRemika,
  wejscie: WejscieNowejPartyjki,
  teraz: Date,
  losowe: (przedrostek: PrzedrostekId) => string,
): Przygotowanie {
  const czas = teraz.toISOString()
  const wspolne = { utworzono: czas, zmieniono: czas, usunieto: false }
  const bledy = new Set<string>()
  const nowe: ZmianaNowejGry[] = []

  // 1. Partyjka
  let grupa: Grupa | undefined
  const { partyjka } = wejscie
  if (partyjka.rodzaj === 'istniejaca') {
    grupa = dane.grupy.find((g) => g.id === partyjka.id)
    if (!grupa || !czyPartyjka(grupa)) {
      bledy.add('Wybrana partyjka nie istnieje.')
      grupa = undefined
    }
  } else {
    const nazwa = normalizujTekst(partyjka.nazwa)
    if (nazwa === '') bledy.add('Wpisz nazwę partyjki.')
    else if (nazwa.length > MAX_DLUGOSC_NAZWY_PARTYJKI) {
      bledy.add(`Nazwa partyjki jest za długa (najwyżej ${MAX_DLUGOSC_NAZWY_PARTYJKI} znaków).`)
    } else if (nazwaPartyjkiZajeta(dane, nazwa)) bledy.add(`Partyjka „${nazwa}” już istnieje – wybierz ją z listy albo zmień nazwę.`)
    // Progi globalne: kopia domyślnych (docs/partyjka.md, rozdz. 2)
    grupa = { id: losowe('gr_'), nazwa, progi: { ...DOMYSLNE_PROGI }, typ: 'partyjka', ...wspolne }
    nowe.push({ tabela: 'grupy', rekord: grupa })
  }

  // 2. Skład: istniejący gracze muszą być do wyboru w tej partyjce, nowi dostają rekord
  const oferowani = new Set(graczeDoWyboru(dane, 'partyjka', idPartyjkiZWyboru(partyjka)).map((g) => g.id))
  const noweGracze: Gracz[] = []
  const gracze: string[] = []
  const widzianeImiona = new Set<string>()
  for (const pozycja of wejscie.sklad) {
    if (pozycja.rodzaj === 'istniejacy') {
      if (!oferowani.has(pozycja.id)) bledy.add('Wybrany gracz nie jest dostępny w tej partyjce.')
      gracze.push(pozycja.id)
      continue
    }
    const blad = bladNowegoImienia(dane, pozycja.imie, idPartyjkiZWyboru(partyjka), [])
    if (blad) bledy.add(blad)
    const klucz = kluczImienia(pozycja.imie)
    if (widzianeImiona.has(klucz)) bledy.add(`„${normalizujTekst(pozycja.imie)}” jest już w składzie.`)
    widzianeImiona.add(klucz)
    const id = losowe('gc_')
    noweGracze.push({ id, imie: normalizujTekst(pozycja.imie), ...wspolne })
    gracze.push(id)
  }
  noweGracze.forEach((rekord) => nowe.push({ tabela: 'gracze', rekord }))

  // 3. Członkostwo w partyjce: każdy gracz z tej gry, który jeszcze nie jest jej członkiem
  const czlonkowie = dane.grupaGracze.filter((gg) => gg.grupaId === grupa?.id)
  let kolejnosc = czlonkowie.reduce((max, gg) => Math.max(max, gg.kolejnosc), 0)
  const juzSa = new Set(czlonkowie.map((gg) => gg.graczId))
  const noweCzlonkostwa: GrupaGracz[] = []
  if (grupa) {
    for (const graczId of new Set(gracze)) {
      if (juzSa.has(graczId)) continue
      noweCzlonkostwa.push({
        id: idGrupaGracz(grupa.id, graczId), grupaId: grupa.id, graczId, kolejnosc: ++kolejnosc, ...wspolne,
      })
    }
  }
  noweCzlonkostwa.forEach((rekord) => nowe.push({ tabela: 'grupa_gracze', rekord }))

  const rozszerzone: DaneRemika = {
    ...dane,
    grupy: partyjka.rodzaj === 'nowa' && grupa ? [...dane.grupy, grupa] : dane.grupy,
    gracze: [...dane.gracze, ...noweGracze],
    grupaGracze: [...dane.grupaGracze, ...noweCzlonkostwa],
  }

  // 4. Reszta (data, miejsce, liczba i powtórzenia graczy) – te same reguły co dla gry grupy stałej
  if (grupa) {
    for (const b of sprawdzNowaGre(rozszerzone, { grupaId: grupa.id, data: wejscie.data, miejsce: wejscie.miejsce, gracze })) {
      bledy.add(b)
    }
  }
  return { bledy: [...bledy], rozszerzone, nowe, grupaId: grupa?.id ?? null, gracze }
}

/** Lista problemów z formularzem partyjki (pusta = można utworzyć grę) */
export function sprawdzNowaPartyjke(dane: DaneRemika, wejscie: WejscieNowejPartyjki): string[] {
  let licznik = 0
  // Identyfikatory nie mają znaczenia przy samym sprawdzaniu – nie losujemy ich przy każdym znaku w formularzu
  return przygotuj(dane, wejscie, new Date(0), (p) => `${p}${licznik++}`).bledy
}

/**
 * Rekordy nowej gry w partyjce w kolejności zapisu: (nowa) partyjka, nowi znajomi, członkostwo w partyjce, (nowe miejsce),
 * gra w toku i jej skład. Rzuca błąd, gdy formularz jest niepoprawny. ID i czas można podmienić w testach.
 */
export function zbudujNowaPartyjke(
  dane: DaneRemika,
  wejscie: WejscieNowejPartyjki,
  teraz: Date = new Date(),
  losowe: (przedrostek: PrzedrostekId) => string = losoweId,
): BudowaNowejGry {
  const p = przygotuj(dane, wejscie, teraz, losowe)
  if (p.bledy.length > 0 || !p.grupaId) throw new Error(p.bledy.join(' '))
  const gra = zbudujNowaGre(
    p.rozszerzone,
    { grupaId: p.grupaId, data: wejscie.data, miejsce: wejscie.miejsce, gracze: p.gracze },
    teraz,
    losowe,
  )
  return { graId: gra.graId, zmiany: [...p.nowe, ...gra.zmiany] }
}
