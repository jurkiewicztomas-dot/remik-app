// Ekran ustawień: adres API, klucz, „Sprawdź połączenie” (docs/synchronizacja.md, krok 3.1).
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  idUrzadzenia,
  pobierzOstatniPing,
  pobierzUstawienia,
  poprosOPamiecTrwala,
  zapiszOstatniPing,
  zapiszUstawienia,
} from './db/baza.ts'
import type { OstatniPing } from './db/baza.ts'
import PasekStanu from './PasekStanu.tsx'
import StrefaRyzyka from './StrefaRyzyka.tsx'
import { czyOstrzecOZegarze, oczyscKlucz, ping, uwagaDoAdresu } from './sync/api.ts'
import {
  odswiezStan,
  pobierzJesliPusty,
  pobierzZArkusza,
  ponowBledne,
  wyslijTeraz,
  zaplanujWysylke,
} from './sync/synchronizacja.ts'
import { useStanSynchronizacji } from './sync/useStanSynchronizacji.ts'
import type { Ustawienia as UstawieniaApi, WynikPing } from './sync/api.ts'
import Ekran from './wyglad/Ekran.tsx'

type StanPolaczenia =
  | { rodzaj: 'brak' }
  | { rodzaj: 'trwa' }
  | { rodzaj: 'ok'; wynik: WynikPing }
  | { rodzaj: 'blad'; komunikat: string }

const opisBledu = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** 4200 → "4 s", 185000 → "3,1 min" */
function czasTrwania(ms: number): string {
  const s = Math.abs(ms) / 1000
  return s < 60 ? `${Math.round(s)} s` : `${(s / 60).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} min`
}

/** Różnica dodatnia = zegar serwera jest „dalej”, czyli telefon się spóźnia */
const kierunek = (ms: number) => (ms >= 0 ? 'spóźnia się' : 'spieszy się')

const dataICzas = (iso: string) =>
  new Date(iso).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })

interface Props {
  onWroc: () => void
}

export default function Ustawienia({ onWroc }: Props) {
  const [adres, setAdres] = useState('')
  const [klucz, setKlucz] = useState('')
  const [pokazKlucz, setPokazKlucz] = useState(false)
  const [wczytano, setWczytano] = useState(false)
  const [komunikat, setKomunikat] = useState<string | null>(null)
  const [polaczenie, setPolaczenie] = useState<StanPolaczenia>({ rodzaj: 'brak' })
  const [urzadzenie, setUrzadzenie] = useState<string | null>(null)
  const [ostatni, setOstatni] = useState<OstatniPing | null>(null)
  const [pamiec, setPamiec] = useState<boolean | null | undefined>(undefined)
  const sync = useStanSynchronizacji()

  useEffect(() => {
    Promise.all([pobierzUstawienia(), idUrzadzenia(), pobierzOstatniPing(), poprosOPamiecTrwala()])
      .then(([u, id, op, p]) => {
        setAdres(u.adresApi)
        setKlucz(u.klucz)
        setUrzadzenie(id)
        setOstatni(op)
        setPamiec(p)
        setWczytano(true)
      })
      .catch((e: unknown) => setKomunikat(`Nie udało się wczytać ustawień: ${opisBledu(e)}`))
  }, [])

  /** Zapisuje pola (po oczyszczeniu) i pokazuje oczyszczone wartości */
  async function zapisz(): Promise<UstawieniaApi> {
    const u = { adresApi: adres.trim(), klucz: oczyscKlucz(klucz) }
    await zapiszUstawienia(u)
    setAdres(u.adresApi)
    setKlucz(u.klucz)
    return u
  }

  async function onZapisz(e: FormEvent) {
    e.preventDefault()
    try {
      await zapisz()
      await odswiezStan()
      zaplanujWysylke() // po wpisaniu ustawień kolejka może ruszyć
      void pobierzJesliPusty() // nowy telefon: pobierz dane z arkusza
      setKomunikat('Zapisano.')
    } catch (blad) {
      setKomunikat(`Nie udało się zapisać: ${opisBledu(blad)}`)
    }
  }

  async function sprawdz() {
    if (!urzadzenie) return
    setKomunikat(null)
    setPolaczenie({ rodzaj: 'trwa' })
    try {
      const u = await zapisz()
      const wynik = await ping(u, urzadzenie)
      const op = { arkusz: wynik.arkusz, czas: new Date().toISOString() }
      await zapiszOstatniPing(op)
      setOstatni(op)
      setPolaczenie({ rodzaj: 'ok', wynik })
      await odswiezStan()
      zaplanujWysylke()
      void pobierzJesliPusty() // nowy telefon: pobierz dane z arkusza
    } catch (blad) {
      setPolaczenie({ rodzaj: 'blad', komunikat: opisBledu(blad) })
    }
  }

  const uwaga = uwagaDoAdresu(adres.trim())
  const trwa = polaczenie.rodzaj === 'trwa'

  return (
    <Ekran klasa="w-ekran-ustawienia">
      <header className="w-us-naglowek">
        <h1>Ustawienia</h1>
        <button type="button" className="w-us-przycisk" onClick={onWroc}>
          Wróć
        </button>
      </header>

      <form className="w-us-formularz" onSubmit={onZapisz}>
        <h2>Połączenie z arkuszem</h2>

        <label className="w-us-pole" htmlFor="adres-api">
          Adres API
        </label>
        <input
          id="adres-api"
          type="url"
          inputMode="url"
          placeholder="https://script.google.com/macros/s/…/exec"
          value={adres}
          onChange={(e) => setAdres(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={!wczytano}
        />
        {uwaga && <p className="w-us-wynik w-us-wynik--uwaga">⚠️ {uwaga}</p>}

        <label className="w-us-pole" htmlFor="klucz-api">
          Klucz
        </label>
        <div className="w-us-pole-z-przyciskiem">
          {/* type="text" + maskowanie w CSS: iPhone nie proponuje zapisania „hasła” w pęku kluczy */}
          <input
            id="klucz-api"
            type="text"
            className={pokazKlucz ? undefined : 'w-us-zamaskowane'}
            value={klucz}
            onChange={(e) => setKlucz(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={!wczytano}
          />
          <button type="button" className="w-us-przycisk w-us-przycisk--drugi" onClick={() => setPokazKlucz((p) => !p)}>
            {pokazKlucz ? 'Ukryj' : 'Pokaż'}
          </button>
        </div>

        <div className="w-us-przyciski">
          <button type="submit" className="w-us-przycisk" disabled={!wczytano || trwa}>
            Zapisz
          </button>
          <button
            type="button"
            className="w-us-przycisk w-us-przycisk--drugi"
            onClick={sprawdz}
            disabled={!wczytano || trwa || !adres.trim() || !klucz.trim()}
          >
            {trwa ? 'Łączę…' : 'Sprawdź połączenie'}
          </button>
        </div>
        <p className="w-us-podpowiedz">„Sprawdź połączenie” najpierw zapisuje wpisane dane.</p>

        {komunikat && <p className="w-us-komunikat">{komunikat}</p>}

        {polaczenie.rodzaj === 'ok' && (
          <>
            <p className="w-us-wynik w-us-wynik--ok">
              ✅ Połączono z arkuszem „{polaczenie.wynik.arkusz}”.
              <br />
              Różnica zegarów: {czasTrwania(polaczenie.wynik.roznicaZegarowMs)}.
            </p>
            {czyOstrzecOZegarze(polaczenie.wynik.roznicaZegarowMs) && (
              <p className="w-us-wynik w-us-wynik--uwaga">
                ⚠️ Zegar telefonu {kierunek(polaczenie.wynik.roznicaZegarowMs)} o{' '}
                {czasTrwania(polaczenie.wynik.roznicaZegarowMs)} względem serwera. Włącz w telefonie
                Ustawienia → Ogólne → Data i czas → Ustaw automatycznie.
              </p>
            )}
          </>
        )}
        {polaczenie.rodzaj === 'blad' && <p className="w-us-wynik w-us-wynik--blad">❌ {polaczenie.komunikat}</p>}
      </form>

      <section className="w-us-formularz">
        <h2>Synchronizacja</h2>
        <PasekStanu />
        <div className="w-us-przyciski">
          <button type="button" className="w-us-przycisk w-us-przycisk--drugi" onClick={() => void wyslijTeraz()} disabled={sync.wysylanie}>
            {sync.wysylanie ? 'Wysyłam…' : 'Wyślij teraz'}
          </button>
          <button
            type="button"
            className="w-us-przycisk w-us-przycisk--drugi"
            onClick={() => void pobierzZArkusza()}
            disabled={sync.pobieranie || !sync.skonfigurowano}
          >
            {sync.pobieranie ? 'Pobieram…' : 'Pobierz z arkusza'}
          </button>
          {sync.bledow > 0 && (
            <button type="button" className="w-us-przycisk w-us-przycisk--drugi" onClick={() => void ponowBledne()}>
              Ponów błędne ({sync.bledow})
            </button>
          )}
        </div>
        {sync.bledne.length > 0 && (
          <ul className="w-us-bledy-kolejki">
            {sync.bledne.map((w) => (
              <li key={w.seq}>
                <span className="w-us-kod">
                  {w.tabela} · {w.rekordId}
                </span>
                <br />
                {w.blad}
              </li>
            ))}
            {sync.bledow > sync.bledne.length && <li>…i {sync.bledow - sync.bledne.length} więcej.</li>}
          </ul>
        )}
        {sync.ostatniePobranie && (
          <p className="w-us-podpowiedz">
            Ostatnie pobranie ({dataICzas(sync.ostatniePobranie.czas)}): nowe {sync.ostatniePobranie.nowe},
            zaktualizowane {sync.ostatniePobranie.zaktualizowane}, bez zmian {sync.ostatniePobranie.bezZmian}.
          </p>
        )}
        {sync.ostatniePobranie && sync.ostatniePobranie.pominiete.length > 0 && (
          <ul className="w-us-bledy-kolejki">
            <li>
              Pominięto {sync.ostatniePobranie.pominiete.length} wierszy z arkusza, których nie da się bezpiecznie
              odczytać:
            </li>
            {sync.ostatniePobranie.pominiete.slice(0, 5).map((w, i) => (
              <li key={i}>
                <span className="w-us-kod">
                  {w.tabela} · {w.id}
                </span>
                <br />
                {w.powod}
              </li>
            ))}
          </ul>
        )}
        <p className="w-us-podpowiedz">
          Zmiany wysyłają się same: po zapisie, po powrocie internetu i po powrocie do aplikacji. Nowy, pusty
          telefon pobiera dane z arkusza sam, po wpisaniu adresu i klucza.
        </p>
      </section>

      <section className="w-us-formularz">
        <h2>To urządzenie</h2>
        <dl className="w-us-informacje">
          <dt>Ostatnie połączenie</dt>
          <dd>{ostatni ? `„${ostatni.arkusz}”, ${dataICzas(ostatni.czas)}` : 'jeszcze nie było'}</dd>
          <dt>Pamięć trwała</dt>
          <dd>
            {pamiec === undefined
              ? '…'
              : pamiec === true
                ? 'tak'
                : pamiec === false
                  ? 'nie – system może usunąć dane przy braku miejsca'
                  : 'nieobsługiwana przez przeglądarkę'}
          </dd>
          <dt>ID urządzenia</dt>
          <dd className="w-us-kod">{urzadzenie ?? '…'}</dd>
        </dl>
      </section>

      <StrefaRyzyka
        onWyczyszczono={() => {
          setAdres('')
          setKlucz('')
          setOstatni(null)
          setPolaczenie({ rodzaj: 'brak' })
          setKomunikat(null)
        }}
      />

      <footer className="w-us-wersja">
        wersja {__APP_VERSION__} · {__APP_COMMIT__}
      </footer>
    </Ekran>
  )
}
