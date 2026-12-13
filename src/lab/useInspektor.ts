// Stan inspektora na tablicy: niezapisane edycje stylów, tryb wskazywania i wybrany element.
// Dba o to, żeby edycje były widoczne w KAŻDEJ ramce, także załadowanej później (np. po ↻ albo zmianie telefonu).
import { useCallback, useEffect, useRef, useState } from 'react'
import { cofnijPodglad, zapomnijPodglad, zastosujPodglad } from './arkusz.ts'
import type { Edycja } from './arkusz.ts'
import { podlaczWskazywanie } from './wskazywanie.ts'

/** Edycja z opisem do listy zmian: poprzednia wartość (tylko do pokazania) i nazwa właściwości po polsku */
export interface PozycjaZmian extends Edycja {
  stara: string
  etykieta: string
}

export interface Wybor {
  ramkaId: string
  el: HTMLElement
  /** Rośnie przy każdym wyborze – panel używa go jako klucza, więc dla nowego elementu startuje od zera */
  numer: number
}

interface PodlaczonaRamka {
  iframe: HTMLIFrameElement
  doc: Document
  odepnij: () => void
  odswiez: () => void
}

const PROBY_ARKUSZA = 30 // ramka może jeszcze ładować style: próbujemy co 100 ms przez 3 sekundy

export function useInspektor() {
  const ramki = useRef(new Map<string, PodlaczonaRamka>())
  const [edycje, setEdycje] = useState<PozycjaZmian[]>([])
  const [wskazywanie, setWskazywanie] = useState(false)
  const [wybor, setWybor] = useState<Wybor | null>(null)

  // Zdarzenia w ramkach czytają świeże wartości przez referencje (bez ponownego podpinania nasłuchu)
  const edycjeRef = useRef(edycje) // aktualizowana w `ustawEdycje`, żeby podgląd nie czekał na render
  const wskazywanieRef = useRef(wskazywanie)
  const wyborRef = useRef(wybor)
  const numerWyboru = useRef(0)
  useEffect(() => {
    wskazywanieRef.current = wskazywanie
    wyborRef.current = wybor
  }, [wskazywanie, wybor])

  const synchronizuj = useCallback(function synchronizuj(doc: Document, proba = 0) {
    if (!zastosujPodglad(doc, edycjeRef.current) && proba < PROBY_ARKUSZA) setTimeout(() => synchronizuj(doc, proba + 1), 100)
  }, [])

  /**
   * Zmienia listę edycji i OD RAZU stosuje ją we wszystkich ramkach (zanim React odświeży panel), bo panel przy
   * renderowaniu czyta już zmienione style. Ramki załadowane później dostają ten sam stan w `naZaladowano`.
   */
  const ustawEdycje = useCallback(
    (zmien: (poprzednie: PozycjaZmian[]) => PozycjaZmian[]) => {
      const nowe = zmien(edycjeRef.current)
      edycjeRef.current = nowe
      for (const r of ramki.current.values()) synchronizuj(r.doc)
      setEdycje(nowe)
    },
    [synchronizuj],
  )

  // Zmiana wyboru albo trybu: odśwież niebieską nakładkę
  useEffect(() => {
    for (const r of ramki.current.values()) r.odswiez()
  }, [wybor, wskazywanie])

  const naZaladowano = useCallback(
    (id: string, iframe: HTMLIFrameElement) => {
      const doc = iframe.contentDocument
      if (!doc) return
      ramki.current.get(id)?.odepnij()
      const { odepnij, odswiez } = podlaczWskazywanie(doc, {
        czyTryb: () => wskazywanieRef.current,
        onWybrano: (el) => {
          setWybor({ ramkaId: id, el, numer: ++numerWyboru.current })
          setWskazywanie(false) // jedno wskazanie = jeden wybór, jak „Zbadaj element” w przeglądarce
        },
        wybrany: () => (wyborRef.current?.ramkaId === id ? wyborRef.current.el : null),
      })
      ramki.current.set(id, { iframe, doc, odepnij, odswiez })
      synchronizuj(doc)
    },
    [synchronizuj],
  )

  const naUsunieto = useCallback((id: string) => {
    ramki.current.get(id)?.odepnij()
    ramki.current.delete(id)
    setWybor((w) => (w?.ramkaId === id ? null : w))
  }, [])

  /** „Odrzuć”: usuwa edycje i przywraca arkusze we wszystkich ramkach */
  const odrzuc = useCallback(() => {
    edycjeRef.current = []
    for (const r of ramki.current.values()) cofnijPodglad(r.doc)
    setEdycje([])
  }, [])

  /** Po zapisie do pliku: edycje są już w pliku, a HMR sam podmieni arkusz – nie cofamy podglądu (bez mignięcia) */
  const poZapisie = useCallback(() => {
    edycjeRef.current = []
    for (const r of ramki.current.values()) zapomnijPodglad(r.doc)
    setEdycje([])
  }, [])

  const tytulRamki = useCallback((id: string) => ramki.current.get(id)?.iframe.title ?? '', [])

  useEffect(() => () => ramki.current.forEach((r) => r.odepnij()), [])

  return { edycje, setEdycje: ustawEdycje, wskazywanie, setWskazywanie, wybor, setWybor, naZaladowano, naUsunieto, odrzuc, poZapisie, tytulRamki }
}
