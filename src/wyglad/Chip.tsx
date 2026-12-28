// Mała etykieta: status rundy albo znaczek „R” / „J” (specyfikacja, rozdz. 7).
// SUPER WIN: wypełniony na biało, WIN i WYJŚCIE: biała obwódka, BEZ WYJŚCIA: jasna czerwień.
// Nazwy „granat” i „zielen” zostały po poprzednim wyglądzie – oba dają dziś to samo (biel).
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
