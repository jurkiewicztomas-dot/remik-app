// Ekran HISTORIA: lista rozegranych gier z filtrem grupy, aktualizacją z arkusza i importem.
// Stan trzyma App.tsx, żeby nie ginął po wyjściu z ekranu.
import { useMemo } from 'react'
import type { ChangeEvent } from 'react'
import { listaGier } from './model/listaGier.ts'
import type { PozycjaListyGier } from './model/listaGier.ts'
import { grupyStale, partyjki } from './model/partyjka.ts'
import type { DaneRemika } from './model/typy.ts'
import { useStanSynchronizacji } from './sync/useStanSynchronizacji.ts'
import Chip from './wyglad/Chip.tsx'
import Ekran from './wyglad/Ekran.tsx'
import Karta from './wyglad/Karta.tsx'
import NaglowekPodstrony from './wyglad/NaglowekPodstrony.tsx'
import { Przycisk, PrzyciskPliku } from './wyglad/Przycisk.tsx'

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
  const grupy = dane ? grupyStale(dane) : []
  const listaPartyjek = dane ? partyjki(dane) : [] // osobna sekcja filtra (etap 5)

  return (
    <Ekran klasa="w-ekran-historia">
      <NaglowekPodstrony
        tytul="Historia"
        onWroc={onWroc}
        akcja={
          <PrzyciskPliku accept=".json,application/json" onChange={onImport} disabled={trwaImport}>
            {trwaImport ? 'Wczytuję…' : 'Import'}
          </PrzyciskPliku>
        }
      />

      <div className="w-historia-narzedzia">
        {(grupy.length > 0 || listaPartyjek.length > 0) && (
          <select
            className="w-pole"
            aria-label="Grupa"
            value={grupaId ?? ''}
            onChange={(e) => onGrupa(e.target.value || null)}
          >
            <option value="">Wszystkie</option>
            {grupy.length > 0 && (
              <optgroup label="Grupy">
                {grupy.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nazwa}
                  </option>
                ))}
              </optgroup>
            )}
            {listaPartyjek.length > 0 && (
              <optgroup label="Partyjki">
                {listaPartyjek.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nazwa}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        )}
        <Przycisk wariant="maly" onClick={onAktualizuj} disabled={pobieranie}>
          {pobieranie ? 'Aktualizuję…' : 'Aktualizuj'}
        </Przycisk>
      </div>

      {komunikat && (
        <Karta className="w-historia-komunikat" role="status">
          {komunikat}
        </Karta>
      )}

      {(grupy.length > 0 || listaPartyjek.length > 0) && <p className="w-podpis">gier: {gry.length}</p>}

      {dane && gry.length === 0 && <p className="w-pusto">Brak gier. Wczytaj historię przyciskiem IMPORT.</p>}

      <ul className="w-lista">
        {gry.map((g) => (
          <li key={g.graId}>
            <KartaGry gra={g} pokazGrupe={grupaId === null} onOtworz={onOtworzGre} />
          </li>
        ))}
      </ul>
    </Ekran>
  )
}

function KartaGry({
  gra: g,
  pokazGrupe,
  onOtworz,
}: {
  gra: PozycjaListyGier
  pokazGrupe: boolean
  onOtworz: (graId: string) => void
}) {
  // Ekran gry mają tylko gry z aplikacji (znana kolejność przy stole); zakończona – do podglądu,
  // wznowienia (do 24 h od założenia) i usunięcia
  const maEkran = g.przyStole.length > 0
  const wToku = g.status === 'w_toku'
  // Gra bez rund: nie ma jeszcze miejsc (same zera), więc pokazujemy kolejność przy stole
  const samStol = wToku && g.rund === 0 && maEkran
  const ostatnieMiejsce = Math.max(...g.wyniki.map((w) => w.miejsce))

  return (
    // Dotknąć można całej karty; przycisk w środku nie ma własnego onClick – jego kliknięcie
    // „wypływa” do karty (dzięki temu działa też z klawiatury i nie otwiera gry dwa razy)
    <Karta
      className={maEkran ? 'w-gra w-gra--klikalna' : 'w-gra'}
      onClick={maEkran ? () => onOtworz(g.graId) : undefined}
    >
      <div className="w-gra-opis">
        <strong>{dataPL(g.data)}</strong>
        {g.lokalizacja && <span>{g.lokalizacja}</span>}
        {pokazGrupe && <span>{g.grupa}</span>}
        <span>rund: {g.rund}</span>
        {wToku && (
          <Chip kolor="zielen" wypelniony>
            w toku
          </Chip>
        )}
      </div>

      {samStol ? (
        <ol className="w-gra-stol" aria-label="Kolejność przy stole">
          {g.przyStole.map((imie, i) => (
            <li key={imie}>
              {i + 1}. {imie}
              {i === 0 && (
                <Chip kolor="zielen" kolko title="Rozdaje w rundzie 1">
                  R
                </Chip>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <ol className="w-gra-wyniki">
          {g.wyniki.map((w) => (
            <li
              key={w.graczId}
              // Mniej punktów = lepiej: złoty dla lidera, jasna czerwień dla ostatniego miejsca
              className={w.miejsce === 1 ? 'w-lider' : w.miejsce === ostatnieMiejsce ? 'w-ostatni' : undefined}
            >
              <span>{w.miejsce}.</span>
              <span>{w.imie}</span>
              <span>{punkty(w.suma)}</span>
            </li>
          ))}
        </ol>
      )}

      {maEkran && (
        <Przycisk wariant="maly" className={wToku ? 'w-przycisk--pelny' : undefined}>
          {wToku ? 'Otwórz grę' : 'Pokaż grę'}
        </Przycisk>
      )}
    </Karta>
  )
}
