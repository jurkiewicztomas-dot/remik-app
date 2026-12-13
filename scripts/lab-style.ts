// Zapis zmian stylów z inspektora do src/wyglad/komponenty.css (etap 8L, krok L3).
// Logika czysta (tekst → tekst). PostCSS zmienia tylko wskazane deklaracje, reszta pliku (komentarze, wcięcia) zostaje.
// Wybór reguły i walidacja są wspólne z przeglądarką (src/lab/wlasciwosci.ts), więc podgląd na żywo i zapis są zgodne.
import postcss from 'postcss'
import type { Root, Rule } from 'postcss'
import {
  czyDozwolonaWartosc,
  czyDozwolonySelektor,
  normalizujSelektor,
  znajdzWlasciwosc,
  wybierzRegule,
} from '../src/lab/wlasciwosci.ts'

export interface ZmianaStylu {
  selektor: string
  wlasciwosc: string
  wartosc: string
}

export interface WynikZapisuStylu {
  css: string
  zmienione: number // deklaracje zmienione albo dopisane do już istniejących reguł
  nowe: number // nowo dopisane reguły (na końcu pliku)
}

export const NAGLOWEK_ZMIAN = '--- Zmiany z Laboratorium wyglądu (etap 8L) ---'

/** Reguły z poziomu głównego pliku (nie z wnętrza @media) o danym selektorze, w kolejności z pliku */
function reguly(root: Root, selektor: string): Rule[] {
  return root.nodes.filter((n): n is Rule => n.type === 'rule' && normalizujSelektor(n.selector) === selektor)
}

const maDeklaracje = (regula: Rule, prop: string) => regula.nodes.some((d) => d.type === 'decl' && d.prop === prop)

function dopiszDeklaracje(regula: Rule, prop: string, wartosc: string) {
  regula.append(postcss.decl({ prop, value: wartosc, raws: { before: '\n  ' } }))
}

/**
 * Zwraca nowy tekst pliku. Rzuca błąd (i nic nie zwraca), gdy cokolwiek jest niedozwolone – zapis jest „wszystko albo nic”.
 * Istniejąca deklaracja jest zmieniana w miejscu; brakująca dopisywana na końcu reguły; brakująca reguła na końcu pliku.
 */
export function zastosujZmianyStylu(css: string, zmiany: ZmianaStylu[]): WynikZapisuStylu {
  const root = postcss.parse(css)
  let zmienione = 0
  let nowe = 0
  for (const z of zmiany) {
    const selektor = normalizujSelektor(z.selektor)
    if (!znajdzWlasciwosc(z.wlasciwosc)) throw new Error(`Niedozwolona właściwość: ${z.wlasciwosc}`)
    if (!czyDozwolonySelektor(selektor)) throw new Error(`Niedozwolony selektor: ${z.selektor}`)
    if (!czyDozwolonaWartosc(z.wlasciwosc, z.wartosc)) throw new Error(`Niedozwolona wartość ${z.wlasciwosc}: ${z.wartosc}`)

    const pasujace = reguly(root, selektor)
    const idx = wybierzRegule(pasujace.map((r) => ({ ma: maDeklaracje(r, z.wlasciwosc) })))
    if (idx !== null) {
      const regula = pasujace[idx]
      const deklaracja = regula.nodes.find((d) => d.type === 'decl' && d.prop === z.wlasciwosc)
      if (deklaracja?.type === 'decl') deklaracja.value = z.wartosc
      else dopiszDeklaracje(regula, z.wlasciwosc, z.wartosc)
      zmienione++
      continue
    }

    // Nowa reguła na końcu pliku, pod wspólnym nagłówkiem (jeden na plik)
    const maNaglowek = root.nodes.some((n) => n.type === 'comment' && n.text.includes(NAGLOWEK_ZMIAN))
    if (!maNaglowek) root.append(postcss.comment({ text: NAGLOWEK_ZMIAN, raws: { before: '\n\n', left: ' ', right: ' ' } }))
    const regula = postcss.rule({ selector: selektor.replace(/,/g, ', '), raws: { before: '\n\n', between: ' ', after: '\n' } })
    dopiszDeklaracje(regula, z.wlasciwosc, z.wartosc)
    root.append(regula)
    nowe++
  }
  return { css: root.toString(), zmienione, nowe }
}
