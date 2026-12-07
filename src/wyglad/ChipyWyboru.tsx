// Wybór z listy „chipami” na białej pigułce, np. grupy w WYNIKACH: jedna pozycja (`wartosc` = tekst) albo
// kilka (`wartosc` = lista; o tym, co zrobi dotknięcie, decyduje `onZmiana`). Chipy zawijają się
// do kolejnych wierszy. (`Chip` to tylko etykieta – te są przyciskami.)
interface Props {
  /** Nazwa dla czytnika ekranu, np. „Grupa” */
  etykieta: string
  opcje: { wartosc: string; napis: string }[]
  wartosc: string | string[]
  onZmiana: (wartosc: string) => void
}

export default function ChipyWyboru({ etykieta, opcje, wartosc, onZmiana }: Props) {
  const zaznaczone = Array.isArray(wartosc) ? wartosc : [wartosc]
  return (
    <div className="w-chipy" role="group" aria-label={etykieta}>
      {opcje.map((o) => (
        <button key={o.wartosc} type="button" aria-pressed={zaznaczone.includes(o.wartosc)} onClick={() => onZmiana(o.wartosc)}>
          {o.napis}
        </button>
      ))}
    </div>
  )
}
