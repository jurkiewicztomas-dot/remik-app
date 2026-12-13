// Wejście Laboratorium wyglądu (tylko `npm run dev`, adres z `#lab`). Ładowane dynamicznie z main.tsx
// pod `import.meta.env.DEV`, więc nie trafia do buildu na GitHub Pages.
//   #lab                       → tablica ekranów (ramki obok siebie)
//   #lab/ekran/<scenariusz>    → jeden ekran aplikacji na fikcyjnych danych (to ładują ramki)
import { createRoot } from 'react-dom/client'
import './lab.css'
import { podlaczTokeny } from './kanal.ts'
import { znajdzScenariusz } from './scenariusze.ts'
import { czytajHash } from './urzadzenia.ts'

export async function uruchomLab(): Promise<void> {
  const korzen = createRoot(document.getElementById('root')!)
  const { czesci } = czytajHash()

  if (czesci[1] === 'ekran') {
    const scenariusz = znajdzScenariusz(czesci[2] ?? '')
    if (!scenariusz) {
      korzen.render(<p className="lab-blad-kroku">Nieznany scenariusz: {czesci[2]}</p>)
      return
    }
    podlaczTokeny() // zmiany tokenów z panelu tablicy działają też tu
    // Baza w pamięci MUSI być podstawiona, zanim aplikacja po raz pierwszy otworzy IndexedDB
    await import('fake-indexeddb/auto')
    const { default: RamkaEkranu } = await import('./RamkaEkranu.tsx')
    korzen.render(<RamkaEkranu scenariusz={scenariusz} />)
    return
  }

  const { default: Tablica } = await import('./Tablica.tsx')
  korzen.render(<Tablica />)
}
