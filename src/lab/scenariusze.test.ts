import { describe, expect, it } from 'vitest'
import { DOMYSLNE, SCENARIUSZE } from './scenariusze.ts'

describe('scenariusze laboratorium', () => {
  it('identyfikatory są unikalne (zdublowany id dawałby dwie ramki i myliłby adres #lab/ekran/<id>)', () => {
    const ids = SCENARIUSZE.map((s) => s.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  })

  it('domyślnie widoczne ekrany istnieją', () => {
    expect(DOMYSLNE.filter((id) => !SCENARIUSZE.some((s) => s.id === id))).toEqual([])
  })

  it('każdy scenariusz ma ekran i tytuł (panel grupuje po ekranie)', () => {
    expect(SCENARIUSZE.filter((s) => !s.ekran || !s.tytul).map((s) => s.id)).toEqual([])
  })
})
