// Ekran HISTORIA: lista rozegranych gier z filtrem grupy, aktualizacją z arkusza i importem (przeniesiona z ekranu głównego
// bez przerabiania; nowy układ w kroku W3). Stan trzyma App.tsx, żeby nie ginął po wyjściu z ekranu.
import { useMemo } from 'react'
import type { ChangeEvent } from 'react'
import { listaGier } from './model/listaGier.ts'
import type { DaneRemika } from './model/typy.ts'
import { useStanSynchronizacji } from './sync/useStanSynchronizacji.ts'
import Ekran from './wyglad/Ekran.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'

/** "2024-03-01" → "01.03.2024" */
const dataPL = (data: string) => data.split('-').reverse().join('.')

/** Znak minus zamiast łącznika – ładniej wygląda przy liczbach ujemnych */
const punkty = (n: number) => (n < 0 ? `−${-n}` : String(n))

interface Props {
  /** null = dane się nie wczytały (błąd bazy jest wtedy w `komunikat`) */
  dane: DaneRemika | null
  /** Filtr; null = wszystkie grupy */
  grupaId: string | null
  onGrupa: (grupaId: string | null) => void
  komunikat: string | null
  trwaImport: boolean
  onImport: (e: ChangeEvent<HTMLInputElement>) => void
  onAktualizuj: () => void
  onOtworzGre: (graId: string) => void
  onWroc: () => void
}

export default function Historia({
  dane,
  grupaId,
  onGrupa,
  komunikat,
  trwaImport,
  onImport,
  onAktualizuj,
  onOtworzGre,
  onWroc,
}: Props) {
  const { pobieranie } = useStanSynchronizacji()
  const gry = useMemo(() => (dane ? listaGier(dane, grupaId) : []), [dane, grupaId])
  const grupy = dane ? [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')) : []

  return (
    <Ekran>
      <NaglowekPodstrony tytul="Historia" onWroc={onWroc} />

      <div className="przyciski">
        <button type="button" className="przycisk" onClick={onAktualizuj} disabled={pobieranie}>
          {pobieranie ? 'Aktualizuję…' : 'Aktualizuj'}
        </button>
        <label className={`przycisk${trwaImport ? ' wylaczony' : ''}`}>
          {trwaImport ? 'Wczytuję…' : 'Importuj'}
          <input type="file" accept=".json,application/json" onChange={onImport} disabled={trwaImport} hidden />
        </label>
      </div>

      {komunikat && <p className="komunikat">{komunikat}</p>}

      {grupy.length > 0 && (
        <label className="filtr">
          Grupa:{' '}
          <select value={grupaId ?? ''} onChange={(e) => onGrupa(e.target.value || null)}>
            <option value="">wszystkie</option>
            {grupy.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nazwa}
              </option>
            ))}
          </select>
          <span className="licznik">gier: {gry.length}</span>
        </label>
      )}

      {dane && gry.length === 0 && (
        <p className="pusto">Brak gier. Wczytaj historię przyciskiem „Importuj”.</p>
      )}

      <ul className="gry">
        {gry.map((g) => (
          <li key={g.graId} className="gra">
            <div className="gra-opis">
              <strong>{dataPL(g.data)}</strong>
              {g.lokalizacja && <span>{g.lokalizacja}</span>}
              {grupaId === null && <span>{g.grupa}</span>}
              <span>rund: {g.rund}</span>
              {g.status === 'w_toku' && <span className="znaczek-w-toku">w toku</span>}
            </div>
            {g.status === 'w_toku' && g.rund === 0 && g.przyStole.length > 0 ? (
              // Gra bez rund: nie ma jeszcze miejsc (same zera), więc pokazujemy kolejność przy stole
              <ol className="stol" aria-label="Kolejność przy stole">
                {g.przyStole.map((imie, i) => (
                  <li key={imie}>
                    {i + 1}. {imie}
                    {i === 0 && <span className="rozdajacy">R</span>}
                  </li>
                ))}
              </ol>
            ) : (
              <ol className="wyniki">
                {g.wyniki.map((w) => (
                  <li key={w.graczId} className={w.miejsce === 1 ? 'zwyciezca' : undefined}>
                    <span className="miejsce">{w.miejsce}.</span>
                    <span className="imie">{w.imie}</span>
                    <span className="suma">{punkty(w.suma)}</span>
                  </li>
                ))}
              </ol>
            )}
            {/* Ekran gry mają tylko gry z aplikacji (znana kolejność przy stole); zakończona – do podglądu,
                wznowienia (do 24 h od założenia) i usunięcia */}
            {g.przyStole.length > 0 && (
              <button
                type="button"
                className={`przycisk maly przycisk-gry${g.status === 'w_toku' ? '' : ' drugi'}`}
                onClick={() => onOtworzGre(g.graId)}
              >
                {g.status === 'w_toku' ? 'Otwórz grę' : 'Pokaż grę'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Ekran>
  )
}
