// Ekran „Wyniki” (docs/wyniki.md): pasek zakresu (grupy i miejsce), a pod nim pulpit albo ekran szczegółów.
// Zakres liczy zakres.ts, statystyki – silnik (model/statystyki/silnik.ts).
import { useEffect, useMemo, useState } from 'react'
import { listaGier } from './model/listaGier.ts'
import { czyPartyjka, domyslnaGrupaStala, grupyStale, partyjki } from './model/partyjka.ts'
import { rankingPartyjki, tekstPartyjki } from './model/udostepnij.ts'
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
import Kreator from './Kreator.tsx'
import { nowySzkic } from './model/statystyki/kreator.ts'
import PrzyciskUdostepnij from './PrzyciskUdostepnij.tsx'
import Ogolne from './Ogolne.tsx'
import Pojedynki from './Pojedynki.tsx'
import Pulpit from './Pulpit.tsx'
import TabelaGraczy from './TabelaGraczy.tsx'
import ChipyWyboru from './wyglad/ChipyWyboru.tsx'
import Ekran from './wyglad/Ekran.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import PigulkaWyboru from './wyglad/PigulkaWyboru.tsx'

const TYTULY = { porownanie: 'Porównanie', rekordy: 'Rekordy i passy', pojedynki: 'Pojedynki', kreator: 'Kreator statystyk' }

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
  const { podekran, wybrany, graczId, los, kreator } = stan
  const setPodekran = (p: Podekran) => setStan((s) => ({ ...s, podekran: p }))
  const setWybrany = (w: Zakres | null) => setStan((s) => ({ ...s, wybrany: w }))
  const setGraczId = (id: string) => setStan((s) => ({ ...s, graczId: id }))
  useEffect(() => onStan?.(stan), [stan, onStan])

  const grupy = useMemo(() => grupyStale(dane), [dane]) // chipy: tylko grupy stałe; partyjki wybiera osobna pigułka
  const wszystkie = useMemo(() => przygotujGry(dane), [dane])

  // Zanim coś zmienisz – grupa stała ostatniej gry; pigułka „PARTYJKA” startuje odznaczona (decyzja z 17.12.2026)
  const domyslna = useMemo(() => domyslnaGrupaStala(dane), [dane])
  const zaznaczone = wybrany?.grupaIds.filter((id) => dane.grupy.some((g) => g.id === id)) ?? []
  const grupaIds = zaznaczone.length ? zaznaczone : dane.grupy.filter((g) => g.id === domyslna).map((g) => g.id)
  const klucz = grupaIds.join()
  // Wybrana partyjka jest jedynym zakresem – nie łączy się z grupami stałymi
  const partyjkaWybrana = grupaIds.length === 1 ? dane.grupy.find((g) => g.id === grupaIds[0] && czyPartyjka(g)) : undefined
  const listaPartyjek = useMemo(() => {
    const zGrami = new Set(wszystkie.map((g) => g.grupaId)) // tylko partyjki z zakończoną grą
    return partyjki(dane).filter((p) => zGrami.has(p.id) || p.id === partyjkaWybrana?.id)
  }, [dane, wszystkie, partyjkaWybrana?.id])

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
    // „Udostępnij wynik”: tekst gotowy przed kliknięciem (Web Share wymaga gestu), tylko przy wybranej partyjce
    const imiona = new Map(dane.gracze.map((g) => [g.id, g.imie]))
    const idGier = new Set(gry.map((g) => g.id))
    const udostepnianie = partyjkaWybrana
      ? tekstPartyjki({
          nazwa: partyjkaWybrana.nazwa,
          opis: opisZbioru(gry),
          miejsce: lokalId === null ? null : (dane.lokalizacje.find((l) => l.id === lokalId)?.nazwa ?? null),
          ranking: rankingPartyjki(statystyki.gracze, imiona),
          gry: listaGier(dane, partyjkaWybrana.id)
            .filter((g) => idGier.has(g.graId))
            .reverse(), // listaGier idzie od najnowszej, w tekście gry są chronologicznie
        })
      : null
    return {
      udostepnianie,
      tabela: tabelaGraczy(statystyki, dane),
      ogolne,
      forma,
      ostatnia: ostatniaGra(gry, dane),
      najlepsza: najlepszaForma(statystyki, forma, dane),
      wygrane: najwiecejWygranych(forma, dane),
      ciekawostki: kandydaciCiekawostek(ogolne),
      tempo: tempoGry(czasy),
    }
  }, [gry, dane, partyjkaWybrana, lokalId])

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
  // Kreator zaczyna od zakresu wybranego w WYNIKACH; później ma własny (szkic pamięta App)
  const otworzKreator = () => {
    if (!kreator) setStan((s) => ({ ...s, kreator: nowySzkic(grupaIds, lokalId) }))
    otworz('kreator')
  }
  const tabela = bezPassow ? bezSekcji(wyniki.tabela, 'passy') : wyniki.tabela

  return (
    <Ekran klasa="w-ekran-wyniki">
      <NaglowekPodstrony tytul="Wyniki" onWroc={podekran === 'pulpit' ? onWroc : () => otworz('pulpit')} />

      <div className="w-wyniki">
        {dane.grupy.length === 0 ? (
          <p className="w-pusto">Nie ma jeszcze żadnej grupy.</p>
        ) : podekran === 'kreator' && kreator ? (
          // Kreator ma własny zakres w formularzu – pasek grup i miejsca WYNIKÓW jest tu schowany
          <>
            <h2 className="w-podtytul">{TYTULY.kreator}</h2>
            <Kreator dane={dane} gry={wszystkie} szkic={kreator}               onSzkic={(k) => setStan((s) => ({ ...s, kreator: k }))}
              onOdNowa={() => setStan((s) => ({ ...s, kreator: nowySzkic(grupaIds, lokalId) }))}
            />
          </>
        ) : (
          <>
            {/* Wybrana partyjka jest jedynym zakresem – chipy grup stałych znikają */}
            {grupy.length > 0 && !partyjkaWybrana && (
              <ChipyWyboru
                etykieta="Grupy"
                opcje={grupy.map((g) => ({ wartosc: g.id, napis: g.nazwa }))}
                wartosc={grupaIds}
                onZmiana={(id) => setWybrany(przelaczGrupe({ grupaIds, lokalId }, id, wszystkie, dane.lokalizacje))}
              />
            )}
            <div className="w-pigulki">
              {listaPartyjek.length > 0 && (
                <PigulkaWyboru
                  etykieta="Partyjka"
                  napisPusty="PARTYJKA"
                  opcje={[
                    { wartosc: '', napis: 'brak (grupy stałe)' },
                    ...listaPartyjek.map((p) => ({ wartosc: p.id, napis: p.nazwa })),
                  ]}
                  wartosc={partyjkaWybrana?.id ?? ''}
                  onZmiana={(id) => {
                    const stala = domyslnaGrupaStala(dane)
                    setWybrany(id ? { grupaIds: [id], lokalId: null } : stala ? { grupaIds: [stala], lokalId: null } : null)
                  }}
                />
              )}
              <PigulkaWyboru
                etykieta="Miejsce"
                napisPusty="MIEJSCA ALL"
                opcje={[{ wartosc: '', napis: 'wszystkie' }, ...lokale.map((l) => ({ wartosc: l.id, napis: l.nazwa }))]}
                wartosc={lokalId ?? ''}
                onZmiana={(id) => setWybrany({ grupaIds, lokalId: id || null })}
              />
            </div>

            {gry.length === 0 ? (
              <p className="w-pusto">Brak zakończonych gier w wybranym zakresie – nie ma z czego liczyć.</p>
            ) : (
              <>
                <p className="w-podpis">{opisZbioru(gry)}</p>
                {wyniki.udostepnianie && podekran === 'pulpit' && <PrzyciskUdostepnij tekst={wyniki.udostepnianie} />}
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
                    onKreator={otworzKreator}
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
