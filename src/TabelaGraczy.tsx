// Tabela porównawcza ekranu „Porównanie” (docs/wyniki.md, rozdz. 6). Tylko wyświetlanie – wiersze, teksty
// i wyróżnienia przygotowuje model/statystyki/tabela.ts.
import { useState } from 'react'
import { nazwaZPozycja } from './model/statystyki/karty.ts'
import type { KartaGracza, PassaNaKarcie, Rekordowy } from './model/statystyki/karty.ts'
import type { Sekcja } from './model/statystyki/opisy.ts'
import type { Komorka, Tabela } from './model/statystyki/tabela.ts'
import ChipStatusu from './wyglad/ChipStatusu.tsx'
import Karta from './wyglad/Karta.tsx'
import Okno from './wyglad/Okno.tsx'

type Szczegoly =
  | { rodzaj: 'gracz'; gracz: KartaGracza }
  | { rodzaj: 'rekord'; tytul: string; imie: string; rekord: Rekordowy }
  | { rodzaj: 'pozycja'; tytul: string; imie: string; gry: NonNullable<Komorka['gry']> }
  | { rodzaj: 'passa'; tytul: string; imie: string; passa: PassaNaKarcie }

/**
 * Granat dla najlepszej wartości, czerwień dla najgorszej, szary poniżej progu. Co jest „najlepsze”,
 * zależy od kierunku statystyki (mniej lub więcej lepiej, neutralne bez kolorów) – `opisy.ts`.
 */
const klasa = (g: KartaGracza, k: Komorka) =>
  !g.porownywalny ? 'w-szary' : k.wyroznienie === 'najlepszy' ? 'w-lider' : k.wyroznienie && 'w-ostatni'

export default function TabelaGraczy({ tabela }: { tabela: Tabela }) {
  // Na starcie otwarte tylko Podsumowanie – resztę otwiera się dotknięciem nagłówka
  const [rozwiniete, setRozwiniete] = useState<Sekcja[]>(['podsumowanie'])
  const [szczegoly, setSzczegoly] = useState<Szczegoly | null>(null)

  const przelacz = (sekcja: Sekcja) =>
    setRozwiniete((r) => (r.includes(sekcja) ? r.filter((s) => s !== sekcja) : [...r, sekcja]))

  return (
    <>
      <Karta className="w-tabela w-tabela--przewijana w-porownanie">
        <table>
          <thead>
            <tr>
              <th aria-label="Statystyka" />
              {tabela.gracze.map((g) => (
                <th key={g.graczId} className={g.porownywalny ? undefined : 'w-szary'}>
                  <button type="button" onClick={() => setSzczegoly({ rodzaj: 'gracz', gracz: g })}>
                    {nazwaZPozycja(g)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          {tabela.sekcje.map((s) => {
            const rozwinieta = rozwiniete.includes(s.sekcja)
            return (
              <tbody key={s.sekcja}>
                <tr className="w-sekcja">
                  <th colSpan={tabela.gracze.length + 1}>
                    <button type="button" aria-expanded={rozwinieta} onClick={() => przelacz(s.sekcja)}>
                      <span aria-hidden="true">{rozwinieta ? '▾' : '▸'}</span> {s.tytul}
                    </button>
                  </th>
                </tr>
                {rozwinieta &&
                  s.wiersze.map((w) => (
                    <tr key={w.opis.klucz}>
                      <th>
                        <span>{w.opis.etykieta}</span>
                      </th>
                      {w.komorki.map((k, i) => {
                        const g = tabela.gracze[i]
                        return (
                          <td key={k.graczId} className={klasa(g, k)}>
                            {k.rekord ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSzczegoly({ rodzaj: 'rekord', tytul: w.opis.etykieta, imie: g.imie, rekord: k.rekord! })
                                }
                              >
                                {k.tekst}
                              </button>
                            ) : k.gry ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSzczegoly({ rodzaj: 'pozycja', tytul: w.opis.etykieta, imie: g.imie, gry: k.gry! })
                                }
                              >
                                {k.tekst}
                              </button>
                            ) : k.passa ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSzczegoly({ rodzaj: 'passa', tytul: w.opis.etykieta, imie: g.imie, passa: k.passa! })
                                }
                              >
                                {k.tekst}
                              </button>
                            ) : (
                              k.tekst
                            )}
                            {k.liczba !== undefined && <small>{k.liczba}</small>}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
              </tbody>
            )
          })}
        </table>
      </Karta>

      {szczegoly?.rodzaj === 'gracz' && (
        <Okno tytul={nazwaZPozycja(szczegoly.gracz)} onZamknij={() => setSzczegoly(null)}>
          <SzczegolyGracza karta={szczegoly.gracz} />
        </Okno>
      )}
      {szczegoly?.rodzaj === 'rekord' && (
        <Okno tytul={szczegoly.tytul} onZamknij={() => setSzczegoly(null)}>
          <dl className="w-szczegoly">
            <Wiersz nazwa="Gracz" wartosc={szczegoly.imie} />
            <Wiersz nazwa="Punkty" wartosc={szczegoly.rekord.punkty} />
            <Wiersz nazwa="Data" wartosc={szczegoly.rekord.data!} />
            <Wiersz nazwa="Miejsce" wartosc={szczegoly.rekord.miejsce!} />
            {szczegoly.rekord.rundGry !== null && <Wiersz nazwa="Rundy w grze" wartosc={szczegoly.rekord.rundGry} />}
          </dl>
        </Okno>
      )}
      {szczegoly?.rodzaj === 'passa' && (
        <Okno tytul={szczegoly.tytul} onZamknij={() => setSzczegoly(null)}>
          <dl className="w-szczegoly">
            <Wiersz nazwa="Gracz" wartosc={szczegoly.imie} />
            <Wiersz nazwa="Z rzędu" wartosc={szczegoly.passa.dlugosc} />
            <Wiersz nazwa="Od" wartosc={szczegoly.passa.od} />
            <Wiersz nazwa="Do" wartosc={szczegoly.passa.do} />
          </dl>
        </Okno>
      )}
      {szczegoly?.rodzaj === 'pozycja' && (
        <Okno tytul={szczegoly.tytul} onZamknij={() => setSzczegoly(null)}>
          <div className="w-szczegoly">
            <p>
              <strong>{szczegoly.imie}</strong> · gier: <strong>{szczegoly.gry.length}</strong>
            </p>
            <table className="w-gry-pozycji">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Miejsce</th>
                  <th>Pozycja</th>
                </tr>
              </thead>
              <tbody>
                {szczegoly.gry.map((gra) => (
                  <tr key={gra.graId}>
                    <th>{gra.data}</th>
                    <td>{gra.miejsce}</td>
                    <td>{gra.pozycja}.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Okno>
      )}
    </>
  )
}

/** Karta szczegółów gracza: wszystko o jednym graczu w jednym miejscu (także z rankingu na pulpicie) */
export function SzczegolyGracza({ karta: k }: { karta: KartaGracza }) {
  return (
    <div className="w-szczegoly">
      <p>
        Średnia na rundę: <strong>{k.sredniaNaRunde}</strong> · gier: <strong>{k.gier}</strong>
      </p>

      <dl>
        <Wiersz nazwa="Suma punktów" wartosc={k.suma} />
        <Wiersz nazwa="Rundy" wartosc={k.rund} />
        <WierszRekordu nazwa="Najwięcej w rundzie" rekord={k.maxRunda} />
        <WierszRekordu nazwa="Najwyższa suma w grze" rekord={k.maxGra} />
        <WierszRekordu nazwa="Najniższa suma w grze" rekord={k.minGra} />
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
    </div>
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

function WierszRekordu({ nazwa, rekord }: { nazwa: string; rekord: Rekordowy }) {
  return (
    <div>
      <dt>
        {nazwa}
        {rekord.data && (
          <small>
            {rekord.data} · {rekord.miejsce}
          </small>
        )}
      </dt>
      <dd>{rekord.punkty}</dd>
    </div>
  )
}
