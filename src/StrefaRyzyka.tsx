// „Wyczyść dane” (docs/synchronizacja.md, rozdział 5).
// Najpierw synchronizacja. Gdy w kolejce coś zostaje – blokada; obejście tylko po wpisaniu USUŃ.
import { useState } from 'react'
import { SLOWO_POTWIERDZENIA, czyPotwierdzenieUsuniecia } from './sync/czyszczenie.ts'
import { przygotujCzyszczenie, wyczyscDane } from './sync/synchronizacja.ts'

type Etap =
  | { r: 'spoczynek' }
  | { r: 'sprawdzam' }
  | { r: 'potwierdz' }
  | { r: 'zablokowane'; wKolejce: number }
  | { r: 'czyszcze' }
  | { r: 'gotowe' }
  | { r: 'blad'; komunikat: string }

const opisBledu = (e: unknown) => (e instanceof Error ? e.message : String(e))

interface Props {
  /** Ustawienia mają wyczyścić swoje pola (adres i klucz zostały usunięte z bazy) */
  onWyczyszczono: () => void
}

export default function StrefaRyzyka({ onWyczyszczono }: Props) {
  const [etap, setEtap] = useState<Etap>({ r: 'spoczynek' })
  const [slowo, setSlowo] = useState('')

  async function zacznij() {
    setEtap({ r: 'sprawdzam' })
    setSlowo('')
    try {
      const wKolejce = await przygotujCzyszczenie()
      setEtap(wKolejce === 0 ? { r: 'potwierdz' } : { r: 'zablokowane', wKolejce })
    } catch (e) {
      setEtap({ r: 'blad', komunikat: opisBledu(e) })
    }
  }

  async function wyczysc(mimoKolejki: boolean) {
    setEtap({ r: 'czyszcze' })
    try {
      await wyczyscDane(mimoKolejki)
      onWyczyszczono()
      setEtap({ r: 'gotowe' })
    } catch (e) {
      setEtap({ r: 'blad', komunikat: opisBledu(e) })
    }
  }

  const anuluj = () => setEtap({ r: 'spoczynek' })

  return (
    <section className="formularz strefa-ryzyka">
      <h2>Strefa ryzyka</h2>

      {etap.r === 'spoczynek' && (
        <>
          <p className="podpowiedz">
            Usuwa z telefonu gry, graczy i kolejkę oraz adres API i klucz. Dane w arkuszu zostają nietknięte.
          </p>
          <div className="przyciski">
            <button type="button" className="przycisk niebezpieczny" onClick={zacznij}>
              Wyczyść dane z telefonu…
            </button>
          </div>
        </>
      )}

      {etap.r === 'sprawdzam' && <p className="komunikat">Wysyłam zmiany do arkusza i sprawdzam kolejkę…</p>}

      {etap.r === 'potwierdz' && (
        <>
          <p className="komunikat">
            Wszystkie zmiany dotarły do arkusza. Usunąć dane z telefonu oraz adres API i klucz? Dane z arkusza
            odzyskasz, wpisując adres i klucz ponownie.
          </p>
          <div className="przyciski">
            <button type="button" className="przycisk niebezpieczny" onClick={() => wyczysc(false)}>
              Tak, wyczyść
            </button>
            <button type="button" className="przycisk drugi" onClick={anuluj}>
              Anuluj
            </button>
          </div>
        </>
      )}

      {etap.r === 'zablokowane' && (
        <>
          <p className="wynik blad">
            ⛔ W kolejce jest {etap.wKolejce} niewysłanych zmian. Nie dotarły do arkusza i po wyczyszczeniu
            przepadną. Najpierw spróbuj je wysłać („Wyślij teraz”, „Ponów błędne”) i sprawdź połączenie.
          </p>
          <label className="pole" htmlFor="slowo-usun">
            Jeśli mimo to chcesz je utracić, wpisz {SLOWO_POTWIERDZENIA}:
          </label>
          <input
            id="slowo-usun"
            type="text"
            value={slowo}
            onChange={(e) => setSlowo(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
          <div className="przyciski">
            <button
              type="button"
              className="przycisk niebezpieczny"
              disabled={!czyPotwierdzenieUsuniecia(slowo)}
              onClick={() => wyczysc(true)}
            >
              Wyczyść mimo to
            </button>
            <button type="button" className="przycisk drugi" onClick={anuluj}>
              Anuluj
            </button>
          </div>
        </>
      )}

      {etap.r === 'czyszcze' && <p className="komunikat">Czyszczę…</p>}

      {etap.r === 'gotowe' && (
        <>
          <p className="wynik ok">
            ✅ Wyczyszczono. Telefon jest jak nowy – wpisz adres API i klucz, żeby pobrać dane z arkusza.
          </p>
          <div className="przyciski">
            <button type="button" className="przycisk drugi" onClick={anuluj}>
              OK
            </button>
          </div>
        </>
      )}

      {etap.r === 'blad' && (
        <>
          <p className="wynik blad">❌ {etap.komunikat}</p>
          <div className="przyciski">
            <button type="button" className="przycisk drugi" onClick={anuluj}>
              OK
            </button>
          </div>
        </>
      )}
    </section>
  )
}
