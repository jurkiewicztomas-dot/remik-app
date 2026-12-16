// Zakres ekranu „Wyniki” (docs/wyniki.md, rozdz. 1): zaznaczone grupy i filtr miejsca. Czysta logika –
// ekran (Statystyki.tsx) tylko trzyma stan i wyświetla.
import type { DaneRemika } from '../typy.ts'
import { dataPL } from './karty.ts'
import type { SzkicKreatora } from './kreator.ts'
import { listaLokali, okresGier } from './lokale.ts'
import type { Ciekawostka } from './pulpit.ts'
import { filtrujGry } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

export interface Zakres {
  grupaIds: string[]
  /** null = wszystkie miejsca */
  lokalId: string | null
}

/**
 * Dotknięcie chipa grupy: zaznacza albo odznacza (ostatniej zaznaczonej odznaczyć się nie da). Gdy wybrany
 * lokal nie ma gier w nowym zbiorze grup, filtr miejsca wraca do „wszystkie”.
 */
export function przelaczGrupe(
  zakres: Zakres,
  grupaId: string,
  gry: GraDoStatystyk[],
  lokalizacje: DaneRemika['lokalizacje'],
): Zakres {
  const zaznaczona = zakres.grupaIds.includes(grupaId)
  if (zaznaczona && zakres.grupaIds.length === 1) return zakres
  const grupaIds = zaznaczona ? zakres.grupaIds.filter((id) => id !== grupaId) : [...zakres.grupaIds, grupaId]
  const lokale = listaLokali(filtrujGry(gry, { grupaIds }), lokalizacje)
  return { grupaIds, lokalId: lokale.some((l) => l.id === zakres.lokalId) ? zakres.lokalId : null }
}

/** 1 → „gra”, 2–4 (ale nie 12–14) → „gry”, reszta → „gier” */
function odmiana(n: number, jedna: string, kilka: string, wiele: string): string {
  if (n === 1) return jedna
  const [jednosci, setki] = [n % 10, n % 100]
  return jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14) ? kilka : wiele
}

/** „12 gier · 80 rund · 01.03.2024 – 05.04.2024” */
export function opisZbioru(gry: GraDoStatystyk[]): string {
  const rund = gry.reduce((s, g) => s + g.rundy.length, 0)
  const okres = okresGier(gry)
  const czesci = [
    `${gry.length} ${odmiana(gry.length, 'gra', 'gry', 'gier')}`,
    `${rund} ${odmiana(rund, 'runda', 'rundy', 'rund')}`,
  ]
  if (okres) czesci.push(okres.od === okres.do ? dataPL(okres.od) : `${dataPL(okres.od)} – ${dataPL(okres.do)}`)
  return czesci.join(' · ')
}

/**
 * Wybiera ciekawostkę z puli. `los` to liczba z przedziału 0–1 wylosowana raz, przy otwarciu ekranu – dzięki
 * temu ciekawostka nie zmienia się przy każdym odrysowaniu. Przy filtrze lokalu pula bez pass.
 */
export function wybierzCiekawostke(kandydaci: Ciekawostka[], los: number, bezPassow: boolean): Ciekawostka | null {
  const pula = bezPassow ? kandydaci.filter((k) => !k.passa) : kandydaci
  return pula[Math.floor(los * pula.length)] ?? null
}

/** Podekrany ekranu Wyniki */
export type Podekran = 'pulpit' | 'karta' | 'porownanie' | 'rekordy' | 'pojedynki' | 'kreator'

/** Stan ekranu Wyniki: podekran, zakres, czyja Karta i los ciekawostki – App go pamięta, gdy ekran znika (pasek WRÓĆ DO GRY) */
export interface StanWynikow {
  podekran: Podekran
  wybrany: Zakres | null
  /** Czyja Karta jest otwarta; ten sam gracz jest wybrany w Pojedynkach */
  graczId: string
  /** Losowane raz, przy pierwszym otwarciu – ciekawostka nie przeskakuje przy odrysowaniu ani po powrocie */
  los: number
  /** Szkic kreatora statystyk (etap 6); null = kreator jeszcze nie otwierany – zacznie od zakresu z WYNIKÓW */
  kreator: SzkicKreatora | null
}

export const nowyStanWynikow = (): StanWynikow => ({ podekran: 'pulpit', wybrany: null, graczId: '', los: Math.random(), kreator: null })
