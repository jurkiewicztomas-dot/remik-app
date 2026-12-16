// Typy danych aplikacji – opis w docs/model-danych.md (rozdział 3).
// Ten plik nie ma kodu wykonywalnego poza stałymi, więc mogą go używać
// zarówno aplikacja (przeglądarka), jak i skrypt importu (Node).

/** Pola wspólne wszystkich rekordów – potrzebne do synchronizacji */
export interface Rekord {
  id: string
  utworzono: string // ISO 8601 UTC, np. "2026-12-05T20:15:00.000Z"
  zmieniono: string // ISO 8601 UTC; przy konflikcie wygrywa nowszy
  usunieto: boolean // miękkie usuwanie
}

/** Sposób zakończenia rundy przez gracza (wynika z punktów) */
export type StatusRundy = 'super_win' | 'win' | 'wyjscie' | 'bez_wyjscia'
export type StatusGry = 'w_toku' | 'zakonczona'

/** Zakresy punktów dla statusów – osobno dla każdej grupy */
export interface ProgiPunktow {
  superWin: number
  win: number
  wyjscieOd: number
  wyjscieDo: number
  bezWyjsciaOd: number
  bezWyjsciaDo: number
}

export const DOMYSLNE_PROGI: ProgiPunktow = {
  superWin: -100,
  win: -50,
  wyjscieOd: 2,
  wyjscieDo: 80,
  bezWyjsciaOd: 81,
  bezWyjsciaDo: 300,
}

/** Rodzaj grupy: `stala` (paczka z importu / „+ Nowa grupa stała”) albo `partyjka` (gry ze znajomymi, etap 5) */
export type TypGrupy = 'stala' | 'partyjka'

export interface Grupa extends Rekord {
  nazwa: string
  progi: ProgiPunktow
  /**
   * Brak pola (rekordy sprzed etapu 5, import, stare wiersze arkusza) znaczy to samo co `'stala'`.
   * Partyjka to grupa z `typ: 'partyjka'` – docs/partyjka.md.
   */
  typ?: TypGrupy
}

export interface Gracz extends Rekord {
  imie: string
}

export interface GrupaGracz extends Rekord {
  grupaId: string
  graczId: string
  kolejnosc: number
}

export interface Lokalizacja extends Rekord {
  nazwa: string
}

export interface Gra extends Rekord {
  grupaId: string
  data: string // "RRRR-MM-DD", data lokalna
  lokalizacjaId: string | null
  status: StatusGry
  /**
   * Chwila zakończenia gry (ISO UTC) – podstawa czasu gry (docs/statystyki.md, krok 4i).
   * Brak pola (rekordy sprzed 4i) znaczy to samo co null. Przy wznowieniu zostaje; zob. `zakonczGre`.
   */
  zakonczono?: string | null
}

export interface GraGracz extends Rekord {
  graId: string
  graczId: string
  miejscePrzyStole: number | null // null = nieznane (historia)
}

export interface RundaWynik extends Rekord {
  graId: string
  nrRundy: number
  graczId: string
  punkty: number
  status: StatusRundy
  rozdawal: boolean | null // null = nieznane (historia)
  /**
   * Joker wylosowany przed rozdaniem przez gracza siedzącego przed rozdającym (docs/model-danych.md, rozdz. 4):
   * true – ten gracz losował i wylosował Jokera; false – pozostałe wiersze rundy z aplikacji;
   * null – nieznane (historia z Excela i rundy zapisane przed wersją 0.8.0)
   */
  joker: boolean | null
}

/** Wszystkie tabele danych (bez kolejki i meta) */
export interface DaneRemika {
  grupy: Grupa[]
  gracze: Gracz[]
  grupaGracze: GrupaGracz[]
  lokalizacje: Lokalizacja[]
  gry: Gra[]
  graGracze: GraGracz[]
  rundyWyniki: RundaWynik[]
}

export const FORMAT_IMPORTU = 'remik-import'
export const WERSJA_IMPORTU = 1

/** Plik remik-import.json (rozdział 8) */
export interface PlikImportu {
  format: typeof FORMAT_IMPORTU
  wersja: typeof WERSJA_IMPORTU
  wygenerowano: string
  zrodla: { plik: string; sha256: string; grupaId: string; gier: number; rund: number }[]
  dane: DaneRemika
}
