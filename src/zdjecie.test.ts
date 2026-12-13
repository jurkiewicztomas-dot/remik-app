import { describe, expect, it } from 'vitest'
import { wymiaryPoZmniejszeniu } from './zdjecie.ts'

describe('wymiaryPoZmniejszeniu', () => {
  it('zmniejsza dłuższy bok do 1600 px, w pionie i w poziomie', () => {
    expect(wymiaryPoZmniejszeniu(4032, 3024)).toEqual({ szerokosc: 1600, wysokosc: 1200 })
    expect(wymiaryPoZmniejszeniu(3024, 4032)).toEqual({ szerokosc: 1200, wysokosc: 1600 })
  })

  it('nie powiększa małego zdjęcia', () => {
    expect(wymiaryPoZmniejszeniu(800, 600)).toEqual({ szerokosc: 800, wysokosc: 600 })
  })
})
