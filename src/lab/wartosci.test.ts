import { describe, expect, it } from 'vitest'
import { rozbierzCien, rozbierzDlugosc, rozbierzKolor, zlozCien, zlozDlugosc, zlozKolor } from './wartosci.ts'

describe('kolor', () => {
  it('hex przechodzi bez zmian', () => {
    const k = rozbierzKolor('#0c4a1c')!
    expect(k).toEqual({ hex: '#0c4a1c', alfa: 1, rgba: false })
    expect(zlozKolor(k)).toBe('#0c4a1c')
  })
  it('krótki i wielkie litery', () => {
    expect(rozbierzKolor('#FA0')!.hex).toBe('#ffaa00')
  })
  it('rgba zachowuje format pliku', () => {
    const k = rozbierzKolor('rgba(255, 255, 255, 0.6)')!
    expect(k).toEqual({ hex: '#ffffff', alfa: 0.6, rgba: true })
    expect(zlozKolor(k)).toBe('rgba(255, 255, 255, 0.6)')
    expect(zlozKolor({ ...k, alfa: 0.25 })).toBe('rgba(255, 255, 255, 0.25)')
    expect(zlozKolor({ hex: '#04220b', alfa: 0.9, rgba: true })).toBe('rgba(4, 34, 11, 0.9)')
  })
  it('nie-kolor zwraca null', () => {
    expect(rozbierzKolor('18px')).toBeNull()
    expect(rozbierzKolor('red')).toBeNull()
  })
})

describe('długość', () => {
  it('px, rem, liczba bez jednostki', () => {
    expect(rozbierzDlugosc('15px')).toEqual({ liczba: 15, jednostka: 'px' })
    expect(rozbierzDlugosc('1.05rem')).toEqual({ liczba: 1.05, jednostka: 'rem' })
    expect(rozbierzDlugosc('0.6')).toEqual({ liczba: 0.6, jednostka: '' })
  })
  it('składanie bez szumu zmiennoprzecinkowego', () => {
    expect(zlozDlugosc({ liczba: 1.05, jednostka: 'rem' })).toBe('1.05rem')
    expect(zlozDlugosc({ liczba: 0.1 + 0.2, jednostka: '' })).toBe('0.3')
  })
  it('clamp() i inne złożone wartości to null', () => {
    expect(rozbierzDlugosc('clamp(16px, 8vw, 40px)')).toBeNull()
  })
})

describe('cień', () => {
  it('rozbiera i składa dokładnie jak w pliku', () => {
    for (const w of ['0 4px 14px rgba(0, 0, 0, 0.3)', '0 6px 8px rgba(0, 0, 0, 0.55)']) {
      expect(zlozCien(rozbierzCien(w)!)).toBe(w)
    }
  })
  it('wartości liczbowe', () => {
    expect(rozbierzCien('0 4px 14px rgba(0, 0, 0, 0.3)')).toEqual({ x: 0, y: 4, rozmycie: 14, kolor: 'rgba(0, 0, 0, 0.3)' })
  })
  it('cień ze spread albo kilka cieni to null (edycja tekstem)', () => {
    expect(rozbierzCien('0 0 0 2px #fff')).toBeNull()
    expect(rozbierzCien('0 1px 2px #000, 0 2px 4px #000')).toBeNull()
  })
})
