// Pasek WRÓĆ DO GRY przyklejony na dole każdego ekranu poza startem i grą (sterowany z App.tsx).
import { useEffect, useState } from 'react'
import { Przycisk } from './Przycisk.tsx'

const POLA_TEKSTOWE = 'input, textarea, select'

export default function PasekPowrotu({ onClick }: { onClick: () => void }) {
  // Przy wpisywaniu (klawiatura iOS) pasek znika, żeby nie zasłaniał pola ani nie skakał nad klawiaturą
  const [wpisywanie, setWpisywanie] = useState(false)

  useEffect(() => {
    const czyPole = (el: EventTarget | null) => el instanceof Element && el.matches(POLA_TEKSTOWE)
    const naFokus = (e: FocusEvent) => czyPole(e.target) && setWpisywanie(true)
    const naUtratePokusu = (e: FocusEvent) => czyPole(e.target) && setWpisywanie(false)
    document.addEventListener('focusin', naFokus)
    document.addEventListener('focusout', naUtratePokusu)
    // Klasa na <body> dokłada ekranom odstęp na dole, żeby pasek nie zasłaniał treści
    document.body.classList.add('ma-pasek-powrotu')
    return () => {
      document.removeEventListener('focusin', naFokus)
      document.removeEventListener('focusout', naUtratePokusu)
      document.body.classList.remove('ma-pasek-powrotu')
    }
  }, [])

  if (wpisywanie) return null
  return (
    <nav className="w-pasek-powrotu" aria-label="Powrót do gry">
      <div className="w-pasek-powrotu-wnetrze">
        <Przycisk wariant="drugorzedny" onClick={onClick}>Wróć do gry</Przycisk>
      </div>
    </nav>
  )
}
