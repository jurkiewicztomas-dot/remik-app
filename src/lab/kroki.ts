// Wykonuje kroki scenariusza „kliknij tu, potem tu” w dokumencie ramki.
// Dzięki temu da się pokazać stan wewnętrzny ekranu (np. Karta gracza) bez zmian w kodzie ekranów.
import type { Krok } from './scenariusze.ts'

const DOMYSLNY_SELEKTOR = 'button, a, summary, [role="button"]'
const normalizuj = (t: string) => t.replace(/\s+/g, ' ').trim().toLowerCase()

function znajdz(krok: Krok): HTMLElement | null {
  const szukany = normalizuj(krok.tekst ?? '')
  const kandydaci = document.querySelectorAll<HTMLElement>(krok.w ?? DOMYSLNY_SELEKTOR)
  for (const el of kandydaci) {
    const tekst = normalizuj(`${el.textContent ?? ''} ${el.getAttribute('aria-label') ?? ''}`)
    if (tekst.includes(szukany)) return el
  }
  return null
}

const czekaj = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Zwraca opis pierwszego kroku, którego nie udało się wykonać (albo null, gdy poszło wszystko) */
export async function wykonajKroki(kroki: Krok[]): Promise<string | null> {
  for (const krok of kroki) {
    let el: HTMLElement | null = null
    // Ekran może jeszcze się rysować (dane z bazy ładują się chwilę) – próbujemy do 4 sekund
    for (let i = 0; i < 40 && !(el = znajdz(krok)); i++) await czekaj(100)
    if (!el) return `Nie znaleziono elementu: ${krok.w ?? DOMYSLNY_SELEKTOR} / „${krok.tekst ?? ''}”`
    if (krok.wpisz !== undefined && el instanceof HTMLInputElement) {
      // React nasłuchuje na natywnym setterze – zwykłe `el.value = …` nie wywołałoby onChange
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, krok.wpisz)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    } else if (krok.wybierz !== undefined && el instanceof HTMLSelectElement) {
      const cel = [...el.options].find((o) => normalizuj(o.text).includes(normalizuj(krok.wybierz!)))
      if (!cel) return `Brak pozycji „${krok.wybierz}” na liście`
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(el, cel.value)
      el.dispatchEvent(new Event('change', { bubbles: true }))
    } else {
      el.click()
    }
    await czekaj(150)
  }
  return null
}
