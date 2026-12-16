// Ekran „Nowa gra” (docs/synchronizacja.md, krok 3.4): grupa, data, miejsce, gracze i kolejność przy stole.
// Cała logika (walidacja, budowa rekordów) jest w src/model/nowaGra.ts i ma testy.
import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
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
import { domyslnaGrupaStala, graczeDoWyboru, grupyStale } from './model/partyjka.ts'
import type { DaneRemika } from './model/typy.ts'
import Chip from './wyglad/Chip.tsx'
import Ekran from './wyglad/Ekran.tsx'
import Karta from './wyglad/Karta.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

const WYBOR_BRAK = ''
const WYBOR_NOWE = '__nowe__'

interface Props {
  dane: DaneRemika
  onWroc: () => void
  onUtworzono: (graId: string) => void
}

export default function NowaGra({ dane, onWroc, onUtworzono }: Props) {
  const [grupaId, setGrupaId] = useState<string | null>(() => domyslnaGrupaStala(dane))
  const [data, setData] = useState(() => dzisiaj(new Date()))
  const [wyborMiejsca, setWyborMiejsca] = useState(WYBOR_BRAK)
  const [nowaNazwa, setNowaNazwa] = useState('')
  const [gracze, setGracze] = useState<string[]>(() => graczeGrupy(dane, domyslnaGrupaStala(dane)))
  const [zapisuje, setZapisuje] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const wToku = useRef(false) // zabezpieczenie przed podwójnym kliknięciem (stan Reacta odświeża się z opóźnieniem)

  const grupy = useMemo(() => grupyStale(dane), [dane]) // partyjki mają własny tryb (etap 5)
  const imiona = useMemo(() => new Map(dane.gracze.map((g) => [g.id, g.imie])), [dane.gracze])
  const miejsca = useMemo(() => miejscaDlaGrupy(dane, grupaId), [dane, grupaId])
  // Znajomi z partyjek nie są oferowani przy grze grupy stałej
  const dostepni = useMemo(
    () => graczeDoWyboru(dane, 'grupa').filter((g) => !gracze.includes(g.id)),
    [dane, gracze],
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
    <Ekran klasa="w-ekran-nowa-gra">
      <NaglowekPodstrony tytul="Nowa gra" onWroc={onWroc} wsteczWylaczony={zapisuje} />

      {grupy.length === 0 ? (
        <p className="w-pusto">Nie ma jeszcze żadnej grupy. Wczytaj dane (HISTORIA → IMPORT) albo pobierz je z arkusza.</p>
      ) : (
        <form className="w-formularz" onSubmit={utworz}>
          <label className="w-etykieta" htmlFor="ng-grupa">
            Grupa
          </label>
          <select id="ng-grupa" className="w-pole" value={grupaId ?? ''} onChange={(e) => zmienGrupe(e.target.value)}>
            {grupy.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nazwa}
              </option>
            ))}
          </select>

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
            Gracze ({gracze.length}/{MAX_GRACZY})
          </h2>
          <p className="w-podpowiedz">
            Kolejność przy stole, w kierunku rozdawania. Pierwszy rozdaje w rundzie 1 (znaczek R).
          </p>
          {gracze.length > 0 && (
            <Karta className="w-sklad">
              <ol>
                {gracze.map((id, i) => (
                  <li key={id}>
                    <span>{i + 1}.</span>
                    <span className="w-sklad-imie">
                      {imiona.get(id) ?? '?'}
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
                      aria-label={`Przesuń wyżej: ${imiona.get(id) ?? ''}`}
                    >
                      ▲
                    </Przycisk>
                    <Przycisk
                      wariant="ikona"
                      onClick={() => przesun(i, 1)}
                      disabled={i === gracze.length - 1}
                      aria-label={`Przesuń niżej: ${imiona.get(id) ?? ''}`}
                    >
                      ▼
                    </Przycisk>
                    <Przycisk
                      wariant="ikona"
                      onClick={() => setGracze((l) => l.filter((x) => x !== id))}
                      aria-label={`Usuń z gry: ${imiona.get(id) ?? ''}`}
                    >
                      ✕
                    </Przycisk>
                  </li>
                ))}
              </ol>
            </Karta>
          )}
          {gracze.length < MAX_GRACZY && dostepni.length > 0 && (
            <select
              className="w-pole"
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
      )}
    </Ekran>
  )
}
