// Forma: kropka na grę okna, najnowsza z prawej. W kropce cyfra pozycji – kolor nie jest jedyną informacją.
// Wspólne dla rankingu na pulpicie, Porównania i Karty gracza.
import type { LokataWGrze } from './model/statystyki/zbiorGier.ts'

export default function KropkiFormy({ pozycje }: { pozycje: (LokataWGrze | null)[] }) {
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
