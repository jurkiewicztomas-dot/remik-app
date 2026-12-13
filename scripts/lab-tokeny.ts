// Odczyt i zapis tokenów z src/wyglad/tokeny.css dla Laboratorium wyglądu (etap 8L, krok L2).
// Logika czysta (tekst → tekst), bez serwera – używa jej wtyczka Vite (scripts/lab-wtyczka.ts) i testy.
// PostCSS zachowuje komentarze, wcięcia i kolejność: zmieniamy tylko wartość wskazanej deklaracji.
import postcss from 'postcss'
import type { Declaration, Root } from 'postcss'

export interface TokenZPliku {
  nazwa: string // z dwoma myślnikami, np. "--czerwien"
  wartosc: string
}

const NAZWA = /^--[a-z0-9-]+$/

/** Wartość trafia do pliku CSS, więc odrzucamy wszystko, co mogłoby wyjść poza jedną deklarację */
export function czyBezpiecznaWartosc(wartosc: string): boolean {
  return (
    wartosc.trim().length > 0 &&
    wartosc.length <= 200 &&
    !/[;{}\\<>]|\/\*|\*\/|url\(|@import|expression\(/i.test(wartosc) &&
    !/[\r\n]/.test(wartosc)
  )
}

function tokenyZKorzenia(root: Root): Declaration[] {
  const wynik: Declaration[] = []
  root.walkRules(':root', (regula) => {
    regula.each((wezel) => {
      if (wezel.type === 'decl' && wezel.prop.startsWith('--')) wynik.push(wezel)
    })
  })
  return wynik
}

export function czytajTokeny(css: string): TokenZPliku[] {
  return tokenyZKorzenia(postcss.parse(css)).map((d) => ({ nazwa: d.prop, wartosc: d.value }))
}

/**
 * Zwraca nowy tekst pliku z podmienionymi wartościami. Rzuca błąd (i nic nie zwraca), gdy token nie istnieje
 * w `:root` albo wartość jest niebezpieczna – wtedy plik zostaje nietknięty (zapis jest „wszystko albo nic”).
 */
export function zapiszTokeny(css: string, zmiany: Record<string, string>): string {
  const root = postcss.parse(css)
  const deklaracje = new Map(tokenyZKorzenia(root).map((d) => [d.prop, d]))
  for (const [nazwa, wartosc] of Object.entries(zmiany)) {
    if (!NAZWA.test(nazwa)) throw new Error(`Niepoprawna nazwa tokenu: ${nazwa}`)
    const deklaracja = deklaracje.get(nazwa)
    if (!deklaracja) throw new Error(`Brak tokenu ${nazwa} w tokeny.css`)
    if (!czyBezpiecznaWartosc(wartosc)) throw new Error(`Niedozwolona wartość tokenu ${nazwa}`)
    deklaracja.value = wartosc.trim()
  }
  return root.toString()
}
