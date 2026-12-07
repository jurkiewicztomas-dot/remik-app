// Skrót listy przy remisie: „do 3 imion, potem +N” – wspólny dla rekordów, kafelków i kart.

/** Tyle pozycji pokazujemy przy remisie; reszta to „+N” */
const LIMIT = 3

/** Lista skrócona do `LIMIT` pozycji i liczba tych, które się nie zmieściły */
export interface Skrocona<T> {
  lista: T[]
  reszta: number
}

export const skroc = <T>(wszystkie: T[]): Skrocona<T> => ({
  lista: wszystkie.slice(0, LIMIT),
  reszta: Math.max(0, wszystkie.length - LIMIT),
})
