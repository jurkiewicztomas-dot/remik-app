// Karta gracza (docs/wyniki.md, rozdz. 5): jeden gracz, wszystkie sekcje pionowo, przy statystyce pozycja
// „k z n”. Tylko wyświetlanie – bierze jedną kolumnę tabeli porównawczej (model/statystyki/tabela.ts).
import { useState } from 'react'
import ListaRywali from './ListaRywali.tsx'
import { nazwaZPozycja } from './model/statystyki/karty.ts'
import type { Tabela } from './model/statystyki/tabela.ts'
import { OknoSzczegolow, Wartosc } from './SzczegolyStatystyki.tsx'
import type { Szczegoly } from './SzczegolyStatystyki.tsx'
import Karta from './wyglad/Karta.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

interface Props {
  tabela: Tabela
  graczId: string
  onGracz: (graczId: string) => void
}

export default function KartaGracza({ tabela, graczId, onGracz }: Props) {
  const [szczegoly, setSzczegoly] = useState<Szczegoly | null>(null)
  const i = tabela.gracze.findIndex((g) => g.graczId === graczId)
  const gracz = tabela.gracze[i]

  // Po zmianie grup lub miejsca gracza może nie być w zbiorze
  if (!gracz) return <p className="w-pusto">Ten gracz nie ma gier w wybranym zakresie.</p>

  // ‹ › idą po kolei rankingu; na końcach przycisk jest wyłączony
  const [poprzedni, nastepny] = [tabela.gracze[i - 1], tabela.gracze[i + 1]]

  return (
    <>
      <Karta className="w-gracz-naglowek">
        <Przycisk
          wariant="ikona"
          disabled={!poprzedni}
          onClick={() => onGracz(poprzedni.graczId)}
          aria-label="Poprzedni gracz"
        >
          ‹
        </Przycisk>
        <div>
          <h2>{nazwaZPozycja(gracz)}</h2>
          <p>
            śr. na rundę <strong>{gracz.sredniaNaRunde}</strong> · gier: <strong>{gracz.gier}</strong>
          </p>
          {!gracz.porownywalny && <p>Za mało rund do porównań – bez pozycji.</p>}
        </div>
        <Przycisk
          wariant="ikona"
          disabled={!nastepny}
          onClick={() => onGracz(nastepny.graczId)}
          aria-label="Następny gracz"
        >
          ›
        </Przycisk>
      </Karta>

      {tabela.sekcje.map((s) => (
        <Karta key={s.sekcja} className="w-gracz-sekcja">
          <h3>{s.tytul}</h3>
          <dl>
            {s.wiersze.map((w) => {
              const k = w.komorki[i]
              const wyroznienie =
                k.wyroznienie === 'najlepszy' ? 'w-lider' : k.wyroznienie ? 'w-ostatni' : undefined
              return (
                <div
                  key={w.opis.klucz}
                  className={w.opis.format === 'forma' || w.opis.format === 'gracze' ? 'w-wiersz-szeroki' : undefined}
                >
                  <dt>{w.opis.etykieta}</dt>
                  <dd className={wyroznienie}>
                    <Wartosc
                      komorka={k}
                      onSzczegoly={() => setSzczegoly({ tytul: w.opis.etykieta, imie: gracz.imie, komorka: k })}
                    />
                  </dd>
                  <dd>{k.ranking && `${k.ranking.pozycja} z ${k.ranking.z}`}</dd>
                </div>
              )
            })}
          </dl>
        </Karta>
      ))}

      <Karta className="w-pojedynki">
        <h3>Bilans z rywalami</h3>
        <p>Wspólne gry: ile razy wyżej od rywala : ile razy niżej.</p>
        <ListaRywali rywale={gracz.rywale} />
      </Karta>

      {szczegoly && <OknoSzczegolow szczegoly={szczegoly} onZamknij={() => setSzczegoly(null)} />}
    </>
  )
}
