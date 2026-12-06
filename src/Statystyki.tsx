// Ekran „Statystyki” (docs/statystyki.md, rozdział 4). Tylko wyświetlanie:
// liczy silnik (model/statystyki/silnik.ts), teksty przygotowuje model/statystyki/karty.ts.
import { useMemo } from 'react'
import { kartyGraczy } from './model/statystyki/karty.ts'
import type { KartaGracza, Rekordowy } from './model/statystyki/karty.ts'
import { policzStatystyki } from './model/statystyki/silnik.ts'
import { przygotujGry } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika } from './model/typy.ts'

function Statystyki({ dane, onWroc }: { dane: DaneRemika; onWroc: () => void }) {
  const { gier, rund, karty } = useMemo(() => {
    const wynik = policzStatystyki(przygotujGry(dane))
    return { gier: wynik.gier, rund: wynik.rund, karty: kartyGraczy(wynik, dane) }
  }, [dane])

  return (
    <main className="ekran">
      <header className="naglowek">
        <h1>Statystyki</h1>
        <button type="button" className="przycisk drugi" onClick={onWroc}>
          Wróć
        </button>
      </header>

      <div className="przelacznik">
        <button type="button" aria-pressed="true">
          Globalne
        </button>
        <button type="button" disabled>
          Grupowe <small>(w kroku 4c)</small>
        </button>
      </div>

      {gier === 0 ? (
        <p className="pusto">Brak zakończonych gier – nie ma jeszcze z czego liczyć.</p>
      ) : (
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
      )}
    </main>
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
