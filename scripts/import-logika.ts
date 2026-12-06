// Logika importu historii (docs/model-danych.md, rozdział 9) – bez odczytu plików.
// Dostaje już odczytane wiersze arkuszy i konfigurację, zwraca rekordy + raport.
// Dzięki temu da się ją testować na fikcyjnych danych zapisanych w teście.
import { idGraGracz, idGrupaGracz, idRundaWynik, idZBajtow } from '../src/model/id.ts'
import type { PrzedrostekId } from '../src/model/id.ts'
import { liczbaRund, miejsca, sumyGraczy } from '../src/model/obliczenia.ts'
import { bledyRundy, czyRundyBezLuk, statusZPunktow } from '../src/model/reguly.ts'
import { DOMYSLNE_PROGI } from '../src/model/typy.ts'
import type {
  DaneRemika,
  Gra,
  GraGracz,
  Gracz,
  Grupa,
  GrupaGracz,
  Lokalizacja,
  RundaWynik,
  StatusRundy,
} from '../src/model/typy.ts'

// ---------- Konfiguracja (import-config.json, poza repo) ----------

export interface KonfigGrupy {
  klucz: string
  nazwa: string
  plik: string
  /** nagłówek kolumny w Excelu → klucz gracza */
  kolumny: Record<string, string>
}

/**
 * Poprawka historii: gra `dolacz` to w rzeczywistości dalszy ciąg gry `gra`
 * (np. gra przeciągnęła się po północy). Jej rundy dopisujemy na końcu gry `gra`,
 * a ją samą zapisujemy jako usuniętą – żeby zniknęła z telefonu przy ponownym wczytaniu.
 */
export interface ScalenieGier {
  grupa: string // klucz grupy
  gra: string // stare ID gry, która zostaje
  dolacz: string // stare ID gry, której rundy są dopisywane
  /** czas poprawki (ISO UTC) – musi być nowszy niż rekordy wczytane wcześniej */
  zmieniono: string
}

export interface KonfigImportu {
  wyjscie: string
  gracze: { klucz: string; imie: string }[]
  grupy: KonfigGrupy[]
  /** nazwa z Excela → poprawiona pisownia */
  lokalizacje: Record<string, string>
  /** poprawki błędów w starych plikach (Excel zostaje bez zmian) */
  scalGry?: ScalenieGier[]
}

// ---------- Odczytane arkusze ----------

export interface Komorka {
  status: string | null
  punkty: number | null
}

export interface WierszRundy {
  wiersz: number // numer wiersza w Excelu (do komunikatów)
  idGry: string // stare ID, np. "20240301"
  nrRundy: number
  wyniki: Record<string, Komorka> // nagłówek gracza → status i punkty
}

export interface WierszGry {
  wiersz: number
  idGry: string
  data: string | null // "RRRR-MM-DD"
  liczbaRund: number | null
  sumy: Record<string, number | null>
  miejsca: Record<string, number | null>
  lokalizacja: string | null
}

export interface ArkuszeGrupy {
  kolumny: string[] // gracze w kolejności kolumn BAZA_RUND
  rundy: WierszRundy[]
  gry: WierszGry[]
}

/** Skrót klucza źródłowego (SHA-256) – wstrzykiwany, żeby logika nie zależała od Node */
export type FunkcjaSkrotu = (klucz: string) => Uint8Array

export interface PodsumowanieGrupy {
  klucz: string
  grupaId: string
  gier: number // po scaleniach, bez usuniętych
  rund: number // wiersze BAZA_RUND
  scalonych: number
  niezgodneSumy: number
}

export interface WynikImportu {
  dane: DaneRemika
  raport: string[]
  podsumowanie: PodsumowanieGrupy[]
}

export class BladImportu extends Error {}

// ---------- Pomocnicze ----------

const STATUSY: Record<string, StatusRundy> = {
  'super win': 'super_win',
  win: 'win',
  wyjscie: 'wyjscie',
  'bez wyjscia': 'bez_wyjscia',
}

/** Ujednolica pisownię statusu z Excela: wielkość liter, polskie znaki, spacje. */
export function normalizujStatus(tekst: string): StatusRundy | null {
  const t = tekst
    .trim()
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\s_]+/g, ' ')
  return STATUSY[t] ?? null
}

/** Stare ID gry "RRRRMMDD" → "RRRR-MM-DD" (null, gdy to nie jest poprawna data) */
export function dataZeStaregoId(idGry: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(idGry)
  if (!m) return null
  const data = `${m[1]}-${m[2]}-${m[3]}`
  const d = new Date(`${data}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data ? data : null
}

const znacznikCzasu = (data: string) => `${data}T12:00:00.000Z`

// ---------- Budowa importu ----------

export function zbudujImport(
  konfig: KonfigImportu,
  arkusze: Map<string, ArkuszeGrupy>,
  skrot: FunkcjaSkrotu,
): WynikImportu {
  const id = (przedrostek: PrzedrostekId, klucz: string) => idZBajtow(przedrostek, skrot(klucz))
  const imiona = new Map(konfig.gracze.map((g) => [g.klucz, g.imie]))

  // Najwcześniejsza data, w której pojawia się rekord – na "utworzono" grup, graczy, lokalizacji
  const pierwszaData = new Map<string, string>()
  const zapamietajDate = (rekordId: string, data: string) => {
    const dotad = pierwszaData.get(rekordId)
    if (!dotad || data < dotad) pierwszaData.set(rekordId, data)
  }

  const gracze = new Map<string, Omit<Gracz, 'utworzono' | 'zmieniono'>>()
  const lokalizacje = new Map<string, Omit<Lokalizacja, 'utworzono' | 'zmieniono'>>()
  const grupy: Omit<Grupa, 'utworzono' | 'zmieniono'>[] = []
  const grupaGracze: Omit<GrupaGracz, 'utworzono' | 'zmieniono'>[] = []
  const gry: Gra[] = []
  const graGracze: GraGracz[] = []
  const rundyWyniki: RundaWynik[] = []
  const raport: string[] = []
  const podsumowanie: PodsumowanieGrupy[] = []

  for (const kg of konfig.grupy) {
    const ark = arkusze.get(kg.klucz)
    if (!ark) throw new BladImportu(`Brak odczytanych arkuszy dla grupy "${kg.klucz}".`)
    const blad = (wiersz: number | null, tekst: string) =>
      new BladImportu(`[${kg.klucz}]${wiersz ? ` wiersz ${wiersz}` : ''}: ${tekst}`)

    // --- grupa i gracze ---
    const grupaId = id('gr_', `grupa|${kg.klucz}`)
    grupy.push({ id: grupaId, nazwa: kg.nazwa, progi: { ...DOMYSLNE_PROGI }, usunieto: false })

    const graczKolumny = new Map<string, string>() // nagłówek → graczId
    ark.kolumny.forEach((kolumna, i) => {
      const kluczGracza = kg.kolumny[kolumna]
      if (!kluczGracza) throw blad(null, `kolumna gracza "${kolumna}" nie ma mapowania w "kolumny".`)
      const imie = imiona.get(kluczGracza)
      if (!imie) throw blad(null, `klucz gracza "${kluczGracza}" nie występuje w "gracze".`)
      const graczId = id('gc_', `gracz|${kluczGracza}`)
      graczKolumny.set(kolumna, graczId)
      gracze.set(graczId, { id: graczId, imie, usunieto: false })
      grupaGracze.push({ id: idGrupaGracz(grupaId, graczId), grupaId, graczId, kolejnosc: i + 1, usunieto: false })
    })

    // --- BAZA_GIER: indeks po starym ID ---
    const gryArkusz = new Map<string, WierszGry>()
    for (const g of ark.gry) {
      if (gryArkusz.has(g.idGry)) throw blad(g.wiersz, `BAZA_GIER: powtórzone ID gry ${g.idGry}.`)
      gryArkusz.set(g.idGry, g)
    }

    // --- BAZA_RUND: grupowanie po grze (kolejność pierwszego wystąpienia) ---
    const rundyGier = new Map<string, WierszRundy[]>()
    for (const r of ark.rundy) {
      const lista = rundyGier.get(r.idGry) ?? []
      lista.push(r)
      rundyGier.set(r.idGry, lista)
    }

    // --- Poprawki: scalanie gier (rundy dołączanej gry dopisane na końcu) ---
    const czasPrzeniesienia = new Map<WierszRundy, string>() // przeniesiona runda → czas poprawki
    const dolaczoneDo = new Map<string, string[]>() // stare ID gry → stare ID gier do niej dołączonych
    const usuniete: { stareId: string; rundy: WierszRundy[]; zmieniono: string }[] = []
    for (const s of (konfig.scalGry ?? []).filter((x) => x.grupa === kg.klucz)) {
      const cel = rundyGier.get(s.gra)
      const dol = rundyGier.get(s.dolacz)
      if (!cel || !dol) throw blad(null, `scalGry: brak gry ${cel ? s.dolacz : s.gra} w BAZA_RUND.`)
      const dataDol = dataZeStaregoId(s.dolacz)
      // Czas poprawki musi być nowszy niż rekordy z importu (data gry, 12:00 UTC),
      // inaczej telefon uzna swoją wersję za nowszą i nie usunie dołączonej gry
      if (!dataDol || !(Date.parse(s.zmieniono) > Date.parse(znacznikCzasu(dataDol)))) {
        throw blad(null, `scalGry: "zmieniono" (${s.zmieniono}) musi być datą późniejszą niż gra ${s.dolacz}.`)
      }
      const ostatnia = Math.max(...cel.map((r) => r.nrRundy))
      for (const r of [...dol].sort((a, b) => a.nrRundy - b.nrRundy)) {
        const kopia = { ...r, idGry: s.gra, nrRundy: ostatnia + r.nrRundy }
        czasPrzeniesienia.set(kopia, s.zmieniono)
        cel.push(kopia)
      }
      rundyGier.delete(s.dolacz)
      dolaczoneDo.set(s.gra, [...(dolaczoneDo.get(s.gra) ?? []), s.dolacz])
      usuniete.push({ stareId: s.dolacz, rundy: dol, zmieniono: s.zmieniono })
    }

    let niezgodneSumy = 0
    for (const [stareId, rundy] of rundyGier) {
      const data = dataZeStaregoId(stareId)
      if (!data) throw blad(rundy[0].wiersz, `ID gry "${stareId}" nie jest datą RRRRMMDD.`)

      if (!czyRundyBezLuk(rundy.map((r) => r.nrRundy))) {
        throw blad(rundy[0].wiersz, `gra ${stareId}: numery rund nie są kolejne 1, 2, 3… (${rundy.map((r) => r.nrRundy).join(', ')}).`)
      }

      // Skład gry = gracze, którzy mają jakikolwiek wynik w tej grze
      const sklad = ark.kolumny.filter((k) =>
        rundy.some((r) => r.wyniki[k] && (r.wyniki[k].punkty !== null || r.wyniki[k].status !== null)),
      )

      const graId = id('ga_', `gra|${kg.klucz}|${stareId}`)
      const czas = znacznikCzasu(data)
      const wynikiGry: RundaWynik[] = []

      for (const r of rundy) {
        const punkty = sklad.map((k) => r.wyniki[k]?.punkty ?? null)
        const bledy = bledyRundy(punkty, DOMYSLNE_PROGI)
        if (bledy.length) throw blad(r.wiersz, `gra ${stareId}, runda ${r.nrRundy}: ${bledy.join('; ')}.`)

        for (const k of sklad) {
          const kom = r.wyniki[k]
          const status = statusZPunktow(kom.punkty as number, DOMYSLNE_PROGI) as StatusRundy
          const statusExcel = kom.status === null ? null : normalizujStatus(kom.status)
          if (statusExcel !== status) {
            throw blad(r.wiersz, `gra ${stareId}, runda ${r.nrRundy}, ${k}: status "${kom.status}" nie pasuje do punktów ${kom.punkty}.`)
          }
          const graczId = graczKolumny.get(k) as string
          // Runda przeniesiona z innej gry to nowy rekord – dostaje czas poprawki
          const czasRundy = czasPrzeniesienia.get(r) ?? czas
          wynikiGry.push({
            id: idRundaWynik(graId, r.nrRundy, graczId),
            graId,
            nrRundy: r.nrRundy,
            graczId,
            punkty: kom.punkty as number,
            status,
            rozdawal: null,
            joker: null,
            utworzono: czasRundy,
            zmieniono: czasRundy,
            usunieto: false,
          })
        }
      }

      // Lokalizacja z BAZA_GIER
      const wg = gryArkusz.get(stareId)
      let lokalizacjaId: string | null = null
      if (!wg) {
        raport.push(`[${kg.klucz}] gra ${stareId}: brak w BAZA_GIER – bez lokalizacji.`)
      } else {
        if (wg.data !== null && wg.data !== data) {
          throw blad(wg.wiersz, `BAZA_GIER: data ${wg.data} nie zgadza się z ID gry ${stareId}.`)
        }
        const surowa = wg.lokalizacja?.trim()
        if (!surowa) {
          raport.push(`[${kg.klucz}] gra ${stareId}: pusta lokalizacja w BAZA_GIER.`)
        } else {
          const nazwa = konfig.lokalizacje[surowa]
          if (!nazwa) throw blad(wg.wiersz, `lokalizacja "${surowa}" nie ma pisowni w "lokalizacje".`)
          lokalizacjaId = id('lk_', `lokalizacja|${nazwa.toLowerCase()}`)
          lokalizacje.set(lokalizacjaId, { id: lokalizacjaId, nazwa, usunieto: false })
          zapamietajDate(lokalizacjaId, data)
        }
      }

      gry.push({ id: graId, grupaId, data, lokalizacjaId, status: 'zakonczona', utworzono: czas, zmieniono: czas, usunieto: false })
      for (const k of sklad) {
        const graczId = graczKolumny.get(k) as string
        graGracze.push({ id: idGraGracz(graId, graczId), graId, graczId, miejscePrzyStole: null, utworzono: czas, zmieniono: czas, usunieto: false })
        zapamietajDate(graczId, data)
        zapamietajDate(idGrupaGracz(grupaId, graczId), data)
      }
      zapamietajDate(grupaId, data)
      rundyWyniki.push(...wynikiGry)

      // --- Raport niezgodności z BAZA_GIER (rundy wygrywają) ---
      if (wg) {
        // Gra scalona: porównujemy z sumą wierszy BAZA_GIER obu gier; miejsc nie da się porównać
        const dolaczone = dolaczoneDo.get(stareId) ?? []
        const wiersze = [wg, ...dolaczone.map((x) => gryArkusz.get(x)).filter((x) => x !== undefined)]
        const zsumuj = (wartosci: (number | null)[]) =>
          wartosci.some((v) => v === null) || wiersze.length !== dolaczone.length + 1
            ? null
            : wartosci.reduce<number>((a, v) => a + (v as number), 0)
        const sumy = sumyGraczy(wynikiGry)
        const msc = miejsca(sumy)
        const roznice: string[] = []
        const rund = liczbaRund(wynikiGry)
        const rundArkusz = zsumuj(wiersze.map((w) => w.liczbaRund))
        if (rundArkusz !== null && rundArkusz !== rund) roznice.push(`liczba rund ${rundArkusz} → ${rund}`)
        let sumaInna = false
        for (const k of sklad) {
          const graczId = graczKolumny.get(k) as string
          const s = sumy.get(graczId)
          const sumaArkusz = zsumuj(wiersze.map((w) => w.sumy[k] ?? null))
          if (sumaArkusz !== s) {
            sumaInna = true
            roznice.push(`suma ${k} ${sumaArkusz} → ${s}`)
          }
          const m = msc.get(graczId)
          if (!dolaczone.length && wg.miejsca[k] !== m) roznice.push(`miejsce ${k} ${wg.miejsca[k]} → ${m}`)
        }
        if (dolaczone.length) {
          raport.push(`[${kg.klucz}] gra ${stareId}: dołączono rundy gier ${dolaczone.join(', ')} (poprawka scalGry).`)
        }
        if (sumaInna) niezgodneSumy++
        if (roznice.length) raport.push(`[${kg.klucz}] gra ${stareId} (BAZA_GIER → z rund): ${roznice.join(', ')}.`)
      }
    }

    const idUsunietych = new Set(usuniete.map((u) => u.stareId))
    for (const stareId of gryArkusz.keys()) {
      if (!rundyGier.has(stareId) && !idUsunietych.has(stareId)) {
        raport.push(`[${kg.klucz}] gra ${stareId}: jest w BAZA_GIER, ale nie ma rund – pominięta.`)
      }
    }

    // --- Gry dołączone do innych: zapisane jako usunięte (razem ze składem i wynikami),
    // z czasem poprawki – dzięki temu znikną z telefonu, który wczytał je wcześniej ---
    for (const u of usuniete) {
      const data = dataZeStaregoId(u.stareId)
      if (!data) throw blad(u.rundy[0].wiersz, `ID gry "${u.stareId}" nie jest datą RRRRMMDD.`)
      const graId = id('ga_', `gra|${kg.klucz}|${u.stareId}`)
      const pierwotny = { utworzono: znacznikCzasu(data), zmieniono: u.zmieniono, usunieto: true }
      gry.push({ id: graId, grupaId, data, lokalizacjaId: null, status: 'zakonczona', ...pierwotny })
      for (const k of ark.kolumny) {
        const wyniki = u.rundy.filter((r) => r.wyniki[k]?.punkty != null)
        if (!wyniki.length) continue
        const graczId = graczKolumny.get(k) as string
        graGracze.push({ id: idGraGracz(graId, graczId), graId, graczId, miejscePrzyStole: null, ...pierwotny })
        for (const r of wyniki) {
          const punkty = r.wyniki[k].punkty as number
          rundyWyniki.push({
            id: idRundaWynik(graId, r.nrRundy, graczId),
            graId,
            nrRundy: r.nrRundy,
            graczId,
            punkty,
            status: statusZPunktow(punkty, DOMYSLNE_PROGI) as StatusRundy,
            rozdawal: null,
            joker: null,
            ...pierwotny,
          })
        }
      }
    }

    podsumowanie.push({
      klucz: kg.klucz,
      grupaId,
      gier: rundyGier.size,
      rund: ark.rundy.length,
      scalonych: usuniete.length,
      niezgodneSumy,
    })
  }

  // Znaczniki czasu rekordów słownikowych = najwcześniejsza gra, w której występują
  const zCzasem = <T extends { id: string }>(r: T) => {
    const data = pierwszaData.get(r.id)
    if (!data) throw new BladImportu(`Rekord ${r.id} nie występuje w żadnej grze.`)
    const czas = znacznikCzasu(data)
    return { ...r, utworzono: czas, zmieniono: czas }
  }

  return {
    dane: {
      grupy: grupy.map(zCzasem),
      gracze: [...gracze.values()].map(zCzasem),
      grupaGracze: grupaGracze.map(zCzasem),
      lokalizacje: [...lokalizacje.values()].map(zCzasem),
      gry,
      graGracze,
      rundyWyniki,
    },
    raport,
    podsumowanie,
  }
}
