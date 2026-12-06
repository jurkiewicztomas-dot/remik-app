// Ekran gry w toku (docs/synchronizacja.md, krok 3.5): wpis kolejnej rundy i przebieg gry.
// Cała logika (sprawdzenie rundy, rekordy) jest w src/model/wpisRundy.ts i ma testy.
import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { zapiszRekordy } from './db/baza.ts'
import { SPOSOBY_ZAKONCZENIA, ocenRunde, widokGry, zbudujRunde } from './model/wpisRundy.ts'
import type { DaneRemika } from './model/typy.ts'

/** "2024-03-01" → "01.03.2024" */
const dataPL = (data: string) => data.split('-').reverse().join('.')

/** Znak minus zamiast łącznika – ładniej wygląda przy liczbach ujemnych */
const punkty = (n: number) => (n < 0 ? `−${-n}` : String(n))

interface Props {
  dane: DaneRemika
  graId: string
  onWroc: () => void
}

export default function EkranGry({ dane, graId, onWroc }: Props) {
  const widok = useMemo(() => widokGry(dane, graId), [dane, graId])
  const [teksty, setTeksty] = useState<Record<string, string>>({})
  const [zapisuje, setZapisuje] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const wToku = useRef(false) // zabezpieczenie przed podwójnym dotknięciem „Zapisz”

  const naglowek = (
    <header className="naglowek">
      <h1>Gra</h1>
      <button type="button" className="przycisk" onClick={onWroc}>
        Wróć
      </button>
    </header>
  )

  if ('blad' in widok) {
    return (
      <main className="ekran">
        {naglowek}
        <p className="pusto">{widok.blad}</p>
      </main>
    )
  }

  const wTrakcie = widok.gra.status === 'w_toku'
  const ocena = ocenRunde(widok, teksty)

  /** Przycisk SUPER WIN / WIN: wpisuje próg; dotknięty ponownie – czyści pole */
  function ustawWygrana(graczId: string, wartosc: number) {
    setTeksty((t) => ({ ...t, [graczId]: t[graczId]?.trim() === String(wartosc) ? '' : String(wartosc) }))
  }

  async function zapisz(e: FormEvent) {
    e.preventDefault()
    if (wToku.current || !ocena.poprawna) return
    wToku.current = true
    setZapisuje(true)
    setBlad(null)
    try {
      const { zmiany } = zbudujRunde(dane, graId, teksty)
      await zapiszRekordy(zmiany) // cała runda + wpisy kolejki w jednej transakcji
      setTeksty({})
    } catch (e2) {
      setBlad(`Nie udało się zapisać rundy: ${e2 instanceof Error ? e2.message : String(e2)}`)
    } finally {
      wToku.current = false
      setZapisuje(false)
    }
  }

  return (
    <main className="ekran">
      {naglowek}

      <div className="gra-opis">
        <strong>{dataPL(widok.gra.data)}</strong>
        {widok.lokalizacja && <span>{widok.lokalizacja}</span>}
        <span>{widok.grupa}</span>
        {wTrakcie ? <span className="znaczek-w-toku">w toku</span> : <span>zakończona</span>}
      </div>

      {wTrakcie && (
        <form className="formularz" onSubmit={zapisz}>
          <h2>Runda {widok.nastepnaRunda}</h2>
          <ul className="wpis-rundy">
            {widok.gracze.map((g) => {
              const status = ocena.statusy[g.graczId]
              const zwyciezca = status === 'win' || status === 'super_win'
              return (
                <li key={g.graczId} className={zwyciezca ? 'zwyciezca-rundy' : undefined}>
                  <div className="wpis-gracz">
                    <span className="imie">{g.imie}</span>
                    {g.graczId === widok.rozdajacyId && (
                      <span className="rozdajacy" title="Rozdaje w tej rundzie">
                        R
                      </span>
                    )}
                    <span className="suma-gracza">
                      {punkty(g.suma)} · {g.miejsce}.
                    </span>
                  </div>
                  <div className="wpis-pola">
                    <button
                      type="button"
                      className={`przycisk maly${teksty[g.graczId]?.trim() === String(widok.progi.superWin) ? '' : ' drugi'}`}
                      onClick={() => ustawWygrana(g.graczId, widok.progi.superWin)}
                    >
                      SUPER WIN
                    </button>
                    <button
                      type="button"
                      className={`przycisk maly${teksty[g.graczId]?.trim() === String(widok.progi.win) ? '' : ' drugi'}`}
                      onClick={() => ustawWygrana(g.graczId, widok.progi.win)}
                    >
                      WIN
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="-?[0-9]*"
                      placeholder="punkty"
                      aria-label={`Punkty: ${g.imie}`}
                      value={teksty[g.graczId] ?? ''}
                      onChange={(e) => setTeksty((t) => ({ ...t, [g.graczId]: e.target.value }))}
                      autoComplete="off"
                    />
                  </div>
                </li>
              )
            })}
          </ul>

          {ocena.bledy.length > 0 && Object.keys(teksty).length > 0 && (
            <ul className="podpowiedz bledy-formularza">
              {ocena.bledy.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {blad && <p className="wynik blad">{blad}</p>}

          <div className="przyciski">
            <button type="submit" className="przycisk" disabled={!ocena.poprawna || zapisuje}>
              {zapisuje ? 'Zapisuję…' : 'Zapisz rundę'}
            </button>
          </div>
        </form>
      )}

      <h2 className="podtytul">Podsumowanie</h2>
      <div className="tabela-rund podsumowanie">
        <table>
          <thead>
            <tr>
              <th aria-label="Wiersz" />
              {widok.gracze.map((g) => (
                <th key={g.graczId}>{g.imie}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Miejsce</th>
              {widok.gracze.map((g) => (
                <td key={g.graczId} className={g.miejsce === 1 ? 'wygrana' : undefined}>
                  {g.miejsce}.
                </td>
              ))}
            </tr>
            <tr>
              <th>Suma</th>
              {widok.gracze.map((g) => (
                <td key={g.graczId} className={g.miejsce === 1 ? 'wygrana' : undefined}>
                  <strong>{punkty(g.suma)}</strong>
                </td>
              ))}
            </tr>
            {SPOSOBY_ZAKONCZENIA.map(({ status, opis }) => (
              <tr key={status}>
                <th>{opis}</th>
                {widok.gracze.map((g) => (
                  <td key={g.graczId} className={g.zakonczenia[status] === 0 ? 'zero' : undefined}>
                    {g.zakonczenia[status]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="podtytul">Przebieg gry</h2>
      {widok.rundy.length === 0 ? (
        <p className="pusto">Nie ma jeszcze żadnej rundy.</p>
      ) : (
        <div className="tabela-rund">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {widok.gracze.map((g) => (
                  <th key={g.graczId}>{g.imie}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {widok.rundy.map((r) => (
                <tr key={r.nr}>
                  <th>{r.nr}</th>
                  {widok.gracze.map((g) => (
                    <td key={g.graczId} className={r.statusy[g.graczId]?.endsWith('win') ? 'wygrana' : undefined}>
                      {r.punkty[g.graczId] === undefined ? '–' : punkty(r.punkty[g.graczId])}
                      {r.rozdajacyId === g.graczId && <span className="rozdajacy mini">R</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
