// Przycisk „Udostępnij wynik” z krótką informacją zwrotną. Gdy nie działa ani udostępnianie, ani schowek – pokazuje tekst
// do ręcznego skopiowania.
import { useState } from 'react'
import { udostepnij } from './udostepnij.ts'
import type { WynikUdostepnienia } from './udostepnij.ts'
import { Przycisk } from './wyglad/Przycisk.tsx'

const KOMUNIKATY: Record<WynikUdostepnienia, string | null> = {
  udostepniono: null,
  anulowano: null,
  skopiowano: 'Skopiowano do schowka.',
  blad: 'Nie udało się udostępnić – skopiuj tekst ręcznie:',
}

export default function PrzyciskUdostepnij({ tekst }: { tekst: string }) {
  const [wynik, setWynik] = useState<WynikUdostepnienia | null>(null)
  const komunikat = wynik ? KOMUNIKATY[wynik] : null
  return (
    <>
      <Przycisk wariant="drugorzedny" onClick={() => void udostepnij(tekst).then(setWynik)}>
        Udostępnij wynik
      </Przycisk>
      {komunikat && (
        <p className="w-podpowiedz" role="status">
          {komunikat}
        </p>
      )}
      {wynik === 'blad' && <textarea className="w-pole" readOnly rows={8} value={tekst} onFocus={(e) => e.currentTarget.select()} />}
    </>
  )
}
