// Wspólny przycisk. Przyjmuje wszystko, co zwykły <button> (onClick, disabled, aria-label…).
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { klasyPrzycisku } from './klasyPrzycisku.ts'
import type { WariantPrzycisku } from './klasyPrzycisku.ts'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { wariant?: WariantPrzycisku }

export function Przycisk({ wariant = 'glowny', className, type = 'button', ...reszta }: Props) {
  return <button type={type} className={klasyPrzycisku(wariant, className)} {...reszta} />
}

type PropsPliku = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'hidden' | 'className'> & {
  wariant?: WariantPrzycisku
  children: ReactNode
}

/** Przycisk wyboru pliku (np. IMPORT): <label> z ukrytym polem – dotknięcie otwiera wybór pliku */
export function PrzyciskPliku({ wariant = 'maly', children, disabled, ...pole }: PropsPliku) {
  return (
    <label className={klasyPrzycisku(wariant, disabled ? 'w-przycisk--wylaczony' : undefined)}>
      {children}
      <input type="file" disabled={disabled} hidden {...pole} />
    </label>
  )
}
