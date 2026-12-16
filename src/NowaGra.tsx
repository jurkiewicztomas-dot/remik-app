// Ekran „Nowa gra” (docs/synchronizacja.md, krok 3.4; od etapu 5 także PARTYJKA – docs/partyjka.md): grupa albo partyjka,
// data, miejsce, gracze i kolejność przy stole. Cała logika (walidacja, budowa rekordów) jest w src/model/nowaGra.ts
// i src/model/nowaPartyjka.ts i ma testy.
import { useMemo, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { zapiszRekordy } from './db/baza.ts'
import {
  MAX_GRACZY,
  MIN_GRACZY,
  czyPoprawnaData,
  dzisiaj,
  graczeGrupy,
  miejscaDlaGrupy,
  sprawdzNowaGre,
  zbudujNowaGre,
} from './model/nowaGra.ts'
import type { WejscieNowejGry, WyborMiejsca } from './model/nowaGra.ts'
import { sprawdzNowaGrupe, zbudujNowaGrupe } from './model/nowaGrupa.ts'
import { bladNowegoImienia, normalizujTekst, sprawdzNowaPartyjke, zbudujNowaPartyjke } from './model/nowaPartyjka.ts'
import type { PozycjaSkladu, WejscieNowejPartyjki } from './model/nowaPartyjka.ts'
import {
  domyslnaGrupaStala,
  domyslnaNazwaPartyjki,
  graczeDoWyboru,
  grupyStale,
  partyjki,
  propozycjaDlaPartyjki,
  trybStartowy,
} from './model/partyjka.ts'
import type { PropozycjaNowejGry, TrybNowejGry } from './model/partyjka.ts'
import type { DaneRemika } from './model/typy.ts'
import Chip from './wyglad/Chip.tsx'
import Ekran from './wyglad/Ekran.tsx'
import Karta from './wyglad/Karta.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import PrzelacznikSegmentowy from './wyglad/PrzelacznikSegmentowy.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

const WYBOR_BRAK = ''
const WYBOR_NOWE = '__nowe__'
const PARTYJKA_NOWA = ''
const GRUPA_NOWA = '__nowa_grupa__' // „+ Nowa grupa stała” na liście grup (etap 5-4)

interface Props {
  dane: DaneRemika
  onWroc: () => void
  onUtworzono: (graId: string) => void
  /** Wypełnienie formularza partyjki (KOLEJNA GRA na zakończonej grze partyjki) */
  propozycja?: PropozycjaNowejGry | null
}

const istniejacy = (ids: string[]): PozycjaSkladu[] => ids.map((id) => ({ rodzaj: 'istniejacy', id }))
const kluczPozycji = (p: PozycjaSkladu) => (p.rodzaj === 'istniejacy' ? p.id : `n:${normalizujTekst(p.imie).toLocaleLowerCase('pl-PL')}`)

export default function NowaGra({ dane, onWroc, onUtworzono, propozycja = null }: Props) {
  const [tryb, setTryb] = useState<TrybNowejGry>(() => (propozycja ? 'partyjka' : trybStartowy(dane)))
  const [grupaId, setGrupaId] = useState<string | null>(() => domyslnaGrupaStala(dane))
  const [nazwaGrupy, setNazwaGrupy] = useState('')
  const [data, setData] = useState(() => dzisiaj(new Date()))
  const [wyborMiejsca, setWyborMiejsca] = useState(() => propozycja?.lokalizacjaId ?? WYBOR_BRAK)
  const [nowaNazwa, setNowaNazwa] = useState('')
  // Skład w kolejności przy stole: w trybie GRUPA sami istniejący gracze, w PARTYJCE także znajomi wpisani imieniem
  const [sklad, setSklad] = useState<PozycjaSkladu[]>(() =>
    propozycja ? istniejacy(propozycja.gracze) : istniejacy(graczeGrupy(dane, domyslnaGrupaStala(dane))),
  )
  const [wyborPartyjki, setWyborPartyjki] = useState(() => propozycja?.partyjkaId ?? PARTYJKA_NOWA)
  const [nazwaPartyjki, setNazwaPartyjki] = useState<string | null>(null) // null = domyślna z datą
  const [nowyZnajomy, setNowyZnajomy] = useState('')
  const [bladZnajomego, setBladZnajomego] = useState<string | null>(null)
  const [zapisuje, setZapisuje] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const wToku = useRef(false) // zabezpieczenie przed podwójnym kliknięciem (stan Reacta odświeża się z opóźnieniem)

  const grupy = useMemo(() => grupyStale(dane), [dane]) // partyjki mają własny tryb
  const listaPartyjek = useMemo(() => partyjki(dane), [dane])
  const imiona = useMemo(() => new Map(dane.gracze.map((g) => [g.id, g.imie])), [dane.gracze])
  const partyjkaId = tryb === 'partyjka' && wyborPartyjki !== PARTYJKA_NOWA ? wyborPartyjki : null
  const miejsca = useMemo(
    () => miejscaDlaGrupy(dane, tryb === 'grupa' ? grupaId : partyjkaId),
    [dane, tryb, grupaId, partyjkaId],
  )
  // Znajomi z partyjek nie są oferowani przy grze grupy stałej ani w cudzej partyjce
  const dostepni = useMemo(() => {
    const wSkladzie = new Set(sklad.flatMap((p) => (p.rodzaj === 'istniejacy' ? [p.id] : [])))
    return graczeDoWyboru(dane, tryb, partyjkaId).filter((g) => !wSkladzie.has(g.id))
  }, [dane, tryb, partyjkaId, sklad])

  const miejsce: WyborMiejsca =
    wyborMiejsca === WYBOR_BRAK
      ? { rodzaj: 'brak' }
      : wyborMiejsca === WYBOR_NOWE
        ? { rodzaj: 'nowe', nazwa: nowaNazwa }
        : { rodzaj: 'istniejace', id: wyborMiejsca }
  const wejscieGrupy: WejscieNowejGry = {
    grupaId,
    data,
    miejsce,
    gracze: sklad.flatMap((p) => (p.rodzaj === 'istniejacy' ? [p.id] : [])),
  }
  const wejsciePartyjki: WejscieNowejPartyjki = {
    partyjka:
      partyjkaId !== null
        ? { rodzaj: 'istniejaca', id: partyjkaId }
        : { rodzaj: 'nowa', nazwa: nazwaPartyjki ?? domyslnaNazwaPartyjki(data) },
    data,
    miejsce,
    sklad,
  }
  // Brak wybranej grupy w trybie GRUPA = formularz nowej grupy stałej (nazwa i gracze; pierwsza gra powstaje od razu)
  const nowaGrupa = tryb === 'grupa' && grupaId === null
  const wejscieNowejGrupy = { nazwa: nazwaGrupy, data, miejsce, gracze: wejscieGrupy.gracze }
  const bledy = nowaGrupa
    ? sprawdzNowaGrupe(dane, wejscieNowejGrupy)
    : tryb === 'grupa'
      ? sprawdzNowaGre(dane, wejscieGrupy)
      : sprawdzNowaPartyjke(dane, wejsciePartyjki)
  const nazwaPozycji = (p: PozycjaSkladu) => (p.rodzaj === 'istniejacy' ? (imiona.get(p.id) ?? '?') : normalizujTekst(p.imie))

  function zmienTryb(nowy: TrybNowejGry) {
    if (nowy === tryb) return
    setTryb(nowy)
    setWyborMiejsca(WYBOR_BRAK)
    setBladZnajomego(null)
    // GRUPA: skład podpowiadany z grupy; PARTYJKA: zaczynamy od nowej partyjki z pustym składem
    setSklad(nowy === 'grupa' ? istniejacy(graczeGrupy(dane, grupaId)) : [])
    setWyborPartyjki(PARTYJKA_NOWA)
  }

  function zmienGrupe(id: string) {
    setGrupaId(id && id !== GRUPA_NOWA ? id : null)
    setSklad(istniejacy(graczeGrupy(dane, id || null))) // skład podpowiadany z grupy; potem można go zmienić
    setWyborMiejsca(WYBOR_BRAK)
  }

  function zmienPartyjke(id: string) {
    setWyborPartyjki(id)
    setBladZnajomego(null)
    // Kontynuacja: skład, kolejność i miejsce z ostatniej gry tej partyjki (do zmiany); nowa: czysty formularz
    const p = id === PARTYJKA_NOWA ? null : propozycjaDlaPartyjki(dane, id)
    setSklad(p ? istniejacy(p.gracze) : [])
    setWyborMiejsca(p?.lokalizacjaId ?? WYBOR_BRAK)
  }

  function dodajZnajomego() {
    const imie = normalizujTekst(nowyZnajomy)
    const problem = bladNowegoImienia(dane, imie, partyjkaId, sklad)
    setBladZnajomego(problem)
    if (problem) return
    setSklad((l) => [...l, { rodzaj: 'nowy', imie }])
    setNowyZnajomy('')
  }

  function wpisanoWPoluZnajomego(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault() // Enter w tym polu dodaje znajomego, nie rozpoczyna gry
    dodajZnajomego()
  }

  function przesun(i: number, o: number) {
    setSklad((lista) => {
      const j = i + o
      if (j < 0 || j >= lista.length) return lista
      const kopia = [...lista]
      ;[kopia[i], kopia[j]] = [kopia[j], kopia[i]]
      return kopia
    })
  }

  async function utworz(e: FormEvent) {
    e.preventDefault()
    if (wToku.current || bledy.length > 0) return
    wToku.current = true
    setZapisuje(true)
    setBlad(null)
    try {
      const { graId, zmiany } = nowaGrupa
        ? zbudujNowaGrupe(dane, wejscieNowejGrupy)
        : tryb === 'grupa'
          ? zbudujNowaGre(dane, wejscieGrupy)
          : zbudujNowaPartyjke(dane, wejsciePartyjki)
      await zapiszRekordy(zmiany) // (partyjka, znajomi,) gra + skład (+ miejsce) i wpisy kolejki w jednej transakcji
      onUtworzono(graId)
    } catch (e2) {
      setBlad(`Nie udało się zapisać gry: ${e2 instanceof Error ? e2.message : String(e2)}`)
      wToku.current = false
      setZapisuje(false)
    }
  }

  return (
    <Ekran klasa="w-ekran-nowa-gra">
      <NaglowekPodstrony tytul="Nowa gra" onWroc={onWroc} wsteczWylaczony={zapisuje} />

      <PrzelacznikSegmentowy
        etykieta="Rodzaj gry"
        opcje={[
          { wartosc: 'grupa', napis: 'GRUPA' },
          { wartosc: 'partyjka', napis: 'PARTYJKA' },
        ]}
        wartosc={tryb}
        onZmiana={zmienTryb}
      />

      <form className="w-formularz" onSubmit={utworz}>
        {tryb === 'grupa' ? (
          <>
            <label className="w-etykieta" htmlFor="ng-grupa">
              Grupa
            </label>
            <select id="ng-grupa" className="w-pole" value={grupaId ?? GRUPA_NOWA} onChange={(e) => zmienGrupe(e.target.value)}>
              {grupy.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nazwa}
                </option>
              ))}
              <option value={GRUPA_NOWA}>+ Nowa grupa stała…</option>
            </select>
            {nowaGrupa && (
              <input
                className="w-pole"
                type="text"
                placeholder="Nazwa nowej grupy"
                value={nazwaGrupy}
                onChange={(e) => setNazwaGrupy(e.target.value)}
                aria-label="Nazwa nowej grupy"
                autoComplete="off"
              />
            )}
          </>
        ) : (
          <>
            <label className="w-etykieta" htmlFor="ng-partyjka">
              Partyjka
            </label>
            <select
              id="ng-partyjka"
              className="w-pole"
              value={wyborPartyjki}
              onChange={(e) => zmienPartyjke(e.target.value)}
            >
              <option value={PARTYJKA_NOWA}>+ Nowa partyjka</option>
              {listaPartyjek.length > 0 && (
                <optgroup label="Kolejna gra w partyjce">
                  {listaPartyjek.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nazwa}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {partyjkaId === null && (
              <input
                className="w-pole"
                type="text"
                value={nazwaPartyjki ?? domyslnaNazwaPartyjki(data)}
                onChange={(e) => setNazwaPartyjki(e.target.value)}
                aria-label="Nazwa nowej partyjki"
                autoComplete="off"
              />
            )}
          </>
        )}

        <label className="w-etykieta" htmlFor="ng-data">
          Data
        </label>
        <input
          id="ng-data"
          className="w-pole"
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
          aria-invalid={!czyPoprawnaData(data)}
        />

        <label className="w-etykieta" htmlFor="ng-miejsce">
          Miejsce (nieobowiązkowo)
        </label>
        <select
          id="ng-miejsce"
          className="w-pole"
          value={wyborMiejsca}
          onChange={(e) => setWyborMiejsca(e.target.value)}
        >
          <option value={WYBOR_BRAK}>— bez miejsca —</option>
          {miejsca.uzywane.length > 0 && (
            <optgroup label="Tu już graliście">
              {miejsca.uzywane.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nazwa}
                </option>
              ))}
            </optgroup>
          )}
          {miejsca.pozostale.length > 0 && (
            <optgroup label="Inne miejsca">
              {miejsca.pozostale.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nazwa}
                </option>
              ))}
            </optgroup>
          )}
          <option value={WYBOR_NOWE}>+ Nowe miejsce…</option>
        </select>
        {wyborMiejsca === WYBOR_NOWE && (
          <input
            className="w-pole"
            type="text"
            placeholder="Nazwa nowego miejsca"
            value={nowaNazwa}
            onChange={(e) => setNowaNazwa(e.target.value)}
            aria-label="Nazwa nowego miejsca"
            autoComplete="off"
          />
        )}

        <h2 className="w-podtytul">
          Gracze ({sklad.length}/{MAX_GRACZY})
        </h2>
        <p className="w-podpowiedz">
          Kolejność przy stole, w kierunku rozdawania. Pierwszy rozdaje w rundzie 1 (znaczek R).
        </p>
        {sklad.length > 0 && (
          <Karta className="w-sklad">
            <ol>
              {sklad.map((pozycja, i) => (
                <li key={kluczPozycji(pozycja)}>
                  <span>{i + 1}.</span>
                  <span className="w-sklad-imie">
                    {nazwaPozycji(pozycja)}
                    {pozycja.rodzaj === 'nowy' && ' · nowy'}
                    {i === 0 && (
                      <Chip kolor="zielen" kolko title="Rozdaje w rundzie 1">
                        R
                      </Chip>
                    )}
                  </span>
                  <Przycisk
                    wariant="ikona"
                    onClick={() => przesun(i, -1)}
                    disabled={i === 0}
                    aria-label={`Przesuń wyżej: ${nazwaPozycji(pozycja)}`}
                  >
                    ▲
                  </Przycisk>
                  <Przycisk
                    wariant="ikona"
                    onClick={() => przesun(i, 1)}
                    disabled={i === sklad.length - 1}
                    aria-label={`Przesuń niżej: ${nazwaPozycji(pozycja)}`}
                  >
                    ▼
                  </Przycisk>
                  <Przycisk
                    wariant="ikona"
                    onClick={() => setSklad((l) => l.filter((x) => kluczPozycji(x) !== kluczPozycji(pozycja)))}
                    aria-label={`Usuń z gry: ${nazwaPozycji(pozycja)}`}
                  >
                    ✕
                  </Przycisk>
                </li>
              ))}
            </ol>
          </Karta>
        )}
        {sklad.length < MAX_GRACZY && dostepni.length > 0 && (
          <select
            className="w-pole"
            aria-label="Dodaj gracza"
            value=""
            onChange={(e) => e.target.value && setSklad((l) => [...l, { rodzaj: 'istniejacy', id: e.target.value }])}
          >
            <option value="">+ Dodaj gracza…</option>
            {dostepni.map((g) => (
              <option key={g.id} value={g.id}>
                {g.imie}
              </option>
            ))}
          </select>
        )}

        {tryb === 'partyjka' && sklad.length < MAX_GRACZY && (
          <div className="w-dodaj-znajomego">
            <input
              className="w-pole"
              type="text"
              placeholder="Nowy znajomy – samo imię"
              value={nowyZnajomy}
              onChange={(e) => {
                setNowyZnajomy(e.target.value)
                setBladZnajomego(null)
              }}
              onKeyDown={wpisanoWPoluZnajomego}
              aria-label="Imię nowego znajomego"
              aria-invalid={bladZnajomego !== null}
              autoComplete="off"
              enterKeyHint="done"
            />
            <Przycisk wariant="drugorzedny" onClick={dodajZnajomego} disabled={nowyZnajomy.trim() === ''}>
              Dodaj
            </Przycisk>
          </div>
        )}
        {bladZnajomego && (
          <p className="w-podpowiedz" role="alert">
            {bladZnajomego}
          </p>
        )}

        {(bledy.length > 0 || blad) && (
          <Karta className="w-bledy">
            {bledy.map((b) => (
              <p key={b}>{b}</p>
            ))}
            {blad && <p role="alert">{blad}</p>}
          </Karta>
        )}

        <Przycisk type="submit" disabled={bledy.length > 0 || zapisuje}>
          {zapisuje ? 'Zapisuję…' : 'Rozpocznij'}
        </Przycisk>
        <p className="w-podpowiedz">Minimum graczy: {MIN_GRACZY}.</p>
      </form>
    </Ekran>
  )
}
