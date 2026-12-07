// Ekran gry (docs/synchronizacja.md, kroki 3.5–3.6): wpis kolejnej rundy, poprawka rundy, cofnięcie
// ostatniej rundy, koniec / wznowienie gry i usunięcie gry. Cała logika (sprawdzenie rundy, rekordy)
// jest w src/model/wpisRundy.ts i src/model/zmianyGry.ts i ma testy.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { zapiszRekordy } from './db/baza.ts'
import type { Zmiana } from './db/baza.ts'
import { SPOSOBY_ZAKONCZENIA, ocenRunde, widokGry, zbudujRunde } from './model/wpisRundy.ts'
import type { RundaWidok } from './model/wpisRundy.ts'
import {
  cofnijOstatniaRunde,
  czyMoznaWznowic,
  czyRundaZmieniona,
  jokerRundy,
  tekstyRundy,
  usunGre,
  wznowGre,
  wznowienieDo,
  zakonczGre,
  zbudujPoprawkeRundy,
} from './model/zmianyGry.ts'
import type { DaneRemika } from './model/typy.ts'
import Ekran from './wyglad/Ekran.tsx'

/** "2024-03-01" → "01.03.2024" */
const dataPL = (data: string) => data.split('-').reverse().join('.')

/** Data i godzina wg zegara telefonu, np. "02.05.2024, 20:15" */
const dataGodzinaPL = (d: Date) =>
  d.toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Znak minus zamiast łącznika – ładniej wygląda przy liczbach ujemnych */
const punkty = (n: number) => (n < 0 ? `−${-n}` : String(n))

const opisBledu = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** Która operacja czeka na potwierdzenie (potwierdzenia na ekranie, jak w „Strefie ryzyka”) */
type Potwierdzenie = 'cofnij' | 'zakoncz' | 'usun' | null

interface Props {
  dane: DaneRemika
  graId: string
  onWroc: () => void
}

export default function EkranGry({ dane, graId, onWroc }: Props) {
  const widok = useMemo(() => widokGry(dane, graId), [dane, graId])
  // Dwa osobne formularze: wpisane punkty nowej rundy nie przepadają, gdy poprawiamy starszą rundę
  const [tekstyNowej, setTekstyNowej] = useState<Record<string, string>>({})
  const [tekstyPoprawki, setTekstyPoprawki] = useState<Record<string, string>>({})
  // Czy gracz siedzący przed rozdającym wylosował Jokera (osobno dla nowej rundy i poprawki)
  const [jokerNowej, setJokerNowej] = useState(false)
  const [jokerPoprawki, setJokerPoprawki] = useState(false)
  const [edytowana, setEdytowana] = useState<number | null>(null) // numer poprawianej rundy
  const [potwierdz, setPotwierdz] = useState<Potwierdzenie>(null)
  const [zapisuje, setZapisuje] = useState(false)
  const [blad, setBlad] = useState<{ gdzie: 'formularz' | 'akcje'; tekst: string } | null>(null)
  const wToku = useRef(false) // zabezpieczenie przed podwójnym dotknięciem
  const formularz = useRef<HTMLFormElement>(null)
  // Czas otwarcia ekranu – tylko do pokazania „Wznów grę”; wznowGre sprawdza okno 24 h z aktualnym czasem
  const [otwarto] = useState(() => new Date())

  // Po dotknięciu ✎ (tabela jest niżej) przewijamy do formularza poprawki
  useEffect(() => {
    if (edytowana !== null) formularz.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [edytowana])

  const naglowek = (
    <header className="naglowek">
      <h1>Gra</h1>
      <button type="button" className="przycisk" onClick={onWroc}>
        Wróć
      </button>
    </header>
  )

  if ('blad' in widok) {
    return (
      <Ekran>
        {naglowek}
        <p className="pusto">{widok.blad}</p>
      </Ekran>
    )
  }

  const wTrakcie = widok.gra.status === 'w_toku'
  const ostatnia = widok.rundy.at(-1)
  // Poprawiana runda (gdyby zniknęła, np. po cofnięciu, formularz wraca do nowej rundy)
  const runda = edytowana === null ? undefined : widok.rundy.find((r) => r.nr === edytowana)
  const teksty = runda ? tekstyPoprawki : tekstyNowej
  const setTeksty = runda ? setTekstyPoprawki : setTekstyNowej
  const ocena = ocenRunde(widok, teksty)
  const rozdajacyFormularza = runda ? runda.rozdajacyId : widok.rozdajacyId
  const losujacyFormularza = runda ? runda.losujacyId : widok.losujacyId
  const imieLosujacego = widok.gracze.find((g) => g.graczId === losujacyFormularza)?.imie ?? '?'
  const joker = runda ? jokerPoprawki : jokerNowej
  const setJoker = runda ? setJokerPoprawki : setJokerNowej
  const zmieniona = runda ? czyRundaZmieniona(widok, runda, tekstyPoprawki, jokerPoprawki) : true
  const niezapisane = jokerNowej || Object.values(tekstyNowej).some((t) => t.trim() !== '')
  const moznaWznowic = czyMoznaWznowic(widok.gra, otwarto)

  /** Wspólny zapis wszystkich zmian: rekordy + kolejka w jednej transakcji (zapiszRekordy) */
  async function wykonaj(gdzie: 'formularz' | 'akcje', opis: string, zbuduj: () => Zmiana[], poSukcesie: () => void) {
    if (wToku.current) return
    wToku.current = true
    setZapisuje(true)
    setBlad(null)
    try {
      await zapiszRekordy(zbuduj())
      poSukcesie()
    } catch (e) {
      setBlad({ gdzie, tekst: `${opis}: ${opisBledu(e)}` })
    } finally {
      wToku.current = false
      setZapisuje(false)
    }
  }

  /** Przycisk SUPER WIN / WIN: wpisuje próg; dotknięty ponownie – czyści pole */
  function ustawWygrana(graczId: string, wartosc: number) {
    setTeksty((t) => ({ ...t, [graczId]: t[graczId]?.trim() === String(wartosc) ? '' : String(wartosc) }))
  }

  function zacznijPoprawke(r: RundaWidok) {
    if (zapisuje) return
    setTekstyPoprawki(tekstyRundy(r))
    setJokerPoprawki(jokerRundy(r))
    setEdytowana(r.nr)
    setPotwierdz(null)
    setBlad(null)
  }

  function anulujPoprawke() {
    setEdytowana(null)
    setTekstyPoprawki({})
    setJokerPoprawki(false)
    setBlad(null)
  }

  function zapisz(e: FormEvent) {
    e.preventDefault()
    if (!ocena.poprawna || !zmieniona) return
    if (runda) {
      void wykonaj(
        'formularz',
        'Nie udało się zapisać poprawki',
        () => zbudujPoprawkeRundy(dane, graId, runda.nr, tekstyPoprawki, jokerPoprawki),
        anulujPoprawke,
      )
    } else {
      void wykonaj(
        'formularz',
        'Nie udało się zapisać rundy',
        () => zbudujRunde(dane, graId, tekstyNowej, jokerNowej).zmiany,
        () => {
          setTekstyNowej({})
          setJokerNowej(false)
        },
      )
    }
  }

  const cofnij = () =>
    void wykonaj('akcje', 'Nie udało się cofnąć rundy', () => cofnijOstatniaRunde(dane, graId).zmiany, () => setPotwierdz(null))
  const zakoncz = () =>
    void wykonaj('akcje', 'Nie udało się zakończyć gry', () => zakonczGre(dane, graId), () => setPotwierdz(null))
  const wznow = () => void wykonaj('akcje', 'Nie udało się wznowić gry', () => wznowGre(dane, graId), () => {})
  const usun = () => void wykonaj('akcje', 'Nie udało się usunąć gry', () => usunGre(dane, graId), onWroc)

  const anulujPotwierdzenie = () => {
    setPotwierdz(null)
    setBlad(null)
  }

  return (
    <Ekran>
      {naglowek}

      <div className="gra-opis">
        <strong>{dataPL(widok.gra.data)}</strong>
        {widok.lokalizacja && <span>{widok.lokalizacja}</span>}
        <span>{widok.grupa}</span>
        {wTrakcie ? <span className="znaczek-w-toku">w toku</span> : <span>zakończona</span>}
      </div>

      {wTrakcie && (
        <form ref={formularz} className={`formularz${runda ? ' poprawka' : ''}`} onSubmit={zapisz}>
          <h2>{runda ? `Poprawka rundy ${runda.nr}` : `Runda ${widok.nastepnaRunda}`}</h2>
          <ul className="wpis-rundy">
            {widok.gracze.map((g) => {
              const status = ocena.statusy[g.graczId]
              const zwyciezca = status === 'win' || status === 'super_win'
              return (
                <li key={g.graczId} className={zwyciezca ? 'zwyciezca-rundy' : undefined}>
                  <div className="wpis-gracz">
                    <span className="imie">{g.imie}</span>
                    {g.graczId === rozdajacyFormularza && (
                      <span className="rozdajacy" title={runda ? 'Rozdawał w tej rundzie' : 'Rozdaje w tej rundzie'}>
                        R
                      </span>
                    )}
                    {g.graczId === losujacyFormularza && (
                      <span className={`joker-znak${joker ? ' wylosowany' : ''}`} title="Losuje kartę przed rozdaniem">
                        J
                      </span>
                    )}
                    <span className="suma-gracza">
                      {punkty(g.suma)} · {g.miejsce}.
                    </span>
                  </div>
                  <div className="wpis-pola">
                    <button
                      type="button"
                      className={`przycisk maly${teksty[g.graczId]?.trim() === String(widok.progi.superWin) ? '' : ' drugi'}`}
                      onClick={() => ustawWygrana(g.graczId, widok.progi.superWin)}
                    >
                      SUPER WIN
                    </button>
                    <button
                      type="button"
                      className={`przycisk maly${teksty[g.graczId]?.trim() === String(widok.progi.win) ? '' : ' drugi'}`}
                      onClick={() => ustawWygrana(g.graczId, widok.progi.win)}
                    >
                      WIN
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="-?[0-9]*"
                      placeholder="punkty"
                      aria-label={`Punkty: ${g.imie}`}
                      value={teksty[g.graczId] ?? ''}
                      onChange={(e) => setTeksty((t) => ({ ...t, [g.graczId]: e.target.value }))}
                      autoComplete="off"
                    />
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Przed rozdaniem gracz siedzący przed rozdającym losuje jedną kartę – Joker zostaje u niego */}
          <label className="joker-wybor">
            <input type="checkbox" checked={joker} onChange={(e) => setJoker(e.target.checked)} />
            <span>
              Joker wylosowany <span className="podpowiedz">(losuje: {imieLosujacego})</span>
            </span>
          </label>

          {ocena.bledy.length > 0 && Object.keys(teksty).length > 0 && (
            <ul className="podpowiedz bledy-formularza">
              {ocena.bledy.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {blad?.gdzie === 'formularz' && <p className="wynik blad">{blad.tekst}</p>}

          <div className="przyciski">
            <button type="submit" className="przycisk" disabled={!ocena.poprawna || !zmieniona || zapisuje}>
              {zapisuje ? 'Zapisuję…' : runda ? 'Zapisz poprawkę' : 'Zapisz rundę'}
            </button>
            {runda && (
              <button type="button" className="przycisk drugi" onClick={anulujPoprawke} disabled={zapisuje}>
                Anuluj
              </button>
            )}
          </div>
        </form>
      )}

      <h2 className="podtytul">Podsumowanie</h2>
      <div className="tabela-rund podsumowanie">
        <table>
          <thead>
            <tr>
              <th aria-label="Wiersz" />
              {widok.gracze.map((g) => (
                <th key={g.graczId}>{g.imie}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Miejsce</th>
              {widok.gracze.map((g) => (
                <td key={g.graczId} className={g.miejsce === 1 ? 'wygrana' : undefined}>
                  {g.miejsce}.
                </td>
              ))}
            </tr>
            <tr>
              <th>Suma</th>
              {widok.gracze.map((g) => (
                <td key={g.graczId} className={g.miejsce === 1 ? 'wygrana' : undefined}>
                  <strong>{punkty(g.suma)}</strong>
                </td>
              ))}
            </tr>
            {SPOSOBY_ZAKONCZENIA.map(({ status, opis }) => (
              <tr key={status}>
                <th>{opis}</th>
                {widok.gracze.map((g) => (
                  <td key={g.graczId} className={g.zakonczenia[status] === 0 ? 'zero' : undefined}>
                    {g.zakonczenia[status]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="podtytul">Przebieg gry</h2>
      {widok.rundy.length === 0 ? (
        <p className="pusto">Nie ma jeszcze żadnej rundy.</p>
      ) : (
        <div className="tabela-rund">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {widok.gracze.map((g) => (
                  <th key={g.graczId}>{g.imie}</th>
                ))}
                {wTrakcie && <th aria-label="Poprawka" />}
              </tr>
            </thead>
            <tbody>
              {widok.rundy.map((r) => (
                <tr key={r.nr} className={r.nr === runda?.nr ? 'edytowana' : undefined}>
                  <th>{r.nr}</th>
                  {widok.gracze.map((g) => (
                    <td key={g.graczId} className={r.statusy[g.graczId]?.endsWith('win') ? 'wygrana' : undefined}>
                      {r.punkty[g.graczId] === undefined ? '–' : punkty(r.punkty[g.graczId])}
                      {r.rozdajacyId === g.graczId && <span className="rozdajacy mini">R</span>}
                      {r.joker === true && r.losujacyId === g.graczId && (
                        <span className="joker-znak wylosowany mini" title="Wylosował(a) Jokera">
                          J
                        </span>
                      )}
                    </td>
                  ))}
                  {wTrakcie && (
                    <td className="komorka-poprawki">
                      <button
                        type="button"
                        className="przycisk maly drugi"
                        onClick={() => zacznijPoprawke(r)}
                        disabled={zapisuje}
                        aria-label={`Popraw rundę ${r.nr}`}
                        title={`Popraw rundę ${r.nr}`}
                      >
                        ✎
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Akcje gry – ukryte w trakcie poprawki rundy, żeby nie mieszać dwóch rzeczy naraz */}
      {!runda && (
        <>
          <section className="akcje-gry">
            {blad?.gdzie === 'akcje' && <p className="wynik blad">{blad.tekst}</p>}

            {wTrakcie && potwierdz === 'cofnij' && ostatnia && (
              <>
                <p className="komunikat">
                  Cofnąć rundę {ostatnia.nr}? Jej wyniki zostaną usunięte, a rundę {ostatnia.nr} wpiszesz od nowa.
                </p>
                <div className="przyciski">
                  <button type="button" className="przycisk niebezpieczny" onClick={cofnij} disabled={zapisuje}>
                    Tak, cofnij
                  </button>
                  <button type="button" className="przycisk drugi" onClick={anulujPotwierdzenie} disabled={zapisuje}>
                    Anuluj
                  </button>
                </div>
              </>
            )}

            {wTrakcie && potwierdz === 'zakoncz' && (
              <>
                <p className="komunikat">
                  Zakończyć grę? Rund nie będzie już można zmieniać. Wznowić grę można tylko do{' '}
                  {dataGodzinaPL(wznowienieDo(widok.gra))} (24 godziny od jej założenia).
                </p>
                <div className="przyciski">
                  <button type="button" className="przycisk" onClick={zakoncz} disabled={zapisuje}>
                    Tak, zakończ
                  </button>
                  <button type="button" className="przycisk drugi" onClick={anulujPotwierdzenie} disabled={zapisuje}>
                    Anuluj
                  </button>
                </div>
              </>
            )}

            {wTrakcie && potwierdz !== 'cofnij' && potwierdz !== 'zakoncz' && (
              <>
                <div className="przyciski">
                  {ostatnia && (
                    <button
                      type="button"
                      className="przycisk drugi"
                      onClick={() => setPotwierdz('cofnij')}
                      disabled={zapisuje || niezapisane}
                    >
                      Cofnij rundę {ostatnia.nr}
                    </button>
                  )}
                  <button
                    type="button"
                    className="przycisk"
                    onClick={() => setPotwierdz('zakoncz')}
                    disabled={zapisuje || niezapisane || !ostatnia}
                  >
                    Zakończ grę
                  </button>
                </div>
                {niezapisane && (
                  <p className="podpowiedz">
                    W formularzu są wpisane, niezapisane punkty lub Joker – zapisz rundę albo wyczyść pola, żeby cofnąć rundę
                    lub zakończyć grę.
                  </p>
                )}
                {!ostatnia && (
                  <p className="podpowiedz">Gra nie ma rund, więc nie ma czego kończyć – możesz ją usunąć niżej.</p>
                )}
              </>
            )}

            {!wTrakcie && moznaWznowic && (
              <>
                <div className="przyciski">
                  <button type="button" className="przycisk drugi" onClick={wznow} disabled={zapisuje}>
                    Wznów grę
                  </button>
                </div>
                <p className="podpowiedz">Możliwe do {dataGodzinaPL(wznowienieDo(widok.gra))}.</p>
              </>
            )}
          </section>

          <section className="formularz strefa-ryzyka">
            {potwierdz === 'usun' ? (
              <>
                <p className="komunikat">
                  Usunąć grę z {dataPL(widok.gra.data)} (rund: {widok.rundy.length})? Zniknie z listy gier i ze
                  statystyk. W arkuszu zostanie oznaczona jako usunięta.
                </p>
                <div className="przyciski">
                  <button type="button" className="przycisk niebezpieczny" onClick={usun} disabled={zapisuje}>
                    Tak, usuń grę
                  </button>
                  <button type="button" className="przycisk drugi" onClick={anulujPotwierdzenie} disabled={zapisuje}>
                    Anuluj
                  </button>
                </div>
              </>
            ) : (
              <div className="przyciski">
                <button
                  type="button"
                  className="przycisk niebezpieczny"
                  onClick={() => setPotwierdz('usun')}
                  disabled={zapisuje}
                >
                  Usuń grę…
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </Ekran>
  )
}
