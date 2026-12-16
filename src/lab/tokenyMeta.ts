// Opis każdego tokenu z tokeny.css dla panelu: grupa, polska etykieta, rodzaj kontrolki i zakres suwaka.
// Test (tokenyMeta.test.ts) pilnuje, żeby nowy token w tokeny.css nie został bez opisu.

export type Typ = 'kolor' | 'dlugosc' | 'liczba' | 'cien' | 'czcionka'

export interface MetaTokenu {
  nazwa: string // bez „--”
  etykieta: string
  grupa: string
  typ: Typ
  /** Zakres suwaka (w jednostce tokenu); pole liczbowe obok pozwala wpisać też wartość spoza suwaka */
  min?: number
  max?: number
  krok?: number
  /** Dolna granica, poniżej której pole nie pozwala zejść (np. strefa dotyku 44 px) */
  minTwarde?: number
  podpowiedz?: string
}

const kolor = (nazwa: string, etykieta: string, grupa: string, podpowiedz?: string): MetaTokenu => ({ nazwa, etykieta, grupa, typ: 'kolor', podpowiedz })
const dl = (nazwa: string, etykieta: string, grupa: string, min: number, max: number, krok: number, extra: Partial<MetaTokenu> = {}): MetaTokenu => ({
  nazwa, etykieta, grupa, typ: 'dlugosc', min, max, krok, ...extra,
})

export const G_KOLORY = 'Kolory (specyfikacja)'
export const G_POCHODNE = 'Kolory pochodne'
export const G_CZCIONKI = 'Czcionki'
export const G_TEKST = 'Rozmiary tekstu'
export const G_ODSTEPY = 'Odstępy i wysokości'
export const G_KSZTALTY = 'Kształty (zaokrąglenia)'
export const G_CIENIE = 'Cienie'
export const G_TLO = 'Tło'
export const G_TYMCZASOWE = 'Tymczasowe (tylko Ustawienia)'

export const GRUPY = [G_KOLORY, G_POCHODNE, G_TLO, G_CZCIONKI, G_TEKST, G_ODSTEPY, G_KSZTALTY, G_CIENIE, G_TYMCZASOWE]

export const META: MetaTokenu[] = [
  kolor('tlo-srodek', 'Tło: środek', G_KOLORY, 'Środek gradientu tła'),
  kolor('tlo-brzeg', 'Tło: brzeg i pasek PWA', G_KOLORY, 'Rogi tła, kolor paska i ekranu startowego (manifest zmieni się po buildzie)'),
  kolor('tlo-wzor', 'Wzór kart na tle', G_KOLORY),
  kolor('bialy', 'Biały', G_KOLORY, 'Przyciski, karty, ikony'),
  kolor('zielen-tekst', 'Zieleń tekstu', G_KOLORY, 'Tekst na białych powierzchniach, wybrany segment'),
  kolor('czerwien', 'Czerwień', G_KOLORY, 'Błędy, ostatnie miejsce, usuwanie, logo „REMIK”'),
  kolor('granat', 'Granat', G_KOLORY, 'Lider, 1. miejsce, logo „SCORE”'),
  kolor('szary-wiersz', 'Szary wiersz', G_KOLORY, 'Co drugi wiersz tabel na białej karcie'),
  kolor('bialy-60', 'Tekst pomocniczy', G_KOLORY, 'Stopka i podpisy na zielonym tle'),

  kolor('tlo-naglowka', 'Tło nagłówka podstrony', G_POCHODNE, 'Warto, żeby zgadzało się z „Tło: brzeg”'),
  kolor('pasek-powrotu-tlo', 'Pasek WRÓĆ DO GRY: wypełnienie przycisku', G_POCHODNE, 'Musi być nieprzezroczyste – pod przyciskiem przewija się treść'),
  kolor('pasek-powrotu-ramka', 'Pasek WRÓĆ DO GRY: ramka przycisku', G_POCHODNE, 'Sam pasek jest przezroczysty; kolory mają tylko wypełnienie i ramka przycisku'),
  kolor('granat-jasny', 'Granat jasny', G_POCHODNE, 'Tło poprawianej rundy (musi być nieprzezroczyste)'),

  { nazwa: 'tlo-wzor-krycie', etykieta: 'Krycie wzoru kart', grupa: G_TLO, typ: 'liczba', min: 0, max: 1, krok: 0.05, podpowiedz: 'Specyfikacja: 0,15–0,20; w aplikacji 0,6' },

  { nazwa: 'czcionka-wyswietlacz', etykieta: 'Czcionka wyświetlacza', grupa: G_CZCIONKI, typ: 'czcionka', podpowiedz: 'Przyciski, tytuły, duże liczby' },
  { nazwa: 'czcionka-tresc', etykieta: 'Czcionka treści', grupa: G_CZCIONKI, typ: 'czcionka', podpowiedz: 'Tabele, listy, opisy, formularze' },

  dl('rozmiar-tekstu', 'Treść', G_TEKST, 12, 24, 1, { podpowiedz: 'Karty, tabele, listy' }),
  dl('rozmiar-podpisu', 'Podpisy i stopka', G_TEKST, 9, 18, 1),
  dl('rozmiar-drobny', 'Drobny tekst', G_TEKST, 9, 18, 1, { podpowiedz: 'Mały przycisk-pigułka, drobne opisy' }),
  dl('rozmiar-naglowka', 'Nagłówki sekcji', G_TEKST, 0.8, 1.8, 0.05, { podpowiedz: 'Także napisy przełącznika' }),
  dl('rozmiar-pola', 'Pola formularza', G_TEKST, 16, 24, 1, { minTwarde: 16, podpowiedz: 'Poniżej 16 px iPhone powiększa ekran przy dotknięciu pola' }),

  dl('odstep', 'Odstęp', G_ODSTEPY, 0, 24, 1, { podpowiedz: 'Typowa przerwa między elementami' }),
  dl('odstep-duzy', 'Odstęp duży', G_ODSTEPY, 0, 32, 1, { podpowiedz: 'Przerwa między blokami' }),
  dl('odstep-karty', 'Margines wewnątrz karty', G_ODSTEPY, 0, 32, 1),
  dl('wysokosc-przycisku', 'Wysokość przycisku głównego', G_ODSTEPY, 44, 96, 1, { minTwarde: 44, podpowiedz: 'Strefa dotyku: min. 44 px' }),
  dl('wysokosc-pola', 'Wysokość pola i przycisku drugorzędnego', G_ODSTEPY, 44, 80, 1, { minTwarde: 44, podpowiedz: 'Strefa dotyku: min. 44 px' }),

  dl('promien-karty', 'Karty i duże przyciski', G_KSZTALTY, 0, 40, 1),
  dl('promien-pola', 'Pola formularza', G_KSZTALTY, 0, 30, 1),
  dl('promien-pigulki', 'Pigułki i chipy', G_KSZTALTY, 0, 40, 1, { podpowiedz: '999 px = pełne zaokrąglenie (wpisz w polu obok)' }),
  dl('promien-maly', 'Małe wiersze w kartach', G_KSZTALTY, 0, 20, 1),

  { nazwa: 'cien', etykieta: 'Cień kart i przycisków', grupa: G_CIENIE, typ: 'cien' },
  { nazwa: 'cien-logo', etykieta: 'Cień pod logo', grupa: G_CIENIE, typ: 'cien', podpowiedz: 'Parametry drop-shadow (przesunięcie, rozmycie, kolor)' },

  kolor('panel', 'Panel', G_TYMCZASOWE, 'Stary wygląd Ustawień'),
  kolor('zloty', 'Złoty', G_TYMCZASOWE),
  kolor('zloty-tlo', 'Złote tło', G_TYMCZASOWE),
  kolor('alarm', 'Alarm', G_TYMCZASOWE),
  kolor('alarm-tlo', 'Alarm: tło', G_TYMCZASOWE),
  kolor('alarm-obwodka', 'Alarm: obwódka', G_TYMCZASOWE),
]

export const metaTokenu = (nazwa: string): MetaTokenu | undefined => META.find((m) => m.nazwa === nazwa.replace(/^--/, ''))

/** Czcionki do wyboru: tylko dołączona do aplikacji (działa offline) i systemowe. Inne wymagałyby dodania pakietu. */
export const CZCIONKI = [
  { etykieta: 'Roboto Condensed (dołączona)', wartosc: "'Roboto Condensed', 'Arial Narrow', system-ui, sans-serif" },
  { etykieta: 'Systemowa bezszeryfowa', wartosc: "-apple-system, system-ui, 'Segoe UI', Roboto, sans-serif" },
  { etykieta: 'Systemowa szeryfowa', wartosc: "ui-serif, Georgia, 'Times New Roman', serif" },
  { etykieta: 'Systemowa zaokrąglona', wartosc: "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif" },
  { etykieta: 'Systemowa o stałej szerokości', wartosc: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
]
