import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { naZmianieDanych, pobierzDane, poprosOPamiecTrwala, wczytajImport } from './db/baza.ts'
import { listaGier } from './model/listaGier.ts'
import { sprawdzPlikImportu } from './model/scalanie.ts'
import type { DaneRemika } from './model/typy.ts'
import PasekStanu from './PasekStanu.tsx'
import EkranGry from './EkranGry.tsx'
import NowaGra from './NowaGra.tsx'
import Statystyki from './Statystyki.tsx'
import Ustawienia from './Ustawienia.tsx'
import Ekran from './wyglad/Ekran.tsx'

const dataBuilda = new Date(__BUILD_DATE__).toLocaleString('pl-PL', {
  dateStyle: 'short',
  timeStyle: 'short',
})

/** "2024-03-01" → "01.03.2024" */
const dataPL = (data: string) => data.split('-').reverse().join('.')

/** Znak minus zamiast łącznika – ładniej wygląda przy liczbach ujemnych */
const punkty = (n: number) => (n < 0 ? `−${-n}` : String(n))

function App() {
  const [dane, setDane] = useState<DaneRemika | null>(null)
  const [grupaId, setGrupaId] = useState<string | null>(null)
  const [komunikat, setKomunikat] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [widok, setWidok] = useState<'gry' | 'ustawienia' | 'nowaGra' | 'gra' | 'statystyki'>('gry')
  const [otwartaGra, setOtwartaGra] = useState<string | null>(null)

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

  const gry = useMemo(() => (dane ? listaGier(dane, grupaId) : []), [dane, grupaId])
  const grupy = dane ? [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')) : []

  if (widok === 'ustawienia') return <Ustawienia onWroc={() => setWidok('gry')} />
  if (widok === 'statystyki' && dane) return <Statystyki dane={dane} onWroc={() => setWidok('gry')} />
  if (widok === 'nowaGra' && dane) {
    // po założeniu gry od razu otwieramy jej ekran – można wpisywać pierwszą rundę
    return (
      <NowaGra
        dane={dane}
        onWroc={() => setWidok('gry')}
        onUtworzono={(graId) => {
          setOtwartaGra(graId)
          setWidok('gra')
        }}
      />
    )
  }
  if (widok === 'gra' && dane && otwartaGra) {
    return <EkranGry dane={dane} graId={otwartaGra} onWroc={() => setWidok('gry')} />
  }

  return (
    <Ekran>
      <header className="naglowek">
        <h1>Remik</h1>
        <div className="przyciski">
          <button type="button" className="przycisk" onClick={() => setWidok('nowaGra')} disabled={!dane}>
            Nowa gra
          </button>
          <button type="button" className="przycisk drugi" onClick={() => setWidok('statystyki')} disabled={!dane}>
            Statystyki
          </button>
          <label className={`przycisk${trwa ? ' wylaczony' : ''}`}>
            {trwa ? 'Wczytuję…' : 'Importuj'}
            <input type="file" accept=".json,application/json" onChange={importuj} disabled={trwa} hidden />
          </label>
          <button
            type="button"
            className="przycisk ikona"
            onClick={() => setWidok('ustawienia')}
            aria-label="Ustawienia"
            title="Ustawienia"
          >
            ⚙
          </button>
        </div>
      </header>

      <PasekStanu onUstawienia={() => setWidok('ustawienia')} />

      {komunikat && <p className="komunikat">{komunikat}</p>}

      {grupy.length > 0 && (
        <label className="filtr">
          Grupa:{' '}
          <select value={grupaId ?? ''} onChange={(e) => setGrupaId(e.target.value || null)}>
            <option value="">wszystkie</option>
            {grupy.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nazwa}
              </option>
            ))}
          </select>
          <span className="licznik">gier: {gry.length}</span>
        </label>
      )}

      {dane && gry.length === 0 && (
        <p className="pusto">Brak gier. Wczytaj historię przyciskiem „Importuj”.</p>
      )}

      <ul className="gry">
        {gry.map((g) => (
          <li key={g.graId} className="gra">
            <div className="gra-opis">
              <strong>{dataPL(g.data)}</strong>
              {g.lokalizacja && <span>{g.lokalizacja}</span>}
              {grupaId === null && <span>{g.grupa}</span>}
              <span>rund: {g.rund}</span>
              {g.status === 'w_toku' && <span className="znaczek-w-toku">w toku</span>}
            </div>
            {g.status === 'w_toku' && g.rund === 0 && g.przyStole.length > 0 ? (
              // Gra bez rund: nie ma jeszcze miejsc (same zera), więc pokazujemy kolejność przy stole
              <ol className="stol" aria-label="Kolejność przy stole">
                {g.przyStole.map((imie, i) => (
                  <li key={imie}>
                    {i + 1}. {imie}
                    {i === 0 && <span className="rozdajacy">R</span>}
                  </li>
                ))}
              </ol>
            ) : (
              <ol className="wyniki">
                {g.wyniki.map((w) => (
                  <li key={w.graczId} className={w.miejsce === 1 ? 'zwyciezca' : undefined}>
                    <span className="miejsce">{w.miejsce}.</span>
                    <span className="imie">{w.imie}</span>
                    <span className="suma">{punkty(w.suma)}</span>
                  </li>
                ))}
              </ol>
            )}
            {/* Ekran gry mają tylko gry z aplikacji (znana kolejność przy stole); zakończona – do podglądu,
                wznowienia (do 24 h od założenia) i usunięcia */}
            {g.przyStole.length > 0 && (
              <button
                type="button"
                className={`przycisk maly przycisk-gry${g.status === 'w_toku' ? '' : ' drugi'}`}
                onClick={() => {
                  setOtwartaGra(g.graId)
                  setWidok('gra')
                }}
              >
                {g.status === 'w_toku' ? 'Otwórz grę' : 'Pokaż grę'}
              </button>
            )}
          </li>
        ))}
      </ul>

      <footer className="wersja">
        wersja {__APP_VERSION__} · {__APP_COMMIT__} · {dataBuilda}
      </footer>
    </Ekran>
  )
}

export default App
