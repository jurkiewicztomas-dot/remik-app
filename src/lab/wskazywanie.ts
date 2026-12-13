// Wskazywanie elementów w ramce (dokument iframe jest z tego samego źródła, więc tablica ma do niego bezpośredni dostęp):
// podświetlenie po najechaniu, przechwycenie kliknięcia w trybie wskazywania i ścieżka od elementu do korzenia ekranu.

export interface Wezel {
  el: HTMLElement
  tag: string
  /** Klasy aplikacji (`w-…`) oraz `ekran` – to z nich wybieramy klasę do edycji */
  klasy: string[]
}

const jestKlasaAplikacji = (k: string) => k.startsWith('w-') || k === 'ekran'

/** Węzły od korzenia ekranu (`main.ekran`) do klikniętego elementu włącznie */
export function sciezka(el: HTMLElement): Wezel[] {
  const wynik: Wezel[] = []
  for (let w: HTMLElement | null = el; w && w.tagName !== 'BODY' && w.tagName !== 'HTML'; w = w.parentElement) {
    wynik.unshift({ el: w, tag: w.tagName.toLowerCase(), klasy: [...w.classList].filter(jestKlasaAplikacji) })
    if (w.tagName === 'MAIN' && w.classList.contains('ekran')) break
  }
  return wynik
}

/** Klasa ekranu z korzenia ścieżki: `w-ekran-historia`, `w-start` itd. (null, gdy ekran jej nie ma) */
export function klasaEkranu(sc: Wezel[]): string | null {
  return sc[0]?.klasy.find((k) => k.startsWith('w-ekran-') || k === 'w-start') ?? null
}

/** Opis elementu do notatek i podpisów: `button.w-przycisk.w-przycisk--maly` */
export const opisElementu = (w: Wezel) => `${w.tag}${w.klasy.map((k) => `.${k}`).join('')}`

// --- Nakładki podświetlenia w dokumencie ramki ---

const STYL_NAKLADKI =
  'position:fixed;pointer-events:none;z-index:2147483647;box-sizing:border-box;border-radius:2px;display:none;'

function nakladka(doc: Document, id: string, kolor: string): HTMLElement {
  let el = doc.getElementById(id)
  if (!el) {
    el = doc.createElement('div')
    el.id = id
    el.style.cssText = `${STYL_NAKLADKI}outline:2px solid ${kolor};background:${kolor}22;`
    doc.documentElement.appendChild(el)
  }
  return el
}

function ustawNakladke(el: HTMLElement, cel: Element | null) {
  if (!cel || !cel.isConnected) {
    el.style.display = 'none'
    return
  }
  const r = cel.getBoundingClientRect()
  Object.assign(el.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
}

export interface Opcje {
  /** Czy tryb wskazywania jest włączony (czytane przy każdym zdarzeniu, więc zmiana działa bez ponownego podpinania) */
  czyTryb: () => boolean
  onWybrano: (el: HTMLElement) => void
  /** Element, który ma stale świecić na niebiesko (wybrany w panelu) */
  wybrany: () => Element | null
}

/** Podpina obsługę zdarzeń w dokumencie ramki; zwraca funkcję odpinającą i odświeżającą nakładkę wybranego elementu */
export function podlaczWskazywanie(doc: Document, opcje: Opcje): { odepnij: () => void; odswiez: () => void } {
  const okno = doc.defaultView!
  const hover = nakladka(doc, 'lab-podswietlenie', '#ffb020')
  const wybrany = nakladka(doc, 'lab-wybrany', '#3b9eff')
  const odswiez = () => ustawNakladke(wybrany, opcje.wybrany())

  const cel = (e: Event) => {
    const t = e.target
    return t instanceof doc.defaultView!.HTMLElement && !t.id.startsWith('lab-') ? t : null
  }
  const najechanie = (e: Event) => {
    if (!opcje.czyTryb()) return ustawNakladke(hover, null)
    ustawNakladke(hover, cel(e))
  }
  // W trybie wskazywania nic w ramce nie reaguje na dotyk (przyciski, pola, listy): tylko wybieramy element
  const zablokuj = (e: Event) => {
    if (!opcje.czyTryb()) return
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'click') {
      const el = cel(e)
      if (el) opcje.onWybrano(el)
    }
  }
  const opuszczenie = () => ustawNakladke(hover, null)

  doc.addEventListener('mousemove', najechanie, true)
  doc.addEventListener('mouseleave', opuszczenie, true)
  for (const typ of ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart']) doc.addEventListener(typ, zablokuj, true)
  okno.addEventListener('scroll', odswiez, true)
  okno.addEventListener('resize', odswiez)
  return {
    odswiez,
    odepnij() {
      doc.removeEventListener('mousemove', najechanie, true)
      doc.removeEventListener('mouseleave', opuszczenie, true)
      for (const typ of ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart']) doc.removeEventListener(typ, zablokuj, true)
      okno.removeEventListener('scroll', odswiez, true)
      okno.removeEventListener('resize', odswiez)
      hover.remove()
      wybrany.remove()
    },
  }
}
