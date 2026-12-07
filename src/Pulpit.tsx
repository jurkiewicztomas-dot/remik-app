// Pulpit ekranu „Wyniki” (docs/wyniki.md, rozdz. 4): ranking z formą, kafelki i linki do szczegółów.
// Tylko wyświetlanie – liczby przygotowuje model/statystyki/ (tabela.ts, forma.ts, pulpit.ts).
import { useState } from 'react'
import type { Forma } from './model/statystyki/forma.ts'
import { nazwaZPozycja } from './model/statystyki/karty.ts'
import type { KartaGracza } from './model/statystyki/karty.ts'
import type { Skrocona } from './model/statystyki/ogolne.ts'
import type { Ciekawostka, GraczKafelka, NajlepszaForma, NajwiecejWygranych, OstatniaGra } from './model/statystyki/pulpit.ts'
import type { LokataWGrze } from './model/statystyki/zbiorGier.ts'
import { SzczegolyGracza } from './TabelaGraczy.tsx'
import Karta from './wyglad/Karta.tsx'
import Okno from './wyglad/Okno.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

interface Props {
  /** Gracze w kolejności rankingu */
  gracze: KartaGracza[]
  forma: Forma
  ostatnia: OstatniaGra | null
  najlepsza: NajlepszaForma | null
  wygrane: NajwiecejWygranych | null
  ciekawostka: Ciekawostka | null
  onPorownanie: () => void
  onRekordy: () => void
}

const imiona = ({ lista, reszta }: Skrocona<GraczKafelka>) =>
  lista.map((g) => g.imie).join(', ') + (reszta ? ` +${reszta}` : '')

export default function Pulpit(props: Props) {
  const { gracze, forma, ostatnia, najlepsza, wygrane, ciekawostka } = props
  const [wybrany, setWybrany] = useState<KartaGracza | null>(null)

  return (
    <>
      <Karta className="w-tabela w-ranking">
        <table>
          <thead>
            <tr>
              <th aria-label="Pozycja" />
              <th>Gracz</th>
              <th>Śr.</th>
              <th>Suma</th>
              <th>Forma</th>
            </tr>
          </thead>
          <tbody>
            {gracze.map((g) => (
              <tr key={g.graczId} className={g.porownywalny ? undefined : 'w-szary'} onClick={() => setWybrany(g)}>
                <td>{g.pozycja === null ? '—' : `${g.pozycja}.`}</td>
                <th>
                  <button type="button">{g.imie}</button>
                </th>
                <td>
                  <strong>{g.sredniaNaRunde}</strong>
                </td>
                <td>{g.suma}</td>
                <td>
                  <Kropki pozycje={forma.gracze.get(g.graczId)?.pozycje ?? []} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Karta>

      <div className="w-kafelki">
        {ostatnia && (
          <Karta className="w-kafelek w-kafelek--szeroki">
            <h2>Ostatnia gra</h2>
            <p>
              {ostatnia.data} · {ostatnia.miejsce}
            </p>
            <p>
              <strong>{imiona(ostatnia.zwyciezcy) || '—'}</strong> · {ostatnia.suma} pkt
            </p>
          </Karta>
        )}
        <Karta className="w-kafelek">
          <h2>Najlepsza forma</h2>
          {najlepsza ? (
            <>
              <p>
                <strong>{imiona(najlepsza.gracze)}</strong>
              </p>
              <p>śr. pozycja {najlepsza.sredniaPozycja}</p>
            </>
          ) : (
            <p>—</p>
          )}
        </Karta>
        <Karta className="w-kafelek">
          <h2>Wygrane rundy z 3 ostatnich gier</h2>
          {wygrane ? (
            <>
              <p>
                <strong>{imiona(wygrane.gracze)}</strong>
              </p>
              <p>wygrane: {wygrane.wygrane}</p>
            </>
          ) : (
            <p>—</p>
          )}
        </Karta>
        {ciekawostka && (
          <Karta className="w-kafelek w-kafelek--szeroki">
            <button type="button" onClick={props.onRekordy}>
              <h2>Czy wiesz, że…</h2>
              <p>{ciekawostka.zdanie}</p>
              <span aria-hidden="true">›</span>
            </button>
          </Karta>
        )}
      </div>

      <div className="w-linki">
        <Przycisk wariant="drugorzedny" onClick={props.onPorownanie}>
          Porównanie graczy
        </Przycisk>
        <Przycisk wariant="drugorzedny" onClick={props.onRekordy}>
          Rekordy i passy
        </Przycisk>
        <Przycisk wariant="drugorzedny" disabled>
          Pojedynki <small>wkrótce</small>
        </Przycisk>
      </div>

      {wybrany && (
        <Okno tytul={nazwaZPozycja(wybrany)} onZamknij={() => setWybrany(null)}>
          <SzczegolyGracza karta={wybrany} />
        </Okno>
      )}
    </>
  )
}

/** Forma: kropka na grę okna, najnowsza z prawej. W kropce cyfra pozycji – kolor nie jest jedyną informacją. */
function Kropki({ pozycje }: { pozycje: (LokataWGrze | null)[] }) {
  const opis = pozycje.map((p) => p?.pozycja ?? 'bez rund').join(', ')
  return (
    <span className="w-forma" role="img" aria-label={`Forma: ${opis}`}>
      {pozycje.map((p, i) => (
        <span
          key={i}
          className={!p ? 'w-forma-brak' : p.pozycja === 1 ? 'w-forma-pierwsza' : p.ostatnia ? 'w-forma-ostatnia' : undefined}
        >
          {p?.pozycja ?? '–'}
        </span>
      ))}
    </span>
  )
}
