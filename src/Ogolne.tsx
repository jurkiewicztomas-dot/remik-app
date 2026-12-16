// Ekran „Rekordy i passy” (docs/wyniki.md, rozdz. 7). Tylko wyświetlanie – rekordy i skrajności
// przygotowuje model/statystyki/ogolne.ts.
import { useState } from 'react'
import type { Ogolne as Zestawienie, Strona } from './model/statystyki/ogolne.ts'
import Karta from './wyglad/Karta.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

const klasa = (s: Strona) => (s.wyroznienie === 'najlepszy' ? 'w-lider' : s.wyroznienie && 'w-ostatni')

export default function Ogolne({ zestawienie, bezPassow }: { zestawienie: Zestawienie; bezPassow: boolean }) {
  return (
    <>
      <h2 className="w-podtytul">Rekordy</h2>
      {zestawienie.rekordy.map((r) => (
        <Karta key={r.klucz} className="w-rekord">
          <div className="w-rekord-naglowek">
            <h3>{r.tytul}</h3>
            <span className="w-rekord-punkty">{r.punkty}</span>
          </div>
          <ul>
            {r.posiadacze.lista.map((p) => (
              <li key={p.graczId}>
                <strong>{p.imie}</strong>
                <small>
                  {p.data} · {p.miejsce}
                  {p.rundGry !== null && ` · rund: ${p.rundGry}`}
                </small>
              </li>
            ))}
          </ul>
          {r.posiadacze.reszta > 0 && <p>+{r.posiadacze.reszta}</p>}
        </Karta>
      ))}

      {[...zestawienie.rekordyGry, ...zestawienie.dlugosc, ...zestawienie.czasy].map((r) => (
        <Karta key={r.klucz} className="w-rekord">
          <div className="w-rekord-naglowek">
            <h3>{r.tytul}</h3>
            <span className="w-rekord-punkty">{r.wartosc}</span>
          </div>
          <ul>
            {r.wpisy.lista.map((w) => (
              <li key={w.id}>
                <strong>{w.kto}</strong>
                <small>{w.opis}</small>
              </li>
            ))}
          </ul>
          {r.wpisy.reszta > 0 && <p>+{r.wpisy.reszta}</p>}
        </Karta>
      ))}

      <Comebacki wpisy={zestawienie.comebacki} />

      <h2 className="w-podtytul">Liderzy</h2>
      <Karta className="w-skrajnosci">
        {zestawienie.skrajnosci.map((w) => (
          <section key={w.klucz}>
            <h3>{w.etykieta}</h3>
            <div>
              <Kolumna znak="▲" nazwa="Najwięcej" strona={w.najwiecej} />
              <Kolumna znak="▼" nazwa="Najmniej" strona={w.najmniej} />
            </div>
          </section>
        ))}
      </Karta>

      {!bezPassow && (
        <>
          <h2 className="w-podtytul">Najdłuższe passy</h2>
          <Karta className="w-rekord w-passy">
            {zestawienie.passy.map((p) => (
              <section key={p.klucz}>
                <div className="w-rekord-naglowek">
                  <h3>{p.tytul}</h3>
                  <span className="w-rekord-punkty">{p.dlugosc}</span>
                </div>
                <ul>
                  {p.posiadacze.lista.map((g) => (
                    <li key={g.graczId}>
                      <strong>{g.imie}</strong>
                      <small>{g.okres}</small>
                    </li>
                  ))}
                </ul>
                {p.posiadacze.reszta > 0 && <p>+{p.posiadacze.reszta}</p>}
              </section>
            ))}
          </Karta>
        </>
      )}
    </>
  )
}

/** Tyle najnowszych comebacków widać od razu – reszta po dotknięciu, żeby Liderzy nie uciekli daleko w dół */
const COMEBACKOW_NA_START = 3

function Comebacki({ wpisy }: { wpisy: Zestawienie['comebacki'] }) {
  const [wszystkie, setWszystkie] = useState(false)
  return (
    <Karta className="w-rekord">
      <div className="w-rekord-naglowek">
        <h3>Comebacki (ostatni w połowie, 1. na koniec)</h3>
        <span className="w-rekord-punkty">{wpisy.length}</span>
      </div>
      <ul>
        {(wszystkie ? wpisy : wpisy.slice(0, COMEBACKOW_NA_START)).map((w) => (
          <li key={w.id}>
            <strong>{w.kto}</strong>
            <small>{w.opis}</small>
          </li>
        ))}
      </ul>
      {wpisy.length > COMEBACKOW_NA_START && (
        <Przycisk wariant="drugorzedny" onClick={() => setWszystkie(!wszystkie)}>
          {wszystkie ? 'Zwiń' : `Pokaż wszystkie (${wpisy.length})`}
        </Przycisk>
      )}
    </Karta>
  )
}

/** Jedna strona wiersza: strzałka i do trzech graczy z wartością */
function Kolumna({ znak, nazwa, strona }: { znak: string; nazwa: string; strona: Strona | null }) {
  return (
    <div className={strona ? klasa(strona) : undefined}>
      <span role="img" aria-label={nazwa}>
        {znak}
      </span>
      {strona ? (
        <ul>
          {strona.lista.map((p) => (
            <li key={p.graczId}>
              {p.imie}
              <span>
                <strong>{p.tekst}</strong>
                {p.liczba !== undefined && <small> {p.liczba}</small>}
              </span>
            </li>
          ))}
          {strona.reszta > 0 && <li>+{strona.reszta}</li>}
        </ul>
      ) : (
        <p>—</p>
      )}
    </div>
  )
}
