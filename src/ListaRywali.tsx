// Bilans z rywalami (docs/wyniki.md, rozdz. 8): wiersz na rywala, „wyżej : niżej”. Wspólne dla ekranu
// Pojedynki i Karty gracza. Tylko wyświetlanie – liczby i kolejność przygotowuje model/statystyki/karty.ts.
import type { RywalNaKarcie } from './model/statystyki/karty.ts'
import { MIN_WSPOLNYCH } from './model/statystyki/pojedynki.ts'

export default function ListaRywali({ rywale }: { rywale: RywalNaKarcie[] }) {
  if (rywale.length === 0) return <p>Brak wspólnych gier z innymi graczami.</p>
  return (
    <>
      <ul className="w-rywale">
        {rywale.map((r) => (
          <li key={r.graczId} className={r.maloGier ? 'w-szary' : undefined}>
            <span>
              {r.imie}
              <small>
                gry: {r.gier}
                {r.remisy > 0 && ` · remisy: ${r.remisy}`}
              </small>
            </span>
            <strong className={r.ocena === 'lepiej' ? 'w-lider' : r.ocena ? 'w-ostatni' : undefined}>
              {r.wyzej} : {r.nizej}
            </strong>
          </li>
        ))}
      </ul>
      {rywale.some((r) => r.maloGier) && (
        <p className="w-rywale-uwaga">Szare: mniej niż {MIN_WSPOLNYCH} wspólnych gier – za mało, żeby oceniać.</p>
      )}
    </>
  )
}
