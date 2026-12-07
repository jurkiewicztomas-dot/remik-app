// Pojedynki (docs/wyniki.md, rozdz. 8): wybór gracza chipami i jego bilans z każdym rywalem.
import ListaRywali from './ListaRywali.tsx'
import type { KartaGracza } from './model/statystyki/karty.ts'
import ChipyWyboru from './wyglad/ChipyWyboru.tsx'
import Karta from './wyglad/Karta.tsx'

interface Props {
  /** Gracze w kolejności rankingu */
  gracze: KartaGracza[]
  graczId: string
  onGracz: (graczId: string) => void
}

export default function Pojedynki({ gracze, graczId, onGracz }: Props) {
  // Bez wyboru (albo gdy wybranego nie ma w zbiorze) – pierwszy z rankingu
  const gracz = gracze.find((g) => g.graczId === graczId) ?? gracze[0]
  if (!gracz) return null

  return (
    <>
      <ChipyWyboru
        etykieta="Gracz"
        opcje={gracze.map((g) => ({ wartosc: g.graczId, napis: g.imie }))}
        wartosc={gracz.graczId}
        onZmiana={onGracz}
      />
      <Karta className="w-pojedynki">
        <h3>{gracz.imie} kontra</h3>
        <p>Wspólne gry: ile razy wyżej od rywala : ile razy niżej.</p>
        <ListaRywali rywale={gracz.rywale} />
      </Karta>
    </>
  )
}
