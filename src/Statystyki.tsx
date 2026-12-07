// Ekran „Statystyki” (docs/statystyki.md, rozdział 4). Tylko wyświetlanie:
// liczy silnik (model/statystyki/silnik.ts), teksty przygotowuje model/statystyki/karty.ts.
import { useMemo, useState } from 'react'
import { domyslnaGrupa } from './model/nowaGra.ts'
import { kartyGraczy } from './model/statystyki/karty.ts'
import type { KartaGracza, Rekordowy } from './model/statystyki/karty.ts'
import { policzStatystyki } from './model/statystyki/silnik.ts'
import { filtrujGry, przygotujGry } from './model/statystyki/zbiorGier.ts'
import type { GraDoStatystyk } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika } from './model/typy.ts'
import Ekran from './wyglad/Ekran.tsx'

function Statystyki({ dane, onWroc }: { dane: DaneRemika; onWroc: () => void }) {
  const [zakres, setZakres] = useState<'globalne' | 'grupowe'>('globalne')
  const [wybrana, setWybrana] = useState<string | null>(null)

  const grupy = useMemo(() => [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')), [dane])
  const domyslna = useMemo(() => domyslnaGrupa(dane), [dane])
  // Wybór z listy; zanim coś wybierzesz – grupa ostatniej gry (jak w „Nowej grze”)
  const grupaId = grupy.find((g) => g.id === (wybrana ?? domyslna))?.id ?? grupy[0]?.id

  // Wszystkie widoki liczy ten sam silnik – różnią się tylko zbiorem gier
  const wszystkie = useMemo(() => przygotujGry(dane), [dane])
  const grupowe = useMemo(() => filtrujGry(wszystkie, { grupaId }), [wszystkie, grupaId])

  return (
    <Ekran>
      <header className="naglowek">
        <h1>Statystyki</h1>
        <button type="button" className="przycisk drugi" onClick={onWroc}>
          Wróć
        </button>
      </header>

      <div className="przelacznik">
        <button type="button" aria-pressed={zakres === 'globalne'} onClick={() => setZakres('globalne')}>
          Globalne
        </button>
        <button type="button" aria-pressed={zakres === 'grupowe'} onClick={() => setZakres('grupowe')}>
          Grupowe
        </button>
      </div>

      {zakres === 'globalne' ? (
        <Wyniki
          key="globalne"
          gry={wszystkie}
          dane={dane}
          brakGier="Brak zakończonych gier – nie ma jeszcze z czego liczyć."
        />
      ) : grupaId === undefined ? (
        <p className="pusto">Nie ma jeszcze żadnej grupy.</p>
      ) : (
        <>
          <label className="filtr">
            Grupa:{' '}
            <select value={grupaId} onChange={(e) => setWybrana(e.target.value)}>
              {grupy.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nazwa}
                </option>
              ))}
            </select>
          </label>

          <div className="przelacznik">
            <button type="button" aria-pressed="true">
              Gracze
            </button>
            <button type="button" disabled>
              Miejsca <small>(w kroku 4d)</small>
            </button>
          </div>

          {/* key = grupa: po zmianie grupy React buduje listę od nowa, więc karty są zwinięte */}
          <Wyniki
            key={grupaId}
            gry={grupowe}
            dane={dane}
            brakGier="Ta grupa nie ma jeszcze zakończonych gier – nie ma z czego liczyć."
          />
        </>
      )}
    </Ekran>
  )
}

/** Liczba gier i rund + karty graczy dla podanego zbioru gier – wspólne dla wszystkich widoków */
function Wyniki({ gry, dane, brakGier }: { gry: GraDoStatystyk[]; dane: DaneRemika; brakGier: string }) {
  const { gier, rund, karty } = useMemo(() => {
    const wynik = policzStatystyki(gry)
    return { gier: wynik.gier, rund: wynik.rund, karty: kartyGraczy(wynik, dane) }
  }, [gry, dane])

  if (gier === 0) return <p className="pusto">{brakGier}</p>

  return (
    <>
      <p className="podsumowanie-statystyk">
        Gier: <strong>{gier}</strong> · rund: <strong>{rund}</strong>
      </p>
      <div className="karty">
        {karty.map((k) => (
          <Karta key={k.graczId} karta={k} />
        ))}
      </div>
    </>
  )
}

function Karta({ karta: k }: { karta: KartaGracza }) {
  return (
    // <details> – rozwijanie działa bez żadnego kodu, sama przeglądarka pamięta stan
    <details className="karta">
      <summary>
        <span className="miejsce">{k.miejsce}.</span>
        <span className="imie">{k.imie}</span>
        <span className="suma">{k.suma}</span>
        <span className="gier">gier: {k.gier}</span>
      </summary>

      <dl>
        <Wiersz nazwa="Gry" wartosc={k.gier} />
        <Wiersz nazwa="Rundy" wartosc={k.rund} />
        <Wiersz nazwa="Średnia na rundę" wartosc={k.sredniaNaRunde} />
        <Rekord nazwa="Najwięcej w rundzie" rekord={k.maxRunda} />
        <Rekord nazwa="Najwyższa suma w grze" rekord={k.maxGra} />
      </dl>

      <table>
        <thead>
          <tr>
            <th>Zakończenia rund</th>
            <th>liczba</th>
            <th>udział</th>
          </tr>
        </thead>
        <tbody>
          {k.sposoby.map((s) => (
            <tr key={s.status}>
              <th>{s.nazwa}</th>
              <td>{s.liczba}</td>
              <td>{s.procent}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>
              Wygrana <small>(super win + win)</small>
            </th>
            <td>{k.wygrana.liczba}</td>
            <td>{k.wygrana.procent}</td>
          </tr>
        </tfoot>
      </table>

      <dl>
        <Wiersz nazwa="Średnio przy „wyjściu”" wartosc={k.sredniaWyjscie} />
        <Wiersz nazwa="Średnio przy „bez wyjścia”" wartosc={k.sredniaBezWyjscia} />
        <Wiersz nazwa="Joker: losował / wylosował" wartosc={k.joker.razy} />
        <Wiersz nazwa="Joker: udział" wartosc={k.joker.procent} />
      </dl>
    </details>
  )
}

function Wiersz({ nazwa, wartosc }: { nazwa: string; wartosc: string | number }) {
  return (
    <div>
      <dt>{nazwa}</dt>
      <dd>{wartosc}</dd>
    </div>
  )
}

function Rekord({ nazwa, rekord }: { nazwa: string; rekord: Rekordowy }) {
  return (
    <div>
      <dt>
        {nazwa}
        {rekord.kiedyGdzie && <small>{rekord.kiedyGdzie}</small>}
      </dt>
      <dd>{rekord.punkty}</dd>
    </div>
  )
}

export default Statystyki
