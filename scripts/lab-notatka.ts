// Notatka do elementu (etap 8L, krok L3): prośby o zmiany układu, których edytor stylów nie zrobi
// (przeniesienie elementu, nowy element). Wpis trafia do docs/design/prosby-ukladu.md, skąd właściciel
// wkleja go do Claude Code. Logika czysta (tekst → tekst).

export interface Notatka {
  ekran: string // np. „Historia · Lista gier”
  klasaEkranu: string // np. „w-ekran-historia”
  element: string // np. „button.w-przycisk.w-przycisk--maly”
  tekstElementu: string // widoczny napis elementu
  tresc: string
}

export const NAGLOWEK_PLIKU = `# Prośby o zmiany układu

Wpisy dopisuje przycisk „Notatka do elementu” w Laboratorium wyglądu (etap 8L). To zmiany, których edytor stylów
nie zrobi (przeniesienie elementu do innego kontenera, nowy element). Wklej wybrane wpisy do Claude Code.
`

const MAX_POLE = 200
const MAX_TRESC = 2000

/** Pole jednowierszowe: bez końców linii i znaków, które psują Markdown w jednej linii */
function jednaLinia(tekst: string): string {
  return tekst.replace(/[\r\n\t]+/g, ' ').replace(/`/g, "'").trim().slice(0, MAX_POLE)
}

export function czyPoprawnaNotatka(n: Partial<Notatka>): n is Notatka {
  return (
    [n.ekran, n.klasaEkranu, n.element, n.tekstElementu, n.tresc].every((p) => typeof p === 'string') &&
    n.tresc!.trim().length > 0 &&
    n.tresc!.length <= MAX_TRESC
  )
}

const dwie = (n: number) => String(n).padStart(2, '0')

/** Dopisuje wpis na końcu pliku (tworzy plik z nagłówkiem, gdy go nie ma, czyli `istniejacy === null`) */
export function dopiszNotatke(istniejacy: string | null, n: Notatka, teraz: Date): string {
  const czas = `${teraz.getFullYear()}-${dwie(teraz.getMonth() + 1)}-${dwie(teraz.getDate())} ${dwie(teraz.getHours())}:${dwie(teraz.getMinutes())}`
  const tresc = n.tresc
    .replace(/\r/g, '')
    .trim()
    .split('\n')
    .map((linia) => `> ${linia}`)
    .join('\n')
  const tekst = jednaLinia(n.tekstElementu)
  const wpis = [
    `## ${czas} · ${jednaLinia(n.ekran)}`,
    '',
    `- Ekran (klasa): \`${jednaLinia(n.klasaEkranu)}\``,
    `- Element: \`${jednaLinia(n.element)}\`${tekst ? ` (napis: „${tekst}”)` : ''}`,
    '- Prośba:',
    '',
    tresc,
    '',
  ].join('\n')
  const baza = (istniejacy ?? NAGLOWEK_PLIKU).replace(/\s+$/, '')
  return `${baza}\n\n${wpis}`
}
