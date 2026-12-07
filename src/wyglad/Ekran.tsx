// Podstawa każdego widoku: tło (gradient + wzór kart) i kolumna z marginesami oraz strefami bezpiecznymi.
import type { ReactNode } from 'react'

export default function Ekran({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Osobna, nieruchoma warstwa pod treścią (iOS nie obsługuje background-attachment: fixed) */}
      <div className="w-tlo" aria-hidden="true" />
      <main className="ekran">{children}</main>
    </>
  )
}
