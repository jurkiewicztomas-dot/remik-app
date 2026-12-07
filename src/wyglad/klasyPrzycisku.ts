// Hierarchia przycisków ze specyfikacji (rozdz. 8). Osobny plik, bo używają jej <button> i <label>.
export type WariantPrzycisku = 'glowny' | 'drugorzedny' | 'niebezpieczny' | 'maly' | 'ikona'

export const klasyPrzycisku = (wariant: WariantPrzycisku, dodatkowe?: string) =>
  ['w-przycisk', `w-przycisk--${wariant}`, dodatkowe].filter(Boolean).join(' ')
