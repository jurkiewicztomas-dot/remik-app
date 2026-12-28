// Lista scenariuszy Laboratorium wyglądu: który ekran, na jakich danych i w jakim stanie.
// Scenariusz = „komórka” tablicy ekranów. Dodanie nowego to jeden wpis na tej liście.
import type { OpcjeDanych } from './daneLab.ts'

export type Widok = 'start' | 'historia' | 'nowaGra' | 'gra' | 'statystyki' | 'ustawienia'

/** Stan stopki ekranu głównego i paska stanu (synchronizacja jest w laboratorium wyłączona, stany są udawane) */
export type StanSync = 'ok' | 'kolejka' | 'bledy' | 'nieskonfigurowane' | 'pobieram' | 'blad'

/** Jedno „kliknięcie” skryptu: znajdź element po selektorze i tekście, kliknij (albo wpisz wartość w pole) */
export interface Krok {
  /** Selektor CSS; domyślnie przyciski, linki i podsumowania */
  w?: string
  /** Fragment tekstu lub aria-label elementu (wielkość liter bez znaczenia) */
  tekst?: string
  /** Gdy podane: wpisuje tę wartość w znalezione pole zamiast klikać */
  wpisz?: string
  /** Gdy podane: w znalezionej liście (`<select>`) wybiera pozycję, której napis zawiera ten tekst */
  wybierz?: string
}

export interface Scenariusz {
  id: string
  /** Nazwa ekranu – grupuje listę w panelu */
  ekran: string
  tytul: string
  widok: Widok
  /** Którą grę otwiera widok „gra” */
  gra?: 'wToku' | 'zakonczona' | 'partyjka'
  /** 'brak' = ekran dostaje `dane = null` (jak tuż po starcie, przed wczytaniem bazy) */
  dane?: OpcjeDanych | 'brak'
  sync?: StanSync
  /** Komunikat nad listą w HISTORII (wynik importu albo błąd bazy) */
  komunikat?: string
  kroki?: Krok[]
  /** Po krokach przewija stronę na sam dół (potwierdzenia na ekranie gry są pod tabelami) */
  przewinNaDol?: boolean
}

const WTOKU: OpcjeDanych = { graWToku: true }
const BEZ_GRY_W_TOKU: OpcjeDanych = {}

export const SCENARIUSZE: Scenariusz[] = [
  // --- Ekran główny ---
  { id: 'start-w-toku', ekran: 'Start', tytul: 'Gra w toku, 3 w kolejce', widok: 'start', dane: WTOKU, sync: 'kolejka' },
  { id: 'start-ok', ekran: 'Start', tytul: 'Bez gry w toku, zsynchronizowano', widok: 'start', dane: BEZ_GRY_W_TOKU, sync: 'ok' },
  { id: 'start-nie-polaczono', ekran: 'Start', tytul: 'Nie połączono', widok: 'start', dane: BEZ_GRY_W_TOKU, sync: 'nieskonfigurowane' },
  { id: 'start-bledy', ekran: 'Start', tytul: 'Błędy w kolejce', widok: 'start', dane: BEZ_GRY_W_TOKU, sync: 'bledy' },
  { id: 'start-pobieram', ekran: 'Start', tytul: 'Pobieram…', widok: 'start', dane: BEZ_GRY_W_TOKU, sync: 'pobieram' },
  { id: 'start-blad-sync', ekran: 'Start', tytul: 'Błąd synchronizacji', widok: 'start', dane: BEZ_GRY_W_TOKU, sync: 'blad' },
  { id: 'start-ladowanie', ekran: 'Start', tytul: 'Dane się wczytują (przyciski nieaktywne)', widok: 'start', dane: 'brak', sync: 'ok' },

  // --- Historia ---
  { id: 'historia', ekran: 'Historia', tytul: 'Lista gier', widok: 'historia', dane: WTOKU, sync: 'ok' },
  { id: 'historia-pusta', ekran: 'Historia', tytul: 'Pusta baza', widok: 'historia', dane: { bezGier: true }, sync: 'ok' },
  {
    id: 'historia-komunikat',
    ekran: 'Historia',
    tytul: 'Komunikat o imporcie',
    widok: 'historia',
    dane: WTOKU,
    sync: 'ok',
    komunikat: 'Wczytano. Nowe: 120, nadpisane: 3. Zmiany idą do kolejki i zostaną wysłane do arkusza.',
  },

  // --- Pasek WRÓĆ DO GRY (widoczny na ekranach poza startem i grą, gdy trwa gra) ---
  { id: 'pasek-historia', ekran: 'Pasek WRÓĆ DO GRY', tytul: 'Na ekranie Historia', widok: 'historia', dane: WTOKU, sync: 'ok' },
  { id: 'pasek-wyniki', ekran: 'Pasek WRÓĆ DO GRY', tytul: 'Na ekranie Wyniki', widok: 'statystyki', dane: WTOKU, sync: 'ok' },
  { id: 'pasek-ustawienia', ekran: 'Pasek WRÓĆ DO GRY', tytul: 'Na ekranie Ustawienia', widok: 'ustawienia', dane: WTOKU, sync: 'ok' },

  {
    id: 'historia-partyjka',
    ekran: 'Historia',
    tytul: 'Filtr: partyjka',
    widok: 'historia',
    dane: WTOKU,
    sync: 'ok',
    kroki: [{ w: 'select', tekst: 'Wszystkie', wybierz: 'Partyjka' }],
  },


  // --- Nowa gra ---
  { id: 'nowa-gra', ekran: 'Nowa gra', tytul: 'Formularz', widok: 'nowaGra', dane: BEZ_GRY_W_TOKU, sync: 'ok' },
  {
    id: 'nowa-gra-bledy',
    ekran: 'Nowa gra',
    tytul: 'Za mało graczy (lista błędów)',
    widok: 'nowaGra',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [
      { tekst: 'Usuń z gry: Gracz D' },
      { tekst: 'Usuń z gry: Gracz C' },
      { tekst: 'Usuń z gry: Gracz B' },
    ],
  },
  { id: 'nowa-gra-brak-grup', ekran: 'Nowa gra', tytul: 'Brak grup', widok: 'nowaGra', dane: { bezGier: true, bezGrup: true }, sync: 'ok' },

  {
    id: 'nowa-gra-partyjka',
    ekran: 'Nowa gra',
    tytul: 'Tryb PARTYJKA',
    widok: 'nowaGra',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'PARTYJKA' }],
  },
  {
    id: 'nowa-gra-nowa-grupa',
    ekran: 'Nowa gra',
    tytul: '+ Nowa grupa stała',
    widok: 'nowaGra',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ w: '#ng-grupa', tekst: 'Nowa grupa', wybierz: 'Nowa grupa' }],
  },


  // --- Gra ---
  { id: 'gra-w-toku', ekran: 'Gra', tytul: 'W toku', widok: 'gra', gra: 'wToku', dane: WTOKU, sync: 'ok' },
  {
    id: 'gra-poprawka',
    ekran: 'Gra',
    tytul: 'Poprawka rundy',
    widok: 'gra',
    gra: 'wToku',
    dane: WTOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Popraw rundę 2' }],
  },
  {
    id: 'gra-zakoncz',
    ekran: 'Gra',
    tytul: 'Potwierdzenie zakończenia',
    widok: 'gra',
    gra: 'wToku',
    dane: WTOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Zakończ grę' }],
    przewinNaDol: true,
  },
  {
    id: 'gra-cofnij',
    ekran: 'Gra',
    tytul: 'Potwierdzenie cofnięcia rundy',
    widok: 'gra',
    gra: 'wToku',
    dane: WTOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Cofnij rundę' }],
    przewinNaDol: true,
  },
  { id: 'gra-zakonczona', ekran: 'Gra', tytul: 'Zakończona (podsumowanie)', widok: 'gra', gra: 'zakonczona', dane: BEZ_GRY_W_TOKU, sync: 'ok' },
  {
    id: 'gra-usun',
    ekran: 'Gra',
    tytul: 'Potwierdzenie usunięcia',
    widok: 'gra',
    gra: 'zakonczona',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Usuń grę' }],
    przewinNaDol: true,
  },

  {
    id: 'gra-partyjka',
    ekran: 'Gra',
    tytul: 'Koniec gry partyjki (czas, KOLEJNA GRA, udostępnianie)',
    widok: 'gra',
    gra: 'partyjka',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    przewinNaDol: true,
  },
  {
    id: 'gra-kolejna',
    ekran: 'Gra',
    tytul: 'KOLEJNA GRA: nowa gra z propozycją',
    widok: 'gra',
    gra: 'partyjka',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'KOLEJNA GRA' }],
  },


  // --- Wyniki ---
  { id: 'wyniki-pulpit', ekran: 'Wyniki', tytul: 'Pulpit', widok: 'statystyki', dane: BEZ_GRY_W_TOKU, sync: 'ok' },
  {
    id: 'wyniki-karta',
    ekran: 'Wyniki',
    tytul: 'Karta gracza',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ w: 'tbody tr', tekst: 'Gracz A' }],
  },
  {
    id: 'wyniki-porownanie',
    ekran: 'Wyniki',
    tytul: 'Porównanie graczy',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Porównanie graczy' }],
  },
  {
    id: 'wyniki-rekordy',
    ekran: 'Wyniki',
    tytul: 'Rekordy i passy',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Rekordy i passy' }],
  },
  {
    id: 'wyniki-pojedynki',
    ekran: 'Wyniki',
    tytul: 'Pojedynki',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Pojedynki' }],
  },
  {
    id: 'wyniki-okno',
    ekran: 'Wyniki',
    tytul: 'Okno szczegółów rekordu',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Porównanie graczy' }, { tekst: 'Rekordy' }, { w: 'td button' }],
  },
  {
    id: 'wyniki-kreator',
    ekran: 'Wyniki',
    tytul: 'Kreator statystyk',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Kreator statystyk' }],
  },
  { id: 'wyniki-brak-gier', ekran: 'Wyniki', tytul: 'Brak gier w zakresie', widok: 'statystyki', dane: { bezGier: true }, sync: 'ok' },

  {
    id: 'wyniki-partyjka',
    ekran: 'Wyniki',
    tytul: 'Wybrana partyjka',
    widok: 'statystyki',
    dane: BEZ_GRY_W_TOKU,
    sync: 'ok',
    kroki: [{ w: 'select', tekst: 'brak (grupy stałe)', wybierz: 'Partyjka' }],
  },


  // --- Ustawienia ---
  { id: 'ustawienia', ekran: 'Ustawienia', tytul: 'Skonfigurowane', widok: 'ustawienia', dane: WTOKU, sync: 'kolejka' },
  { id: 'ustawienia-bledy', ekran: 'Ustawienia', tytul: 'Błędy w kolejce', widok: 'ustawienia', dane: WTOKU, sync: 'bledy' },
  { id: 'ustawienia-blad-sync', ekran: 'Ustawienia', tytul: 'Błąd synchronizacji', widok: 'ustawienia', dane: WTOKU, sync: 'blad' },
  {
    id: 'ustawienia-strefa',
    ekran: 'Ustawienia',
    tytul: 'Strefa ryzyka: potwierdzenie',
    widok: 'ustawienia',
    dane: WTOKU,
    sync: 'ok',
    kroki: [{ tekst: 'Wyczyść dane z telefonu' }],
    przewinNaDol: true,
  },
  {
    id: 'ustawienia-strefa-blokada',
    ekran: 'Ustawienia',
    tytul: 'Strefa ryzyka: blokada (niewysłane zmiany)',
    widok: 'ustawienia',
    dane: WTOKU,
    sync: 'kolejka',
    kroki: [{ tekst: 'Wyczyść dane z telefonu' }],
    przewinNaDol: true,
  },
  { id: 'ustawienia-nie-polaczono', ekran: 'Ustawienia', tytul: 'Nie połączono', widok: 'ustawienia', dane: WTOKU, sync: 'nieskonfigurowane' },
]

/** Domyślnie widoczne w tablicy: po jednym najważniejszym ekranie z każdej grupy */
export const DOMYSLNE = ['start-w-toku', 'historia', 'nowa-gra', 'gra-w-toku', 'wyniki-pulpit', 'ustawienia']

export const znajdzScenariusz = (id: string) => SCENARIUSZE.find((s) => s.id === id)
