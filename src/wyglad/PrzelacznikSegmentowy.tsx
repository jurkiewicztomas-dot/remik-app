// „Pigułka” z białą ramką podzielona na segmenty, np. Globalne | Grupowe (specyfikacja, rozdz. 6).
import type { ReactNode } from 'react'

interface Props<T extends string> {
  /** Nazwa dla czytnika ekranu, np. „Zakres statystyk” */
  etykieta: string
  opcje: { wartosc: T; napis: ReactNode; wylaczona?: boolean }[]
  wartosc: T
  onZmiana: (wartosc: T) => void
}

export default function PrzelacznikSegmentowy<T extends string>({ etykieta, opcje, wartosc, onZmiana }: Props<T>) {
  return (
    <div className="w-segmenty" role="group" aria-label={etykieta}>
      {opcje.map((o) => (
        <button
          key={o.wartosc}
          type="button"
          aria-pressed={o.wartosc === wartosc}
          disabled={o.wylaczona}
          onClick={() => onZmiana(o.wartosc)}
        >
          {o.napis}
        </button>
      ))}
    </div>
  )
}
