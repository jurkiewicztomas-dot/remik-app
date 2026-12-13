// Tablica ekranów (#lab): wybrane ekrany aplikacji obok siebie w ramkach telefonu.
// Każda ramka to <iframe> z prawdziwą aplikacją pod adresem #lab/ekran/<scenariusz> (fikcyjne dane).
import { useEffect, useMemo, useRef, useState } from 'react'
import { NAZWA_KANALU } from './kanal.ts'
import type { Wiadomosc } from './kanal.ts'
import Inspektor from './Inspektor.tsx'
import PanelTokenow from './PanelTokenow.tsx'
import { DOMYSLNE, SCENARIUSZE } from './scenariusze.ts'
import type { Scenariusz } from './scenariusze.ts'
import { useInspektor } from './useInspektor.ts'
import { URZADZENIA, adresRamki, znajdzUrzadzenie } from './urzadzenia.ts'
import type { Urzadzenie } from './urzadzenia.ts'

const KLUCZ = 'lab-ustawienia'

interface Ustawienia {
  wybrane: string[]
  urzadzenie: string
  skala: number
  strefy: boolean
}

function odczytaj(): Ustawienia {
  const domyslne: Ustawienia = { wybrane: DOMYSLNE, urzadzenie: 'iphone', skala: 0.65, strefy: true }
  try {
    return { ...domyslne, ...(JSON.parse(localStorage.getItem(KLUCZ) ?? '{}') as Partial<Ustawienia>) }
  } catch {
    return domyslne
  }
}

/** Jedna ramka: telefon z ekranem w środku, przeskalowany do wygodnego rozmiaru */
interface RamkaProps {
  sc: Scenariusz
  u: Urzadzenie
  skala: number
  strefy: boolean
  onZaladowano: (id: string, iframe: HTMLIFrameElement) => void
  onUsunieto: (id: string) => void
}

function Ramka({ sc, u, skala, strefy, onZaladowano, onUsunieto }: RamkaProps) {
  const [odswiezenie, setOdswiezenie] = useState(0)
  // Wyrejestrowanie dopiero przy zniknięciu ramki z tablicy; ↻ wymienia tylko iframe (onLoad podpina nowy dokument)
  useEffect(() => () => onUsunieto(sc.id), [onUsunieto, sc.id])
  return (
    <figure className="lab-ramka">
      <figcaption>
        <strong>{sc.ekran}</strong> · {sc.tytul}
        <a className="lab-mini" href={`${location.pathname}#lab/ekran/${sc.id}`} target="_blank" rel="noreferrer" title="Otwórz ten ekran w pełnym oknie">
          ↗
        </a>
        <button type="button" className="lab-mini" onClick={() => setOdswiezenie((n) => n + 1)} title="Wczytaj scenariusz od nowa">
          ↻
        </button>
      </figcaption>
      <div className="lab-telefon" style={{ width: (u.szer + 20) * skala, height: (u.wys + 20) * skala }}>
        <div
          className="lab-telefon-wnetrze"
          style={{ width: u.szer + 20, height: u.wys + 20, transform: `scale(${skala})` }}
        >
          <iframe
            key={odswiezenie}
            onLoad={(e) => onZaladowano(sc.id, e.currentTarget)}
            title={`${sc.ekran}: ${sc.tytul}`}
            src={adresRamki(sc.id, u)}
            width={u.szer}
            height={u.wys}
          />
          {strefy && (
            <div className="lab-strefy" aria-hidden="true" style={{ width: u.szer, height: u.wys }}>
              <div className="lab-strefa lab-strefa--gora" style={{ height: u.gora }}>
                {u.wyspa && <span className="lab-wyspa" />}
              </div>
              {u.dol > 0 && (
                <div className="lab-strefa lab-strefa--dol" style={{ height: u.dol }}>
                  <span className="lab-home" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </figure>
  )
}

/** Wąski ekran (telefon): zamiast tablicy lista odnośników – każdy otwiera jeden prawdziwy ekran na całą stronę */
function ListaNaTelefon() {
  useEffect(() => {
    document.body.classList.add('lab-body')
    return () => document.body.classList.remove('lab-body')
  }, [])
  return (
    <div className="lab-tablica lab-telefon-lista">
      <p>
        <strong>Laboratorium wyglądu</strong>
        <br />
        Dane fikcyjne. Dotknij ekranu, żeby go zobaczyć na całej stronie (z prawdziwymi strefami bezpiecznymi telefonu).
      </p>
      {SCENARIUSZE.map((s) => (
        <a key={s.id} href={`${location.pathname}#lab/ekran/${s.id}`} onClick={() => setTimeout(() => location.reload())}>
          <strong>{s.ekran}</strong> · {s.tytul}
        </a>
      ))}
    </div>
  )
}

export default function Tablica() {
  return window.innerWidth < 700 ? <ListaNaTelefon /> : <TablicaKomputer />
}

function TablicaKomputer() {
  const [ust, setUst] = useState(odczytaj)
  const u = znajdzUrzadzenie(ust.urzadzenie)
  const [zakladka, setZakladka] = useState<'ekrany' | 'tokeny' | 'inspektor'>('ekrany')
  const inspektor = useInspektor()
  const [nadpisania, setNadpisania] = useState<Record<string, string>>({})

  // Niezapisane wartości tokenów jadą do wszystkich ramek (i okien ↗); ramka dopiero co załadowana prosi o aktualny stan
  const kanal = useRef<BroadcastChannel | null>(null)
  const ostatnie = useRef(nadpisania)
  useEffect(() => {
    const k = new BroadcastChannel(NAZWA_KANALU)
    k.onmessage = (e: MessageEvent<Wiadomosc>) => {
      if (e.data.t === 'pytaj') k.postMessage({ t: 'ustaw', wartosci: ostatnie.current } satisfies Wiadomosc)
    }
    kanal.current = k
    return () => k.close()
  }, [])
  useEffect(() => {
    ostatnie.current = nadpisania
    kanal.current?.postMessage({ t: 'ustaw', wartosci: nadpisania } satisfies Wiadomosc)
  }, [nadpisania])

  useEffect(() => {
    document.body.classList.add('lab-body')
    return () => document.body.classList.remove('lab-body')
  }, [])
  useEffect(() => localStorage.setItem(KLUCZ, JSON.stringify(ust)), [ust])

  const grupy = useMemo(() => {
    const mapa = new Map<string, Scenariusz[]>()
    SCENARIUSZE.forEach((s) => mapa.set(s.ekran, [...(mapa.get(s.ekran) ?? []), s]))
    return [...mapa]
  }, [])
  const widoczne = SCENARIUSZE.filter((s) => ust.wybrane.includes(s.id))
  const przelacz = (id: string) =>
    setUst((p) => ({ ...p, wybrane: p.wybrane.includes(id) ? p.wybrane.filter((x) => x !== id) : [...p.wybrane, id] }))
  const ustawGrupe = (ids: string[], wlacz: boolean) =>
    setUst((p) => ({
      ...p,
      wybrane: wlacz ? [...new Set([...p.wybrane, ...ids])] : p.wybrane.filter((x) => !ids.includes(x)),
    }))

  return (
    <div className="lab-tablica">
      <header className="lab-pasek">
        <strong>Laboratorium wyglądu</strong>
        <label>
          Telefon{' '}
          <select value={ust.urzadzenie} onChange={(e) => setUst({ ...ust, urzadzenie: e.target.value })}>
            {URZADZENIA.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nazwa}
              </option>
            ))}
          </select>
        </label>
        <label>
          Skala {Math.round(ust.skala * 100)}%{' '}
          <input
            type="range"
            min="0.4"
            max="1"
            step="0.05"
            value={ust.skala}
            onChange={(e) => setUst({ ...ust, skala: Number(e.target.value) })}
          />
        </label>
        <label>
          <input type="checkbox" checked={ust.strefy} onChange={(e) => setUst({ ...ust, strefy: e.target.checked })} />{' '}
          Strefy bezpieczne
        </label>
        <span className="lab-uwaga">Dane fikcyjne · synchronizacja wyłączona</span>
      </header>

      <div className="lab-uklad">
        <aside className="lab-lista">
          <div className="lab-zakladki" role="tablist">
            <button type="button" role="tab" aria-selected={zakladka === 'ekrany'} onClick={() => setZakladka('ekrany')}>
              Ekrany
            </button>
            <button type="button" role="tab" aria-selected={zakladka === 'tokeny'} onClick={() => setZakladka('tokeny')}>
              Tokeny{Object.keys(nadpisania).length > 0 && <span className="lab-kropka" title="Są niezapisane zmiany" />}
            </button>
            <button type="button" role="tab" aria-selected={zakladka === 'inspektor'} onClick={() => setZakladka('inspektor')}>
              Inspektor{inspektor.edycje.length > 0 && <span className="lab-kropka" title="Są niezapisane zmiany" />}
            </button>
          </div>
          {zakladka === 'tokeny' && <PanelTokenow nadpisania={nadpisania} onNadpisania={setNadpisania} />}
          {zakladka === 'inspektor' && <Inspektor key={inspektor.wybor?.numer ?? 0} stan={inspektor} />}
          {zakladka === 'ekrany' && grupy.map(([ekran, lista]) => {
            const ids = lista.map((s) => s.id)
            const wszystkie = ids.every((id) => ust.wybrane.includes(id))
            return (
              <fieldset key={ekran}>
                <legend>
                  <label>
                    <input type="checkbox" checked={wszystkie} onChange={(e) => ustawGrupe(ids, e.target.checked)} />{' '}
                    {ekran}
                  </label>
                </legend>
                {lista.map((s) => (
                  <label key={s.id} className="lab-scenariusz">
                    <input type="checkbox" checked={ust.wybrane.includes(s.id)} onChange={() => przelacz(s.id)} /> {s.tytul}
                  </label>
                ))}
              </fieldset>
            )
          })}
        </aside>

        <main className="lab-ramki">
          {widoczne.length === 0 && <p>Zaznacz ekrany na liście po lewej.</p>}
          {widoczne.map((s) => (
            <Ramka key={s.id} sc={s} u={u} skala={ust.skala} strefy={ust.strefy} onZaladowano={inspektor.naZaladowano} onUsunieto={inspektor.naUsunieto} />
          ))}
        </main>
      </div>
    </div>
  )
}
