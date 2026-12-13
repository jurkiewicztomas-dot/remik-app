import { describe, expect, it } from 'vitest'
import { NAGLOWEK_ZMIAN, zastosujZmianyStylu } from './lab-style.ts'

const PLIK = `/* Nagłówek pliku */
.w-karta {
  padding: 16px; /* wewnętrzny margines */
  color: var(--zielen-tekst);
}

.w-przycisk--glowny,
.w-przycisk--niebezpieczny {
  min-height: 56px;
}

@media (prefers-reduced-motion: reduce) {
  .w-karta {
    padding: 1px;
  }
}

.w-karta {
  gap: 8px;
}
`

const z = (selektor: string, wlasciwosc: string, wartosc: string) => ({ selektor, wlasciwosc, wartosc })

describe('zastosujZmianyStylu', () => {
  it('zmienia istniejącą deklarację w miejscu i zachowuje komentarze', () => {
    const w = zastosujZmianyStylu(PLIK, [z('.w-karta', 'color', 'var(--granat)')])
    expect(w.css).toBe(PLIK.replace('color: var(--zielen-tekst)', 'color: var(--granat)'))
    expect(w).toMatchObject({ zmienione: 1, nowe: 0 })
  })

  it('przy dwóch regułach o tym samym selektorze zmienia tę, która ustawia właściwość (ostatnią)', () => {
    const w = zastosujZmianyStylu(PLIK, [z('.w-karta', 'gap', 'var(--odstep-duzy)')])
    expect(w.css).toBe(PLIK.replace('gap: 8px;', 'gap: var(--odstep-duzy);'))
  })

  it('nie rusza reguły wewnątrz @media', () => {
    const w = zastosujZmianyStylu(PLIK, [z('.w-karta', 'padding-top', '4px')])
    expect(w.css).toContain('@media (prefers-reduced-motion: reduce) {\n  .w-karta {\n    padding: 1px;\n  }\n}')
    expect(w.css).toContain('padding-top: 4px;')
  })

  it('brakującą deklarację dopisuje na końcu istniejącej reguły (ostatniej o tym selektorze)', () => {
    const w = zastosujZmianyStylu(PLIK, [z('.w-karta', 'border-radius', '8px')])
    expect(w.css).toContain('.w-karta {\n  gap: 8px;\n  border-radius: 8px;\n}')
    expect(w.zmienione).toBe(1)
  })

  it('rozpoznaje selektor z listy mimo innych spacji i końców linii', () => {
    const w = zastosujZmianyStylu(PLIK, [z('.w-przycisk--glowny, .w-przycisk--niebezpieczny', 'min-height', '60px')])
    expect(w.css).toContain('  min-height: 60px;')
    expect(w.nowe).toBe(0)
  })

  it('nowy selektor: reguła na końcu pliku pod jednym nagłówkiem', () => {
    const w = zastosujZmianyStylu(PLIK, [
      z('.w-ekran-historia .w-karta', 'padding-top', '20px'),
      z('.w-ekran-historia .w-karta', 'padding-left', '4px'),
      z('.w-ekran-start .w-chip', 'order', '2'),
    ])
    expect(w).toMatchObject({ nowe: 2, zmienione: 1 }) // dwie nowe reguły; druga właściwość trafiła do świeżej reguły
    expect(w.css.split(NAGLOWEK_ZMIAN)).toHaveLength(2)
    expect(
      w.css.endsWith(
        `\n\n.w-ekran-historia .w-karta {\n  padding-top: 20px;\n  padding-left: 4px;\n}\n\n.w-ekran-start .w-chip {\n  order: 2;\n}\n`,
      ),
    ).toBe(true)
    expect(w.css.startsWith(PLIK.trimEnd())).toBe(true)
  })

  it('bez zmian zwraca ten sam tekst', () => {
    expect(zastosujZmianyStylu(PLIK, []).css).toBe(PLIK)
  })

  it('odrzuca niedozwolone właściwości, selektory i wartości (nic nie jest zapisywane)', () => {
    const zle = [
      z('.w-karta', 'position', 'fixed'),
      z('.w-karta', 'color', '#ff0000'),
      z('.w-karta', 'color', 'red'),
      z('.w-karta', 'padding-top', '1px; } body { display: none'),
      z('body', 'color', 'var(--bialy)'),
      z('.w-karta{}', 'color', 'var(--bialy)'),
    ]
    for (const x of zle) expect(() => zastosujZmianyStylu(PLIK, [x])).toThrow()
    expect(() => zastosujZmianyStylu(PLIK, [z('.w-karta', 'color', 'var(--granat)'), z('.w-karta', 'position', 'fixed')])).toThrow()
  })
})
