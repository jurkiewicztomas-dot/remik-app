// Mała etykieta na białej karcie: status rundy albo znaczek „R” / „J” (specyfikacja, rozdz. 7).
// SUPER WIN: granat wypełniony, WIN: granat obwódka, WYJŚCIE: zieleń, BEZ WYJŚCIA: czerwień.
import type { HTMLAttributes } from 'react'

type Props = HTMLAttributes<HTMLSpanElement> & {
  kolor: 'granat' | 'zielen' | 'czerwien'
  wypelniony?: boolean
  /** Kółko na jedną literę („R”, „J”) */
  kolko?: boolean
}

export default function Chip({ kolor, wypelniony, kolko, className, ...reszta }: Props) {
  const klasy = [
    'w-chip',
    `w-chip--${kolor}`,
    wypelniony && 'w-chip--wypelniony',
    kolko && 'w-chip--kolko',
    className,
  ]
  return <span className={klasy.filter(Boolean).join(' ')} {...reszta} />
}
