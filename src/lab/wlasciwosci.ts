// Właściwości CSS edytowalne w inspektorze (etap 8L, krok L3) oraz reguły wspólne dla przeglądarki i serwera zapisu:
// walidacja wartości i selektorów, normalizacja selektorów, wybór reguły do edycji. Czysta logika, bez DOM.
// Serwer (scripts/lab-style.ts) importuje ten plik, więc obie strony stosują dokładnie te same zasady.

export type Rodzaj = 'kolor' | 'dlugosc' | 'wybor' | 'liczba' | 'cien' | 'czcionka'

export interface Wlasciwosc {
  prop: string
  etykieta: string
  grupa: string
  rodzaj: Rodzaj
  /** Właściwość do odczytu z getComputedStyle, gdy inna niż `prop` (np. border-width → border-top-width) */
  odczyt?: string
  /** Dla rodzaju „wybór”: dozwolone wartości */
  opcje?: string[]
  /** Dla długości: tokeny z tokeny.css do wyboru (bez „--”) */
  tokeny?: string[]
  /** Dla długości: czy dozwolone „auto” */
  auto?: boolean
  podpowiedz?: string
}

export const G_KOLORY = 'Kolory'
export const G_OBWODKA = 'Obwódka i cień'
export const G_TEKST = 'Tekst'
export const G_PADDING = 'Margines wewnętrzny (padding)'
export const G_MARGIN = 'Margines zewnętrzny (margin)'
export const G_ROZMIAR = 'Rozmiar'
export const G_UKLAD = 'Układ'

export const GRUPY_STYLU = [G_KOLORY, G_OBWODKA, G_TEKST, G_PADDING, G_MARGIN, G_ROZMIAR, G_UKLAD]

const ODSTEPY = ['odstep', 'odstep-duzy', 'odstep-karty']
const PROMIENIE = ['promien-karty', 'promien-pola', 'promien-pigulki', 'promien-maly']
const ROZMIARY_TEKSTU = ['rozmiar-tekstu', 'rozmiar-podpisu', 'rozmiar-drobny', 'rozmiar-naglowka', 'rozmiar-pola']
const WYSOKOSCI = ['wysokosc-przycisku', 'wysokosc-pola']

const bok = (prefiks: string, etykieta: string, grupa: string, tokeny: string[], auto: boolean): Wlasciwosc[] =>
  [
    ['top', 'góra'],
    ['right', 'prawo'],
    ['bottom', 'dół'],
    ['left', 'lewo'],
  ].map(([strona, nazwa]) => ({ prop: `${prefiks}-${strona}`, etykieta: `${etykieta}: ${nazwa}`, grupa, rodzaj: 'dlugosc', tokeny, auto }))

export const WLASCIWOSCI: Wlasciwosc[] = [
  { prop: 'color', etykieta: 'Kolor tekstu', grupa: G_KOLORY, rodzaj: 'kolor' },
  { prop: 'background-color', etykieta: 'Kolor tła', grupa: G_KOLORY, rodzaj: 'kolor' },

  { prop: 'border-width', etykieta: 'Obwódka: grubość', grupa: G_OBWODKA, rodzaj: 'dlugosc', odczyt: 'border-top-width' },
  { prop: 'border-style', etykieta: 'Obwódka: styl', grupa: G_OBWODKA, rodzaj: 'wybor', odczyt: 'border-top-style', opcje: ['none', 'solid', 'dashed', 'dotted'] },
  { prop: 'border-color', etykieta: 'Obwódka: kolor', grupa: G_OBWODKA, rodzaj: 'kolor', odczyt: 'border-top-color' },
  { prop: 'border-radius', etykieta: 'Zaokrąglenie rogów', grupa: G_OBWODKA, rodzaj: 'dlugosc', odczyt: 'border-top-left-radius', tokeny: PROMIENIE },
  { prop: 'box-shadow', etykieta: 'Cień', grupa: G_OBWODKA, rodzaj: 'cien' },

  { prop: 'font-family', etykieta: 'Czcionka', grupa: G_TEKST, rodzaj: 'czcionka' },
  { prop: 'font-size', etykieta: 'Rozmiar tekstu', grupa: G_TEKST, rodzaj: 'dlugosc', tokeny: ROZMIARY_TEKSTU },
  { prop: 'font-weight', etykieta: 'Grubość', grupa: G_TEKST, rodzaj: 'wybor', opcje: ['400', '500', '600', '700', '800'], podpowiedz: 'Czcionka wyświetlacza jest dołączona tylko w grubości 800' },
  { prop: 'text-align', etykieta: 'Wyrównanie tekstu', grupa: G_TEKST, rodzaj: 'wybor', opcje: ['left', 'center', 'right', 'justify'] },

  ...bok('padding', 'Padding', G_PADDING, ODSTEPY, false),
  ...bok('margin', 'Margin', G_MARGIN, ODSTEPY, true),

  { prop: 'width', etykieta: 'Szerokość', grupa: G_ROZMIAR, rodzaj: 'dlugosc', auto: true },
  { prop: 'height', etykieta: 'Wysokość', grupa: G_ROZMIAR, rodzaj: 'dlugosc', auto: true, tokeny: WYSOKOSCI },
  { prop: 'min-height', etykieta: 'Wysokość minimalna', grupa: G_ROZMIAR, rodzaj: 'dlugosc', tokeny: WYSOKOSCI, podpowiedz: 'Strefa dotyku: min. 44 px' },

  { prop: 'gap', etykieta: 'Odstęp między elementami (gap)', grupa: G_UKLAD, rodzaj: 'dlugosc', odczyt: 'row-gap', tokeny: ODSTEPY },
  { prop: 'flex-direction', etykieta: 'Kierunek (flex)', grupa: G_UKLAD, rodzaj: 'wybor', opcje: ['row', 'row-reverse', 'column', 'column-reverse'] },
  { prop: 'justify-content', etykieta: 'Rozmieszczenie wzdłuż osi', grupa: G_UKLAD, rodzaj: 'wybor', opcje: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'] },
  { prop: 'align-items', etykieta: 'Wyrównanie w poprzek osi', grupa: G_UKLAD, rodzaj: 'wybor', opcje: ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'] },
  { prop: 'order', etykieta: 'Kolejność (order)', grupa: G_UKLAD, rodzaj: 'liczba', podpowiedz: 'Elementy ułożone we flex/grid: mniejsza liczba = wcześniej' },
]

export const znajdzWlasciwosc = (prop: string) => WLASCIWOSCI.find((w) => w.prop === prop)

// --- Selektory ---

/** Postać kanoniczna do porównań: bez spacji wokół `, > + ~`, pojedyncze spacje między członami */
export function normalizujSelektor(selektor: string): string {
  return selektor.replace(/\s*([,>+~])\s*/g, '$1').replace(/\s+/g, ' ').trim()
}

/** Dzieli listę selektorów po przecinkach z pominięciem nawiasów (`:is(a, b)`) */
export function dzielSelektory(selektor: string): string[] {
  const wynik: string[] = []
  let glebokosc = 0
  let obecny = ''
  for (const znak of selektor) {
    if (znak === '(' || znak === '[') glebokosc++
    if (znak === ')' || znak === ']') glebokosc--
    if (znak === ',' && glebokosc === 0) {
      wynik.push(obecny.trim())
      obecny = ''
    } else obecny += znak
  }
  if (obecny.trim()) wynik.push(obecny.trim())
  return wynik
}

/** Selektor trafiający do pliku: tylko znaki selektora i musi dotyczyć klas aplikacji (`.w-…` albo `.ekran`) */
export function czyDozwolonySelektor(selektor: string): boolean {
  if (selektor.length === 0 || selektor.length > 300) return false
  if (!/^[.#a-zA-Z0-9_\-\s>+~:,[\]="'()*]+$/.test(selektor)) return false
  return dzielSelektory(selektor).every((czesc) => /\.(w-[a-z0-9-]+|ekran)(?![a-z0-9-])/.test(czesc))
}

/** Dodaje klasę ekranu przed każdym członem listy: `.a, .b` → `.w-ekran-x .a, .w-ekran-x .b` */
export function zawezDoEkranu(selektor: string, klasaEkranu: string): string {
  return dzielSelektory(normalizujSelektor(selektor))
    .map((czesc) => `.${klasaEkranu} ${czesc}`)
    .join(',')
}

// --- Wartości ---

const WARTOSC_TOKENU = /^var\(--[a-z0-9-]+\)$/
const SLOWA_KOLORU = ['transparent', 'currentColor', 'inherit']
const LICZBA_DL = String.raw`-?\d*\.?\d+(?:px|rem|em|%|vh|vw|dvh)?`
const DLUGOSC = new RegExp(String.raw`^(?:${LICZBA_DL}|var\(--[a-z0-9-]+\))$`)
const FUNKCJA_DL = /^(?:calc|clamp|min|max)\([0-9a-z%.,+*/() -]+(?:var\(--[a-z0-9-]+\)[0-9a-z%.,+*/() -]*)*\)$/
const CIEN_WLASNY = new RegExp(String.raw`^${LICZBA_DL} ${LICZBA_DL} ${LICZBA_DL} var\(--[a-z0-9-]+\)$`)

/** Hex i rgb(a) są zakazane w całym CSS aplikacji: kolory tylko z tokenów (specyfikacja, rozdz. 1) */
export const maKolorNaSztywno = (wartosc: string) => /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(wartosc)

/** Czy wartość jest poprawna i dozwolona dla właściwości. Kontrolki panelu składają tylko takie wartości. */
export function czyDozwolonaWartosc(prop: string, wartosc: string): boolean {
  const w = znajdzWlasciwosc(prop)
  if (!w || wartosc.trim() !== wartosc || wartosc.length === 0 || wartosc.length > 200) return false
  if (maKolorNaSztywno(wartosc)) return false
  switch (w.rodzaj) {
    case 'kolor':
      return WARTOSC_TOKENU.test(wartosc) || SLOWA_KOLORU.includes(wartosc)
    case 'czcionka':
      return /^var\(--czcionka-[a-z-]+\)$/.test(wartosc)
    case 'wybor':
      return (w.opcje ?? []).includes(wartosc)
    case 'liczba':
      return /^-?\d{1,4}$/.test(wartosc)
    case 'cien':
      return wartosc === 'none' || WARTOSC_TOKENU.test(wartosc) || CIEN_WLASNY.test(wartosc)
    case 'dlugosc':
      return DLUGOSC.test(wartosc) || FUNKCJA_DL.test(wartosc) || (w.auto === true && wartosc === 'auto')
  }
}

// --- Wybór reguły do edycji (ta sama logika w przeglądarce i na serwerze) ---

/**
 * Z reguł o tym samym selektorze (w kolejności z pliku) wybiera tę, którą edytujemy:
 * ostatnią, która już ustawia właściwość (wygrywa w kaskadzie), a jeśli żadna – ostatnią w ogóle.
 * `null` = nie ma reguły o tym selektorze: trzeba dopisać nową na końcu pliku.
 */
export function wybierzRegule(reguly: { ma: boolean }[]): number | null {
  if (reguly.length === 0) return null
  for (let i = reguly.length - 1; i >= 0; i--) if (reguly[i].ma) return i
  return reguly.length - 1
}
