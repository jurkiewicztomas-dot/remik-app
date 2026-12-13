// Przygotowanie ramki laboratorium: fikcyjne dane w bazie IndexedDB W PAMIĘCI (fake-indexeddb)
// i udawany stan synchronizacji. Nic nie trafia do prawdziwej bazy ani do sieci.
import { baza, zapiszUstawienia } from '../db/baza.ts'
import type { DaneRemika } from '../model/typy.ts'
import { odswiezStan, pobierzZArkusza } from '../sync/synchronizacja.ts'
import type { StanSync } from './scenariusze.ts'

/** Zapisuje dane wprost do magazynów (bez wpisów w kolejce – kolejką steruje stan synchronizacji) */
export async function wpiszDane(dane: DaneRemika): Promise<void> {
  const db = await baza()
  const tx = db.transaction(
    ['grupy', 'gracze', 'grupa_gracze', 'lokalizacje', 'gry', 'gra_gracze', 'rundy_wyniki'],
    'readwrite',
  )
  dane.grupy.forEach((r) => void tx.objectStore('grupy').put(r))
  dane.gracze.forEach((r) => void tx.objectStore('gracze').put(r))
  dane.grupaGracze.forEach((r) => void tx.objectStore('grupa_gracze').put(r))
  dane.lokalizacje.forEach((r) => void tx.objectStore('lokalizacje').put(r))
  dane.gry.forEach((r) => void tx.objectStore('gry').put(r))
  dane.graGracze.forEach((r) => void tx.objectStore('gra_gracze').put(r))
  dane.rundyWyniki.forEach((r) => void tx.objectStore('rundy_wyniki').put(r))
  await tx.done
}

/** Sieć w laboratorium nie istnieje: zapytania albo wiszą (stan „pobieram…”), albo kończą się błędem */
function podmienSiec(wisi: boolean) {
  window.fetch = () =>
    wisi ? new Promise<Response>(() => {}) : Promise.reject(new TypeError('Laboratorium: brak sieci'))
}

/** Ustawia bazę i stan synchronizacji tak, żeby stopka i Ustawienia pokazały żądany stan */
export async function ustawStanSync(stan: StanSync, dane: DaneRemika): Promise<void> {
  podmienSiec(stan === 'pobieram')
  if (stan !== 'nieskonfigurowane') {
    // Fikcyjny adres i klucz – tylko po to, żeby aplikacja uznała połączenie za skonfigurowane
    await zapiszUstawienia({ adresApi: 'https://laboratorium.invalid/api', klucz: 'klucz-laboratorium' })
  }

  const wpisy = dane.rundyWyniki.slice(0, stan === 'kolejka' ? 3 : stan === 'bledy' ? 2 : 0)
  if (wpisy.length > 0) {
    const db = await baza()
    const tx = db.transaction('kolejka', 'readwrite')
    wpisy.forEach((rekord, i) => {
      void tx.store.add({
        tabela: 'rundy_wyniki',
        rekordId: rekord.id,
        rekord,
        dodano: new Date(Date.now() - (i + 1) * 3_600_000).toISOString(),
        ...(stan === 'bledy' ? { blad: 'odrzucony: runda nie zgadza się z regułami (laboratorium)' } : {}),
      } as never)
    })
    await tx.done
  }

  await odswiezStan()
  // „pobieram…” i „błąd synchronizacji” to stany chwilowe – wywołujemy prawdziwe pobranie na udawanej sieci
  if (stan === 'pobieram' || stan === 'blad') void pobierzZArkusza()
}
