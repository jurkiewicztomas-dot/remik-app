// Kreator statystyk (etap 6, krok 6-2; docs/kreator.md): formularz własnej statystyki z podglądem na żywo.
// Podekran WYNIKÓW (decyzja O-16) z własnym zakresem – pasek grup i miejsca z WYNIKÓW jest tu schowany, a zakres
// startuje od tego, co było w nim wybrane. Szkic trzyma App (StanWynikow.kreator), więc przeżywa wyjście do gry.
// Zapis definicji – krok 6-3. Logika pól: model/statystyki/kreator.ts, liczenie: definicje.ts.
import { useMemo } from 'react'
import { czyPartyjka, domyslnaGrupaStala, grupyStale, partyjki } from './model/partyjka.ts'
import { bledyDefinicji, podpowiedzKierunku, sprawdzOdwolania } from './model/statystyki/definicja.ts'
import type { Okres, PozycjaWarunku } from './model/statystyki/definicja.ts'
import { policzDefinicje } from './model/statystyki/definicje.ts'
import { BRAK } from './model/statystyki/karty.ts'
import {
  definicjaZeSzkicu,
  dopisekPL,
  NAZWY_JEDNOSTEK,
  NAZWY_KIERUNKOW,
  NAZWY_METRYK,
  NAZWY_MIESIECY,
  NAZWY_STATUSOW,
  napisPozycji,
  opcjeMetryk,
  opcjeWartosci,
  pozycjeDoWyboru,
  przelaczWarunek,
  wartoscPL,
  zmienFiltr,
  zmienJednostke,
  zmienKierunek,
  zmienMetryke,
  zmienWartosc,
} from './model/statystyki/kreator.ts'
import type { SzkicKreatora } from './model/statystyki/kreator.ts'
import { listaLokali, okresGier } from './model/statystyki/lokale.ts'
import type { Kierunek } from './model/statystyki/opisy.ts'
import { STATUSY } from './model/statystyki/silnik.ts'
import { opisZbioru } from './model/statystyki/zakres.ts'
import { filtrujGry } from './model/statystyki/zbiorGier.ts'
import type { GraDoStatystyk } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika, StatusRundy } from './model/typy.ts'
import ChipyWyboru from './wyglad/ChipyWyboru.tsx'
import Karta from './wyglad/Karta.tsx'
import PigulkaWyboru from './wyglad/PigulkaWyboru.tsx'
import PrzelacznikSegmentowy from './wyglad/PrzelacznikSegmentowy.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

/** Chip „bez miejsca” (gry bez zapisanego lokalu) – w definicji to `null` na liście miejsc */
const BEZ_MIEJSCA = '__bez_miejsca__'
const WSZYSTKIE = '__wszystkie__'
type RodzajOkresu = 'caly' | Okres['rodzaj']

interface Props {
  dane: DaneRemika
  /** `przygotujGry(dane)` – gry zakończone i nieusunięte */
  gry: GraDoStatystyk[]
  szkic: SzkicKreatora
  onSzkic: (szkic: SzkicKreatora) => void
  /** Szkic od początku – z zakresem wybranym w WYNIKACH */
  onOdNowa: () => void
}

export default function Kreator({ dane, gry, szkic, onSzkic, onOdNowa }: Props) {
  const { filtr } = szkic
  const definicja = useMemo(() => definicjaZeSzkicu(szkic), [szkic])
  const bledy = bledyDefinicji(definicja)
  const odwolania = sprawdzOdwolania(definicja, dane)
  const liczyc = bledy.length === 0 && !odwolania.blokuje

  // Gry wybranych grup – z nich listy miejsc, lat i największy skład (pozycje w warunku)
  const wGrupach = useMemo(() => filtrujGry(gry, { grupaIds: filtr.grupaIds }), [gry, filtr.grupaIds])
  const lokale = useMemo(() => listaLokali(wGrupach, dane.lokalizacje), [wGrupach, dane.lokalizacje])
  const saBezMiejsca = wGrupach.some((g) => g.lokalizacjaId === null)
  const lata = useMemo(() => [...new Set(wGrupach.map((g) => Number(g.data.slice(0, 4))))].sort((a, b) => b - a), [wGrupach])
  const najwiecejGraczy = Math.max(0, ...wGrupach.map((g) => g.gracze.length))

  const wynik = useMemo(() => (liczyc ? policzDefinicje(gry, definicja) : null), [liczyc, gry, definicja])
  const imiona = new Map(dane.gracze.map((g) => [g.id, g.imie]))
  const imie = (id: string) => imiona.get(id) ?? '?'

  return (
    <div className="w-formularz w-kreator">
      <h3 className="w-kreator-sekcja">Co liczymy</h3>
      <CoLiczymy szkic={szkic} onSzkic={onSzkic} najwiecejGraczy={najwiecejGraczy} />

      <h3 className="w-kreator-sekcja">Zakres</h3>
      <Grupy dane={dane} gry={gry} szkic={szkic} onSzkic={onSzkic} />
      <span className="w-etykieta">Miejsca</span>
      <ChipyWyboru
        etykieta="Miejsca"
        opcje={[
          { wartosc: WSZYSTKIE, napis: 'Wszystkie' },
          ...lokale.map((l) => ({ wartosc: l.id, napis: l.nazwa })),
          ...(saBezMiejsca ? [{ wartosc: BEZ_MIEJSCA, napis: 'Bez miejsca' }] : []),
        ]}
        wartosc={filtr.lokalizacjaIds?.map((id) => id ?? BEZ_MIEJSCA) ?? [WSZYSTKIE]}
        onZmiana={(w) => {
          if (w === WSZYSTKIE) return onSzkic(zmienFiltr(szkic, { lokalizacjaIds: undefined }))
          const id = w === BEZ_MIEJSCA ? null : w
          const lista = filtr.lokalizacjaIds ?? []
          const nowa = lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]
          onSzkic(zmienFiltr(szkic, { lokalizacjaIds: nowa.length ? nowa : undefined }))
        }}
      />
      <OkresPola szkic={szkic} onSzkic={onSzkic} lata={lata} gry={wGrupach} />
      <label className="w-etykieta" htmlFor="kr-ostatnie">
        Tylko ostatnie gry (puste = wszystkie)
      </label>
      <input
        id="kr-ostatnie"
        className="w-pole"
        type="number"
        inputMode="numeric"
        min={1}
        placeholder="wszystkie"
        value={filtr.ostatnieN ?? ''}
        onChange={(e) => onSzkic(zmienFiltr(szkic, { ostatnieN: e.target.value === '' ? undefined : Number(e.target.value) }))}
      />
      <p className="w-podpowiedz">N najnowszych gier całego zakresu – jak kafelek „Wygrane rundy z 3 ostatnich gier”.</p>
      {wynik && (
        <>
          <span className="w-etykieta">Gracze w wyniku</span>
          <ChipyWyboru
            etykieta="Gracze w wyniku"
            opcje={[
              { wartosc: WSZYSTKIE, napis: 'Wszyscy' },
              ...[...new Set(wynik.gry.flatMap((g) => g.gracze))]
                .sort((a, b) => imie(a).localeCompare(imie(b), 'pl'))
                .map((id) => ({ wartosc: id, napis: imie(id) })),
            ]}
            wartosc={filtr.graczIds ?? [WSZYSTKIE]}
            onZmiana={(id) => {
              if (id === WSZYSTKIE) return onSzkic(zmienFiltr(szkic, { graczIds: undefined }))
              const lista = filtr.graczIds ?? []
              const nowa = lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]
              onSzkic(zmienFiltr(szkic, { graczIds: nowa.length ? nowa : undefined }))
            }}
          />
          <p className="w-podpowiedz">Ukrywa tylko wiersze – pozycje i próg liczą się ze wszystkich graczy.</p>
        </>
      )}

      <h3 className="w-kreator-sekcja">Kierunek</h3>
      <PrzelacznikSegmentowy<Kierunek>
        etykieta="Kierunek"
        opcje={(Object.keys(NAZWY_KIERUNKOW) as Kierunek[]).map((k) => ({ wartosc: k, napis: NAZWY_KIERUNKOW[k] }))}
        wartosc={szkic.kierunek}
        onZmiana={(k) => onSzkic(zmienKierunek(szkic, k))}
      />
      <p className="w-podpowiedz">
        {szkic.kierunekReczny
          ? `Wybrany ręcznie; podpowiedź: ${NAZWY_KIERUNKOW[podpowiedzKierunku(szkic)].toLowerCase()}.`
          : 'Podpowiedź – zmienia się razem z definicją, dopóki nie wybierzesz sam.'}{' '}
        Kierunek decyduje o kolejności, pozycjach i kolorach (złoty – najlepszy, jasna czerwień – najgorszy).
      </p>

      <h3 className="w-kreator-sekcja">Podgląd</h3>
      {(bledy.length > 0 || odwolania.ostrzezenia.length > 0) && (
        <Karta className="w-bledy" role="alert">
          {[...bledy.map((b) => b.komunikat), ...odwolania.ostrzezenia].map((k) => (
            <p key={k}>{k}</p>
          ))}
        </Karta>
      )}
      {wynik &&
        (wynik.gier === 0 ? (
          <p className="w-pusto">Brak zakończonych gier w wybranym zakresie – nie ma z czego liczyć.</p>
        ) : (
          <>
            <p className="w-podpis">{opisZbioru(wynik.gry)}</p>
            <Karta className="w-tabela w-ranking w-kreator-wynik">
              <table>
                <thead>
                  <tr>
                    <th aria-label="Pozycja" />
                    <th>Gracz</th>
                    <th>{NAZWY_METRYK[szkic.metryka]}</th>
                  </tr>
                </thead>
                <tbody>
                  {wynik.wiersze.map((w) => {
                    const dopisek = dopisekPL(w, szkic.metryka)
                    const kolor = !w.porownywalny ? undefined : w.wyroznienie === 'najlepszy' ? 'w-lider' : w.wyroznienie ? 'w-ostatni' : undefined
                    return (
                      <tr key={w.id} className={w.porownywalny ? undefined : 'w-szary'}>
                        <td>{w.pozycja ? `${w.pozycja.pozycja}.` : szkic.kierunek === 'neutralny' && w.porownywalny ? '' : BRAK}</td>
                        <th>{imie(w.klucz.graczId!)}</th>
                        <td className={kolor}>
                          <strong>{wartoscPL(w, szkic.metryka)}</strong>
                          {dopisek && <small>{dopisek}</small>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Karta>
            {wynik.wiersze.some((w) => !w.porownywalny) && (
              <p className="w-podpowiedz">Szarzy: mniej niż 20% rund najaktywniejszego gracza – bez pozycji i wyróżnień.</p>
            )}
          </>
        ))}
      <Przycisk wariant="drugorzedny" onClick={onOdNowa}>
        Zacznij od nowa
      </Przycisk>
    </div>
  )
}

/** Jednostka, metryka, wartość i warunek – niedostępne opcje wyszarzone, powód pod spodem */
function CoLiczymy({ szkic, onSzkic, najwiecejGraczy }: { szkic: SzkicKreatora; onSzkic: Props['onSzkic']; najwiecejGraczy: number }) {
  const metryki = opcjeMetryk(szkic)
  const wartosci = opcjeWartosci(szkic)
  const niedostepne = [...metryki, ...wartosci].filter((o) => o.powod !== null)
  const runda = szkic.jednostka === 'runda'
  const warunekWymagany = szkic.metryka === 'procent' || szkic.metryka === 'passa'
  const wybraneWarunku: string[] =
    szkic.warunek === undefined
      ? []
      : szkic.warunek.rodzaj === 'status'
        ? szkic.warunek.statusy
        : szkic.warunek.pozycje.map(String)

  return (
    <>
      <span className="w-etykieta">Jednostka</span>
      <PrzelacznikSegmentowy
        etykieta="Jednostka"
        opcje={(['runda', 'gra'] as const).map((j) => ({ wartosc: j, napis: NAZWY_JEDNOSTEK[j] }))}
        wartosc={szkic.jednostka}
        onZmiana={(j) => onSzkic(zmienJednostke(szkic, j))}
      />
      <span className="w-etykieta">Metryka</span>
      <ChipyWyboru
        etykieta="Metryka"
        opcje={metryki.map((o) => ({ wartosc: o.wartosc, napis: o.napis, wylaczona: o.powod !== null }))}
        wartosc={szkic.metryka}
        onZmiana={(m) => onSzkic(zmienMetryke(szkic, m as SzkicKreatora['metryka']))}
      />
      {wartosci.length > 0 && (
        <>
          <span className="w-etykieta">Wartość</span>
          <PrzelacznikSegmentowy
            etykieta="Wartość"
            opcje={wartosci.map((o) => ({ wartosc: o.wartosc, napis: o.napis, wylaczona: o.powod !== null }))}
            wartosc={szkic.wartosc ?? wartosci[0].wartosc}
            onZmiana={(w) => onSzkic(zmienWartosc(szkic, w))}
          />
        </>
      )}
      {niedostepne.map((o) => (
        <p key={o.wartosc} className="w-podpowiedz">
          {o.powod}
        </p>
      ))}
      <span className="w-etykieta">{runda ? 'Warunek: status rundy' : 'Warunek: pozycja w grze'}</span>
      <ChipyWyboru
        etykieta="Warunek"
        opcje={
          runda
            ? STATUSY.map((s) => ({ wartosc: s, napis: NAZWY_STATUSOW[s] }))
            : pozycjeDoWyboru(najwiecejGraczy).map((p) => ({ wartosc: String(p), napis: napisPozycji(p) }))
        }
        wartosc={wybraneWarunku}
        onZmiana={(w) => {
          const element: StatusRundy | PozycjaWarunku = runda ? (w as StatusRundy) : w === 'ostatnia' ? 'ostatnia' : Number(w)
          onSzkic(przelaczWarunek(szkic, element))
        }}
      />
      <p className="w-podpowiedz">
        {warunekWymagany
          ? 'Kilka zaznaczonych = którykolwiek z nich. % i passa potrzebują warunku.'
          : `Kilka zaznaczonych = którykolwiek z nich. Bez zaznaczenia – wszystkie ${runda ? 'rundy' : 'gry'}.`}
      </p>
    </>
  )
}

/** Grupy stałe (wielokrotny wybór, co najmniej jedna) albo jedna partyjka – jak w WYNIKACH (K4) */
function Grupy({ dane, gry, szkic, onSzkic }: { dane: DaneRemika; gry: GraDoStatystyk[]; szkic: SzkicKreatora; onSzkic: Props['onSzkic'] }) {
  const { grupaIds } = szkic.filtr
  const stale = grupyStale(dane)
  const zGrami = new Set(gry.map((g) => g.grupaId))
  const partyjka = grupaIds.length === 1 ? dane.grupy.find((g) => g.id === grupaIds[0] && czyPartyjka(g)) : undefined
  const listaPartyjek = partyjki(dane).filter((p) => zGrami.has(p.id) || p.id === partyjka?.id)

  // Zmiana grup: miejsca spoza nowego zakresu wypadają, wybór graczy wraca do „wszyscy”
  const ustaw = (nowe: string[]) => {
    const lokale = new Set(filtrujGry(gry, { grupaIds: nowe }).map((g) => g.lokalizacjaId))
    const miejsca = szkic.filtr.lokalizacjaIds?.filter((id) => lokale.has(id))
    onSzkic(zmienFiltr(szkic, { grupaIds: nowe, lokalizacjaIds: miejsca?.length ? miejsca : undefined, graczIds: undefined }))
  }

  return (
    <>
      {stale.length > 0 && !partyjka && (
        <>
          <span className="w-etykieta">Grupy</span>
          <ChipyWyboru
            etykieta="Grupy"
            opcje={stale.map((g) => ({ wartosc: g.id, napis: g.nazwa }))}
            wartosc={grupaIds}
            onZmiana={(id) => {
              if (!grupaIds.includes(id)) return ustaw([...grupaIds, id])
              if (grupaIds.length > 1) ustaw(grupaIds.filter((x) => x !== id)) // ostatniej odznaczyć się nie da
            }}
          />
        </>
      )}
      {listaPartyjek.length > 0 && (
        <div className="w-pigulki">
          <PigulkaWyboru
            etykieta="Partyjka"
            napisPusty="PARTYJKA"
            opcje={[{ wartosc: '', napis: 'brak (grupy stałe)' }, ...listaPartyjek.map((p) => ({ wartosc: p.id, napis: p.nazwa }))]}
            wartosc={partyjka?.id ?? ''}
            onZmiana={(id) => {
              const stala = domyslnaGrupaStala(dane)
              if (id) ustaw([id])
              else if (stala) ustaw([stala])
            }}
          />
        </div>
      )}
    </>
  )
}

/** Okres po dacie gry: cały, rok, miesiąc albo od–do (końce włącznie) */
function OkresPola({ szkic, onSzkic, lata, gry }: { szkic: SzkicKreatora; onSzkic: Props['onSzkic']; lata: number[]; gry: GraDoStatystyk[] }) {
  const okres = szkic.filtr.okres
  const zakresGier = okresGier(gry)
  const ustaw = (o: Okres | undefined) => onSzkic(zmienFiltr(szkic, { okres: o }))
  const rodzaj: RodzajOkresu = okres?.rodzaj ?? 'caly'
  // Rok spoza listy (np. zapisany wcześniej) też musi dać się pokazać
  const listaLat = okres && 'rok' in okres && !lata.includes(okres.rok) ? [okres.rok, ...lata] : lata

  // Domyślnie okres najnowszej gry zakresu (bez gier – dziś)
  const zmienRodzaj = (r: RodzajOkresu) => {
    const najnowszy = zakresGier?.do ?? new Date().toISOString().slice(0, 10)
    const rokDomyslny = Number(najnowszy.slice(0, 4))
    if (r === 'caly') ustaw(undefined)
    else if (r === 'rok') ustaw({ rodzaj: 'rok', rok: rokDomyslny })
    else if (r === 'miesiac') ustaw({ rodzaj: 'miesiac', rok: rokDomyslny, miesiac: Number(najnowszy.slice(5, 7)) })
    else ustaw({ rodzaj: 'zakres', od: zakresGier?.od ?? najnowszy, do: najnowszy })
  }
  const lataSelect = (rok: number, zmien: (rok: number) => void) => (
    <select className="w-pole" aria-label="Rok" value={rok} onChange={(e) => zmien(Number(e.target.value))}>
      {listaLat.map((r) => (
        <option key={r} value={r}>
          {r}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <span className="w-etykieta">Okres</span>
      <PrzelacznikSegmentowy<RodzajOkresu>
        etykieta="Okres"
        opcje={[
          { wartosc: 'caly', napis: 'Cały' },
          { wartosc: 'rok', napis: 'Rok' },
          { wartosc: 'miesiac', napis: 'Mies.' },
          { wartosc: 'zakres', napis: 'Od–do' },
        ]}
        wartosc={rodzaj}
        onZmiana={zmienRodzaj}
      />
      {okres?.rodzaj === 'rok' && lataSelect(okres.rok, (rok) => ustaw({ rodzaj: 'rok', rok }))}
      {okres?.rodzaj === 'miesiac' && (
        <div className="w-kreator-wiersz">
          {lataSelect(okres.rok, (rok) => ustaw({ ...okres, rok }))}
          <select
            className="w-pole"
            aria-label="Miesiąc"
            value={okres.miesiac}
            onChange={(e) => ustaw({ ...okres, miesiac: Number(e.target.value) })}
          >
            {NAZWY_MIESIECY.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
      )}
      {okres?.rodzaj === 'zakres' && (
        <div className="w-kreator-wiersz">
          {(['od', 'do'] as const).map((koniec) => (
            <input
              key={koniec}
              className="w-pole"
              type="date"
              aria-label={koniec === 'od' ? 'Od' : 'Do'}
              value={okres[koniec] ?? ''}
              onChange={(e) => {
                const nowy: Okres = { ...okres, [koniec]: e.target.value || undefined }
                if (nowy[koniec] === undefined) delete nowy[koniec]
                ustaw(nowy)
              }}
            />
          ))}
        </div>
      )}
    </>
  )
}
