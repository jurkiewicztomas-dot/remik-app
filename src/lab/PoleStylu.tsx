// Kontrolki właściwości w inspektorze. Składają wyłącznie wartości dozwolone przez czyDozwolonaWartosc
// (wlasciwosci.ts): kolory z tokenów, długości w px/rem/%/em albo z tokenów, listy z ustalonymi opcjami.
import { META } from './tokenyMeta.ts'
import { rozbierzDlugosc, zlozDlugosc } from './wartosci.ts'
import type { Wlasciwosc } from './wlasciwosci.ts'

interface Props {
  spec: Wlasciwosc
  /** Wartość do pokazania: z reguły (np. `var(--odstep)`) albo wyliczona przez przeglądarkę (np. `16px`) */
  wartosc: string
  /** Wartość wyliczona przez przeglądarkę – punkt wyjścia, gdy użytkownik zmienia token na „własną” wartość */
  obliczona: string
  onZmien: (wartosc: string) => void
}

const KOLORY = META.filter((m) => m.typ === 'kolor').map((m) => ({ wartosc: `var(--${m.nazwa})`, etykieta: m.etykieta, token: m.nazwa }))
const SLOWA_KOLORU = [
  { wartosc: 'transparent', etykieta: 'przezroczysty' },
  { wartosc: 'currentColor', etykieta: 'jak tekst (currentColor)' },
]
const CZCIONKI_TOKENY = [
  { wartosc: 'var(--czcionka-wyswietlacz)', etykieta: 'Wyświetlacz (Roboto Condensed)' },
  { wartosc: 'var(--czcionka-tresc)', etykieta: 'Treść (systemowa)' },
]

/** Zakres suwaka dla danej właściwości (pole liczbowe obok pozwala wpisać wartość spoza zakresu) */
function zakres(prop: string): { min: number; max: number } {
  if (prop === 'border-width') return { min: 0, max: 12 }
  if (prop === 'border-radius') return { min: 0, max: 60 }
  if (prop === 'font-size') return { min: 8, max: 60 }
  if (prop === 'gap') return { min: 0, max: 48 }
  if (prop.startsWith('padding')) return { min: 0, max: 80 }
  if (prop.startsWith('margin')) return { min: -50, max: 100 }
  return { min: 0, max: 600 }
}

const JEDNOSTKI = ['px', 'rem', '%', 'em']

/** Select z wartością spoza listy: pokazuje ją jako nieaktywną pozycję, żeby było widać, co jest teraz */
function Wybor({ wartosc, opcje, opisBiezacej, onZmien }: { wartosc: string; opcje: { wartosc: string; etykieta: string }[]; opisBiezacej: string; onZmien: (w: string) => void }) {
  const znana = opcje.some((o) => o.wartosc === wartosc)
  return (
    <select value={wartosc} onChange={(e) => onZmien(e.target.value)}>
      {!znana && (
        <option value={wartosc} disabled>
          {opisBiezacej}: {wartosc}
        </option>
      )}
      {opcje.map((o) => (
        <option key={o.wartosc} value={o.wartosc}>
          {o.etykieta}
        </option>
      ))}
    </select>
  )
}

function PoleKolor({ wartosc, onZmien }: Props) {
  return (
    <div className="lab-pole-wiersz">
      <span className="lab-probka" style={{ background: wartosc }} aria-hidden="true" />
      <Wybor wartosc={wartosc} opcje={[...KOLORY, ...SLOWA_KOLORU]} opisBiezacej="bieżący" onZmien={onZmien} />
    </div>
  )
}

function PoleDlugosc({ spec, wartosc, obliczona, onZmien }: Props) {
  const d = rozbierzDlugosc(wartosc)
  const tryb = wartosc === 'auto' ? 'auto' : wartosc.startsWith('var(--') ? wartosc : d ? 'wlasna' : 'zlozona'
  const opcje = [
    { wartosc: 'wlasna', etykieta: 'własna wartość' },
    ...(spec.auto ? [{ wartosc: 'auto', etykieta: 'auto' }] : []),
    ...(spec.tokeny ?? []).map((t) => ({ wartosc: `var(--${t})`, etykieta: `token: ${t}` })),
  ]
  const { min, max } = zakres(spec.prop)
  const ustaw = (liczba: number, jednostka: string) => Number.isFinite(liczba) && onZmien(zlozDlugosc({ liczba, jednostka }))
  const wybierz = (w: string) => {
    if (w !== 'wlasna') return onZmien(w)
    const seed = rozbierzDlugosc(obliczona)
    ustaw(seed?.liczba ?? 0, seed?.jednostka || 'px')
  }
  return (
    <div className="lab-pole-kolumna">
      <Wybor wartosc={tryb === 'zlozona' ? wartosc : tryb} opcje={opcje} opisBiezacej="złożona" onZmien={wybierz} />
      {tryb === 'wlasna' && d && (
        <div className="lab-pole-wiersz">
          <input type="range" min={min} max={max} step={d.jednostka === 'rem' || d.jednostka === 'em' ? 0.05 : 1} value={Math.min(max, Math.max(min, d.liczba))} onChange={(e) => ustaw(Number(e.target.value), d.jednostka)} aria-label={spec.etykieta} />
          <input className="lab-liczba" type="number" value={d.liczba} step="any" onChange={(e) => ustaw(Number(e.target.value), d.jednostka)} />
          <select className="lab-jednostka" value={d.jednostka || 'px'} onChange={(e) => ustaw(d.liczba, e.target.value)}>
            {JEDNOSTKI.map((j) => (
              <option key={j}>{j}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

function PoleWybor({ spec, wartosc, onZmien }: Props) {
  return <Wybor wartosc={wartosc} opcje={(spec.opcje ?? []).map((o) => ({ wartosc: o, etykieta: o }))} opisBiezacej="bieżąca" onZmien={onZmien} />
}

function PoleLiczba({ wartosc, onZmien }: Props) {
  return (
    <input
      className="lab-liczba"
      type="number"
      step="1"
      value={wartosc}
      onChange={(e) => /^-?\d{1,4}$/.test(e.target.value) && onZmien(e.target.value)}
    />
  )
}

const CIEN_WLASNY = /^(-?[\d.]+)(?:px)? (-?[\d.]+)(?:px)? ([\d.]+)(?:px)? (var\(--[a-z0-9-]+\))$/

function PoleCien({ wartosc, onZmien }: Props) {
  const m = CIEN_WLASNY.exec(wartosc)
  const wlasny = m ? { x: Number(m[1]), y: Number(m[2]), rozmycie: Number(m[3]), kolor: m[4] } : null
  const sklej = (c: NonNullable<typeof wlasny>) => `${c.x}px ${c.y}px ${c.rozmycie}px ${c.kolor}`
  const opcje = [
    { wartosc: 'none', etykieta: 'brak cienia' },
    { wartosc: 'var(--cien)', etykieta: 'token: cien' },
    { wartosc: 'var(--cien-logo)', etykieta: 'token: cien-logo' },
    { wartosc: 'wlasny', etykieta: 'własny cień' },
  ]
  const suwak = (nazwa: string, klucz: 'x' | 'y' | 'rozmycie', min: number, max: number) =>
    wlasny && (
      <label className="lab-alfa">
        {nazwa}
        <input type="range" min={min} max={max} value={wlasny[klucz]} onChange={(e) => onZmien(sklej({ ...wlasny, [klucz]: Number(e.target.value) }))} />
        <code>{wlasny[klucz]}px</code>
      </label>
    )
  return (
    <div className="lab-pole-kolumna">
      <Wybor
        wartosc={wlasny ? 'wlasny' : wartosc}
        opcje={opcje}
        opisBiezacej="bieżący"
        onZmien={(w) => onZmien(w === 'wlasny' ? '0px 4px 14px var(--granat)' : w)}
      />
      {wlasny && (
        <>
          {suwak('poziomo', 'x', -30, 30)}
          {suwak('pionowo', 'y', -30, 30)}
          {suwak('rozmycie', 'rozmycie', 0, 60)}
          <Wybor wartosc={wlasny.kolor} opcje={KOLORY} opisBiezacej="kolor" onZmien={(kolor) => onZmien(sklej({ ...wlasny, kolor }))} />
        </>
      )}
    </div>
  )
}

function PoleCzcionka({ wartosc, onZmien }: Props) {
  return <Wybor wartosc={wartosc} opcje={CZCIONKI_TOKENY} opisBiezacej="bieżąca" onZmien={onZmien} />
}

const POLA = { kolor: PoleKolor, dlugosc: PoleDlugosc, wybor: PoleWybor, liczba: PoleLiczba, cien: PoleCien, czcionka: PoleCzcionka }

export default function PoleStylu(props: Props) {
  const Pole = POLA[props.spec.rodzaj]
  return <Pole {...props} />
}
