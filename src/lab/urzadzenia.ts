// Rozmiary telefonów w tablicy ekranów i uproszczone wcięcia stref bezpiecznych (px).
// Przeglądarka na komputerze nie ma notcha ani paska „home”, więc podstawiamy typowe wartości iPhone'a.
export interface Urzadzenie {
  id: string
  nazwa: string
  szer: number
  wys: number
  /** Wcięcia: góra = pasek stanu / wyspa, dół = pasek „home” */
  gora: number
  dol: number
  /** Wyspa dynamiczna (iPhone 14 Pro i nowsze) albo notch; SE ma tylko pasek stanu */
  wyspa: boolean
}

export const URZADZENIA: Urzadzenie[] = [
  { id: 'iphone', nazwa: 'iPhone 390×844', szer: 390, wys: 844, gora: 47, dol: 34, wyspa: true },
  { id: 'se', nazwa: 'SE 375×667', szer: 375, wys: 667, gora: 20, dol: 0, wyspa: false },
  { id: 'promax', nazwa: 'Pro Max 430×932', szer: 430, wys: 932, gora: 59, dol: 34, wyspa: true },
]

export const znajdzUrzadzenie = (id: string) => URZADZENIA.find((u) => u.id === id) ?? URZADZENIA[0]

/** Adres ramki: `#lab/ekran/<scenariusz>?gora=47&dol=34` – wcięcia jadą w adresie, żeby ramka mogła je ustawić */
export function adresRamki(scenariuszId: string, u: Urzadzenie): string {
  return `${location.pathname}#lab/ekran/${scenariuszId}?gora=${u.gora}&dol=${u.dol}`
}

/** Rozbiera hash na części: `#lab/ekran/id?gora=1` → { czesci: ['lab','ekran','id'], parametry } */
export function czytajHash(hash = location.hash) {
  const [sciezka, zapytanie = ''] = hash.replace(/^#/, '').split('?')
  return { czesci: sciezka.split('/'), parametry: new URLSearchParams(zapytanie) }
}
