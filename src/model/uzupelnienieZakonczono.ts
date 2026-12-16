// Jednorazowe uzupełnienie `gry.zakonczono` w grach zakończonych przed krokiem 4i (docs/statystyki.md, krok 4i).
// Czysta logika (bez bazy): zwraca rekordy do zapisu, a zapisuje je src/db/uzupelnienie.ts przez `zapiszRekordy`.
import { czasZmiany } from './zmianyGry.ts'
import type { ZmianaGry } from './zmianyGry.ts'
import type { DaneRemika } from './typy.ts'

/**
 * Czy znamy kolejność przy stole w grze – to samo kryterium, którego używają statystyki (`przyStole`):
 * jest skład i każdy gracz ma miejsce. Gry z importu (miejsce = null) nie mają wiarygodnych czasów.
 */
export function czyKolejnoscPrzyStoleZnana(dane: DaneRemika, graId: string): boolean {
  const sklad = dane.graGracze.filter((gg) => gg.graId === graId && !gg.usunieto)
  return sklad.length > 0 && sklad.every((gg) => gg.miejscePrzyStole !== null)
}

/**
 * Gry zakończone w aplikacji bez `zakonczono` dostają `zakonczono = zmieniono` (poprzednie zmieniono).
 * To przybliżenie: zakończona gra zmienia się już tylko przez wznowienie i usunięcie, więc `zmieniono`
 * to chwila ostatniego zakończenia. Gdy ktoś wznowił grę tylko dla poprawki, zapisze się ostatnie
 * zakończenie, a nie pierwsze – tego nie da się odtworzyć.
 *
 * Pomijamy: gry w toku, usunięte, z importu (brak kolejności przy stole) i te, które już mają `zakonczono`.
 * Rekord dostaje nowe `zmieniono` (czasZmiany), żeby inna kopia danych przyjęła go przy pobraniu z arkusza.
 * Funkcja jest idempotentna: po zapisie zmian drugie wywołanie zwraca pustą listę.
 */
export function zbudujUzupelnienieZakonczono(dane: DaneRemika, teraz: Date = new Date()): ZmianaGry[] {
  return dane.gry
    .filter((g) => !g.usunieto && g.status === 'zakonczona' && !g.zakonczono && czyKolejnoscPrzyStoleZnana(dane, g.id))
    .map((g): ZmianaGry => ({
      tabela: 'gry',
      rekord: { ...g, zakonczono: g.zmieniono, zmieniono: czasZmiany([g], teraz) },
    }))
}
