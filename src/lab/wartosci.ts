// Rozbieranie i składanie wartości CSS z tokeny.css dla kontrolek panelu (kolor, długość, cień).
// Format wyjściowy jest taki sam jak w pliku (`#rrggbb`, `rgba(r, g, b, a)`), żeby zapis nie robił zbędnych zmian.

export interface Kolor {
  hex: string // zawsze #rrggbb małymi literami
  alfa: number // 0–1; dla zapisu hex zawsze 1
  rgba: boolean // true = w pliku jest rgba(…), czyli przezroczystość da się zmieniać
}

const dwie = (n: number) => n.toString(16).padStart(2, '0')

export function rozbierzKolor(wartosc: string): Kolor | null {
  const w = wartosc.trim().toLowerCase()
  const krotki = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(w)
  if (krotki) return { hex: `#${krotki[1]}${krotki[1]}${krotki[2]}${krotki[2]}${krotki[3]}${krotki[3]}`, alfa: 1, rgba: false }
  if (/^#[0-9a-f]{6}$/.test(w)) return { hex: w, alfa: 1, rgba: false }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(w)
  if (!rgb) return null
  const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map((x) => Math.min(255, Number(x)))
  return { hex: `#${dwie(r)}${dwie(g)}${dwie(b)}`, alfa: rgb[4] === undefined ? 1 : Math.min(1, Number(rgb[4])), rgba: true }
}

export function zlozKolor({ hex, alfa, rgba }: Kolor): string {
  if (!rgba) return hex
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${Number(alfa.toFixed(2))})`
}

export interface Dlugosc {
  liczba: number
  jednostka: string // "px", "rem", "em", "%" albo "" (liczba bez jednostki)
}

export function rozbierzDlugosc(wartosc: string): Dlugosc | null {
  const m = /^(-?\d*\.?\d+)(px|rem|em|%)?$/.exec(wartosc.trim())
  return m ? { liczba: Number(m[1]), jednostka: m[2] ?? '' } : null
}

export const zlozDlugosc = ({ liczba, jednostka }: Dlugosc): string => `${Number(liczba.toFixed(3))}${jednostka}`

export interface Cien {
  x: number
  y: number
  rozmycie: number
  kolor: string // jak w pliku: #… albo rgba(…)
}

/** Cień bez „spread”: `0 4px 14px rgba(0, 0, 0, 0.3)` (tak samo parametry drop-shadow pod logo) */
export function rozbierzCien(wartosc: string): Cien | null {
  const m = /^(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?\s+([\d.]+)(?:px)?\s+((?:#[0-9a-fA-F]{3,6})|rgba?\([^)]*\))$/.exec(wartosc.trim())
  return m ? { x: Number(m[1]), y: Number(m[2]), rozmycie: Number(m[3]), kolor: m[4] } : null
}

const px = (n: number) => (n === 0 ? '0' : `${n}px`)
export const zlozCien = ({ x, y, rozmycie, kolor }: Cien): string => `${px(x)} ${px(y)} ${px(rozmycie)} ${kolor}`
