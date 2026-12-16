// Przełącznik widoków i dane wspólne dla ekranów.
import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { naZmianieDanych, pobierzDane, poprosOPamiecTrwala, wczytajImport } from './db/baza.ts'
import { graDlaPaska } from './model/graDoPowrotu.ts'
import { propozycjaZGry } from './model/partyjka.ts'
import type { PropozycjaNowejGry } from './model/partyjka.ts'
import { sprawdzPlikImportu } from './model/scalanie.ts'
import type { DaneRemika } from './model/typy.ts'
import { opisAktualizacji } from './sync/pobieranie.ts'
import { pobierzStan, pobierzZArkusza } from './sync/synchronizacja.ts'
import EkranGlowny from './EkranGlowny.tsx'
import EkranGry from './EkranGry.tsx'
import Historia from './Historia.tsx'
import NowaGra from './NowaGra.tsx'
import { nowyStanWynikow } from './model/statystyki/zakres.ts'
import type { StanWynikow } from './model/statystyki/zakres.ts'
import Statystyki from './Statystyki.tsx'
import Ustawienia from './Ustawienia.tsx'
import PasekPowrotu from './wyglad/PasekPowrotu.tsx'

type Widok = 'start' | 'historia' | 'ustawienia' | 'nowaGra' | 'gra' | 'statystyki'

function App() {
  const [dane, setDane] = useState<DaneRemika | null>(null)
  const [grupaId, setGrupaId] = useState<string | null>(null)
  const [komunikat, setKomunikat] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [widok, setWidok] = useState<Widok>('start')
  // Wypełnienie „Nowej gry” po KOLEJNEJ GRZE (etap 5); null = zwykłe otwarcie formularza
  const [propozycja, setPropozycja] = useState<PropozycjaNowejGry | null>(null)
  const [otwartaGra, setOtwartaGra] = useState<string | null>(null)
  // Skąd otwarto grę – tam wraca przycisk wstecz (także po usunięciu gry)
  const [powrotZGry, setPowrotZGry] = useState<Exclude<Widok, 'gra'>>('start')
  // Stan ekranu Wyniki pamiętany poza nim – po powrocie z gry (pasek WRÓĆ DO GRY) ten sam podekran i filtry
  const [stanWynikow, setStanWynikow] = useState<StanWynikow>(nowyStanWynikow)

  useEffect(() => {
    // Lista gier odświeża się po każdej zmianie danych: zapis, import, pobranie z arkusza, czyszczenie
    const odswiez = () =>
      pobierzDane()
        .then((d) => {
          setDane(d)
          setGrupaId((aktualna) => (aktualna && d.grupy.some((g) => g.id === aktualna) ? aktualna : null))
        })
        .catch((e: unknown) => setKomunikat(`Nie udało się otworzyć bazy: ${String(e)}`))
    void odswiez()
    const wypisz = naZmianieDanych(() => void odswiez())
    // Prośba o pamięć trwałą – żeby iOS nie usunął danych przy braku miejsca (wynik w Ustawieniach)
    void poprosOPamiecTrwala()
    return wypisz
  }, [])

  async function importuj(e: ChangeEvent<HTMLInputElement>) {
    const plik = e.target.files?.[0]
    e.target.value = '' // pozwala wybrać ten sam plik jeszcze raz
    if (!plik) return
    setTrwa(true)
    setKomunikat(null)
    try {
      const zawartosc = sprawdzPlikImportu(JSON.parse(await plik.text()))
      const w = await wczytajImport(zawartosc)
      setDane(await pobierzDane())
      setKomunikat(
        `Wczytano. Nowe: ${w.dodane}, nadpisane: ${w.nadpisane}` +
          (w.pominiete ? `, pominięte (w telefonie są nowsze): ${w.pominiete}` : '') +
          '. Zmiany idą do kolejki i zostaną wysłane do arkusza.',
      )
    } catch (blad) {
      setKomunikat(`Błąd importu: ${blad instanceof Error ? blad.message : String(blad)}`)
    } finally {
      setTrwa(false)
    }
  }

  /** „Aktualizuj” w HISTORII = to samo pobranie co „Pobierz z arkusza” w Ustawieniach */
  async function aktualizuj() {
    setKomunikat(null)
    await pobierzZArkusza() // błędy trafiają do stanu synchronizacji, funkcja ich nie rzuca
    const { bladPobierania, ostatniePobranie } = pobierzStan()
    setKomunikat(opisAktualizacji(bladPobierania, ostatniePobranie))
  }

  function otworzGre(graId: string, skad: Exclude<Widok, 'gra'>) {
    setOtwartaGra(graId)
    setPowrotZGry(skad)
    setWidok('gra')
  }

  const naStart = () => {
    setPropozycja(null)
    setWidok('start')
  }

  /** KOLEJNA GRA: ten sam skład i miejsce, ale formularz „Nowej gry” – kolejność przy stole można jeszcze zmienić */
  function kolejnaGra(graId: string) {
    if (!dane) return
    setPropozycja(propozycjaZGry(dane, graId))
    setWidok('nowaGra')
  }

  function widokEkranu() {
    if (widok === 'ustawienia') return <Ustawienia onWroc={naStart} />
    if (widok === 'statystyki' && dane) {
      return <Statystyki dane={dane} onWroc={naStart} stanPoczatkowy={stanWynikow} onStan={setStanWynikow} />
    }
    if (widok === 'nowaGra' && dane) {
      // po założeniu gry od razu otwieramy jej ekran – można wpisywać pierwszą rundę
      return (
        <NowaGra
          dane={dane}
          propozycja={propozycja}
          onWroc={naStart}
          onUtworzono={(graId) => {
            setPropozycja(null)
            otworzGre(graId, 'start')
          }}
        />
      )
    }
    if (widok === 'gra' && dane && otwartaGra) {
      return <EkranGry dane={dane} graId={otwartaGra} onWroc={() => setWidok(powrotZGry)} onKolejnaGra={kolejnaGra} />
    }
    if (widok === 'historia') {
      return (
        <Historia
          dane={dane}
          grupaId={grupaId}
          onGrupa={setGrupaId}
          komunikat={komunikat}
          trwaImport={trwa}
          onImport={importuj}
          onAktualizuj={() => void aktualizuj()}
          onOtworzGre={(graId) => otworzGre(graId, 'historia')}
          onWroc={naStart}
        />
      )
    }

    return (
      <EkranGlowny
        dane={dane}
        onNowaGra={() => {
          setPropozycja(null)
          setWidok('nowaGra')
        }}
        onWrocDoGry={(graId) => otworzGre(graId, 'start')}
        onWyniki={() => {
          setStanWynikow(nowyStanWynikow()) // z ekranu głównego Wyniki zawsze startują od pulpitu
          setWidok('statystyki')
        }}
        onHistoria={() => setWidok('historia')}
        onUstawienia={() => setWidok('ustawienia')}
      />
    )
  }

  const ekran = widokEkranu()
  const graDlaPaskaId = graDlaPaska(dane, widok)

  return (
    <>
      {ekran}
      {graDlaPaskaId && <PasekPowrotu onClick={() => otworzGre(graDlaPaskaId, widok as Exclude<Widok, 'gra'>)} />}
    </>
  )
}

export default App
