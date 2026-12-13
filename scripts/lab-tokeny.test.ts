import { describe, expect, it } from 'vitest'
import { czyBezpiecznaWartosc, czytajTokeny, zapiszTokeny } from './lab-tokeny.ts'

const PLIK = `/* Nagłówek pliku */
:root {
  /* Kolory */
  --czerwien: #b81d18;
  --bialy-60: rgba(255, 255, 255, 0.6); /* komentarz przy tokenie */
  --promien-karty: 18px;

  --czcionka-tresc: -apple-system, system-ui, 'Segoe UI', sans-serif;
}

.inne {
  --lokalny: 1px;
  color: var(--czerwien);
}
`

describe('czytajTokeny', () => {
  it('czyta tylko tokeny z :root, w kolejności z pliku', () => {
    expect(czytajTokeny(PLIK)).toEqual([
      { nazwa: '--czerwien', wartosc: '#b81d18' },
      { nazwa: '--bialy-60', wartosc: 'rgba(255, 255, 255, 0.6)' },
      { nazwa: '--promien-karty', wartosc: '18px' },
      { nazwa: '--czcionka-tresc', wartosc: "-apple-system, system-ui, 'Segoe UI', sans-serif" },
    ])
  })
})

describe('zapiszTokeny', () => {
  it('zmienia tylko wskazane wartości i zostawia komentarze, formatowanie i inne reguły', () => {
    const wynik = zapiszTokeny(PLIK, { '--czerwien': '#112233', '--promien-karty': '24px' })
    expect(wynik).toBe(PLIK.replace('#b81d18', '#112233').replace('18px', '24px'))
  })

  it('zachowuje komentarz stojący za wartością', () => {
    expect(zapiszTokeny(PLIK, { '--bialy-60': 'rgba(255, 255, 255, 0.5)' })).toContain(
      'rgba(255, 255, 255, 0.5); /* komentarz przy tokenie */',
    )
  })

  it('bez zmian zwraca ten sam tekst', () => {
    expect(zapiszTokeny(PLIK, {})).toBe(PLIK)
  })

  it('nie rusza zmiennych spoza :root', () => {
    expect(() => zapiszTokeny(PLIK, { '--lokalny': '2px' })).toThrow(/Brak tokenu/)
  })

  it('odrzuca nieznany token i niepoprawną nazwę', () => {
    expect(() => zapiszTokeny(PLIK, { '--nie-ma': '1px' })).toThrow(/Brak tokenu/)
    expect(() => zapiszTokeny(PLIK, { 'color': 'red' })).toThrow(/Niepoprawna nazwa/)
  })

  it('odrzuca wartości, które wyszłyby poza deklarację', () => {
    for (const zla of ['red; } body { display: none', 'url(http://x)', '1px /* x */', '', '   ', 'a'.repeat(201)]) {
      expect(() => zapiszTokeny(PLIK, { '--czerwien': zla })).toThrow(/Niedozwolona/)
    }
  })

  it('jedna zła zmiana wstrzymuje całość (nic nie jest zwracane)', () => {
    expect(() => zapiszTokeny(PLIK, { '--czerwien': '#111111', '--nie-ma': '1px' })).toThrow()
  })
})

describe('czyBezpiecznaWartosc', () => {
  it('przepuszcza zwykłe wartości CSS', () => {
    for (const ok of ['#fff', 'rgba(0, 0, 0, 0.3)', '0 4px 14px rgba(0, 0, 0, 0.3)', "'Roboto Condensed', system-ui", '1.05rem', 'clamp(16px, 8vw, 40px)']) {
      expect(czyBezpiecznaWartosc(ok)).toBe(true)
    }
  })
})
