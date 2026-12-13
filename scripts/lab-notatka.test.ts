import { describe, expect, it } from 'vitest'
import { NAGLOWEK_PLIKU, czyPoprawnaNotatka, dopiszNotatke } from './lab-notatka.ts'

const N = {
  ekran: 'Historia · Lista gier',
  klasaEkranu: 'w-ekran-historia',
  element: 'button.w-przycisk.w-przycisk--maly',
  tekstElementu: 'Importuj',
  tresc: 'Przenieś ten przycisk pod listę.\nI zrób go większym.',
}
const TERAZ = new Date(2026, 11, 13, 9, 5)

describe('dopiszNotatke', () => {
  it('tworzy plik z nagłówkiem i pierwszym wpisem', () => {
    const t = dopiszNotatke(null, N, TERAZ)
    expect(t.startsWith(NAGLOWEK_PLIKU.trimEnd())).toBe(true)
    expect(t).toContain('## 2026-12-13 09:05 · Historia · Lista gier')
    expect(t).toContain('- Element: `button.w-przycisk.w-przycisk--maly` (napis: „Importuj”)')
    expect(t).toContain('> Przenieś ten przycisk pod listę.\n> I zrób go większym.')
    expect(t.endsWith('\n')).toBe(true)
  })

  it('dopisuje kolejny wpis, nie ruszając poprzednich', () => {
    const pierwszy = dopiszNotatke(null, N, TERAZ)
    const drugi = dopiszNotatke(pierwszy, { ...N, tresc: 'Druga prośba' }, new Date(2026, 11, 13, 10, 0))
    expect(drugi.startsWith(pierwszy.trimEnd())).toBe(true)
    expect(drugi).toContain('## 2026-12-13 10:00')
    expect(drugi.match(/^## /gm)).toHaveLength(2)
  })

  it('pola jednowierszowe nie wprowadzają nowych linii ani odwrotnych apostrofów', () => {
    const t = dopiszNotatke(null, { ...N, element: 'a`b\nc', tekstElementu: 'x\ny' }, TERAZ)
    expect(t).toContain("`a'b c`")
    expect(t).toContain('(napis: „x y”)')
  })
})

describe('czyPoprawnaNotatka', () => {
  it('wymaga treści i ogranicza jej długość', () => {
    expect(czyPoprawnaNotatka(N)).toBe(true)
    expect(czyPoprawnaNotatka({ ...N, tresc: '   ' })).toBe(false)
    expect(czyPoprawnaNotatka({ ...N, tresc: 'a'.repeat(2001) })).toBe(false)
    expect(czyPoprawnaNotatka({ ekran: 'x' })).toBe(false)
  })
})
