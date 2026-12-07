// Wybór jednej pozycji z listy „chipami” na białej pigułce, np. grupa w WYNIKACH. Chipy zawijają się
// do kolejnych wierszy. (`Chip` to tylko etykieta – te są przyciskami.)
interface Props {
  /** Nazwa dla czytnika ekranu, np. „Grupa” */
  etykieta: string
  opcje: { wartosc: string; napis: string }[]
  wartosc: string
  onZmiana: (wartosc: string) => void
}

export default function ChipyWyboru({ etykieta, opcje, wartosc, onZmiana }: Props) {
  return (
    <div className="w-chipy" role="group" aria-label={etykieta}>
      {opcje.map((o) => (
        <button key={o.wartosc} type="button" aria-pressed={o.wartosc === wartosc} onClick={() => onZmiana(o.wartosc)}>
          {o.napis}
        </button>
      ))}
    </div>
  )
}
