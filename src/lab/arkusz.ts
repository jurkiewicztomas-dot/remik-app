// Operacje na stylach w dokumencie ramki (CSSOM): podgląd zmian na żywo i ustalanie, która reguła wygrywa dla elementu.
// Podgląd zmienia TE SAME reguły, co zapis do pliku (ten sam wybór reguły: wybierzRegule), więc nie rozjeżdża się z wynikiem.
import { porownajSpecyficznosc, specyficznosc } from './specyficznosc.ts'
import type { Specyficznosc } from './specyficznosc.ts'
import { dzielSelektory, normalizujSelektor, wybierzRegule } from './wlasciwosci.ts'

/** Jedna niezapisana zmiana: właściwość w regule o danym selektorze */
export interface Edycja {
  selektor: string // postać kanoniczna (normalizujSelektor)
  wlasciwosc: string
  wartosc: string
}

const jestRegulaStylu = (regula: CSSRule): regula is CSSStyleRule => 'selectorText' in regula && 'style' in regula

/** Arkusz z komponenty.css (Vite w trybie dev wstawia każdy plik CSS jako <style data-vite-dev-id="…">) */
export function arkuszKomponentow(doc: Document): CSSStyleSheet | null {
  for (const arkusz of doc.styleSheets) {
    const wlasciciel = arkusz.ownerNode as Element | null
    if (wlasciciel?.getAttribute?.('data-vite-dev-id')?.endsWith('/komponenty.css')) return arkusz
  }
  return null
}

// --- Podgląd na żywo ---

const cofniecia = new WeakMap<Document, (() => void)[]>()

/** Cofa wszystkie zmiany podglądu w dokumencie (przywraca arkusz do stanu z pliku) */
export function cofnijPodglad(doc: Document) {
  for (const cofnij of cofniecia.get(doc) ?? []) cofnij()
  cofniecia.delete(doc)
}

/** Porzuca zapis cofnięć bez cofania – po zapisie do pliku HMR sam podmienia arkusz na nowy */
export function zapomnijPodglad(doc: Document) {
  cofniecia.delete(doc)
}

/**
 * Ustawia w dokumencie dokładnie podane edycje (najpierw cofa poprzednie). Zwraca false, gdy arkusza jeszcze nie ma
 * (ramka dopiero się ładuje) – wywołujący może spróbować ponownie.
 */
export function zastosujPodglad(doc: Document, edycje: Edycja[]): boolean {
  cofnijPodglad(doc)
  if (edycje.length === 0) return true
  const arkusz = arkuszKomponentow(doc)
  if (!arkusz) return false
  const cofniecie: (() => void)[] = []
  for (const e of edycje) {
    const reguly = [...arkusz.cssRules].filter(jestRegulaStylu).filter((r) => normalizujSelektor(r.selectorText) === e.selektor)
    const idx = wybierzRegule(reguly.map((r) => ({ ma: r.style.getPropertyValue(e.wlasciwosc) !== '' })))
    if (idx !== null) {
      const regula = reguly[idx]
      // Cofamy przez przywrócenie CAŁEGO tekstu reguły, a nie przez removeProperty: skrót z var() (np. `background: var(--bialy)`)
      // przeglądarka rozkłada na właściwości szczegółowe i usunięcie jednej z nich psuje cały skrót
      const stary = regula.style.cssText
      regula.style.setProperty(e.wlasciwosc, e.wartosc)
      cofniecie.push(() => (regula.style.cssText = stary))
    } else {
      const poz = arkusz.insertRule(`${e.selektor} { ${e.wlasciwosc}: ${e.wartosc} }`, arkusz.cssRules.length)
      const regula = arkusz.cssRules[poz]
      cofniecie.push(() => {
        const j = [...arkusz.cssRules].indexOf(regula)
        if (j >= 0) arkusz.deleteRule(j)
      })
    }
  }
  cofniecia.set(doc, cofniecie.reverse())
  return true
}

// --- Która reguła ustala właściwość ---

/** Skróty, które mogą ustawiać daną właściwość (inspektor edytuje właściwości szczegółowe) */
const SKROTY: Record<string, string[]> = {
  'padding-top': ['padding'],
  'padding-right': ['padding'],
  'padding-bottom': ['padding'],
  'padding-left': ['padding'],
  'margin-top': ['margin'],
  'margin-right': ['margin'],
  'margin-bottom': ['margin'],
  'margin-left': ['margin'],
  'border-width': ['border'],
  'border-style': ['border'],
  'border-color': ['border'],
  'background-color': ['background'],
}

export interface Ustalajaca {
  selektor: string // kanoniczny, z listy tylko część dotycząca elementu nie jest wydzielana (cała reguła)
  /** Wartość zapisana w regule; null, gdy właściwość ustawia skrót (np. `padding: 8px 12px`) albo wartość zawiera var() w skrócie */
  wartosc: string | null
  /** true = reguła z komponenty.css (da się ją edytować w inspektorze) */
  edytowalna: boolean
}

interface Kandydat extends Ustalajaca {
  spec: Specyficznosc
  kolejnosc: number
  important: boolean
}

/**
 * Reguła, która przy obecnym stanie arkuszy ustala wartość właściwości dla elementu (zasady kaskady: !important,
 * specyficzność, kolejność). null = żadna reguła jej nie ustawia (wartość dziedziczona albo domyślna przeglądarki).
 */
export function ktoUstala(doc: Document, el: Element, prop: string): Ustalajaca | null {
  const wlasciwosci = [prop, ...(SKROTY[prop] ?? [])]
  const komponenty = arkuszKomponentow(doc)
  let najlepszy: Kandydat | null = null
  let numer = 0
  for (const arkusz of doc.styleSheets) {
    let reguly: CSSRuleList
    try {
      reguly = arkusz.cssRules
    } catch {
      continue // arkusz z innej domeny
    }
    for (const regula of reguly) {
      numer++
      if (!jestRegulaStylu(regula)) continue
      const ustawione = wlasciwosci.find((w) => regula.style.getPropertyValue(w) !== '')
      if (!ustawione) continue
      let spec: Specyficznosc | null = null
      for (const czesc of dzielSelektory(regula.selectorText)) {
        let pasuje = false
        try {
          pasuje = el.matches(czesc)
        } catch {
          // selektor, którego przeglądarka nie obsługuje w matches() (np. pseudoelement) – pomijamy
        }
        if (pasuje) {
          const s = specyficznosc(czesc)
          if (!spec || porownajSpecyficznosc(s, spec) > 0) spec = s
        }
      }
      if (!spec) continue
      const kandydat: Kandydat = {
        selektor: normalizujSelektor(regula.selectorText),
        wartosc: ustawione === prop ? regula.style.getPropertyValue(prop) : null,
        edytowalna: arkusz === komponenty,
        spec,
        kolejnosc: numer,
        important: regula.style.getPropertyPriority(ustawione) === 'important',
      }
      if (!najlepszy || wygrywa(kandydat, najlepszy)) najlepszy = kandydat
    }
  }
  return najlepszy && { selektor: najlepszy.selektor, wartosc: najlepszy.wartosc, edytowalna: najlepszy.edytowalna }
}

function wygrywa(a: Kandydat, b: Kandydat): boolean {
  if (a.important !== b.important) return a.important
  const roznica = porownajSpecyficznosc(a.spec, b.spec)
  return roznica !== 0 ? roznica > 0 : a.kolejnosc > b.kolejnosc
}
