import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './wyglad/tokeny.css'
import './wyglad/czcionki.css'
import './index.css'
import './wyglad/komponenty.css'
import App from './App.tsx'
import { uruchomSynchronizacje } from './sync/synchronizacja.ts'

// Laboratorium wyglądu: tylko w `npm run dev` i tylko pod adresem z `#lab` (docs/etap-8l.md).
// `import.meta.env.DEV` jest w buildzie produkcyjnym stałą `false`, więc ta gałąź i cały katalog src/lab/
// wypadają z paczki. W laboratorium nie startuje synchronizacja – nic nie idzie do arkusza.
if (import.meta.env.DEV && location.hash.startsWith('#lab')) {
  void import('./lab/start.tsx').then((m) => m.uruchomLab())
} else {
  // Wysyłanie kolejki do arkusza: start, powrót internetu, powrót do aplikacji, po każdym zapisie
  uruchomSynchronizacje()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
