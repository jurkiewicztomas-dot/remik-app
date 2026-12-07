// Nagłówek podstrony (specyfikacja, rozdz. 6): wstecz ‹, tytuł, opcjonalna akcja po prawej.
// Przyklejony do góry. Wstecz jest obowiązkowy – aplikacja z ekranu początkowego nie ma przycisków Safari.
import type { ReactNode } from 'react'
import { Przycisk } from './Przycisk.tsx'

interface Props {
  tytul: string
  onWroc: () => void
  /** Np. w trakcie zapisu, żeby nie wyjść w połowie */
  wsteczWylaczony?: boolean
  /** Mała akcja po prawej, np. IMPORT */
  akcja?: ReactNode
}

export default function NaglowekPodstrony({ tytul, onWroc, wsteczWylaczony, akcja }: Props) {
  return (
    <header className="w-naglowek">
      <Przycisk wariant="ikona" onClick={onWroc} disabled={wsteczWylaczony} aria-label="Wróć">
        {/* Ikona jako SVG – znak „‹” w różnych czcionkach stoi na różnej wysokości */}
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </Przycisk>
      <h1>{tytul}</h1>
      <div className="w-naglowek-akcja">{akcja}</div>
    </header>
  )
}
