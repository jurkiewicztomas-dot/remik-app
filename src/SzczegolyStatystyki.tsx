// Wartość z tabeli statystyk i okienko z jej szczegółami (rekord, gry na pozycji, passa).
// Wspólne dla Porównania i Karty gracza, żeby oba ekrany pokazywały to samo.
import KropkiFormy from './KropkiFormy.tsx'
import type { PassaNaKarcie, Rekordowy } from './model/statystyki/karty.ts'
import type { Komorka } from './model/statystyki/tabela.ts'
import Okno from './wyglad/Okno.tsx'

/** Której komórki szczegóły są otwarte */
export interface Szczegoly {
  tytul: string
  imie: string
  komorka: Komorka
}

/** Tekst komórki (przycisk, gdy są szczegóły) i mała liczba pod procentem; w formie – kropki */
export function Wartosc({ komorka: k, onSzczegoly }: { komorka: Komorka; onSzczegoly: () => void }) {
  if (k.forma) return <KropkiFormy pozycje={k.forma} />
  return (
    <>
      {k.rekord || k.gry || k.passa ? (
        <button type="button" onClick={onSzczegoly}>
          {k.tekst}
        </button>
      ) : (
        // Kilka imion przy remisie idzie w osobnych liniach
        <span className="w-linie">{k.tekst}</span>
      )}
      {k.liczba !== undefined && <small>{k.liczba}</small>}
    </>
  )
}

export function OknoSzczegolow({ szczegoly, onZamknij }: { szczegoly: Szczegoly; onZamknij: () => void }) {
  const { tytul, imie, komorka } = szczegoly
  return (
    <Okno tytul={tytul} onZamknij={onZamknij}>
      {komorka.rekord ? (
        <Rekord imie={imie} rekord={komorka.rekord} />
      ) : komorka.passa ? (
        <Passa imie={imie} passa={komorka.passa} />
      ) : (
        <Gry imie={imie} gry={komorka.gry!} />
      )}
    </Okno>
  )
}

function Rekord({ imie, rekord }: { imie: string; rekord: Rekordowy }) {
  return (
    <dl className="w-szczegoly">
      <Wiersz nazwa="Gracz" wartosc={imie} />
      <Wiersz nazwa="Punkty" wartosc={rekord.punkty} />
      <Wiersz nazwa="Data" wartosc={rekord.data!} />
      <Wiersz nazwa="Miejsce" wartosc={rekord.miejsce!} />
      {rekord.rundGry !== null && <Wiersz nazwa="Rundy w grze" wartosc={rekord.rundGry} />}
    </dl>
  )
}

function Passa({ imie, passa }: { imie: string; passa: PassaNaKarcie }) {
  return (
    <dl className="w-szczegoly">
      <Wiersz nazwa="Gracz" wartosc={imie} />
      <Wiersz nazwa="Z rzędu" wartosc={passa.dlugosc} />
      <Wiersz nazwa="Od" wartosc={passa.od} />
      <Wiersz nazwa="Do" wartosc={passa.do} />
    </dl>
  )
}

function Gry({ imie, gry }: { imie: string; gry: NonNullable<Komorka['gry']> }) {
  return (
    <div className="w-szczegoly">
      <p>
        <strong>{imie}</strong> · gier: <strong>{gry.length}</strong>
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
          {gry.map((gra) => (
            <tr key={gra.graId}>
              <th>{gra.data}</th>
              <td>{gra.miejsce}</td>
              <td>{gra.pozycja}.</td>
            </tr>
          ))}
        </tbody>
      </table>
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
