// Ekran „Nowa gra” (docs/synchronizacja.md, krok 3.4): grupa, data, miejsce, gracze i kolejność przy stole.
// Cała logika (walidacja, budowa rekordów) jest w src/model/nowaGra.ts i ma testy.
import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { zapiszRekordy } from './db/baza.ts'
import {
  MAX_GRACZY,
  MIN_GRACZY,
  domyslnaGrupa,
  dzisiaj,
  graczeGrupy,
  miejscaDlaGrupy,
  sprawdzNowaGre,
  zbudujNowaGre,
} from './model/nowaGra.ts'
import type { WejscieNowejGry, WyborMiejsca } from './model/nowaGra.ts'
import type { DaneRemika } from './model/typy.ts'
import Ekran from './wyglad/Ekran.tsx'

const WYBOR_BRAK = ''
const WYBOR_NOWE = '__nowe__'

interface Props {
  dane: DaneRemika
  onWroc: () => void
  onUtworzono: (graId: string) => void
}

export default function NowaGra({ dane, onWroc, onUtworzono }: Props) {
  const [grupaId, setGrupaId] = useState<string | null>(() => domyslnaGrupa(dane))
  const [data, setData] = useState(() => dzisiaj(new Date()))
  const [wyborMiejsca, setWyborMiejsca] = useState(WYBOR_BRAK)
  const [nowaNazwa, setNowaNazwa] = useState('')
  const [gracze, setGracze] = useState<string[]>(() => graczeGrupy(dane, domyslnaGrupa(dane)))
  const [zapisuje, setZapisuje] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const wToku = useRef(false) // zabezpieczenie przed podwójnym kliknięciem (stan Reacta odświeża się z opóźnieniem)

  const grupy = useMemo(() => [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')), [dane.grupy])
  const imiona = useMemo(() => new Map(dane.gracze.map((g) => [g.id, g.imie])), [dane.gracze])
  const miejsca = useMemo(() => miejscaDlaGrupy(dane, grupaId), [dane, grupaId])
  const dostepni = useMemo(
    () =>
      dane.gracze
        .filter((g) => !gracze.includes(g.id))
        .sort((a, b) => a.imie.localeCompare(b.imie, 'pl')),
    [dane.gracze, gracze],
  )

  const miejsce: WyborMiejsca =
    wyborMiejsca === WYBOR_BRAK
      ? { rodzaj: 'brak' }
      : wyborMiejsca === WYBOR_NOWE
        ? { rodzaj: 'nowe', nazwa: nowaNazwa }
        : { rodzaj: 'istniejace', id: wyborMiejsca }
  const wejscie: WejscieNowejGry = { grupaId, data, miejsce, gracze }
  const bledy = sprawdzNowaGre(dane, wejscie)

  function zmienGrupe(id: string) {
    setGrupaId(id || null)
    setGracze(graczeGrupy(dane, id || null)) // skład podpowiadany z grupy; potem można go zmienić
    setWyborMiejsca(WYBOR_BRAK)
  }

  function przesun(i: number, o: number) {
    setGracze((lista) => {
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
      const { graId, zmiany } = zbudujNowaGre(dane, wejscie)
      await zapiszRekordy(zmiany) // gra + skład (+ miejsce) i wpisy kolejki w jednej transakcji
      onUtworzono(graId)
    } catch (e2) {
      setBlad(`Nie udało się zapisać gry: ${e2 instanceof Error ? e2.message : String(e2)}`)
      wToku.current = false
      setZapisuje(false)
    }
  }

  return (
    <Ekran>
      <header className="naglowek">
        <h1>Nowa gra</h1>
        <button type="button" className="przycisk" onClick={onWroc} disabled={zapisuje}>
          Wróć
        </button>
      </header>

      {grupy.length === 0 ? (
        <p className="pusto">Nie ma jeszcze żadnej grupy. Wczytaj dane (HISTORIA → „Importuj”) albo pobierz je z arkusza.</p>
      ) : (
        <form className="formularz" onSubmit={utworz}>
          <label className="pole" htmlFor="ng-grupa">
            Grupa
          </label>
          <select id="ng-grupa" value={grupaId ?? ''} onChange={(e) => zmienGrupe(e.target.value)}>
            {grupy.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nazwa}
              </option>
            ))}
          </select>

          <label className="pole" htmlFor="ng-data">
            Data
          </label>
          <input id="ng-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />

          <label className="pole" htmlFor="ng-miejsce">
            Miejsce (nieobowiązkowo)
          </label>
          <select id="ng-miejsce" value={wyborMiejsca} onChange={(e) => setWyborMiejsca(e.target.value)}>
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
              type="text"
              placeholder="Nazwa nowego miejsca"
              value={nowaNazwa}
              onChange={(e) => setNowaNazwa(e.target.value)}
              aria-label="Nazwa nowego miejsca"
              autoComplete="off"
            />
          )}

          <h2 className="podtytul">
            Gracze ({gracze.length}/{MAX_GRACZY})
          </h2>
          <p className="podpowiedz">
            Kolejność przy stole, w kierunku rozdawania. Pierwszy rozdaje w rundzie 1 (znaczek R).
          </p>
          <ol className="skladgry">
            {gracze.map((id, i) => (
              <li key={id}>
                <span className="miejsce">{i + 1}.</span>
                <span className="imie">{imiona.get(id) ?? '?'}</span>
                {i === 0 && <span className="rozdajacy" title="Rozdaje w rundzie 1">R</span>}
                <button
                  type="button"
                  className="przycisk maly"
                  onClick={() => przesun(i, -1)}
                  disabled={i === 0}
                  aria-label={`Przesuń wyżej: ${imiona.get(id) ?? ''}`}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="przycisk maly"
                  onClick={() => przesun(i, 1)}
                  disabled={i === gracze.length - 1}
                  aria-label={`Przesuń niżej: ${imiona.get(id) ?? ''}`}
                >
                  ▼
                </button>
                <button
                  type="button"
                  className="przycisk maly"
                  onClick={() => setGracze((l) => l.filter((x) => x !== id))}
                  aria-label={`Usuń z gry: ${imiona.get(id) ?? ''}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ol>
          {gracze.length < MAX_GRACZY && dostepni.length > 0 && (
            <select
              aria-label="Dodaj gracza"
              value=""
              onChange={(e) => e.target.value && setGracze((l) => [...l, e.target.value])}
            >
              <option value="">+ Dodaj gracza…</option>
              {dostepni.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.imie}
                </option>
              ))}
            </select>
          )}

          {bledy.length > 0 && (
            <ul className="podpowiedz bledy-formularza">
              {bledy.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {blad && <p className="wynik blad">{blad}</p>}

          <div className="przyciski">
            <button type="submit" className="przycisk" disabled={bledy.length > 0 || zapisuje}>
              {zapisuje ? 'Zapisuję…' : 'Utwórz grę'}
            </button>
          </div>
          <p className="podpowiedz">Minimum graczy: {MIN_GRACZY}.</p>
        </form>
      )}
    </Ekran>
  )
}
