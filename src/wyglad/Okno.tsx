// Okienko ze szczegółami nad ekranem: kryjąca karta z tytułem i ✕. Korzysta z <dialog> przeglądarki –
// ona sama przyciemnia tło i nie pozwala klikać pod spodem. Zamyka je ✕, dotknięcie tła albo Esc.
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import Karta from './Karta.tsx'
import { Przycisk } from './Przycisk.tsx'

interface Props {
  tytul: string
  onZamknij: () => void
  children: ReactNode
  /** false = dotknięcie przyciemnionego tła nie zamyka (np. gdy użytkownik poprawia listę) */
  zamknijTlem?: boolean
}

export default function Okno({ tytul, onZamknij, children, zamknijTlem = true }: Props) {
  const okno = useRef<HTMLDialogElement>(null)

  // Bez sprzątania z close(): okno znika razem z elementem, a zdarzenie zamknięcia przychodzi z opóźnieniem
  // i w trybie deweloperskim (podwójne uruchomienie efektu) zamykałoby świeżo otwarte okno
  useEffect(() => {
    if (!okno.current?.open) okno.current?.showModal()
  }, [])

  return (
    <dialog
      ref={okno}
      className="w-okno"
      aria-label={tytul}
      onCancel={onZamknij}
      // Karta wypełnia całe okno, więc dotknięcie „samego okna” to dotknięcie przyciemnionego tła
      onClick={(e) => zamknijTlem && e.target === e.currentTarget && onZamknij()}
    >
      <Karta>
        <header className="w-okno-naglowek">
          <h2>{tytul}</h2>
          <Przycisk wariant="ikona" onClick={onZamknij} aria-label="Zamknij">
            ✕
          </Przycisk>
        </header>
        {children}
      </Karta>
    </dialog>
  )
}
