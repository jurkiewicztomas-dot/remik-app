// Karta na dane: przezroczysta z białą ramką (specyfikacja, rozdz. 7).
import type { HTMLAttributes } from 'react'

export default function Karta({ className, ...reszta }: HTMLAttributes<HTMLDivElement>) {
  return <div className={className ? `w-karta ${className}` : 'w-karta'} {...reszta} />
}
