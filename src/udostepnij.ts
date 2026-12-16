// Wysłanie tekstu: arkusz udostępniania systemu (Web Share API), a bez niego – schowek. Działa offline.
export type WynikUdostepnienia = 'udostepniono' | 'skopiowano' | 'anulowano' | 'blad'

/**
 * Wołać bezpośrednio z kliknięcia i z gotowym tekstem: Safari wymaga gestu użytkownika, a `navigator.share` jest tu
 * wywołane przed pierwszym `await`.
 */
export async function udostepnij(tekst: string): Promise<WynikUdostepnienia> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: tekst })
      return 'udostepniono'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'anulowano'
      // inny błąd: próbujemy schowka
    }
  }
  try {
    await navigator.clipboard.writeText(tekst)
    return 'skopiowano'
  } catch {
    return 'blad'
  }
}
