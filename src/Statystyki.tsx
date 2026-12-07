// Ekran „Wyniki” (docs/wyniki.md, rozdz. 1): zakres, grupa i zakładki. Liczy silnik
// (model/statystyki/silnik.ts), tabelę przygotowuje model/statystyki/tabela.ts.
import { useMemo, useState } from 'react'
import { domyslnaGrupa } from './model/nowaGra.ts'
import { policzStatystyki } from './model/statystyki/silnik.ts'
import { tabelaGraczy } from './model/statystyki/tabela.ts'
import { filtrujGry, przygotujGry } from './model/statystyki/zbiorGier.ts'
import type { GraDoStatystyk } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika } from './model/typy.ts'
import TabelaGraczy from './TabelaGraczy.tsx'
import ChipyWyboru from './wyglad/ChipyWyboru.tsx'
import Ekran from './wyglad/Ekran.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import PrzelacznikSegmentowy from './wyglad/PrzelacznikSegmentowy.tsx'

type Zakladka = 'ogolne' | 'gracz' | 'miejsce'

const wkrotce = (napis: string) => (
  <>
    {napis} <small>wkrótce</small>
  </>
)

function Statystyki({ dane, onWroc }: { dane: DaneRemika; onWroc: () => void }) {
  const [zakres, setZakres] = useState<'grupowe' | 'globalne'>('grupowe')
  const [wybrana, setWybrana] = useState<string | null>(null)
  // OGÓLNE (krok 4f) i MIEJSCE (4e) jeszcze nie istnieją, więc domyślna jest GRACZ
  const [zakladka, setZakladka] = useState<Zakladka>('gracz')

  const grupy = useMemo(() => [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')), [dane])
  const domyslna = useMemo(() => domyslnaGrupa(dane), [dane])
  // Wybór z chipów; zanim coś wybierzesz – grupa ostatniej gry (jak w „Nowej grze”)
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

        {zakres === 'grupowe' && grupaId !== undefined && (
          <ChipyWyboru
            etykieta="Grupa"
            opcje={grupy.map((g) => ({ wartosc: g.id, napis: g.nazwa }))}
            wartosc={grupaId}
            onZmiana={setWybrana}
          />
        )}

        <PrzelacznikSegmentowy<Zakladka>
          etykieta="Widok statystyk"
          opcje={[
            { wartosc: 'ogolne', napis: wkrotce('Ogólne'), wylaczona: true },
            { wartosc: 'gracz', napis: 'Gracz' },
            { wartosc: 'miejsce', napis: wkrotce('Miejsce'), wylaczona: true },
          ]}
          wartosc={zakladka}
          onZmiana={setZakladka}
        />

        {zakres === 'globalne' ? (
          // key: po zmianie zbioru gier tabela powstaje od nowa (od lewej, z rozwiniętymi sekcjami)
          <Gracz
            key="globalne"
            gry={wszystkie}
            dane={dane}
            brakGier="Brak zakończonych gier – nie ma jeszcze z czego liczyć."
          />
        ) : grupaId === undefined ? (
          <p className="w-pusto">Nie ma jeszcze żadnej grupy.</p>
        ) : (
          <Gracz
            key={grupaId}
            gry={grupowe}
            dane={dane}
            brakGier="Ta grupa nie ma jeszcze zakończonych gier – nie ma z czego liczyć."
          />
        )}
      </div>
    </Ekran>
  )
}

/** Liczba gier i rund + tabela porównawcza dla podanego zbioru gier */
function Gracz({ gry, dane, brakGier }: { gry: GraDoStatystyk[]; dane: DaneRemika; brakGier: string }) {
  const { gier, rund, tabela } = useMemo(() => {
    const wynik = policzStatystyki(gry)
    return { gier: wynik.gier, rund: wynik.rund, tabela: tabelaGraczy(wynik, dane) }
  }, [gry, dane])

  if (gier === 0) return <p className="w-pusto">{brakGier}</p>

  return (
    <>
      <p className="w-podpis">
        Gier: <strong>{gier}</strong> · rund: <strong>{rund}</strong>
      </p>
      <TabelaGraczy tabela={tabela} />
    </>
  )
}

export default Statystyki
