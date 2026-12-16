// „+ Nowa grupa stała” (etap 5-4, docs/partyjka.md): nazwa i gracze w tym samym formularzu co zwykła gra – powstaje grupa
// (`typ: 'stala'`, domyślne progi), jej lista graczy i od razu pierwsza gra. Nowych graczy tu nie wpisujemy (to tylko partyjka).
import { idGrupaGracz, losoweId } from './id.ts'
import type { PrzedrostekId } from './id.ts'
import { sprawdzNowaGre, zbudujNowaGre } from './nowaGra.ts'
import type { BudowaNowejGry, WyborMiejsca, ZmianaNowejGry } from './nowaGra.ts'
import { normalizujTekst } from './nowaPartyjka.ts'
import { graczeDoWyboru, nazwaGrupyStalejZajeta } from './partyjka.ts'
import { DOMYSLNE_PROGI } from './typy.ts'
import type { DaneRemika, Grupa, GrupaGracz } from './typy.ts'

export const MAX_DLUGOSC_NAZWY_GRUPY = 60

export interface WejscieNowejGrupy {
  nazwa: string
  data: string // RRRR-MM-DD
  miejsce: WyborMiejsca
  /** Gracze w kolejności przy stole; ta sama kolejność staje się listą grupy */
  gracze: string[]
}

function przygotuj(
  dane: DaneRemika,
  wejscie: WejscieNowejGrupy,
  teraz: Date,
  losowe: (przedrostek: PrzedrostekId) => string,
) {
  const czas = teraz.toISOString()
  const wspolne = { utworzono: czas, zmieniono: czas, usunieto: false }
  const bledy = new Set<string>()

  const nazwa = normalizujTekst(wejscie.nazwa)
  if (nazwa === '') bledy.add('Wpisz nazwę grupy.')
  else if (nazwa.length > MAX_DLUGOSC_NAZWY_GRUPY) bledy.add(`Nazwa grupy jest za długa (najwyżej ${MAX_DLUGOSC_NAZWY_GRUPY} znaków).`)
  else if (nazwaGrupyStalejZajeta(dane, nazwa)) bledy.add(`Grupa „${nazwa}” już istnieje – wybierz ją z listy albo zmień nazwę.`)

  // Do grupy stałej nie trafią znajomi z partyjek – ten sam filtr co na liście wyboru
  const dozwoleni = new Set(graczeDoWyboru(dane, 'grupa').map((g) => g.id))
  if (wejscie.gracze.some((id) => !dozwoleni.has(id))) bledy.add('Wybrany gracz nie jest dostępny w grupie stałej.')

  const grupa: Grupa = { id: losowe('gr_'), nazwa, progi: { ...DOMYSLNE_PROGI }, typ: 'stala', ...wspolne }
  const czlonkowie: GrupaGracz[] = [...new Set(wejscie.gracze)].map((graczId, i) => ({
    id: idGrupaGracz(grupa.id, graczId), grupaId: grupa.id, graczId, kolejnosc: i + 1, ...wspolne,
  }))
  const rozszerzone: DaneRemika = { ...dane, grupy: [...dane.grupy, grupa], grupaGracze: [...dane.grupaGracze, ...czlonkowie] }
  for (const b of sprawdzNowaGre(rozszerzone, { grupaId: grupa.id, data: wejscie.data, miejsce: wejscie.miejsce, gracze: wejscie.gracze })) {
    bledy.add(b)
  }
  const nowe: ZmianaNowejGry[] = [
    { tabela: 'grupy', rekord: grupa },
    ...czlonkowie.map((rekord) => ({ tabela: 'grupa_gracze' as const, rekord })),
  ]
  return { bledy: [...bledy], rozszerzone, nowe, grupaId: grupa.id }
}

/** Lista problemów z formularzem nowej grupy stałej (pusta = można utworzyć grupę i pierwszą grę) */
export function sprawdzNowaGrupe(dane: DaneRemika, wejscie: WejscieNowejGrupy): string[] {
  let licznik = 0
  return przygotuj(dane, wejscie, new Date(0), (p) => `${p}${licznik++}`).bledy
}

/** Rekordy w kolejności zapisu: grupa, jej gracze, (nowe miejsce,) gra w toku i jej skład. Rzuca błąd przy złym formularzu. */
export function zbudujNowaGrupe(
  dane: DaneRemika,
  wejscie: WejscieNowejGrupy,
  teraz: Date = new Date(),
  losowe: (przedrostek: PrzedrostekId) => string = losoweId,
): BudowaNowejGry {
  const p = przygotuj(dane, wejscie, teraz, losowe)
  if (p.bledy.length > 0) throw new Error(p.bledy.join(' '))
  const gra = zbudujNowaGre(
    p.rozszerzone,
    { grupaId: p.grupaId, data: wejscie.data, miejsce: wejscie.miejsce, gracze: wejscie.gracze },
    teraz,
    losowe,
  )
  return { graId: gra.graId, zmiany: [...p.nowe, ...gra.zmiany] }
}
