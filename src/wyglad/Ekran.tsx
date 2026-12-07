// Podstawa każdego widoku: tło (gradient + wzór kart) i kolumna z marginesami oraz strefami bezpiecznymi.
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Dodatkowa klasa dla widoku z własnym układem (np. ekran główny) */
  klasa?: string
}

export default function Ekran({ children, klasa }: Props) {
  return (
    <>
      {/* Osobna, nieruchoma warstwa pod treścią (iOS nie obsługuje background-attachment: fixed) */}
      <div className="w-tlo" aria-hidden="true" />
      <main className={klasa ? `ekran ${klasa}` : 'ekran'}>{children}</main>
    </>
  )
}
