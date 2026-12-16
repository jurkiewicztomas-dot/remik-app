// Ekran „Wyniki” (docs/wyniki.md): pasek zakresu (grupy i miejsce), a pod nim pulpit albo ekran szczegółów.
// Zakres liczy zakres.ts, statystyki – silnik (model/statystyki/silnik.ts).
import { useEffect, useMemo, useState } from 'react'
import { domyslnaGrupaStala, grupyStale } from './model/partyjka.ts'
import { policzForme } from './model/statystyki/forma.ts'
import { listaLokali } from './model/statystyki/lokale.ts'
import { czasyZbioru } from './model/statystyki/czasy.ts'
import { zestawienieOgolne } from './model/statystyki/ogolne.ts'
import { kandydaciCiekawostek, najlepszaForma, najwiecejWygranych, ostatniaGra, tempoGry } from './model/statystyki/pulpit.ts'
import { policzStatystyki } from './model/statystyki/silnik.ts'
import { bezSekcji, tabelaGraczy } from './model/statystyki/tabela.ts'
import { nowyStanWynikow, opisZbioru, przelaczGrupe, wybierzCiekawostke } from './model/statystyki/zakres.ts'
import type { Podekran, StanWynikow, Zakres } from './model/statystyki/zakres.ts'
import { filtrujGry, przygotujGry } from './model/statystyki/zbiorGier.ts'
import type { DaneRemika } from './model/typy.ts'
import KartaGracza from './KartaGracza.tsx'
import Ogolne from './Ogolne.tsx'
import Pojedynki from './Pojedynki.tsx'
import Pulpit from './Pulpit.tsx'
import TabelaGraczy from './TabelaGraczy.tsx'
import ChipyWyboru from './wyglad/ChipyWyboru.tsx'
import Ekran from './wyglad/Ekran.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import PigulkaWyboru from './wyglad/PigulkaWyboru.tsx'

const TYTULY = { porownanie: 'Porównanie', rekordy: 'Rekordy i passy', pojedynki: 'Pojedynki' }

interface Props {
  dane: DaneRemika
  onWroc: () => void
  /** Stan do przywrócenia (powrót z gry); bez niego ekran startuje od pulpitu */
  stanPoczatkowy?: StanWynikow
  /** Każda zmiana stanu – dla App, który go pamięta */
  onStan?: (stan: StanWynikow) => void
}

function Statystyki({ dane, onWroc, stanPoczatkowy, onStan }: Props) {
  const [stan, setStan] = useState<StanWynikow>(() => stanPoczatkowy ?? nowyStanWynikow())
  const { podekran, wybrany, graczId, los } = stan
  const setPodekran = (p: Podekran) => setStan((s) => ({ ...s, podekran: p }))
  const setWybrany = (w: Zakres | null) => setStan((s) => ({ ...s, wybrany: w }))
  const setGraczId = (id: string) => setStan((s) => ({ ...s, graczId: id }))
  useEffect(() => onStan?.(stan), [stan, onStan])

  const grupy = useMemo(() => grupyStale(dane), [dane]) // partyjki: osobny wybór (etap 5-3)
  const wszystkie = useMemo(() => przygotujGry(dane), [dane])

  // Zanim coś zmienisz – sama grupa stała ostatniej gry (jak w „Nowej grze”)
  const domyslna = useMemo(() => domyslnaGrupaStala(dane), [dane])
  const zaznaczone = wybrany?.grupaIds.filter((id) => grupy.some((g) => g.id === id)) ?? []
  const grupaIds = zaznaczone.length ? zaznaczone : grupy.filter((g) => g.id === domyslna).map((g) => g.id)
  const klucz = grupaIds.join()

  const wGrupach = useMemo(() => filtrujGry(wszystkie, { grupaIds: klucz.split(',') }), [wszystkie, klucz])
  const lokale = useMemo(() => listaLokali(wGrupach, dane.lokalizacje), [wGrupach, dane])
  const lokalId = lokale.find((l) => l.id === wybrany?.lokalId)?.id ?? null

  const gry = useMemo(
    () => (lokalId === null ? wGrupach : filtrujGry(wGrupach, { lokalizacjaId: lokalId })),
    [wGrupach, lokalId],
  )
  const wyniki = useMemo(() => {
    const statystyki = policzStatystyki(gry)
    const forma = policzForme(gry)
    const czasy = czasyZbioru(gry)
    const ogolne = zestawienieOgolne(statystyki, dane, czasy)
    return {
      tabela: tabelaGraczy(statystyki, dane),
      ogolne,
      forma,
      ostatnia: ostatniaGra(gry, dane),
      najlepsza: najlepszaForma(statystyki, forma, dane),
      wygrane: najwiecejWygranych(forma, dane),
      ciekawostki: kandydaciCiekawostek(ogolne),
      tempo: tempoGry(czasy),
    }
  }, [gry, dane])

  // Przy filtrze lokalu passy znikają: liczone z części gier nie byłyby passami
  const bezPassow = lokalId !== null

  const otworz = (nowy: Podekran) => {
    setPodekran(nowy)
    window.scrollTo(0, 0)
  }
  const otworzKarte = (id: string) => {
    setGraczId(id)
    otworz('karta')
  }
  const tabela = bezPassow ? bezSekcji(wyniki.tabela, 'passy') : wyniki.tabela

  return (
    <Ekran klasa="w-ekran-wyniki">
      <NaglowekPodstrony tytul="Wyniki" onWroc={podekran === 'pulpit' ? onWroc : () => otworz('pulpit')} />

      <div className="w-wyniki">
        {grupy.length === 0 ? (
          <p className="w-pusto">Nie ma jeszcze żadnej grupy.</p>
        ) : (
          <>
            <ChipyWyboru
              etykieta="Grupy"
              opcje={grupy.map((g) => ({ wartosc: g.id, napis: g.nazwa }))}
              wartosc={grupaIds}
              onZmiana={(id) => setWybrany(przelaczGrupe({ grupaIds, lokalId }, id, wszystkie, dane.lokalizacje))}
            />
            <PigulkaWyboru
              etykieta="Miejsce"
              opcje={[{ wartosc: '', napis: 'wszystkie' }, ...lokale.map((l) => ({ wartosc: l.id, napis: l.nazwa }))]}
              wartosc={lokalId ?? ''}
              onZmiana={(id) => setWybrany({ grupaIds, lokalId: id || null })}
            />

            {gry.length === 0 ? (
              <p className="w-pusto">Brak zakończonych gier w wybranym zakresie – nie ma z czego liczyć.</p>
            ) : (
              <>
                <p className="w-podpis">{opisZbioru(gry)}</p>
                {podekran !== 'pulpit' && podekran !== 'karta' && <h2 className="w-podtytul">{TYTULY[podekran]}</h2>}

                {podekran === 'pulpit' ? (
                  <Pulpit
                    gracze={wyniki.tabela.gracze}
                    forma={wyniki.forma}
                    ostatnia={wyniki.ostatnia}
                    najlepsza={wyniki.najlepsza}
                    wygrane={wyniki.wygrane}
                    ciekawostka={wybierzCiekawostke(wyniki.ciekawostki, los, bezPassow)}
                    tempo={wyniki.tempo}
                    onGracz={otworzKarte}
                    onPorownanie={() => otworz('porownanie')}
                    onRekordy={() => otworz('rekordy')}
                    onPojedynki={() => otworz('pojedynki')}
                  />
                ) : podekran === 'karta' ? (
                  // Zmiana gracza nie przewija ekranu – można porównać tę samą sekcję u kolejnych osób
                  <KartaGracza tabela={tabela} graczId={graczId} onGracz={setGraczId} />
                ) : podekran === 'porownanie' ? (
                  // key: po zmianie zbioru gier tabela powstaje od nowa (od lewej, otwarte tylko Podsumowanie)
                  <TabelaGraczy
                    key={`${klucz}|${lokalId}`}
                    tabela={tabela}
                    onGracz={otworzKarte}
                  />
                ) : podekran === 'pojedynki' ? (
                  <Pojedynki gracze={tabela.gracze} graczId={graczId} onGracz={setGraczId} />
                ) : (
                  <Ogolne zestawienie={wyniki.ogolne} bezPassow={bezPassow} />
                )}
              </>
            )}
          </>
        )}
      </div>
    </Ekran>
  )
}

export default Statystyki
