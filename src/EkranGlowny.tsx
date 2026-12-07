// Ekran główny (docs/design/specyfikacja_wizualna.md, rozdz. 5): zębatka, logo, trzy przyciski i stopka.
// Nic więcej – lista gier i import są w HISTORII, pełny stan synchronizacji w Ustawieniach.
import { graDoPowrotu } from './model/graDoPowrotu.ts'
import type { DaneRemika } from './model/typy.ts'
import { opisWersji, stanStopki } from './sync/stopka.ts'
import { useStanSynchronizacji } from './sync/useStanSynchronizacji.ts'
import Ekran from './wyglad/Ekran.tsx'
import logo from './wyglad/logo.svg'
import { Przycisk } from './wyglad/Przycisk.tsx'

const wersja = opisWersji(__APP_VERSION__, __BUILD_DATE__)

interface Props {
  /** null = dane jeszcze się nie wczytały albo baza się nie otworzyła (błąd widać w HISTORII) */
  dane: DaneRemika | null
  onNowaGra: () => void
  onWrocDoGry: (graId: string) => void
  onWyniki: () => void
  onHistoria: () => void
  onUstawienia: () => void
}

export default function EkranGlowny({ dane, onNowaGra, onWrocDoGry, onWyniki, onHistoria, onUstawienia }: Props) {
  const wToku = dane ? graDoPowrotu(dane) : null
  const stopka = stanStopki(useStanSynchronizacji())

  return (
    <Ekran klasa="w-start">
      <div className="w-start-gora">
        <Przycisk wariant="ikona" className="w-start-zebatka" onClick={onUstawienia} aria-label="Ustawienia">
          <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
            <path
              fill="currentColor"
              d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"
            />
          </svg>
        </Przycisk>
        <h1 className="w-start-logo">
          <img src={logo} alt="Remik Score" />
        </h1>
      </div>

      <nav className="w-start-przyciski">
        {wToku ? (
          <Przycisk onClick={() => onWrocDoGry(wToku)}>Wróć do gry</Przycisk>
        ) : (
          <Przycisk onClick={onNowaGra} disabled={!dane}>
            Nowa gra
          </Przycisk>
        )}
        <Przycisk onClick={onWyniki} disabled={!dane}>
          Wyniki
        </Przycisk>
        {/* Zawsze aktywny: tam pokazuje się błąd otwarcia bazy */}
        <Przycisk onClick={onHistoria}>Historia</Przycisk>
      </nav>

      <footer className="w-start-stopka">
        <span>{wersja}</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          className={`w-start-stan${stopka.alarm ? ' w-start-stan--alarm' : ''}`}
          onClick={onUstawienia}
        >
          <span aria-hidden="true">● </span>
          {stopka.tekst}
        </button>
      </footer>
    </Ekran>
  )
}
