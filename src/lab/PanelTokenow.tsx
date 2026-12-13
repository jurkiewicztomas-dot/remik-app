// Panel tokenów: suwaki, pola kolorów i listy dla każdej zmiennej z tokeny.css.
// Zmiany (`nadpisania`) idą na żywo do wszystkich ramek (kanal.ts); „Zapisz” wpisuje je do pliku przez wtyczkę serwera.
import { useEffect, useState } from 'react'
import { CZCIONKI, GRUPY, META } from './tokenyMeta.ts'
import type { MetaTokenu } from './tokenyMeta.ts'
import { rozbierzCien, rozbierzDlugosc, rozbierzKolor, zlozCien, zlozDlugosc, zlozKolor } from './wartosci.ts'

export interface TokenPliku {
  nazwa: string // „--czerwien”
  wartosc: string
}

const ADRES = `${import.meta.env.BASE_URL}__lab/tokeny`
const NAGLOWKI = { 'Content-Type': 'application/json', 'x-lab': '1' }

/** Tokeny, od których zależą pliki generowane skryptem `npm run logo` (logo, favicon, ikony) */
const TOKENY_LOGO = ['--czerwien', '--granat', '--bialy', '--tlo-srodek', '--tlo-brzeg', '--tlo-wzor']

interface PoleProps {
  meta: MetaTokenu
  wartosc: string
  onZmien: (wartosc: string) => void
}

function PoleKolor({ wartosc, onZmien }: PoleProps) {
  const k = rozbierzKolor(wartosc)
  if (!k) return <PoleTekst wartosc={wartosc} onZmien={onZmien} />
  return (
    <div className="lab-pole-wiersz">
      <input type="color" value={k.hex} onChange={(e) => onZmien(zlozKolor({ ...k, hex: e.target.value }))} aria-label="Kolor" />
      <code>{k.hex}</code>
      {k.rgba && (
        <label className="lab-alfa">
          krycie
          <input type="range" min="0" max="1" step="0.01" value={k.alfa} onChange={(e) => onZmien(zlozKolor({ ...k, alfa: Number(e.target.value) }))} />
          <code>{Math.round(k.alfa * 100)}%</code>
        </label>
      )}
    </div>
  )
}

function PoleLiczba({ meta, wartosc, onZmien }: PoleProps) {
  const d = rozbierzDlugosc(wartosc)
  if (!d) return <PoleTekst wartosc={wartosc} onZmien={onZmien} />
  const ustaw = (liczba: number) => {
    if (Number.isNaN(liczba)) return
    onZmien(zlozDlugosc({ ...d, liczba: meta.minTwarde === undefined ? liczba : Math.max(meta.minTwarde, liczba) }))
  }
  return (
    <div className="lab-pole-wiersz">
      <input type="range" min={meta.min} max={meta.max} step={meta.krok} value={d.liczba} onChange={(e) => ustaw(Number(e.target.value))} aria-label={meta.etykieta} />
      <input className="lab-liczba" type="number" min={meta.minTwarde} step={meta.krok} value={d.liczba} onChange={(e) => ustaw(Number(e.target.value))} />
      <span>{d.jednostka}</span>
    </div>
  )
}

function PoleCien({ meta, wartosc, onZmien }: PoleProps) {
  const c = rozbierzCien(wartosc)
  if (!c) return <PoleTekst wartosc={wartosc} onZmien={onZmien} />
  const k = rozbierzKolor(c.kolor)
  const suwak = (nazwa: string, klucz: 'x' | 'y' | 'rozmycie', min: number, max: number) => (
    <label className="lab-alfa">
      {nazwa}
      <input type="range" min={min} max={max} step="1" value={c[klucz]} onChange={(e) => onZmien(zlozCien({ ...c, [klucz]: Number(e.target.value) }))} aria-label={`${meta.etykieta}: ${nazwa}`} />
      <code>{c[klucz]}px</code>
    </label>
  )
  return (
    <div className="lab-pole-kolumna">
      {suwak('poziomo', 'x', -30, 30)}
      {suwak('pionowo', 'y', -30, 30)}
      {suwak('rozmycie', 'rozmycie', 0, 60)}
      {k && <PoleKolor meta={meta} wartosc={c.kolor} onZmien={(kolor) => onZmien(zlozCien({ ...c, kolor }))} />}
    </div>
  )
}

function PoleCzcionka({ wartosc, onZmien }: PoleProps) {
  const znana = CZCIONKI.some((c) => c.wartosc === wartosc)
  return (
    <select value={wartosc} onChange={(e) => onZmien(e.target.value)}>
      {!znana && <option value={wartosc}>(własna) {wartosc.slice(0, 40)}…</option>}
      {CZCIONKI.map((c) => (
        <option key={c.etykieta} value={c.wartosc}>
          {c.etykieta}
        </option>
      ))}
    </select>
  )
}

function PoleTekst({ wartosc, onZmien }: Pick<PoleProps, 'wartosc' | 'onZmien'>) {
  return <input className="lab-tekst" type="text" value={wartosc} onChange={(e) => onZmien(e.target.value)} />
}

const POLA = { kolor: PoleKolor, dlugosc: PoleLiczba, liczba: PoleLiczba, cien: PoleCien, czcionka: PoleCzcionka }

interface Props {
  /** Niezapisane zmiany: „--nazwa” → nowa wartość */
  nadpisania: Record<string, string>
  onNadpisania: (nowe: Record<string, string>) => void
}

export default function PanelTokenow({ nadpisania, onNadpisania }: Props) {
  const [plik, setPlik] = useState<TokenPliku[] | null>(null)
  const [blad, setBlad] = useState<string | null>(null)
  const [pytanie, setPytanie] = useState(false) // trwa potwierdzanie listy zmian
  const [wynik, setWynik] = useState<string | null>(null)

  useEffect(() => {
    fetch(ADRES, { headers: { 'x-lab': '1' } })
      .then(async (r) => {
        const dane = (await r.json()) as { tokeny?: TokenPliku[]; blad?: string }
        if (!r.ok || !dane.tokeny) throw new Error(dane.blad ?? `Błąd ${r.status}`)
        setPlik(dane.tokeny)
      })
      .catch((e: unknown) => setBlad(e instanceof Error ? e.message : String(e)))
  }, [])

  if (blad) return <p className="lab-blad">Nie można wczytać tokenów: {blad}</p>
  if (!plik) return <p>Wczytuję tokeny…</p>

  const zPliku = (nazwa: string) => plik.find((t) => t.nazwa === nazwa)?.wartosc ?? ''
  const biezaca = (nazwa: string) => nadpisania[nazwa] ?? zPliku(nazwa)
  const zmiany = Object.entries(nadpisania)

  function ustaw(nazwa: string, wartosc: string) {
    setWynik(null)
    const nowe = { ...nadpisania }
    if (wartosc === zPliku(nazwa)) delete nowe[nazwa] // wrót do wartości z pliku = brak zmiany
    else nowe[nazwa] = wartosc
    onNadpisania(nowe)
  }

  async function zapisz() {
    try {
      const odp = await fetch(ADRES, { method: 'POST', headers: NAGLOWKI, body: JSON.stringify({ zmiany: nadpisania }) })
      const dane = (await odp.json()) as { tokeny?: TokenPliku[]; zapisano?: number; blad?: string }
      if (!odp.ok || !dane.tokeny) throw new Error(dane.blad ?? `Błąd ${odp.status}`)
      const logo = zmiany.some(([n]) => TOKENY_LOGO.includes(n))
      setPlik(dane.tokeny)
      onNadpisania({})
      setPytanie(false)
      setWynik(
        `Zapisano ${dane.zapisano} w src/wyglad/tokeny.css.` +
          (logo ? ' Zmieniły się kolory użyte w logo i ikonie: uruchom w terminalu „npm run logo”, a potem „npm run ikony”.' : ''),
      )
    } catch (e) {
      setPytanie(false)
      setWynik(`Nie zapisano: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div className="lab-panel">
      <div className="lab-panel-gora">
        <div className="lab-panel-akcje">
          <span>
            Niezapisane: <strong>{zmiany.length}</strong>
          </span>
          <button type="button" disabled={zmiany.length === 0} onClick={() => setPytanie(true)}>
            Zapisz…
          </button>
          <button type="button" disabled={zmiany.length === 0} onClick={() => { onNadpisania({}); setWynik(null) }}>
            Odrzuć niezapisane
          </button>
        </div>
        {wynik && <p className="lab-wynik">{wynik}</p>}

        {pytanie && (
          <div className="lab-zmiany" role="dialog" aria-label="Lista zmian do zapisu">
            <strong>Zapisać do tokeny.css?</strong>
            <ul>
              {zmiany.map(([nazwa, nowa]) => (
                <li key={nazwa}>
                  <code>{nazwa}</code>
                  <br />
                  <s>{zPliku(nazwa)}</s> → <strong>{nowa}</strong>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => void zapisz()}>
              Zapisz do pliku
            </button>{' '}
            <button type="button" onClick={() => setPytanie(false)}>
              Wróć
            </button>
          </div>
        )}
      </div>

      {GRUPY.map((grupa) => (
        <details key={grupa} open={grupa === GRUPY[0]}>
          <summary>
            {grupa}
            {META.some((m) => m.grupa === grupa && `--${m.nazwa}` in nadpisania) && <span className="lab-kropka" title="Są niezapisane zmiany" />}
          </summary>
          {META.filter((m) => m.grupa === grupa).map((m) => {
            const nazwa = `--${m.nazwa}`
            const Pole = POLA[m.typ]
            const zmieniony = nazwa in nadpisania
            return (
              <div key={m.nazwa} className={`lab-token${zmieniony ? ' lab-token--zmieniony' : ''}`}>
                <div className="lab-token-naglowek">
                  <span title={m.podpowiedz}>{m.etykieta}</span>
                  <code>{nazwa}</code>
                  {zmieniony && (
                    <button type="button" className="lab-mini" title={`Wróć do wartości z pliku: ${zPliku(nazwa)}`} onClick={() => ustaw(nazwa, zPliku(nazwa))}>
                      ↺
                    </button>
                  )}
                </div>
                <Pole meta={m} wartosc={biezaca(nazwa)} onZmien={(w) => ustaw(nazwa, w)} />
                {m.podpowiedz && <small>{m.podpowiedz}</small>}
              </div>
            )
          })}
        </details>
      ))}
    </div>
  )
}
