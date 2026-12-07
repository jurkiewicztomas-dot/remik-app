// Status rundy jako chip w kolorach ze specyfikacji (rozdz. 7). Wspólny dla ekranu gry i WYNIKÓW.
import { SPOSOBY_ZAKONCZENIA } from '../model/wpisRundy.ts'
import type { StatusRundy } from '../model/typy.ts'
import Chip from './Chip.tsx'

const WYGLAD = {
  super_win: { kolor: 'granat', wypelniony: true },
  win: { kolor: 'granat', wypelniony: false },
  wyjscie: { kolor: 'zielen', wypelniony: false },
  bez_wyjscia: { kolor: 'czerwien', wypelniony: false },
} as const

export default function ChipStatusu({ status }: { status: StatusRundy }) {
  const opis = SPOSOBY_ZAKONCZENIA.find((s) => s.status === status)!.opis
  return <Chip {...WYGLAD[status]}>{opis.toUpperCase()}</Chip>
}
