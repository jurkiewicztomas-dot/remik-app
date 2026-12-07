// Ekran „Wyniki” (statystyki) (docs/statystyki.md, rozdział 4). Tylko wyświetlanie:
// liczy silnik (model/statystyki/silnik.ts), teksty przygotowuje model/statystyki/karty.ts.
import { useMemo, useState } from 'react'
import { domyslnaGrupa } from './model/nowaGra.ts'
import { kartyGraczy } from './model/statystyki/karty.ts'
import type { KartaGracza, Rekordowy } from './model/statystyki/karty.ts'
import { policzStatystyki } from './model/statystyki/silnik.ts'
import { filtrujGry, przygotujGry } from './model/statystyki/zbiorGier.ts'
import type { GraDoStatystyk } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika } from './model/typy.ts'
import ChipStatusu from './wyglad/ChipStatusu.tsx'
import Ekran from './wyglad/Ekran.tsx'
import Karta from './wyglad/Karta.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import PrzelacznikSegmentowy from './wyglad/PrzelacznikSegmentowy.tsx'

function Statystyki({ dane, onWroc }: { dane: DaneRemika; onWroc: () => void }) {
  const [zakres, setZakres] = useState<'grupowe' | 'globalne'>('grupowe')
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
      <NaglowekPodstrony tytul="Wyniki" onWroc={onWroc} />

      <div className="w-wyniki">
        <PrzelacznikSegmentowy
          etykieta="Zakres statystyk"
          opcje={[
            { wartosc: 'grupowe', napis: 'Grupowe' },
            { wartosc: 'globalne', napis: 'Globalne' },
          ]}
          wartosc={zakres}
          onZmiana={setZakres}
        />

        {zakres === 'globalne' ? (
          <Wyniki
            key="globalne"
            gry={wszystkie}
            dane={dane}
            brakGier="Brak zakończonych gier – nie ma jeszcze z czego liczyć."
          />
        ) : grupaId === undefined ? (
          <p className="w-pusto">Nie ma jeszcze żadnej grupy.</p>
        ) : (
          <>
            <select className="w-pole" aria-label="Grupa" value={grupaId} onChange={(e) => setWybrana(e.target.value)}>
              {grupy.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nazwa}
                </option>
              ))}
            </select>

            <PrzelacznikSegmentowy
              etykieta="Widok grupy"
              opcje={[
                { wartosc: 'gracze', napis: 'Gracze' },
                {
                  wartosc: 'miejsca',
                  napis: (
                    <>
                      Miejsca <small>(w kroku 4d)</small>
                    </>
                  ),
                  wylaczona: true,
                },
              ]}
              wartosc="gracze"
              onZmiana={() => {}}
            />

            {/* key = grupa: po zmianie grupy React buduje listę od nowa, więc karty są zwinięte */}
            <Wyniki
              key={grupaId}
              gry={grupowe}
              dane={dane}
              brakGier="Ta grupa nie ma jeszcze zakończonych gier – nie ma z czego liczyć."
            />
          </>
        )}
      </div>
    </Ekran>
  )
}

/** Liczba gier i rund + karty graczy dla podanego zbioru gier – wspólne dla wszystkich widoków */
function Wyniki({ gry, dane, brakGier }: { gry: GraDoStatystyk[]; dane: DaneRemika; brakGier: string }) {
  const { gier, rund, karty } = useMemo(() => {
    const wynik = policzStatystyki(gry)
    return { gier: wynik.gier, rund: wynik.rund, karty: kartyGraczy(wynik, dane) }
  }, [gry, dane])

  if (gier === 0) return <p className="w-pusto">{brakGier}</p>

  const ostatnieMiejsce = Math.max(...karty.map((k) => k.miejsce))

  return (
    <>
      <p className="w-podpis">
        Gier: <strong>{gier}</strong> · rund: <strong>{rund}</strong>
      </p>
      {karty.map((k) => (
        <KartaStatystyk
          key={k.graczId}
          karta={k}
          // Mniej punktów = lepiej: granat dla lidera, czerwień dla ostatniego miejsca
          wyroznienie={k.miejsce === 1 ? 'w-lider' : k.miejsce === ostatnieMiejsce ? 'w-ostatni' : ''}
        />
      ))}
    </>
  )
}

function KartaStatystyk({ karta: k, wyroznienie }: { karta: KartaGracza; wyroznienie: string }) {
  return (
    <Karta className="w-statystyki">
      {/* <details> – rozwijanie działa bez żadnego kodu, sama przeglądarka pamięta stan */}
      <details>
        <summary className={wyroznienie}>
          <span>{k.miejsce}.</span>
          <span className="w-statystyki-imie">{k.imie}</span>
          <span className="w-suma">{k.suma}</span>
          <span className="w-statystyki-gier">gier: {k.gier}</span>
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
                <th>
                  <ChipStatusu status={s.status} />
                </th>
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
    </Karta>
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
