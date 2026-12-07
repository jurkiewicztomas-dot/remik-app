import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import { filtrujGry, pozycjaWGrze, przygotujGry } from './zbiorGier.ts'

// Fikcyjne gry podane celowo nie po kolei; dwie gry 2024-02-05 (druga założona później)
const dane = zbudujDane([
  { id: 'ga_poz', grupa: 'gr_1', data: '2024-02-05', miejsce: 'lk_y', gracze: ['gc_a', 'gc_b'], rundy: [[-50, 10]], godzina: 2 },
  {
    id: 'ga_app', grupa: 'gr_1', data: '2024-01-10', miejsce: 'lk_x', gracze: ['gc_c', 'gc_a', 'gc_b'], przyStole: true,
    rundy: [[-50, 40, 85], [30, -100, 100]], usunietaRunda: [300, -50, 300],
  },
  { id: 'ga_wcz', grupa: 'gr_2', data: '2024-02-05', miejsce: null, gracze: ['gc_e', 'gc_a', 'gc_f'], rundy: [[-100, 20, null]] },
  { id: 'ga_tok', grupa: 'gr_1', data: '2024-03-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], status: 'w_toku', rundy: [] },
  { id: 'ga_usu', grupa: 'gr_1', data: '2024-03-02', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], usunieta: true, rundy: [[-50, 5]] },
])
const gry = przygotujGry(dane)
const gra = (id: string) => gry.find((g) => g.id === id)!

describe('przygotujGry', () => {
  it('tylko gry zakończone i nieusunięte, chronologicznie (ten sam dzień: wg utworzono)', () => {
    expect(gry.map((g) => g.id)).toEqual(['ga_app', 'ga_wcz', 'ga_poz'])
  })

  it('rundy rosnąco, bez usuniętych; sumy i miejsca gry', () => {
    const g = gra('ga_app')
    expect(g.rundy.map((r) => r.nr)).toEqual([1, 2])
    // C −50+30 = −20, A 40−100 = −60, B 85+100 = 185
    expect(Object.fromEntries(g.sumy)).toEqual({ gc_c: -20, gc_a: -60, gc_b: 185 })
    expect(Object.fromEntries(g.miejsca)).toEqual({ gc_a: 1, gc_c: 2, gc_b: 3 })
  })

  it('kolejność przy stole: znana w grze z aplikacji, null w historii', () => {
    expect(gra('ga_app').przyStole).toEqual(['gc_c', 'gc_a', 'gc_b'])
    expect(gra('ga_app').gracze).toEqual(['gc_c', 'gc_a', 'gc_b'])
    expect(gra('ga_wcz').przyStole).toBeNull()
    expect(gra('ga_wcz').gracze).toEqual(['gc_a', 'gc_e', 'gc_f']) // wg ID
  })

  it('gracz w składzie bez wyników ma sumę 0', () => {
    expect(gra('ga_wcz').sumy.get('gc_f')).toBe(0)
    expect(gra('ga_wcz').rundy[0].wyniki.has('gc_f')).toBe(false)
  })

  it('gracz z wynikami, którego brak w składzie (niespójne dane), i tak jest liczony', () => {
    const d = { ...dane, graGracze: dane.graGracze.filter((gg) => gg.id !== 'ga_poz:gc_b') }
    const g = przygotujGry(d).find((x) => x.id === 'ga_poz')!
    expect(g.gracze).toEqual(['gc_a', 'gc_b'])
    expect(g.sumy.get('gc_b')).toBe(10)
  })

  it('stare rekordy bez pola `joker` → null', () => {
    const d = { ...dane, rundyWyniki: dane.rundyWyniki.map(({ joker: _j, ...w }) => w as typeof dane.rundyWyniki[number]) }
    const g = przygotujGry(d).find((x) => x.id === 'ga_app')!
    expect(g.rundy[0].wyniki.get('gc_c')?.joker).toBeNull()
  })
})

describe('filtrujGry (jak zakres w formule)', () => {
  it('bez filtra – wszystkie gry', () => {
    expect(filtrujGry(gry, {}).length).toBe(3)
  })
  it('grupa', () => {
    expect(filtrujGry(gry, { grupaIds: ['gr_1'] }).map((g) => g.id)).toEqual(['ga_app', 'ga_poz'])
  })
  it('miejsce rozgrywek; null = gry bez miejsca', () => {
    expect(filtrujGry(gry, { lokalizacjaId: 'lk_x' }).map((g) => g.id)).toEqual(['ga_app'])
    expect(filtrujGry(gry, { lokalizacjaId: null }).map((g) => g.id)).toEqual(['ga_wcz'])
  })
  it('grupa i miejsce razem', () => {
    expect(filtrujGry(gry, { grupaIds: ['gr_2'], lokalizacjaId: 'lk_x' })).toEqual([])
  })
  it('kilka grup – gry każdej z nich, w tej samej kolejności', () => {
    expect(filtrujGry(gry, { grupaIds: ['gr_2', 'gr_1'] }).map((g) => g.id)).toEqual(['ga_app', 'ga_wcz', 'ga_poz'])
  })
  it('pusta lista grup = brak gier (także z lokalem)', () => {
    expect(filtrujGry(gry, { grupaIds: [] })).toEqual([])
    expect(filtrujGry(gry, { grupaIds: [], lokalizacjaId: 'lk_x' })).toEqual([])
  })
})

describe('pozycjaWGrze', () => {
  it('pozycja i znacznik ostatniej', () => {
    // ga_app: A −60, C −20, B 185
    expect(pozycjaWGrze(gra('ga_app'), 'gc_a')).toEqual({ pozycja: 1, ostatnia: false })
    expect(pozycjaWGrze(gra('ga_app'), 'gc_b')).toEqual({ pozycja: 3, ostatnia: true })
  })
  it('bez rund w grze (w składzie albo poza nim) → null', () => {
    // ga_wcz: E −100, F w składzie bez wyników (suma 0), A 20
    expect(pozycjaWGrze(gra('ga_wcz'), 'gc_a')).toEqual({ pozycja: 3, ostatnia: true })
    expect(pozycjaWGrze(gra('ga_wcz'), 'gc_f')).toBeNull()
    expect(pozycjaWGrze(gra('ga_wcz'), 'gc_b')).toBeNull()
  })
})
