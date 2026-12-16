// Pigułka z listą rozwijaną, np. „Miejsce: wszystkie ▾”. Widać napis, a na nim leży przezroczysty
// <select> – dzięki temu dotknięcie otwiera systemową listę iPhone'a.
interface Props {
  /** Napis przed wartością i nazwa dla czytnika ekranu, np. „Miejsce” */
  etykieta: string
  opcje: { wartosc: string; napis: string }[]
  wartosc: string
  onZmiana: (wartosc: string) => void
  /**
   * Tryb „chip”: pigułka pokazuje tylko napis – `napisPusty`, gdy wartość jest pusta (wygląd odznaczonego chipa),
   * a przy wyborze samą nazwę wybranej opcji (wygląd zaznaczonego chipa). Bez tego: „Etykieta: wartość ▾”.
   */
  napisPusty?: string
}

export default function PigulkaWyboru({ etykieta, opcje, wartosc, onZmiana, napisPusty }: Props) {
  const wybrana = napisPusty !== undefined && wartosc !== ''
  return (
    <label className={wybrana ? 'w-pigulka w-pigulka--wybrana' : napisPusty !== undefined ? 'w-pigulka w-pigulka--chip' : 'w-pigulka'}>
      <span aria-hidden="true">
        {napisPusty === undefined ? (
          <>
            {etykieta}: <strong>{opcje.find((o) => o.wartosc === wartosc)?.napis}</strong> ▾
          </>
        ) : wartosc === '' ? (
          napisPusty
        ) : (
          opcje.find((o) => o.wartosc === wartosc)?.napis
        )}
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
