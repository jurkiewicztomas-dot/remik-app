import { describe, expect, it } from 'vitest'
import {
  BladApi,
  czyOstrzecOZegarze,
  odczytajKarty,
  oczyscKlucz,
  odczytajOdpowiedz,
  ping,
  roznicaZegarow,
  sprawdzPing,
  uwagaDoAdresu,
  wyslijZapytanie,
} from './api.ts'
import type { OpcjeZapytania, Ustawienia } from './api.ts'

// Fikcyjne dane – żaden prawdziwy adres ani klucz
const USTAWIENIA: Ustawienia = {
  adresApi: 'https://script.google.com/macros/s/TESTOWY_ID/exec',
  klucz: 'abcd-efgh-jkmn-pqrs-tvwx-yz01-2345-6789',
}
const URZADZENIE = 'ur_k2m9xqa4dp'

/** Atrapa fetch: zwraca podaną odpowiedź i zapamiętuje, co wysłano */
function atrapaFetch(tresc: string, status = 200) {
  const wyslane: { adres: string; init: RequestInit }[] = []
  const fetchFn: OpcjeZapytania['fetchFn'] = async (adres, init) => {
    wyslane.push({ adres, init })
    return new Response(tresc, { status })
  }
  return { fetchFn, wyslane }
}

describe('odczytajOdpowiedz', () => {
  it('strona HTML (np. logowanie Google) = błąd', () => {
    expect(() => odczytajOdpowiedz('<!DOCTYPE html><html>Zaloguj się</html>')).toThrow(/HTML/)
  })

  it('niepoprawny JSON, pusta odpowiedź i tablica = błąd', () => {
    expect(() => odczytajOdpowiedz('{"ok":tru')).toThrow(BladApi)
    expect(() => odczytajOdpowiedz('')).toThrow(BladApi)
    expect(() => odczytajOdpowiedz('[1,2]')).toThrow(BladApi)
  })

  it('ok:false = błąd z opisem serwera', () => {
    expect(() => odczytajOdpowiedz('{"ok":false,"blad":"Nieprawidłowy klucz."}')).toThrow(
      'Serwer: Nieprawidłowy klucz.',
    )
  })

  it('brak pola ok albo ok inne niż true = błąd', () => {
    expect(() => odczytajOdpowiedz('{"arkusz":"Remik TEST"}')).toThrow(BladApi)
    expect(() => odczytajOdpowiedz('{"ok":"true"}')).toThrow(BladApi)
  })

  it('ok:true = obiekt odpowiedzi', () => {
    expect(odczytajOdpowiedz(' {"ok":true,"arkusz":"Remik TEST"} ')).toEqual({
      ok: true,
      arkusz: 'Remik TEST',
    })
  })
})

describe('zegar', () => {
  it('różnica liczona względem środka zapytania', () => {
    // wysłano 1000, odebrano 3000 → środek 2000; serwer 2500 → telefon spóźnia się o 500 ms
    expect(roznicaZegarow(2500, 1000, 3000)).toBe(500)
  })

  it('ostrzeżenie dopiero powyżej 2 minut (w obie strony)', () => {
    expect(czyOstrzecOZegarze(60_000)).toBe(false)
    expect(czyOstrzecOZegarze(120_000)).toBe(false)
    expect(czyOstrzecOZegarze(180_000)).toBe(true)
    expect(czyOstrzecOZegarze(-180_000)).toBe(true)
  })
})

describe('sprawdzPing', () => {
  const t = Date.parse('2026-12-06T10:00:00.000Z')

  it('poprawna odpowiedź → nazwa arkusza i różnica zegarów', () => {
    const w = sprawdzPing({ ok: true, arkusz: 'Remik TEST', czasSerwera: '2026-12-06T10:03:00.000Z' }, t, t)
    expect(w).toEqual({
      arkusz: 'Remik TEST',
      czasSerwera: '2026-12-06T10:03:00.000Z',
      roznicaZegarowMs: 180_000,
    })
  })

  it('brak nazwy arkusza albo czasu = błąd', () => {
    expect(() => sprawdzPing({ ok: true, czasSerwera: '2026-12-06T10:00:00.000Z' }, t, t)).toThrow(BladApi)
    expect(() => sprawdzPing({ ok: true, arkusz: 'Remik TEST', czasSerwera: 'wczoraj' }, t, t)).toThrow(BladApi)
  })
})

describe('wyslijZapytanie', () => {
  it('wysyła POST text/plain, klucz w treści (nie w adresie)', async () => {
    const { fetchFn, wyslane } = atrapaFetch('{"ok":true}')
    await wyslijZapytanie(USTAWIENIA, URZADZENIE, 'ping', null, { fetchFn })

    expect(wyslane).toHaveLength(1)
    const { adres, init } = wyslane[0]
    expect(adres).toBe(USTAWIENIA.adresApi)
    expect(adres).not.toContain(USTAWIENIA.klucz)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' })
    expect(JSON.parse(init.body as string)).toEqual({
      wersja: 1,
      klucz: USTAWIENIA.klucz,
      urzadzenie: URZADZENIE,
      akcja: 'ping',
      dane: null,
    })
  })

  it('odpowiedź HTML przy kodzie 200 = błąd', async () => {
    const { fetchFn } = atrapaFetch('<html><body>Strona logowania</body></html>')
    await expect(wyslijZapytanie(USTAWIENIA, URZADZENIE, 'ping', null, { fetchFn })).rejects.toThrow(/HTML/)
  })

  it('kod HTTP inny niż 2xx = błąd', async () => {
    const { fetchFn } = atrapaFetch('{"ok":true}', 500)
    await expect(wyslijZapytanie(USTAWIENIA, URZADZENIE, 'ping', null, { fetchFn })).rejects.toThrow(/HTTP 500/)
  })

  it('błąd sieci = czytelny błąd', async () => {
    const fetchFn: OpcjeZapytania['fetchFn'] = async () => {
      throw new TypeError('Failed to fetch')
    }
    await expect(wyslijZapytanie(USTAWIENIA, URZADZENIE, 'ping', null, { fetchFn })).rejects.toThrow(
      /Brak połączenia/,
    )
  })

  it('brak odpowiedzi w limicie czasu = błąd', async () => {
    // fetch, który czeka, aż ktoś go przerwie
    const fetchFn: OpcjeZapytania['fetchFn'] = (_adres, init) =>
      new Promise((_ok, nie) => init.signal?.addEventListener('abort', () => nie(new Error('przerwano'))))
    await expect(
      wyslijZapytanie(USTAWIENIA, URZADZENIE, 'ping', null, { fetchFn, limitMs: 20 }),
    ).rejects.toThrow(/nie odpowiedział/)
  })

  it('bez adresu albo klucza – nic nie wysyła', async () => {
    const { fetchFn, wyslane } = atrapaFetch('{"ok":true}')
    await expect(
      wyslijZapytanie({ adresApi: '', klucz: 'x' }, URZADZENIE, 'ping', null, { fetchFn }),
    ).rejects.toThrow(/Ustawieniach/)
    expect(wyslane).toHaveLength(0)
  })
})

describe('ping', () => {
  it('zwraca nazwę arkusza', async () => {
    const { fetchFn } = atrapaFetch(
      JSON.stringify({ ok: true, wersjaApi: 1, arkusz: 'Remik TEST', czasSerwera: new Date().toISOString() }),
    )
    const w = await ping(USTAWIENIA, URZADZENIE, { fetchFn })
    expect(w.arkusz).toBe('Remik TEST')
    expect(czyOstrzecOZegarze(w.roznicaZegarowMs)).toBe(false)
  })

  it('ok:false z serwera = błąd z opisem', async () => {
    const { fetchFn } = atrapaFetch('{"ok":false,"blad":"Nieprawidłowy klucz."}')
    await expect(ping(USTAWIENIA, URZADZENIE, { fetchFn })).rejects.toThrow('Nieprawidłowy klucz.')
  })
})

describe('pola ustawień', () => {
  it('adres /exec jest w porządku, /dev i inne adresy – ostrzeżenie', () => {
    expect(uwagaDoAdresu(USTAWIENIA.adresApi)).toBeNull()
    expect(uwagaDoAdresu('https://script.google.com/a/macros/firma.example/s/TESTOWY_ID/exec')).toBeNull()
    expect(uwagaDoAdresu('')).toBeNull()
    expect(uwagaDoAdresu('https://script.google.com/macros/s/TESTOWY_ID/dev')).toMatch(/dev/)
    expect(uwagaDoAdresu('https://example.com/exec')).not.toBeNull()
  })

  it('klucz: bez spacji i wielkich liter', () => {
    expect(oczyscKlucz('  ABCD-efgh \n')).toBe('abcd-efgh')
  })
})

describe('odczytajKarty', () => {
  const karty = [
    { figura: 'JOKER', kolor: 'brak', niepewna: false },
    { figura: '6', kolor: 'pik', niepewna: true, uwaga: '6 albo 9' },
  ]

  it('wysyła zdjęcie akcją `karty` i zwraca karty', async () => {
    const { fetchFn, wyslane } = atrapaFetch(JSON.stringify({ ok: true, karty }))
    expect(await odczytajKarty(USTAWIENIA, URZADZENIE, '/9j/abc', { fetchFn })).toEqual(karty)
    expect(JSON.parse(wyslane[0].init.body as string)).toMatchObject({ akcja: 'karty', dane: { zdjecie: '/9j/abc' } })
  })

  it('błąd serwera trafia do komunikatu', async () => {
    const { fetchFn } = atrapaFetch(JSON.stringify({ ok: false, blad: 'Claude odmówił odczytania zdjęcia.' }))
    await expect(odczytajKarty(USTAWIENIA, URZADZENIE, '/9j/abc', { fetchFn })).rejects.toThrow(/odmówił/)
  })

  it.each([
    ['brak listy', {}],
    ['pusta lista', { karty: [] }],
    ['nieznana figura', { karty: [{ figura: '1', niepewna: false }] }],
    ['brak „niepewna”', { karty: [{ figura: 'A' }] }],
    ['nie obiekt', { karty: [null] }],
  ])('zła odpowiedź (%s) = błąd', async (_, reszta) => {
    const { fetchFn } = atrapaFetch(JSON.stringify({ ok: true, ...reszta }))
    await expect(odczytajKarty(USTAWIENIA, URZADZENIE, '/9j/abc', { fetchFn })).rejects.toThrow(/listy kart/)
  })
})
