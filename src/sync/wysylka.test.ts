import { describe, expect, it } from 'vitest'
import { BladApi } from './api.ts'
import type { OdpowiedzOk } from './api.ts'
import { odczytajWyniki, wiekOpis, wyslijKolejke } from './wysylka.ts'
import type { MagazynKolejki, WpisDoWyslania, WpisKolejki } from './wysylka.ts'

const T0 = '2026-12-01T10:00:00.000Z'

/** Magazyn w pamięci – zachowuje się jak IndexedDB (seq rośnie, getAll po kluczu) */
class MagazynWPamieci implements MagazynKolejki {
  wpisy: WpisKolejki[] = []
  private nastepnySeq = 1
  dodaj(rekordId: string, dane: Record<string, unknown> = {}): number {
    const seq = this.nastepnySeq++
    this.wpisy.push({
      seq,
      tabela: 'gracze',
      rekordId,
      rekord: { id: rekordId, utworzono: T0, zmieniono: T0, usunieto: false, ...dane },
      dodano: T0,
    })
    return seq
  }
  async pobierz() {
    return this.wpisy.map((w) => ({ ...w })) // migawka, jak getAll
  }
  async usun(seqi: number[]) {
    this.wpisy = this.wpisy.filter((w) => !seqi.includes(w.seq))
  }
  async oznaczBledy(bledy: Map<number, string>) {
    this.wpisy = this.wpisy.map((w) => (bledy.has(w.seq) ? { ...w, blad: bledy.get(w.seq) } : w))
  }
  seqi() {
    return this.wpisy.map((w) => w.seq)
  }
}

/** Serwer, który wszystko przyjmuje */
const przyjmujeWszystko = async (paczka: WpisDoWyslania[]): Promise<OdpowiedzOk> => ({
  ok: true,
  wyniki: paczka.map((w) => ({ seq: w.seq, wynik: 'przyjety' })),
})

describe('wyslijKolejke', () => {
  it('przyjęte wpisy znikają z kolejki', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    m.dodaj('gc_b')
    const p = await wyslijKolejke(m, przyjmujeWszystko)
    expect(p).toEqual({ wyslano: 2, usunieto: 2, odrzucono: 0, blad: null })
    expect(m.wpisy).toEqual([])
  })

  it('wysyła tylko seq, tabelę i rekord (bez pól pomocniczych), w kolejności seq', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    m.dodaj('gc_b')
    let wyslane: WpisDoWyslania[] = []
    await wyslijKolejke(m, async (paczka) => {
      wyslane = paczka
      return przyjmujeWszystko(paczka)
    })
    expect(wyslane.map((w) => w.seq)).toEqual([1, 2])
    expect(Object.keys(wyslane[0]).sort()).toEqual(['rekord', 'seq', 'tabela'])
  })

  it('„starszy” też usuwa wpis (nowszą wersję przyniesie pobieranie)', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    const p = await wyslijKolejke(m, async (paczka) => ({
      ok: true,
      wyniki: paczka.map((w) => ({ seq: w.seq, wynik: 'starszy' })),
    }))
    expect(p.usunieto).toBe(1)
    expect(m.wpisy).toEqual([])
  })

  it('edycja rekordu W TRAKCIE wysyłania nie znika z kolejki', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a', { imie: 'Ala' }) // seq 1
    const p = await wyslijKolejke(m, async (paczka) => {
      // w trakcie „sieci” użytkownik poprawia tego samego gracza → nowy wpis, nowy seq
      m.dodaj('gc_a', { imie: 'Alicja', zmieniono: '2026-12-01T10:05:00.000Z' }) // seq 2
      return przyjmujeWszystko(paczka)
    })
    expect(p.usunieto).toBe(1)
    expect(m.seqi()).toEqual([2])
    expect(m.wpisy[0].rekord).toMatchObject({ imie: 'Alicja' })
  })

  it('usuwa po seq, a nie po rekordId – drugi wpis tego samego rekordu zostaje, gdy serwer potwierdził tylko pierwszy', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a') // seq 1
    m.dodaj('gc_a') // seq 2 – ten sam rekord
    const p = await wyslijKolejke(m, async () => ({
      ok: true,
      wyniki: [{ seq: 1, wynik: 'przyjety' }],
    }))
    expect(m.seqi()).toEqual([2])
    expect(p.blad).toMatch(/1 wpisów/)
  })

  it('odpowiedź HTML = błąd, kolejka bez zmian', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    m.dodaj('gc_b')
    const p = await wyslijKolejke(m, async () => {
      throw new BladApi('Serwer zwrócił stronę HTML zamiast danych.')
    })
    expect(p.blad).toMatch(/HTML/)
    expect(p.usunieto).toBe(0)
    expect(m.seqi()).toEqual([1, 2])
  })

  it('błąd sieci i ok:false = kolejka bez zmian', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    for (const blad of [new TypeError('Failed to fetch'), new BladApi('Serwer: Arkusz jest zajęty')]) {
      const p = await wyslijKolejke(m, async () => {
        throw blad
      })
      expect(p.blad).toBeTruthy()
      expect(m.seqi()).toEqual([1])
    }
  })

  it('brak wyniku dla seq = ten wpis zostaje, pozostałe są usuwane', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a') // 1
    m.dodaj('gc_b') // 2
    m.dodaj('gc_c') // 3
    const p = await wyslijKolejke(m, async () => ({
      ok: true,
      wyniki: [
        { seq: 1, wynik: 'przyjety' },
        { seq: 3, wynik: 'przyjety' },
      ],
    }))
    expect(m.seqi()).toEqual([2])
    expect(p.blad).toBeTruthy()
  })

  it('odpowiedź bez listy wyników = błąd, kolejka bez zmian', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    const p = await wyslijKolejke(m, async () => ({ ok: true }))
    expect(p.blad).toMatch(/listy wyników/)
    expect(m.seqi()).toEqual([1])
  })

  it('wynik o nieznanej wartości albo cudzym seq nie usuwa niczego', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a') // 1
    const p = await wyslijKolejke(m, async () => ({
      ok: true,
      wyniki: [
        { seq: 1, wynik: 'ok' },
        { seq: 99, wynik: 'przyjety' },
        { seq: '1', wynik: 'przyjety' },
        null,
      ],
    }))
    expect(m.seqi()).toEqual([1])
    expect(p.blad).toBeTruthy()
  })

  it('odrzucony zostaje z opisem błędu i nie blokuje kolejnych wpisów', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a') // 1
    m.dodaj('gc_b') // 2 – odrzucony
    m.dodaj('gc_c') // 3
    const p = await wyslijKolejke(m, async (paczka) => ({
      ok: true,
      wyniki: paczka.map((w) =>
        w.seq === 2
          ? { seq: 2, wynik: 'odrzucony', powod: 'Brak poprawnego pola „id”.' }
          : { seq: w.seq, wynik: 'przyjety' },
      ),
    }))
    expect(p).toEqual({ wyslano: 3, usunieto: 2, odrzucono: 1, blad: null })
    expect(m.wpisy).toHaveLength(1)
    expect(m.wpisy[0]).toMatchObject({ seq: 2, blad: 'Brak poprawnego pola „id”.' })
  })

  it('wpis z błędem nie jest wysyłany ponownie, dopóki ktoś nie wyczyści błędu', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    await wyslijKolejke(m, async (paczka) => ({
      ok: true,
      wyniki: paczka.map((w) => ({ seq: w.seq, wynik: 'odrzucony', powod: 'zły' })),
    }))
    let razy = 0
    await wyslijKolejke(m, async (paczka) => {
      razy++
      return przyjmujeWszystko(paczka)
    })
    expect(razy).toBe(0)
    expect(m.seqi()).toEqual([1])
  })

  it('dzieli na paczki; przy błędzie w drugiej paczce pierwsza jest już usunięta, reszta zostaje', async () => {
    const m = new MagazynWPamieci()
    for (let i = 0; i < 5; i++) m.dodaj(`gc_${i}`)
    let wywolania = 0
    const rozmiary: number[] = []
    const p = await wyslijKolejke(
      m,
      async (paczka) => {
        wywolania++
        rozmiary.push(paczka.length)
        if (wywolania === 2) throw new BladApi('Brak połączenia')
        return przyjmujeWszystko(paczka)
      },
      { rozmiarPaczki: 2 },
    )
    expect(rozmiary).toEqual([2, 2])
    expect(m.seqi()).toEqual([3, 4, 5])
    expect(p).toMatchObject({ wyslano: 2, usunieto: 2, blad: 'Brak połączenia' })
  })

  it('domyślnie paczki po 500', async () => {
    const m = new MagazynWPamieci()
    for (let i = 0; i < 1201; i++) m.dodaj(`gc_${i}`)
    const rozmiary: number[] = []
    await wyslijKolejke(m, async (paczka) => {
      rozmiary.push(paczka.length)
      return przyjmujeWszystko(paczka)
    })
    expect(rozmiary).toEqual([500, 500, 201])
    expect(m.wpisy).toEqual([])
  })

  it('błąd zapisu w magazynie po potwierdzeniu serwera = błąd, wpisy zostają (ponowne wysłanie jest bezpieczne)', async () => {
    const m = new MagazynWPamieci()
    m.dodaj('gc_a')
    m.usun = async () => {
      throw new Error('IndexedDB: QuotaExceeded')
    }
    const p = await wyslijKolejke(m, przyjmujeWszystko)
    expect(p.blad).toMatch(/QuotaExceeded/)
    expect(m.seqi()).toEqual([1])
  })

  it('pusta kolejka = brak zapytań', async () => {
    let razy = 0
    const p = await wyslijKolejke(new MagazynWPamieci(), async (paczka) => {
      razy++
      return przyjmujeWszystko(paczka)
    })
    expect(razy).toBe(0)
    expect(p).toEqual({ wyslano: 0, usunieto: 0, odrzucono: 0, blad: null })
  })

  it('poPaczce jest wołane po każdej paczce', async () => {
    const m = new MagazynWPamieci()
    for (let i = 0; i < 3; i++) m.dodaj(`gc_${i}`)
    let razy = 0
    await wyslijKolejke(m, przyjmujeWszystko, { rozmiarPaczki: 1, poPaczce: () => razy++ })
    expect(razy).toBe(3)
  })
})

describe('odczytajWyniki', () => {
  it('pomija elementy w złym kształcie', () => {
    const w = odczytajWyniki({
      ok: true,
      wyniki: [{ seq: 1, wynik: 'przyjety' }, { seq: 2 }, 'x', { seq: 3, wynik: 'odrzucony', powod: 'bo tak' }],
    })
    expect([...w.keys()]).toEqual([1, 3])
    expect(w.get(3)).toEqual({ wynik: 'odrzucony', powod: 'bo tak' })
  })
})

describe('wiekOpis', () => {
  const teraz = Date.parse('2026-12-06T12:00:00.000Z')
  it('formatuje wiek najstarszej zmiany', () => {
    expect(wiekOpis('2026-12-06T11:59:40.000Z', teraz)).toBe('przed chwilą')
    expect(wiekOpis('2026-12-06T11:55:00.000Z', teraz)).toBe('5 min')
    expect(wiekOpis('2026-12-06T09:00:00.000Z', teraz)).toBe('3 godz.')
    expect(wiekOpis('2026-12-04T11:00:00.000Z', teraz)).toBe('2 dni')
    expect(wiekOpis('2026-12-06T12:05:00.000Z', teraz)).toBe('przed chwilą') // zegar telefonu „cofnięty”
  })
})
