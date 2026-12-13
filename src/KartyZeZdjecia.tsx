// Okno „Karty do poprawy” (etap 4K): zdjęcie → odczyt przez API → poprawianie listy → suma do pola
// punktów. Sumę, dopłatę i duplikaty liczy src/model/punktyKart.ts. Zdjęcie jest tylko w pamięci
// i znika razem z oknem – niczego tu nie zapisujemy.
import { useEffect, useRef, useState } from 'react'
import { idUrzadzenia, pobierzUstawienia } from './db/baza.ts'
import {
  FIGURY,
  czyMoznaZatwierdzic,
  dodajKarte,
  oznaczDuplikaty,
  policzKarty,
  potwierdzKarte,
  usunKarte,
  zmienFigure,
} from './model/punktyKart.ts'
import type { Figura, Karta, Kolor } from './model/punktyKart.ts'
import { odczytajKarty } from './sync/api.ts'
import Chip from './wyglad/Chip.tsx'
import Okno from './wyglad/Okno.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'
import { zmniejszZdjecie } from './zdjecie.ts'

/** U+FE0E = „pokaż jako zwykły znak, nie emoji” (iPhone) */
const KOLORY: Record<Kolor, { znak: string; nazwa: string }> = {
  pik: { znak: '♠︎', nazwa: 'pik' },
  kier: { znak: '♥︎', nazwa: 'kier' },
  karo: { znak: '♦︎', nazwa: 'karo' },
  trefl: { znak: '♣︎', nazwa: 'trefl' },
  brak: { znak: '–', nazwa: 'bez koloru' },
}

const nazwaFigury = (f: Figura) => (f === 'JOKER' ? 'Joker' : f)

const opcjeFigur = FIGURY.map((f) => (
  <option key={f} value={f}>
    {nazwaFigury(f)}
  </option>
))

type Stan = { etap: 'wysylanie' } | { etap: 'blad'; tekst: string } | { etap: 'karty'; karty: Karta[] }

interface Props {
  imie: string
  plik: File
  onZatwierdz: (suma: number) => void
  onZamknij: () => void
}

export default function KartyZeZdjecia({ imie, plik, onZatwierdz, onZamknij }: Props) {
  const [stan, setStan] = useState<Stan>({ etap: 'wysylanie' })
  const zdjecie = useRef<string | null>(null) // zmniejszone zdjęcie – tylko na czas „Spróbuj ponownie”
  const otwarte = useRef(false) // odpowiedź, która przyjdzie po zamknięciu okna, jest ignorowana
  const wyslane = useRef(false) // tryb deweloperski uruchamia efekt dwa razy – zdjęcie ma pójść raz

  async function odczytaj() {
    setStan({ etap: 'wysylanie' })
    try {
      zdjecie.current ??= await zmniejszZdjecie(plik)
      const [ustawienia, urzadzenie] = await Promise.all([pobierzUstawienia(), idUrzadzenia()])
      const karty = await odczytajKarty(ustawienia, urzadzenie, zdjecie.current)
      if (otwarte.current) setStan({ etap: 'karty', karty })
    } catch (e) {
      if (otwarte.current) setStan({ etap: 'blad', tekst: e instanceof Error ? e.message : String(e) })
    }
  }

  useEffect(() => {
    otwarte.current = true
    if (!wyslane.current) {
      wyslane.current = true
      void odczytaj()
    }
    return () => {
      otwarte.current = false
    }
    // Zdjęcie wysyłamy tylko raz, przy otwarciu okna
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    // Dotknięcie tła nie zamyka – łatwo byłoby przez przypadek stracić poprawioną listę
    <Okno tytul="Karty do poprawy" onZamknij={onZamknij} zamknijTlem={false}>
      <p className="w-karty-gracz">{imie}</p>

      {stan.etap === 'wysylanie' && (
        <div className="w-karty-stan">
          <p role="status">Odczytuję karty… Trwa to zwykle kilkanaście sekund.</p>
          <Przycisk wariant="maly" onClick={onZamknij}>
            Anuluj
          </Przycisk>
        </div>
      )}

      {stan.etap === 'blad' && (
        <div className="w-karty-stan">
          <p role="alert" className="w-karty-blad">
            {stan.tekst}
          </p>
          <Przycisk onClick={() => void odczytaj()}>Spróbuj ponownie</Przycisk>
          <Przycisk wariant="maly" onClick={onZamknij}>
            Wpisz ręcznie
          </Przycisk>
        </div>
      )}

      {stan.etap === 'karty' && (
        <Lista
          karty={stan.karty}
          onZmiana={(karty) => setStan({ etap: 'karty', karty })}
          onZatwierdz={onZatwierdz}
          onZamknij={onZamknij}
        />
      )}
    </Okno>
  )
}

interface PropsListy {
  karty: Karta[]
  onZmiana: (karty: Karta[]) => void
  onZatwierdz: (suma: number) => void
  onZamknij: () => void
}

function Lista({ karty, onZmiana, onZatwierdz, onZamknij }: PropsListy) {
  const wynik = policzKarty(karty)
  const duplikaty = oznaczDuplikaty(karty)

  return (
    <>
      <div className="w-karty-suma" aria-live="polite">
        <div>
          <span>Kart: {wynik.liczbaKart}</span>
          <span>
            Suma: <strong className="w-suma">{wynik.suma}</strong>
          </span>
        </div>
        {wynik.doplata > 0 && (
          <div className="w-karty-doplata">
            <span>z kart {wynik.punktyKart}</span>
            <span>+{wynik.doplata} (13 kart lub więcej)</span>
          </div>
        )}
        {wynik.liczbaNiepewnych > 0 && (
          <p className="w-karty-blad">
            Karty „?” do sprawdzenia: {wynik.liczbaNiepewnych}. Nie wliczają się jeszcze do sumy.
          </p>
        )}
      </div>

      <ol className="w-karty-lista">
        {karty.map((k, i) => {
          const kolor = KOLORY[k.kolor ?? 'brak']
          const czerwona = k.kolor === 'kier' || k.kolor === 'karo'
          const joker = k.figura === 'JOKER'
          return (
            <li key={i} className={k.niepewna ? 'w-karty-niepewna' : undefined}>
              <div className="w-karty-wiersz">
                <span className="w-karty-nr">{i + 1}.</span>
                <select
                  className="w-pole w-pole--na-karcie"
                  aria-label={`Figura karty ${i + 1}`}
                  value={k.figura}
                  onChange={(e) => onZmiana(zmienFigure(karty, i, e.target.value as Figura))}
                >
                  {opcjeFigur}
                </select>
                <span className={czerwona ? 'w-karty-kolor w-karty-kolor--czerwony' : 'w-karty-kolor'} title={kolor.nazwa}>
                  <span aria-hidden="true">{joker ? '★' : kolor.znak}</span>
                  <span className="w-tylko-czytnik">{kolor.nazwa}</span>
                </span>
                <span className="w-karty-znaczki">
                  {k.niepewna && <Chip kolor="czerwien" kolko wypelniony title="Niepewna">?</Chip>}
                  {duplikaty[i] && <Chip kolor="granat">2×</Chip>}
                </span>
                <Przycisk
                  wariant="maly"
                  className={joker ? 'w-wygrana w-przycisk--pelny' : 'w-wygrana'}
                  aria-pressed={joker}
                  aria-label={`Karta ${i + 1} to Joker`}
                  onClick={() => onZmiana(zmienFigure(karty, i, 'JOKER'))}
                >
                  Joker
                </Przycisk>
                <Przycisk wariant="ikona" onClick={() => onZmiana(usunKarte(karty, i))} aria-label={`Usuń kartę ${i + 1}`}>
                  ✕
                </Przycisk>
              </div>
              {k.niepewna && (
                <div className="w-karty-uwaga">
                  <span>{k.uwaga ?? 'Sprawdź tę kartę.'}</span>
                  <Przycisk wariant="maly" onClick={() => onZmiana(potwierdzKarte(karty, i))}>
                    Dobrze
                  </Przycisk>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {duplikaty.some(Boolean) && (
        <p className="w-karty-opis">2× = taka sama karta występuje więcej niż raz – sprawdź, czy to nie podwójny odczyt.</p>
      )}

      <select
        className="w-pole w-pole--na-karcie w-karty-dodaj"
        aria-label="Dodaj kartę"
        value=""
        onChange={(e) => e.target.value && onZmiana(dodajKarte(karty, e.target.value as Figura))}
      >
        <option value="">+ Dodaj kartę…</option>
        {opcjeFigur}
      </select>

      <div className="w-karty-stopka">
        <Przycisk wariant="maly" onClick={onZamknij}>
          Anuluj
        </Przycisk>
        <Przycisk onClick={() => onZatwierdz(wynik.suma)} disabled={!czyMoznaZatwierdzic(karty)}>
          Zatwierdź {wynik.suma}
        </Przycisk>
      </div>
    </>
  )
}
