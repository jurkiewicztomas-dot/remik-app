// „Wyczyść dane” (docs/synchronizacja.md, rozdział 5): słowo, które trzeba wpisać,
// żeby usunąć dane mimo niewysłanych zmian.
export const SLOWO_POTWIERDZENIA = 'USUŃ'

/** USUŃ albo USUN, wielkość liter bez znaczenia (klawiatura telefonu bywa kapryśna) */
export function czyPotwierdzenieUsuniecia(tekst: string): boolean {
  const t = tekst.trim().toLocaleUpperCase('pl-PL')
  return t === 'USUŃ' || t === 'USUN'
}
