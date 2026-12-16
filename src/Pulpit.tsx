// Pulpit ekranu „Wyniki” (docs/wyniki.md, rozdz. 4): ranking z formą, kafelki i linki do szczegółów.
// Tylko wyświetlanie – liczby przygotowuje model/statystyki/ (tabela.ts, forma.ts, pulpit.ts).
import KropkiFormy from './KropkiFormy.tsx'
import type { Forma } from './model/statystyki/forma.ts'
import type { KartaGracza } from './model/statystyki/karty.ts'
import type { Skrocona } from './model/statystyki/ogolne.ts'
import type {
  Ciekawostka,
  GraczKafelka,
  NajlepszaForma,
  NajwiecejWygranych,
  OstatniaGra,
  TempoGry,
  TempoWiersza,
} from './model/statystyki/pulpit.ts'
import Karta from './wyglad/Karta.tsx'
import { Przycisk } from './wyglad/Przycisk.tsx'

interface Props {
  /** Gracze w kolejności rankingu */
  gracze: KartaGracza[]
  forma: Forma
  ostatnia: OstatniaGra | null
  najlepsza: NajlepszaForma | null
  wygrane: NajwiecejWygranych | null
  ciekawostka: Ciekawostka | null
  tempo: TempoGry
  onGracz: (graczId: string) => void
  onPorownanie: () => void
  onRekordy: () => void
  onPojedynki: () => void
  onKreator: () => void
}

const imiona = ({ lista, reszta }: Skrocona<GraczKafelka>) =>
  lista.map((g) => g.imie).join(', ') + (reszta ? ` +${reszta}` : '')

export default function Pulpit(props: Props) {
  const { gracze, forma, ostatnia, najlepsza, wygrane, ciekawostka, tempo } = props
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
              <tr key={g.graczId} className={g.porownywalny ? undefined : 'w-szary'} onClick={() => props.onGracz(g.graczId)}>
                <td>{g.pozycja === null ? '—' : `${g.pozycja}.`}</td>
                <th>
                  <button type="button">{g.imie}</button>
                </th>
                <td>
                  <strong>{g.sredniaNaRunde}</strong>
                </td>
                <td>{g.suma}</td>
                <td>
                  <KropkiFormy pozycje={forma.gracze.get(g.graczId)?.pozycje ?? []} />
                  <Trend gracz={g} />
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
        <Karta className="w-kafelek w-kafelek--szeroki">
          <h2>Tempo gry</h2>
          <div className="w-tempo">
            <Tempo nazwa="Gra" wiersz={tempo.gra} />
            <Tempo nazwa="Runda" wiersz={tempo.runda} />
          </div>
        </Karta>
      </div>

      <div className="w-linki">
        <Przycisk wariant="drugorzedny" onClick={props.onPorownanie}>
          Porównanie graczy
        </Przycisk>
        <Przycisk wariant="drugorzedny" onClick={props.onRekordy}>
          Rekordy i passy
        </Przycisk>
        <Przycisk wariant="drugorzedny" onClick={props.onPojedynki}>
          Pojedynki
        </Przycisk>
        <Przycisk wariant="drugorzedny" onClick={props.onKreator}>
          Kreator statystyk
        </Przycisk>
      </div>
    </>
  )
}

function Tempo({ nazwa, wiersz }: { nazwa: string; wiersz: TempoWiersza }) {
  return (
    <div>
      <p className="w-tempo-nazwa">{nazwa}</p>
      <p>
        śr. <strong>{wiersz.srednia}</strong>
      </p>
      <p>
        mediana <strong>{wiersz.mediana}</strong>
      </p>
      <p className="w-tempo-podpis">{wiersz.podpis}</p>
    </div>
  )
}

const OPISY_TRENDU = { lepiej: 'w górę', gorzej: 'w dół', bez_zmian: 'bez zmian' }

/** Strzałka trendu (ostatnie 5 gier wobec wszystkich); „—” poniżej 8 gier. Szary wiersz bez kolorów. */
function Trend({ gracz }: { gracz: KartaGracza }) {
  const { trend, porownywalny } = gracz
  const kolor =
    !porownywalny || !trend ? '' : trend.kierunek === 'lepiej' ? ' w-lider' : trend.kierunek === 'gorzej' ? ' w-ostatni' : ''
  return (
    <span
      className={`w-trend${kolor}`}
      role="img"
      aria-label={`Trend: ${trend ? OPISY_TRENDU[trend.kierunek] : 'za mało gier'}`}
    >
      {trend?.znak ?? '—'}
    </span>
  )
}
