import { describe, expect, it } from 'vitest'
import { czyDozwolonySelektor, czyDozwolonaWartosc, dzielSelektory, normalizujSelektor, wybierzRegule, zawezDoEkranu } from './wlasciwosci.ts'
import { porownajSpecyficznosc, specyficznosc } from './specyficznosc.ts'

describe('specyficznosc', () => {
  it('klasy, elementy, pseudo', () => {
    expect(specyficznosc('.w-karta')).toEqual([0, 1, 0])
    expect(specyficznosc('.w-karta.w-kafelek')).toEqual([0, 2, 0])
    expect(specyficznosc('.w-tabela table')).toEqual([0, 1, 1])
    expect(specyficznosc('.w-pole:disabled')).toEqual([0, 2, 0])
    expect(specyficznosc('.w-tlo::after')).toEqual([0, 1, 1])
    expect(specyficznosc('#a .b > li')).toEqual([1, 1, 1])
    expect(specyficznosc('h1')).toEqual([0, 0, 1])
    expect(specyficznosc('*')).toEqual([0, 0, 0])
    expect(specyficznosc('input[type="date"]')).toEqual([0, 1, 1])
  })
  it(':not liczy argument, :where jest zerowe', () => {
    expect(specyficznosc('.a:not(.b)')).toEqual([0, 2, 0])
    expect(specyficznosc('.a:where(.b)')).toEqual([0, 1, 0])
  })
  it('porównywanie', () => {
    expect(porownajSpecyficznosc([0, 2, 0], [0, 1, 5])).toBeGreaterThan(0)
    expect(porownajSpecyficznosc([0, 1, 0], [0, 1, 0])).toBe(0)
    expect(porownajSpecyficznosc([0, 0, 9], [0, 1, 0])).toBeLessThan(0)
  })
})

describe('selektory', () => {
  it('normalizacja ujednolica spacje i przecinki z CSSOM i z pliku', () => {
    expect(normalizujSelektor('.a,\n.b > .c')).toBe('.a,.b>.c')
    expect(normalizujSelektor('.a, .b')).toBe(normalizujSelektor('.a,\n.b'))
    expect(normalizujSelektor('  .a   .b ')).toBe('.a .b')
  })
  it('dzielenie pomija przecinki w nawiasach', () => {
    expect(dzielSelektory('.a, .b:is(.c, .d), .e')).toEqual(['.a', '.b:is(.c, .d)', '.e'])
  })
  it('zawężanie do ekranu dotyczy każdej części listy', () => {
    expect(zawezDoEkranu('.w-a, .w-b > li', 'w-ekran-x')).toBe('.w-ekran-x .w-a,.w-ekran-x .w-b>li')
  })
  it('dozwolone tylko selektory klas aplikacji', () => {
    expect(czyDozwolonySelektor('.w-karta')).toBe(true)
    expect(czyDozwolonySelektor('.w-ekran-historia .w-karta,.w-ekran-historia .w-chip')).toBe(true)
    expect(czyDozwolonySelektor('.ekran')).toBe(true)
    for (const zle of ['body', 'h1', '.w-a{color:red}', '.w-a; x', '.w-a /* x */', '@media x', '', '.inna-klasa']) {
      expect(czyDozwolonySelektor(zle)).toBe(false)
    }
  })
})

describe('wartości', () => {
  it('kolory tylko z tokenów albo słowa kluczowe', () => {
    expect(czyDozwolonaWartosc('color', 'var(--bialy)')).toBe(true)
    expect(czyDozwolonaWartosc('background-color', 'transparent')).toBe(true)
    expect(czyDozwolonaWartosc('color', '#fff')).toBe(false)
    expect(czyDozwolonaWartosc('color', 'rgba(0, 0, 0, 0.5)')).toBe(false)
    expect(czyDozwolonaWartosc('color', 'red')).toBe(false)
  })
  it('długości, tokeny i auto', () => {
    expect(czyDozwolonaWartosc('padding-top', '12px')).toBe(true)
    expect(czyDozwolonaWartosc('padding-top', 'var(--odstep)')).toBe(true)
    expect(czyDozwolonaWartosc('padding-top', 'auto')).toBe(false)
    expect(czyDozwolonaWartosc('margin-top', 'auto')).toBe(true)
    expect(czyDozwolonaWartosc('gap', '1.5rem')).toBe(true)
    expect(czyDozwolonaWartosc('width', 'clamp(72px, 23.8vw, 96px)')).toBe(true)
    expect(czyDozwolonaWartosc('gap', '12px; color: red')).toBe(false)
    expect(czyDozwolonaWartosc('gap', 'url(x)')).toBe(false)
  })
  it('wybór, liczba, cień, czcionka', () => {
    expect(czyDozwolonaWartosc('flex-direction', 'column')).toBe(true)
    expect(czyDozwolonaWartosc('flex-direction', 'diagonal')).toBe(false)
    expect(czyDozwolonaWartosc('order', '-1')).toBe(true)
    expect(czyDozwolonaWartosc('order', '1.5')).toBe(false)
    expect(czyDozwolonaWartosc('box-shadow', 'var(--cien-logo)')).toBe(true)
    expect(czyDozwolonaWartosc('box-shadow', '0 4px 14px var(--granat)')).toBe(true)
    expect(czyDozwolonaWartosc('box-shadow', '0 4px 14px rgba(0,0,0,.3)')).toBe(false)
    expect(czyDozwolonaWartosc('font-family', 'var(--czcionka-tresc)')).toBe(true)
    expect(czyDozwolonaWartosc('font-family', 'Comic Sans MS')).toBe(false)
  })
  it('nieznana właściwość jest odrzucana', () => {
    expect(czyDozwolonaWartosc('position', 'fixed')).toBe(false)
    expect(czyDozwolonaWartosc('background-image', 'none')).toBe(false)
  })
})

describe('wybierzRegule', () => {
  it('brak reguł → null (nowa reguła)', () => expect(wybierzRegule([])).toBeNull())
  it('ostatnia, która ustawia właściwość', () => expect(wybierzRegule([{ ma: true }, { ma: true }, { ma: false }])).toBe(1))
  it('żadna nie ustawia → ostatnia w ogóle', () => expect(wybierzRegule([{ ma: false }, { ma: false }])).toBe(1))
})
