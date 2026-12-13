// Wspólny przycisk. Przyjmuje wszystko, co zwykły <button> (onClick, disabled, aria-label…).
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { klasyPrzycisku } from './klasyPrzycisku.ts'
import type { WariantPrzycisku } from './klasyPrzycisku.ts'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { wariant?: WariantPrzycisku }

export function Przycisk({ wariant = 'glowny', className, type = 'button', ...reszta }: Props) {
  return <button type={type} className={klasyPrzycisku(wariant, className)} {...reszta} />
}

type PropsPliku = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'hidden'> & {
  wariant?: WariantPrzycisku
  children: ReactNode
}

/** Przycisk wyboru pliku (np. IMPORT): <label> z ukrytym polem – dotknięcie otwiera wybór pliku */
export function PrzyciskPliku({ wariant = 'maly', children, disabled, className, ...pole }: PropsPliku) {
  const klasy = [className, disabled ? 'w-przycisk--wylaczony' : ''].filter(Boolean).join(' ')
  return (
    <label className={klasyPrzycisku(wariant, klasy || undefined)}>
      {children}
      <input type="file" disabled={disabled} hidden {...pole} />
    </label>
  )
}
