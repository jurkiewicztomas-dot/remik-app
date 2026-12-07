// Pigułka z listą rozwijaną, np. „Miejsce: wszystkie ▾”. Widać napis, a na nim leży przezroczysty
// <select> – dzięki temu dotknięcie otwiera systemową listę iPhone'a.
interface Props {
  /** Napis przed wartością i nazwa dla czytnika ekranu, np. „Miejsce” */
  etykieta: string
  opcje: { wartosc: string; napis: string }[]
  wartosc: string
  onZmiana: (wartosc: string) => void
}

export default function PigulkaWyboru({ etykieta, opcje, wartosc, onZmiana }: Props) {
  return (
    <label className="w-pigulka">
      <span aria-hidden="true">
        {etykieta}: <strong>{opcje.find((o) => o.wartosc === wartosc)?.napis}</strong> ▾
      </span>
      <select aria-label={etykieta} value={wartosc} onChange={(e) => onZmiana(e.target.value)}>
        {opcje.map((o) => (
          <option key={o.wartosc} value={o.wartosc}>
            {o.napis}
          </option>
        ))}
      </select>
    </label>
  )
}
