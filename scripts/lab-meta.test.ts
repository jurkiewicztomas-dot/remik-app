import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { czytajTokeny } from './lab-tokeny.ts'
import { rozbierzCien, rozbierzDlugosc, rozbierzKolor } from '../src/lab/wartosci.ts'
import { CZCIONKI, GRUPY, META } from '../src/lab/tokenyMeta.ts'

const tokeny = czytajTokeny(readFileSync(new URL('../src/wyglad/tokeny.css', import.meta.url), 'utf-8'))

describe('opisy tokenów w panelu', () => {
  it('każdy token z tokeny.css ma opis (nowy token trzeba dopisać w tokenyMeta.ts)', () => {
    const bezOpisu = tokeny.filter((t) => !META.some((m) => `--${m.nazwa}` === t.nazwa)).map((t) => t.nazwa)
    expect(bezOpisu).toEqual([])
  })

  it('każdy opis dotyczy istniejącego tokenu, bez powtórzeń', () => {
    const nazwy = META.map((m) => `--${m.nazwa}`)
    expect(nazwy.filter((n) => !tokeny.some((t) => t.nazwa === n))).toEqual([])
    expect(new Set(nazwy).size).toBe(nazwy.length)
  })

  it('grupa każdego opisu jest na liście grup', () => {
    expect(META.filter((m) => !GRUPY.includes(m.grupa)).map((m) => m.nazwa)).toEqual([])
  })

  it('wartość w pliku pasuje do rodzaju kontrolki (inaczej panel pokaże zwykłe pole tekstowe)', () => {
    const zle = META.filter((m) => {
      const w = tokeny.find((t) => t.nazwa === `--${m.nazwa}`)!.wartosc
      if (m.typ === 'kolor') return !rozbierzKolor(w)
      if (m.typ === 'cien') return !rozbierzCien(w)
      if (m.typ === 'dlugosc' || m.typ === 'liczba') return !rozbierzDlugosc(w)
      return !CZCIONKI.some((c) => c.wartosc === w) // czcionka spoza listy to nie błąd, ale warto o tym wiedzieć
    })
    expect(zle.map((m) => m.nazwa)).toEqual([])
  })
})
