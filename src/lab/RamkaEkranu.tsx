// Jedna ramka tablicy ekranów: prawdziwe komponenty aplikacji na fikcyjnych danych.
// To lustro App.tsx (te same ekrany, te same propsy), tylko z widokiem początkowym ze scenariusza
// i bez synchronizacji. Nawigacja w App.tsx zostaje nietknięta.
import { useEffect, useState } from 'react'
import { naZmianieDanych, pobierzDane } from '../db/baza.ts'
import { graDlaPaska } from '../model/graDoPowrotu.ts'
import { propozycjaZGry } from '../model/partyjka.ts'
import type { PropozycjaNowejGry } from '../model/partyjka.ts'
import type { DaneRemika } from '../model/typy.ts'
import EkranGlowny from '../EkranGlowny.tsx'
import EkranGry from '../EkranGry.tsx'
import Historia from '../Historia.tsx'
import NowaGra from '../NowaGra.tsx'
import Statystyki from '../Statystyki.tsx'
import Ustawienia from '../Ustawienia.tsx'
import PasekPowrotu from '../wyglad/PasekPowrotu.tsx'
import { pobierzZArkusza } from '../sync/synchronizacja.ts'
import { ID_GRY_PARTYJKI, ID_GRY_W_TOKU, ID_GRY_ZAKONCZONEJ, zbudujDaneLab } from './daneLab.ts'
import { wykonajKroki } from './kroki.ts'
import { ustawStanSync, wpiszDane } from './przygotuj.ts'
import type { Scenariusz, Widok } from './scenariusze.ts'
import { czytajHash } from './urzadzenia.ts'

/**
 * Wcięcia stref bezpiecznych z adresu → zmienne CSS (przepisane w CSS przez wtyczkę laboratorium).
 * Bez parametru w adresie zmienna znika i obowiązuje prawdziwe `env(...)` – tak jest na iPhonie.
 */
function ustawWciecia() {
  const { parametry } = czytajHash()
  const css = document.documentElement.style
  for (const [nazwa, klucz] of [['top', 'gora'], ['bottom', 'dol'], ['left', 'lewo'], ['right', 'prawo']] as const) {
    const wartosc = parametry.get(klucz)
    if (wartosc === null) css.removeProperty(`--lab-safe-${nazwa}`)
    else css.setProperty(`--lab-safe-${nazwa}`, `${Number(wartosc)}px`)
  }
}

export default function RamkaEkranu({ scenariusz }: { scenariusz: Scenariusz }) {
  const [dane, setDane] = useState<DaneRemika | null>(null)
  const [gotowe, setGotowe] = useState(false)
  const [widok, setWidok] = useState<Widok>(scenariusz.widok)
  const [graId, setGraId] = useState<string | null>(
    scenariusz.gra === 'wToku'
      ? ID_GRY_W_TOKU
      : scenariusz.gra === 'zakonczona'
        ? ID_GRY_ZAKONCZONEJ
        : scenariusz.gra === 'partyjka'
          ? ID_GRY_PARTYJKI
          : null,
  )
  // Wypełnienie „Nowej gry” po KOLEJNEJ GRZE (jak w App.tsx)
  const [propozycja, setPropozycja] = useState<PropozycjaNowejGry | null>(null)
  const [powrot, setPowrot] = useState<Exclude<Widok, 'gra'>>('start')
  const [grupaId, setGrupaId] = useState<string | null>(null)
  const [blad, setBlad] = useState<string | null>(null)

  useEffect(() => {
    ustawWciecia()
    window.addEventListener('hashchange', ustawWciecia)
    return () => window.removeEventListener('hashchange', ustawWciecia)
  }, [])

  useEffect(() => {
    let anulowano = false
    const opcje = scenariusz.dane === 'brak' || !scenariusz.dane ? {} : scenariusz.dane
    const zrodlo = zbudujDaneLab(opcje)
    const odswiez = () => pobierzDane().then((d) => !anulowano && setDane(d))
    void (async () => {
      await wpiszDane(zrodlo)
      await ustawStanSync(scenariusz.sync ?? 'ok', zrodlo)
      await odswiez()
      if (anulowano) return
      setGotowe(true)
      if (scenariusz.kroki?.length) setBlad(await wykonajKroki(scenariusz.kroki))
      if (scenariusz.przewinNaDol) window.scrollTo(0, document.documentElement.scrollHeight)
    })()
    // Zapis w EkranGry / NowaGra trafia do bazy w pamięci; ekran odświeża się tak samo jak w App.tsx
    const wypisz = naZmianieDanych(() => void odswiez())
    return () => {
      anulowano = true
      wypisz()
    }
  }, [scenariusz])

  const naStart = () => setWidok('start')
  const otworzGre = (id: string, skad: Exclude<Widok, 'gra'>) => {
    setGraId(id)
    setPowrot(skad)
    setWidok('gra')
  }

  const kolejnaGra = (id: string) => {
    if (!dane) return
    setPropozycja(propozycjaZGry(dane, id))
    setWidok('nowaGra')
  }

  const zawartosc = () => {
    // 'brak' = ekran główny „przed wczytaniem bazy” (dane = null)
    const daneEkranu = scenariusz.dane === 'brak' ? null : dane
    if (!gotowe) return null
    if (widok === 'ustawienia') return <Ustawienia onWroc={naStart} />
    if (widok === 'statystyki' && daneEkranu) return <Statystyki dane={daneEkranu} onWroc={naStart} />
    if (widok === 'nowaGra' && daneEkranu) {
      return (
        <NowaGra
          dane={daneEkranu}
          propozycja={propozycja}
          onWroc={naStart}
          onUtworzono={(id) => {
            setPropozycja(null)
            otworzGre(id, 'start')
          }}
        />
      )
    }
    if (widok === 'gra' && daneEkranu && graId) {
      return <EkranGry dane={daneEkranu} graId={graId} onWroc={() => setWidok(powrot)} onKolejnaGra={kolejnaGra} />
    }
    if (widok === 'historia') {
      return (
        <Historia
          dane={daneEkranu}
          grupaId={grupaId}
          onGrupa={setGrupaId}
          komunikat={scenariusz.komunikat ?? null}
          trwaImport={false}
          onImport={() => {}}
          onAktualizuj={() => void pobierzZArkusza()}
          onOtworzGre={(id) => otworzGre(id, 'historia')}
          onWroc={naStart}
        />
      )
    }
    return (
      <EkranGlowny
        dane={daneEkranu}
        onNowaGra={() => {
          setPropozycja(null)
          setWidok('nowaGra')
        }}
        onWrocDoGry={(id) => otworzGre(id, 'start')}
        onWyniki={() => setWidok('statystyki')}
        onHistoria={() => setWidok('historia')}
        onUstawienia={() => setWidok('ustawienia')}
      />
    )
  }

  const graDlaPaskaId = gotowe && scenariusz.dane !== 'brak' ? graDlaPaska(dane, widok) : null

  return (
    <>
      {zawartosc()}
      {graDlaPaskaId && <PasekPowrotu onClick={() => otworzGre(graDlaPaskaId, widok as Exclude<Widok, 'gra'>)} />}
      {blad && <div className="lab-blad-kroku">Scenariusz: {blad}</div>}
    </>
  )
}
