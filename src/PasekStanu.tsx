// Pasek stanu synchronizacji (docs/synchronizacja.md, rozdział 5):
// nazwa arkusza, „czeka: N”, wiek najstarszej niewysłanej zmiany, błędy.
import { useEffect, useState } from 'react'
import { useStanSynchronizacji } from './sync/useStanSynchronizacji.ts'
import { wiekOpis } from './sync/wysylka.ts'

interface Props {
  /** Gdy podane, przy braku konfiguracji pokazujemy przycisk przejścia do Ustawień */
  onUstawienia?: () => void
}

export default function PasekStanu({ onUstawienia }: Props) {
  const stan = useStanSynchronizacji()
  // Wiek najstarszej zmiany rośnie sam – odświeżamy napis co pół minuty
  const [teraz, setTeraz] = useState(() => Date.now())
  useEffect(() => {
    const zegar = setInterval(() => setTeraz(Date.now()), 30_000)
    return () => clearInterval(zegar)
  }, [])

  if (!stan.skonfigurowano) {
    return (
      <div className="pasek ostrzezenie">
        <span>
          Nie połączono z arkuszem
          {stan.czeka > 0 ? ` – zmiany czekają: ${stan.czeka}` : ''}.
        </span>
        {onUstawienia && (
          <button type="button" className="przycisk maly" onClick={onUstawienia}>
            Ustawienia
          </button>
        )}
      </div>
    )
  }

  const problem = stan.bledow > 0 || stan.ostatniBlad !== null || stan.bladPobierania !== null
  const wszystkoWyslane = stan.czeka === 0 && stan.bledow === 0
  return (
    <div className={`pasek${problem ? ' blad' : ''}`}>
      <div className="pasek-linia">
        <span>Arkusz: {stan.arkusz ? `„${stan.arkusz}”` : '—'}</span>
        <span>
          {stan.wysylanie ? 'wysyłam… ' : ''}
          {wszystkoWyslane ? '✓ wszystko wysłane' : `czeka: ${stan.czeka}`}
          {stan.czeka > 0 && stan.najstarsza ? ` (najstarsza: ${wiekOpis(stan.najstarsza, teraz)})` : ''}
        </span>
        {stan.bledow > 0 && <span>błędy: {stan.bledow}</span>}
      </div>
      {stan.pobieranie && <div className="pasek-linia">Pobieram dane z arkusza…</div>}
      {stan.ostatniBlad && <div className="pasek-blad">⚠️ {stan.ostatniBlad}</div>}
      {stan.bladPobierania && <div className="pasek-blad">⚠️ Pobieranie: {stan.bladPobierania}</div>}
    </div>
  )
}
