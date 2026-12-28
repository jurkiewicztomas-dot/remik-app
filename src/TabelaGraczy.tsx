// Tabela porównawcza ekranu „Porównanie” (docs/wyniki.md, rozdz. 6). Tylko wyświetlanie – wiersze, teksty
// i wyróżnienia przygotowuje model/statystyki/tabela.ts.
import { useState } from 'react'
import { nazwaZPozycja } from './model/statystyki/karty.ts'
import type { KartaGracza } from './model/statystyki/karty.ts'
import type { Sekcja } from './model/statystyki/opisy.ts'
import type { Komorka, Tabela } from './model/statystyki/tabela.ts'
import { OknoSzczegolow, Wartosc } from './SzczegolyStatystyki.tsx'
import type { Szczegoly } from './SzczegolyStatystyki.tsx'
import Karta from './wyglad/Karta.tsx'

/**
 * Złoty dla najlepszej wartości, jasna czerwień dla najgorszej, blady tekst poniżej progu. Co jest „najlepsze”,
 * zależy od kierunku statystyki (mniej lub więcej lepiej, neutralne bez kolorów) – `opisy.ts`.
 */
const klasa = (g: KartaGracza, k: Komorka) =>
  !g.porownywalny ? 'w-szary' : k.wyroznienie === 'najlepszy' ? 'w-lider' : k.wyroznienie && 'w-ostatni'

interface Props {
  tabela: Tabela
  /** Dotknięcie imienia otwiera Kartę gracza */
  onGracz: (graczId: string) => void
}

export default function TabelaGraczy({ tabela, onGracz }: Props) {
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
                  <button type="button" onClick={() => onGracz(g.graczId)}>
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
                            <Wartosc
                              komorka={k}
                              onSzczegoly={() => setSzczegoly({ tytul: w.opis.etykieta, imie: g.imie, komorka: k })}
                            />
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

      {szczegoly && <OknoSzczegolow szczegoly={szczegoly} onZamknij={() => setSzczegoly(null)} />}
    </>
  )
}
