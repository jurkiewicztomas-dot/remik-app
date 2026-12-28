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
import { czasyGry, formatCzasu } from './model/czasGry.ts'
import { listaGier } from './model/listaGier.ts'
import { propozycjaZGry } from './model/partyjka.ts'
import { tekstGry } from './model/udostepnij.ts'
import PrzyciskUdostepnij from './PrzyciskUdostepnij.tsx'
import type { DaneRemika } from './model/typy.ts'
import KartyZeZdjecia from './KartyZeZdjecia.tsx'
import { useInternet } from './useInternet.ts'
import Chip from './wyglad/Chip.tsx'
import ChipStatusu from './wyglad/ChipStatusu.tsx'
import Ekran from './wyglad/Ekran.tsx'
import Karta from './wyglad/Karta.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import { Przycisk, PrzyciskPliku } from './wyglad/Przycisk.tsx'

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
  /** KOLEJNA GRA na zakończonej grze partyjki: App otwiera „Nową grę” wypełnioną składem i miejscem tej gry (etap 5) */
  onKolejnaGra?: (graId: string) => void
}

export default function EkranGry({ dane, graId, onWroc, onKolejnaGra }: Props) {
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
  const internet = useInternet() // 📷 działa tylko z siecią; punkty zawsze można wpisać ręcznie
  // Zdjęcie kart wybrane przy graczu – dopóki jest, otwarte jest okno „Karty do poprawy”
  const [zdjecie, setZdjecie] = useState<{ graczId: string; plik: File } | null>(null)
  // Czas otwarcia ekranu – tylko do pokazania „Wznów grę”; wznowGre sprawdza okno 24 h z aktualnym czasem
  const [otwarto] = useState(() => new Date())

  // Po dotknięciu ✎ (tabela jest niżej) przewijamy do formularza poprawki
  useEffect(() => {
    if (edytowana !== null) formularz.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [edytowana])

  if ('blad' in widok) {
    return (
      <Ekran klasa="w-ekran-gra">
        <NaglowekPodstrony tytul="Gra" onWroc={onWroc} />
        <p className="w-pusto">{widok.blad}</p>
      </Ekran>
    )
  }

  const wTrakcie = widok.gra.status === 'w_toku'
  const czyPartyjkaGry = propozycjaZGry(dane, graId) !== null // gra w partyjce (grupa z typem „partyjka”)
  const pozycjaListy = !wTrakcie && czyPartyjkaGry ? listaGier(dane, widok.gra.grupaId).find((g) => g.graId === graId) : undefined
  const tekstWyniku = pozycjaListy ? tekstGry(pozycjaListy.grupa, pozycjaListy) : null // „Udostępnij wynik” (etap 5)
  const ostatnia = widok.rundy.at(-1)
  // Czas gry i rund (etap 4i): liczony z `utworzono` / `zakonczono`, nigdzie nie zapisywany.
  // Widok gry istnieje tylko dla gry z kolejnością przy stole, więc kolejność jest zawsze znana.
  const czasy = czasyGry({
    utworzono: widok.gra.utworzono,
    zakonczono: widok.gra.zakonczono,
    zakonczona: !wTrakcie,
    kolejnoscZnana: true,
    zapisy: dane.rundyWyniki.filter((w) => w.graId === graId),
  })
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

  // Mniej punktów = lepiej: złoty dla lidera, jasna czerwień dla ostatniego miejsca (gdy nie ma remisu wszystkich)
  const ostatnieMiejsce = Math.max(...widok.gracze.map((g) => g.miejsce))
  const klasaMiejsca = (miejsce: number) =>
    miejsce === 1 ? 'w-lider' : miejsce === ostatnieMiejsce ? 'w-ostatni' : undefined

  const anulujPotwierdzenie = () => {
    setPotwierdz(null)
    setBlad(null)
  }

  return (
    <Ekran klasa="w-ekran-gra">
      <NaglowekPodstrony
        tytul={[dataPL(widok.gra.data), widok.lokalizacja].filter(Boolean).join(' · ')}
        onWroc={onWroc}
      />

      <div className="w-gra-naglowek">
        <span>{widok.grupa}</span>
        {wTrakcie ? <Chip kolor="zielen">w toku</Chip> : <span>zakończona</span>}
      </div>

      {wTrakcie && (
        <form ref={formularz} className={`w-formularz w-runda${runda ? ' w-runda--poprawka' : ''}`} onSubmit={zapisz}>
          <h2 className="w-podtytul">{runda ? `Poprawka rundy ${runda.nr}` : `Runda ${widok.nastepnaRunda}`}</h2>
          <ul className="w-wpis">
            {widok.gracze.map((g) => {
              const status = ocena.statusy[g.graczId]
              const zwyciezca = status === 'win' || status === 'super_win'
              const tekst = teksty[g.graczId]?.trim() ?? ''
              return (
                <li key={g.graczId}>
                  <Karta className={zwyciezca ? 'w-wpis-karta w-wpis-karta--wygrana' : 'w-wpis-karta'}>
                    <div className="w-wpis-gracz">
                      <strong>{g.imie}</strong>
                      {g.graczId === rozdajacyFormularza && (
                        <Chip kolor="zielen" kolko title={runda ? 'Rozdawał w tej rundzie' : 'Rozdaje w tej rundzie'}>
                          R
                        </Chip>
                      )}
                      {g.graczId === losujacyFormularza && (
                        <Chip kolor="granat" kolko wypelniony={joker} title="Losuje kartę przed rozdaniem">
                          J
                        </Chip>
                      )}
                      {status && <ChipStatusu status={status} />}
                      <span className="w-wpis-suma">
                        {punkty(g.suma)} · {g.miejsce}.
                      </span>
                    </div>
                    <div className="w-wpis-pola">
                      <Przycisk
                        wariant="maly"
                        className={tekst === String(widok.progi.superWin) ? 'w-wygrana w-przycisk--pelny' : 'w-wygrana'}
                        aria-pressed={tekst === String(widok.progi.superWin)}
                        onClick={() => ustawWygrana(g.graczId, widok.progi.superWin)}
                      >
                        Super win
                      </Przycisk>
                      <Przycisk
                        wariant="maly"
                        className={tekst === String(widok.progi.win) ? 'w-wygrana w-przycisk--pelny' : 'w-wygrana'}
                        aria-pressed={tekst === String(widok.progi.win)}
                        onClick={() => ustawWygrana(g.graczId, widok.progi.win)}
                      >
                        Win
                      </Przycisk>
                      <input
                        className="w-pole w-pole--na-karcie"
                        type="text"
                        inputMode="numeric"
                        pattern="-?[0-9]*"
                        placeholder="punkty"
                        aria-label={`Punkty: ${g.imie}`}
                        aria-invalid={tekst !== '' && !status}
                        value={teksty[g.graczId] ?? ''}
                        onChange={(e) => setTeksty((t) => ({ ...t, [g.graczId]: e.target.value }))}
                        autoComplete="off"
                      />
                      <PrzyciskPliku
                        className="w-wygrana w-aparat"
                        accept="image/*"
                        disabled={!internet || zapisuje}
                        onChange={(e) => {
                          const plik = e.target.files?.[0]
                          e.target.value = '' // pozwala wybrać to samo zdjęcie jeszcze raz
                          if (plik) setZdjecie({ graczId: g.graczId, plik })
                        }}
                      >
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" role="img">
                          <title>{`Policz punkty ze zdjęcia: ${g.imie}`}</title>
                          <path d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />
                        </svg>
                      </PrzyciskPliku>
                    </div>
                  </Karta>
                </li>
              )
            })}
          </ul>
          {!internet && <p className="w-podpowiedz">Bez internetu nie można użyć aparatu – wpisz punkty ręcznie.</p>}

          {/* Przed rozdaniem gracz siedzący przed rozdającym losuje jedną kartę – Joker zostaje u niego */}
          <Karta className="w-joker">
            <label>
              <input type="checkbox" checked={joker} onChange={(e) => setJoker(e.target.checked)} />
              <span>
                <strong>Joker wylosowany</strong> (losuje: {imieLosujacego})
              </span>
            </label>
          </Karta>

          {((ocena.bledy.length > 0 && Object.keys(teksty).length > 0) || blad?.gdzie === 'formularz') && (
            <Karta className="w-bledy">
              {Object.keys(teksty).length > 0 && ocena.bledy.map((b) => <p key={b}>{b}</p>)}
              {blad?.gdzie === 'formularz' && <p role="alert">{blad.tekst}</p>}
            </Karta>
          )}

          <Przycisk type="submit" disabled={!ocena.poprawna || !zmieniona || zapisuje}>
            {zapisuje ? 'Zapisuję…' : runda ? 'Zapisz poprawkę' : 'Zapisz rundę'}
          </Przycisk>
          {runda && (
            <Przycisk wariant="drugorzedny" onClick={anulujPoprawke} disabled={zapisuje}>
              Anuluj
            </Przycisk>
          )}
        </form>
      )}

      {wTrakcie && zdjecie && (
        <KartyZeZdjecia
          imie={widok.gracze.find((g) => g.graczId === zdjecie.graczId)?.imie ?? '?'}
          plik={zdjecie.plik}
          onZamknij={() => setZdjecie(null)}
          onZatwierdz={(suma) => {
            setTeksty((t) => ({ ...t, [zdjecie.graczId]: String(suma) }))
            setZdjecie(null)
          }}
        />
      )}

      <h2 className="w-podtytul w-odstep">Podsumowanie</h2>
      <Karta className="w-tabela">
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
              <th>Pozycja</th>
              {widok.gracze.map((g) => (
                <td key={g.graczId} className={klasaMiejsca(g.miejsce)}>
                  {g.miejsce}.
                </td>
              ))}
            </tr>
            <tr>
              <th>Suma</th>
              {widok.gracze.map((g) => (
                <td key={g.graczId} className={klasaMiejsca(g.miejsce)}>
                  <strong className="w-suma">{punkty(g.suma)}</strong>
                </td>
              ))}
            </tr>
            {SPOSOBY_ZAKONCZENIA.map(({ status }) => (
              <tr key={status}>
                <th>
                  <ChipStatusu status={status} />
                </th>
                {widok.gracze.map((g) => (
                  <td key={g.graczId} className={g.zakonczenia[status] === 0 ? 'w-zero' : undefined}>
                    {g.zakonczenia[status]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Karta>

      <h2 className="w-podtytul w-odstep">Przebieg gry</h2>
      {!wTrakcie && <p className="w-podpowiedz">Czas gry: {formatCzasu(czasy.gra)}</p>}
      {widok.rundy.length === 0 ? (
        <p className="w-pusto">Nie ma jeszcze żadnej rundy.</p>
      ) : (
        <Karta className="w-tabela w-tabela--przewijana">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {widok.gracze.map((g) => (
                  <th key={g.graczId}>{g.imie}</th>
                ))}
                <th>Czas</th>
                {wTrakcie && <th aria-label="Poprawka" />}
              </tr>
            </thead>
            <tbody>
              {widok.rundy.map((r) => (
                <tr key={r.nr} className={r.nr === runda?.nr ? 'w-edytowana' : undefined}>
                  <th>{r.nr}</th>
                  {widok.gracze.map((g) => (
                    <td key={g.graczId} className={r.statusy[g.graczId]?.endsWith('win') ? 'w-lider' : undefined}>
                      {r.punkty[g.graczId] === undefined ? '–' : punkty(r.punkty[g.graczId])}
                      {r.rozdajacyId === g.graczId && (
                        <Chip kolor="zielen" kolko className="w-chip--mini">
                          R
                        </Chip>
                      )}
                      {r.joker === true && r.losujacyId === g.graczId && (
                        <Chip kolor="granat" kolko wypelniony className="w-chip--mini" title="Wylosował(a) Jokera">
                          J
                        </Chip>
                      )}
                    </td>
                  ))}
                  <td>{formatCzasu(czasy.rundy.get(r.nr))}</td>
                  {wTrakcie && (
                    <td className="w-komorka-poprawki">
                      <Przycisk
                        wariant="ikona"
                        onClick={() => zacznijPoprawke(r)}
                        disabled={zapisuje}
                        aria-label={`Popraw rundę ${r.nr}`}
                        title={`Popraw rundę ${r.nr}`}
                      >
                        {/* Ikona jako SVG – znak „✎” jest cienki i w każdej czcionce innej wielkości */}
                        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
                          <path d="M3 17v4h4L18 10l-4-4zM15.5 4.5l4 4 1.7-1.7a1.4 1.4 0 0 0 0-2l-2-2a1.4 1.4 0 0 0-2 0z" />
                        </svg>
                      </Przycisk>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Karta>
      )}

      {/* Akcje gry – ukryte w trakcie poprawki rundy, żeby nie mieszać dwóch rzeczy naraz */}
      {!runda && (
        <>
          <section className="w-formularz w-akcje">
            {blad?.gdzie === 'akcje' && (
              <Karta className="w-bledy">
                <p role="alert">{blad.tekst}</p>
              </Karta>
            )}

            {wTrakcie && potwierdz === 'cofnij' && ostatnia && (
              <>
                <Karta className="w-pytanie">
                  Cofnąć rundę {ostatnia.nr}? Jej wyniki zostaną usunięte, a rundę {ostatnia.nr} wpiszesz od nowa.
                </Karta>
                <Przycisk wariant="niebezpieczny" onClick={cofnij} disabled={zapisuje}>
                  Tak, cofnij
                </Przycisk>
                <Przycisk wariant="drugorzedny" onClick={anulujPotwierdzenie} disabled={zapisuje}>
                  Anuluj
                </Przycisk>
              </>
            )}

            {wTrakcie && potwierdz === 'zakoncz' && (
              <>
                <Karta className="w-pytanie">
                  Zakończyć grę? Rund nie będzie już można zmieniać. Wznowić grę można tylko do{' '}
                  {dataGodzinaPL(wznowienieDo(widok.gra))} (24 godziny od jej założenia).
                </Karta>
                <Przycisk wariant="niebezpieczny" onClick={zakoncz} disabled={zapisuje}>
                  Tak, zakończ
                </Przycisk>
                <Przycisk wariant="drugorzedny" onClick={anulujPotwierdzenie} disabled={zapisuje}>
                  Anuluj
                </Przycisk>
              </>
            )}

            {wTrakcie && potwierdz !== 'cofnij' && potwierdz !== 'zakoncz' && (
              <>
                {ostatnia && (
                  <Przycisk
                    wariant="drugorzedny"
                    onClick={() => setPotwierdz('cofnij')}
                    disabled={zapisuje || niezapisane}
                  >
                    Cofnij rundę {ostatnia.nr}
                  </Przycisk>
                )}
                <Przycisk
                  wariant="niebezpieczny"
                  onClick={() => setPotwierdz('zakoncz')}
                  disabled={zapisuje || niezapisane || !ostatnia}
                >
                  Zakończ grę
                </Przycisk>
                {niezapisane && (
                  <p className="w-podpowiedz">
                    W formularzu są wpisane, niezapisane punkty lub Joker – zapisz rundę albo wyczyść pola, żeby cofnąć rundę
                    lub zakończyć grę.
                  </p>
                )}
                {!ostatnia && (
                  <p className="w-podpowiedz">Gra nie ma rund, więc nie ma czego kończyć – możesz ją usunąć niżej.</p>
                )}
              </>
            )}

            {!wTrakcie && onKolejnaGra && czyPartyjkaGry && (
              <>
                <Przycisk onClick={() => onKolejnaGra(graId)} disabled={zapisuje}>
                  KOLEJNA GRA
                </Przycisk>
                <p className="w-podpowiedz">Ta sama partyjka, skład i miejsce – kolejność przy stole zmienisz przed startem.</p>
                {tekstWyniku && <PrzyciskUdostepnij tekst={tekstWyniku} />}
              </>
            )}

            {!wTrakcie && moznaWznowic && (
              <>
                <Przycisk wariant="drugorzedny" onClick={wznow} disabled={zapisuje}>
                  Wznów grę
                </Przycisk>
                <p className="w-podpowiedz">Możliwe do {dataGodzinaPL(wznowienieDo(widok.gra))}.</p>
              </>
            )}
          </section>

          <section className="w-formularz w-usuwanie">
            {potwierdz === 'usun' ? (
              <>
                <Karta className="w-pytanie">
                  Usunąć grę z {dataPL(widok.gra.data)} (rund: {widok.rundy.length})? Zniknie z listy gier i ze
                  statystyk. W arkuszu zostanie oznaczona jako usunięta.
                </Karta>
                <Przycisk wariant="niebezpieczny" onClick={usun} disabled={zapisuje}>
                  Tak, usuń grę
                </Przycisk>
                <Przycisk wariant="drugorzedny" onClick={anulujPotwierdzenie} disabled={zapisuje}>
                  Anuluj
                </Przycisk>
              </>
            ) : (
              <Przycisk wariant="niebezpieczny" onClick={() => setPotwierdz('usun')} disabled={zapisuje}>
                Usuń grę…
              </Przycisk>
            )}
          </section>
        </>
      )}
    </Ekran>
  )
}
