// Ekran „Wyniki” (układ z 0.15.0 – nowy: docs/wyniki.md): zakres, grupa, zakładki i wybór lokalu. Liczy silnik
// (model/statystyki/silnik.ts), tabelę przygotowuje tabela.ts, a zakładkę OGÓLNE – ogolne.ts.
import { useMemo, useState } from 'react'
import { domyslnaGrupa } from './model/nowaGra.ts'
import { domyslnyLokal, listaLokali, okresGier } from './model/statystyki/lokale.ts'
import { zestawienieOgolne } from './model/statystyki/ogolne.ts'
import { policzStatystyki } from './model/statystyki/silnik.ts'
import { bezSekcji, tabelaGraczy } from './model/statystyki/tabela.ts'
import { filtrujGry, przygotujGry } from './model/statystyki/zbiorGier.ts'
import type { GraDoStatystyk } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika } from './model/typy.ts'
import Ogolne from './Ogolne.tsx'
import TabelaGraczy from './TabelaGraczy.tsx'
import ChipyWyboru from './wyglad/ChipyWyboru.tsx'
import Ekran from './wyglad/Ekran.tsx'
import Karta from './wyglad/Karta.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import PrzelacznikSegmentowy from './wyglad/PrzelacznikSegmentowy.tsx'

type Zakladka = 'ogolne' | 'gracz' | 'miejsce'

function Statystyki({ dane, onWroc }: { dane: DaneRemika; onWroc: () => void }) {
  const [zakres, setZakres] = useState<'grupowe' | 'globalne'>('grupowe')
  const [wybrana, setWybrana] = useState<string | null>(null)
  const [zakladka, setZakladka] = useState<Zakladka>('ogolne')

  const grupy = useMemo(() => [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')), [dane])
  const domyslna = useMemo(() => domyslnaGrupa(dane), [dane])
  // Wybór z chipów; zanim coś wybierzesz – grupa ostatniej gry (jak w „Nowej grze”)
  const grupaId = grupy.find((g) => g.id === (wybrana ?? domyslna))?.id ?? grupy[0]?.id

  // Wszystkie widoki liczy ten sam silnik – różnią się tylko zbiorem gier
  const wszystkie = useMemo(() => przygotujGry(dane), [dane])
  const grupowe = useMemo(
    () => filtrujGry(wszystkie, { grupaIds: grupaId === undefined ? [] : [grupaId] }),
    [wszystkie, grupaId],
  )

  // Zbiór gier bieżącego zakresu: Grupowe albo Globalne (null = nie ma żadnej grupy)
  const zbior = zakres === 'globalne' ? wszystkie : grupaId === undefined ? null : grupowe
  // key: po zmianie zbioru gier widok powstaje od nowa (domyślny lokal, tabela od lewej, sekcje rozwinięte)
  const klucz = zakres === 'globalne' ? 'globalne' : grupaId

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
            { wartosc: 'ogolne', napis: 'Ogólne' },
            { wartosc: 'gracz', napis: 'Gracz' },
            { wartosc: 'miejsce', napis: 'Miejsce' },
          ]}
          wartosc={zakladka}
          onZmiana={setZakladka}
        />

        {zbior === null ? (
          <p className="w-pusto">Nie ma jeszcze żadnej grupy.</p>
        ) : zakladka === 'miejsce' ? (
          <Miejsce key={klucz} gry={zbior} dane={dane} />
        ) : (
          <ZbiorGier
            key={klucz}
            widok={zakladka}
            gry={zbior}
            dane={dane}
            brakGier={
              zakres === 'globalne'
                ? 'Brak zakończonych gier – nie ma jeszcze z czego liczyć.'
                : 'Ta grupa nie ma jeszcze zakończonych gier – nie ma z czego liczyć.'
            }
          />
        )}
      </div>
    </Ekran>
  )
}

/** Statystyki zbioru gier policzone raz – wspólne dla OGÓLNE, GRACZ i MIEJSCE */
function useStatystyki(gry: GraDoStatystyk[], dane: DaneRemika) {
  return useMemo(() => {
    const wynik = policzStatystyki(gry)
    return {
      gier: wynik.gier,
      rund: wynik.rund,
      tabela: tabelaGraczy(wynik, dane),
      ogolne: zestawienieOgolne(wynik, dane),
    }
  }, [gry, dane])
}

/** Liczba gier i rund, a pod nią OGÓLNE albo tabela porównawcza dla podanego zbioru gier */
function ZbiorGier({
  widok,
  gry,
  dane,
  brakGier,
}: {
  widok: 'ogolne' | 'gracz'
  gry: GraDoStatystyk[]
  dane: DaneRemika
  brakGier: string
}) {
  const { gier, rund, tabela, ogolne } = useStatystyki(gry, dane)

  if (gier === 0) return <p className="w-pusto">{brakGier}</p>

  return (
    <>
      <p className="w-podpis">
        Gier: <strong>{gier}</strong> · rund: <strong>{rund}</strong>
      </p>
      {widok === 'ogolne' ? <Ogolne zestawienie={ogolne} /> : <TabelaGraczy tabela={tabela} />}
    </>
  )
}

/** Chipy lokali, a pod nimi nagłówek i tabela dla gier z wybranego lokalu */
function Miejsce({ gry, dane }: { gry: GraDoStatystyk[]; dane: DaneRemika }) {
  const [wybrany, setWybrany] = useState<string | null>(null)
  const lokale = useMemo(() => listaLokali(gry, dane.lokalizacje), [gry, dane])
  // Zanim coś wybierzesz – lokal ostatniej gry w zbiorze
  const lokalId = lokale.find((l) => l.id === wybrany)?.id ?? domyslnyLokal(gry, lokale)

  if (lokalId === null) return <p className="w-pusto">Brak zakończonych gier z podanym miejscem</p>

  return (
    <>
      <ChipyWyboru
        etykieta="Miejsce"
        opcje={lokale.map((l) => ({ wartosc: l.id, napis: l.nazwa }))}
        wartosc={lokalId}
        onZmiana={setWybrany}
      />
      <Lokal key={lokalId} gry={gry} lokalizacjaId={lokalId} dane={dane} />
    </>
  )
}

const dataPL = (data: string) => data.split('-').reverse().join('.')

function Lokal({ gry, lokalizacjaId, dane }: { gry: GraDoStatystyk[]; lokalizacjaId: string; dane: DaneRemika }) {
  const wLokalu = useMemo(() => filtrujGry(gry, { lokalizacjaId }), [gry, lokalizacjaId])
  const { gier, rund, tabela } = useStatystyki(wLokalu, dane)
  const okres = okresGier(wLokalu)

  return (
    <>
      <Karta className="w-lokal">
        <dl>
          <div>
            <dt>Gry</dt>
            <dd>{gier}</dd>
          </div>
          <div>
            <dt>Rundy</dt>
            <dd>{rund}</dd>
          </div>
          {okres && (
            <div className="w-lokal-okres">
              <dt>Okres</dt>
              <dd>{okres.od === okres.do ? dataPL(okres.od) : `${dataPL(okres.od)} – ${dataPL(okres.do)}`}</dd>
            </div>
          )}
        </dl>
      </Karta>
      <TabelaGraczy tabela={bezSekcji(tabela, 'passy')} />
    </>
  )
}

export default Statystyki
