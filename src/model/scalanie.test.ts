import { describe, expect, it } from 'vitest'
import { czyNadpisac, czyNowszy, sprawdzPlikImportu } from './scalanie.ts'

describe('czyNadpisac – reguła wczytywania importu', () => {
  const rekord = (zmieniono: string) => ({ zmieniono })

  it('wstawia, gdy lokalnego rekordu nie ma', () => {
    expect(czyNadpisac(undefined, rekord('2024-03-01T12:00:00.000Z'))).toBe(true)
  })

  it('nadpisuje, gdy rekord z pliku jest nowszy', () => {
    expect(czyNadpisac(rekord('2024-03-01T12:00:00.000Z'), rekord('2024-03-02T12:00:00.000Z'))).toBe(true)
  })

  it('nadpisuje przy równym "zmieniono" (ponowny import tego samego pliku)', () => {
    expect(czyNadpisac(rekord('2024-03-01T12:00:00.000Z'), rekord('2024-03-01T12:00:00.000Z'))).toBe(true)
  })

  it('NIE nadpisuje, gdy rekord z pliku jest starszy (lokalna zmiana zostaje)', () => {
    expect(czyNadpisac(rekord('2024-03-05T08:30:00.000Z'), rekord('2024-03-01T12:00:00.000Z'))).toBe(false)
  })

  it('porównuje czas, a nie tekst (różny zapis milisekund)', () => {
    expect(czyNadpisac(rekord('2024-03-01T12:00:00.5Z'), rekord('2024-03-01T12:00:00.000Z'))).toBe(false)
  })
})

describe('czyNowszy – reguła pobierania z arkusza', () => {
  const rekord = (zmieniono: string) => ({ zmieniono })

  it('wstawia, gdy lokalnego rekordu nie ma', () => {
    expect(czyNowszy(undefined, rekord('2024-03-01T12:00:00.000Z'))).toBe(true)
  })

  it('nadpisuje tylko ścisłe nowszym', () => {
    expect(czyNowszy(rekord('2024-03-01T12:00:00.000Z'), rekord('2024-03-02T12:00:00.000Z'))).toBe(true)
    expect(czyNowszy(rekord('2024-03-01T12:00:00.000Z'), rekord('2024-03-01T12:00:00.000Z'))).toBe(false)
  })

  it('nie nadpisuje lokalnej, nowszej zmiany (jeszcze niewysłanej)', () => {
    expect(czyNowszy(rekord('2024-03-05T08:30:00.000Z'), rekord('2024-03-01T12:00:00.000Z'))).toBe(false)
  })

  it('porównuje czas, a nie tekst', () => {
    expect(czyNowszy(rekord('2024-03-01T12:00:00.5Z'), rekord('2024-03-01T12:00:00.000Z'))).toBe(false)
  })
})

describe('sprawdzPlikImportu', () => {
  const pusteDane = {
    grupy: [], gracze: [], grupaGracze: [], lokalizacje: [], gry: [], graGracze: [], rundyWyniki: [],
  }

  it('przyjmuje poprawny plik', () => {
    const plik = { format: 'remik-import', wersja: 1, wygenerowano: '', zrodla: [], dane: pusteDane }
    expect(sprawdzPlikImportu(plik)).toBe(plik)
  })

  it('odrzuca nieznaną wersję', () => {
    expect(() => sprawdzPlikImportu({ format: 'remik-import', wersja: 2, dane: pusteDane })).toThrow(/wersja/)
  })

  it('odrzuca inny plik JSON', () => {
    expect(() => sprawdzPlikImportu({ cos: 1 })).toThrow(/remik-import/)
  })

  it('odrzuca plik bez tabeli', () => {
    expect(() => sprawdzPlikImportu({ format: 'remik-import', wersja: 1, dane: {} })).toThrow(/grupy/)
  })
})
