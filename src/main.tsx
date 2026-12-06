import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { uruchomSynchronizacje } from './sync/synchronizacja.ts'

// Wysyłanie kolejki do arkusza: start, powrót internetu, powrót do aplikacji, po każdym zapisie
uruchomSynchronizacje()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
