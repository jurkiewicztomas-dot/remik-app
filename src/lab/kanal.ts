// Kanał między tablicą (panel) a ramkami: panel wysyła WSZYSTKIE niezapisane wartości tokenów,
// ramka (i każde okno otwarte przyciskiem ↗) ustawia je jako zmienne CSS na <html>, co przebija tokeny z pliku.
export const NAZWA_KANALU = 'lab-tokeny'

export type Wiadomosc = { t: 'ustaw'; wartosci: Record<string, string> } | { t: 'pytaj' }

/** Wywoływane w ramce: nasłuchuje zmian i od razu prosi tablicę o aktualny stan (ramka mogła dopiero się załadować) */
export function podlaczTokeny(): void {
  const kanal = new BroadcastChannel(NAZWA_KANALU)
  let ustawione = new Set<string>()
  kanal.onmessage = (e: MessageEvent<Wiadomosc>) => {
    if (e.data.t !== 'ustaw') return
    const style = document.documentElement.style
    for (const nazwa of ustawione) if (!(nazwa in e.data.wartosci)) style.removeProperty(nazwa)
    for (const [nazwa, wartosc] of Object.entries(e.data.wartosci)) style.setProperty(nazwa, wartosc)
    ustawione = new Set(Object.keys(e.data.wartosci))
  }
  kanal.postMessage({ t: 'pytaj' } satisfies Wiadomosc)
}
