// Wybór z listy „chipami” w pigułce z białą ramką, np. grupy w WYNIKACH: jedna pozycja (`wartosc` = tekst) albo
// kilka (`wartosc` = lista; o tym, co zrobi dotknięcie, decyduje `onZmiana`). Chipy zawijają się
// do kolejnych wierszy. (`Chip` to tylko etykieta – te są przyciskami.)
interface Props {
  /** Nazwa dla czytnika ekranu, np. „Grupa” */
  etykieta: string
  /** `wylaczona` – wyszarzona, nie da się jej dotknąć (powód pokazuje ekran obok) */
  opcje: { wartosc: string; napis: string; wylaczona?: boolean }[]
  wartosc: string | string[]
  onZmiana: (wartosc: string) => void
}

export default function ChipyWyboru({ etykieta, opcje, wartosc, onZmiana }: Props) {
  const zaznaczone = Array.isArray(wartosc) ? wartosc : [wartosc]
  return (
    <div className="w-chipy" role="group" aria-label={etykieta}>
      {opcje.map((o) => (
        <button
          key={o.wartosc}
          type="button"
          aria-pressed={zaznaczone.includes(o.wartosc)}
          disabled={o.wylaczona}
          onClick={() => onZmiana(o.wartosc)}
        >
          {o.napis}
        </button>
      ))}
    </div>
  )
}
