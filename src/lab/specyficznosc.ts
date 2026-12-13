// Specyficzność selektora CSS (a, b, c) – potrzebna, żeby inspektor wiedział, która reguła naprawdę wygrywa
// dla danego elementu. Przybliżenie wystarczające dla selektorów tej aplikacji (klasy, elementy, pseudoklasy).

export type Specyficznosc = [number, number, number]

/** Specyficzność jednego selektora (bez przecinków) */
export function specyficznosc(selektor: string): Specyficznosc {
  let a = 0
  let b = 0
  let c = 0
  let s = selektor
    .replace(/:where\([^)]*\)/g, '') // :where() ma specyficzność 0
    .replace(/:(?:not|is|has|matches)\(([^)]*)\)/g, ' $1 ') // przybliżenie: liczy się argument
  s = s.replace(/\[[^\]]*\]/g, () => (b++, ''))
  s = s.replace(/::[a-zA-Z-]+(?:\([^)]*\))?/g, () => (c++, ''))
  s = s.replace(/:[a-zA-Z-]+(?:\([^)]*\))?/g, () => (b++, ''))
  s = s.replace(/#[\w-]+/g, () => (a++, ''))
  s = s.replace(/\.[\w-]+/g, () => (b++, ''))
  for (const czlon of s.split(/[\s>+~,]+/)) if (czlon && czlon !== '*') c++
  return [a, b, c]
}

/** <0: x słabsza, 0: równe, >0: x silniejsza */
export function porownajSpecyficznosc(x: Specyficznosc, y: Specyficznosc): number {
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}
