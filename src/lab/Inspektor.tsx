// Inspektor elementów: klik w element w ramce → ścieżka klas `w-…`, wybór klasy do edycji, właściwości z podglądem na żywo
// we wszystkich ramkach, zapis do komponenty.css (lista zmian przed zapisem) i „Notatka do elementu” dla zmian struktury.
import { useMemo, useState } from 'react'
import { ktoUstala } from './arkusz.ts'
import PoleStylu from './PoleStylu.tsx'
import { sciezka, klasaEkranu, opisElementu } from './wskazywanie.ts'
import type { useInspektor } from './useInspektor.ts'
import { GRUPY_STYLU, WLASCIWOSCI, czyDozwolonaWartosc, czyDozwolonySelektor, normalizujSelektor, zawezDoEkranu } from './wlasciwosci.ts'
import type { Wlasciwosc } from './wlasciwosci.ts'

const NAGLOWKI = { 'Content-Type': 'application/json', 'x-lab': '1' }
const ADRES_STYLE = `${import.meta.env.BASE_URL}__lab/style`
const ADRES_NOTATKA = `${import.meta.env.BASE_URL}__lab/notatka`

type Zakres = 'wszedzie' | 'ekran'

async function wyslij(adres: string, tresc: unknown): Promise<Record<string, unknown>> {
  const odp = await fetch(adres, { method: 'POST', headers: NAGLOWKI, body: JSON.stringify(tresc) })
  const dane = (await odp.json()) as Record<string, unknown>
  if (!odp.ok) throw new Error(String(dane.blad ?? `Błąd ${odp.status}`))
  return dane
}

export default function Inspektor({ stan }: { stan: ReturnType<typeof useInspektor> }) {
  const { edycje, setEdycje, wskazywanie, setWskazywanie, wybor, poZapisie, odrzuc, tytulRamki } = stan
  const sc = useMemo(() => (wybor ? sciezka(wybor.el) : []), [wybor])
  const ekran = klasaEkranu(sc)
  // Start: klikany element i jego pierwsza klasa aplikacji (a gdy jej nie ma – najbliższy przodek z klasą).
  // Panel jest tworzony od nowa dla każdego wyboru (klucz w Tablica.tsx), więc wystarczy stan początkowy.
  const start = useMemo(() => {
    let i = sc.length - 1
    while (i > 0 && !sc[i].klasy.some((k) => k.startsWith('w-'))) i--
    return { wezel: Math.max(i, 0), klasa: sc[i]?.klasy.find((k) => k.startsWith('w-')) ?? null }
  }, [sc])
  const [wezel, setWezel] = useState(start.wezel)
  const [klasa, setKlasa] = useState<string | null>(start.klasa)
  const [zakres, setZakres] = useState<Zakres>('wszedzie')
  const [cel, setCel] = useState<string | null>(null) // selektor wybrany przyciskiem „Edytuj tę regułę”
  const [pytanie, setPytanie] = useState(false)
  const [wynik, setWynik] = useState<string | null>(null)
  const [notatka, setNotatka] = useState('')
  const [wynikNotatki, setWynikNotatki] = useState<string | null>(null)

  const wezelEl = sc[wezel]?.el ?? null
  const zywy = Boolean(wezelEl?.isConnected)
  const bazowy = cel ?? (klasa ? `.${klasa}` : null)
  const zawezony = zakres === 'ekran' && ekran !== null && klasa !== ekran
  const selektor = bazowy ? (zawezony ? zawezDoEkranu(bazowy, ekran) : normalizujSelektor(bazowy)) : null
  const selektorOk = selektor !== null && czyDozwolonySelektor(selektor)

  // Bieżące wartości i „kto ustala” liczymy przy każdym renderze: podgląd edycji jest już zastosowany w ramkach
  // (useInspektor.ustawEdycje działa synchronicznie), więc panel zawsze widzi aktualny stan arkusza
  const wiersze = (() => {
    if (!wezelEl || !zywy) return []
    const doc = wezelEl.ownerDocument
    const cs = doc.defaultView!.getComputedStyle(wezelEl)
    return WLASCIWOSCI.map((spec) => ({
      spec,
      obliczona: cs.getPropertyValue(spec.odczyt ?? spec.prop).trim(),
      ustala: ktoUstala(doc, wezelEl, spec.prop),
    }))
  })()

  function zmien(spec: Wlasciwosc, wartosc: string, stara: string) {
    if (!selektor || !selektorOk || !czyDozwolonaWartosc(spec.prop, wartosc)) return
    setWynik(null)
    setEdycje((poprzednie) => {
      const idx = poprzednie.findIndex((e) => e.selektor === selektor && e.wlasciwosc === spec.prop)
      const poz = { selektor, wlasciwosc: spec.prop, wartosc, stara: idx >= 0 ? poprzednie[idx].stara : stara, etykieta: spec.etykieta }
      return idx >= 0 ? poprzednie.map((e, i) => (i === idx ? poz : e)) : [...poprzednie, poz]
    })
  }

  const usun = (selektorE: string, prop: string) =>
    setEdycje((p) => p.filter((e) => !(e.selektor === selektorE && e.wlasciwosc === prop)))

  async function zapisz() {
    try {
      const dane = await wyslij(ADRES_STYLE, { zmiany: edycje.map(({ selektor: s, wlasciwosc, wartosc }) => ({ selektor: s, wlasciwosc, wartosc })) })
      poZapisie()
      setPytanie(false)
      setWynik(`Zapisano w src/wyglad/komponenty.css: zmienione reguły ${String(dane.zmienione)}, nowe reguły ${String(dane.nowe)}.`)
    } catch (e) {
      setPytanie(false)
      setWynik(`Nie zapisano: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  async function dodajNotatke() {
    if (!wybor || !wezelEl) return
    const tytul = tytulRamki(wybor.ramkaId).replace(': ', ' · ')
    try {
      await wyslij(ADRES_NOTATKA, {
        ekran: tytul,
        klasaEkranu: ekran ?? '',
        element: sc.length ? opisElementu(sc[sc.length - 1]) : '',
        tekstElementu: (sc[sc.length - 1]?.el.textContent ?? '').trim().slice(0, 60),
        tresc: notatka,
      })
      setNotatka('')
      setWynikNotatki('Dopisano do docs/design/prosby-ukladu.md.')
    } catch (e) {
      setWynikNotatki(`Nie dodano: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div className="lab-panel">
      <div className="lab-panel-gora">
        <div className="lab-panel-akcje">
          <button type="button" aria-pressed={wskazywanie} className={wskazywanie ? 'lab-aktywny' : undefined} onClick={() => setWskazywanie(!wskazywanie)}>
            ◎ Wskaż element
          </button>
          <span>
            Niezapisane: <strong>{edycje.length}</strong>
          </span>
        </div>
        <div className="lab-panel-akcje">
          <button type="button" disabled={edycje.length === 0} onClick={() => setPytanie(true)}>
            Zapisz…
          </button>
          <button type="button" disabled={edycje.length === 0} onClick={() => { odrzuc(); setWynik(null) }}>
            Odrzuć niezapisane
          </button>
        </div>
        {wskazywanie && <p className="lab-wynik">Kliknij element w dowolnej ramce (w tym czasie ramki nie reagują na dotyk).</p>}
        {wynik && <p className="lab-wynik">{wynik}</p>}

        {pytanie && (
          <div className="lab-zmiany" role="dialog" aria-label="Lista zmian do zapisu">
            <strong>Zapisać do komponenty.css?</strong>
            <ul>
              {edycje.map((e) => (
                <li key={`${e.selektor}|${e.wlasciwosc}`}>
                  <code>{e.selektor}</code>
                  <br />
                  {e.etykieta} (<code>{e.wlasciwosc}</code>): <s>{e.stara}</s> → <strong>{e.wartosc}</strong>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => void zapisz()}>
              Zapisz do pliku
            </button>{' '}
            <button type="button" onClick={() => setPytanie(false)}>
              Wróć
            </button>
          </div>
        )}
      </div>

      {!wybor && <p>Włącz „Wskaż element” i kliknij coś w ramce. Dostaniesz łańcuch klas i właściwości do zmiany.</p>}
      {wybor && !zywy && <p className="lab-blad">Ten element zniknął z ekranu (ekran się odświeżył). Wskaż go ponownie.</p>}

      {wybor && zywy && (
        <>
          <p className="lab-podpis">
            Ramka: <strong>{tytulRamki(wybor.ramkaId).replace(': ', ' · ')}</strong>
          </p>
          <ol className="lab-sciezka" aria-label="Łańcuch elementów">
            {sc.map((w, i) => (
              <li key={i} className={i === wezel ? 'lab-sciezka--biezacy' : undefined} style={{ paddingLeft: Math.min(i, 8) * 8 }}>
                <span className="lab-tag">{w.tag}</span>
                {w.klasy.length === 0 && <span className="lab-brak">(bez klasy w-)</span>}
                {w.klasy.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`lab-klasa${i === wezel && k === klasa ? ' lab-klasa--wybrana' : ''}`}
                    onClick={() => { setWezel(i); setKlasa(k); setCel(null) }}
                  >
                    .{k}
                  </button>
                ))}
              </li>
            ))}
          </ol>

          {klasa === null ? (
            <p className="lab-blad">Ten element nie ma klasy `w-…`. Wybierz klasę jednego z elementów nadrzędnych albo dodaj notatkę.</p>
          ) : (
            <>
              <fieldset className="lab-zakres">
                <legend>Zakres zmiany</legend>
                <label>
                  <input type="radio" name="zakres" checked={zakres === 'wszedzie'} onChange={() => setZakres('wszedzie')} /> wszędzie (ta klasa)
                </label>
                <label>
                  <input type="radio" name="zakres" checked={zakres === 'ekran'} disabled={!ekran || klasa === ekran} onChange={() => setZakres('ekran')} /> tylko na tym ekranie
                  {ekran && <code> .{ekran}</code>}
                </label>
              </fieldset>
              <p className="lab-podpis">
                Edytujesz regułę: <code>{selektor}</code>
                {cel && (
                  <>
                    {' '}
                    <button type="button" className="lab-mini" onClick={() => setCel(null)} title="Wróć do klasy">
                      ↺
                    </button>
                  </>
                )}
              </p>
              {!selektorOk && <p className="lab-blad">Tego selektora nie da się zapisać (inspektor edytuje tylko klasy aplikacji).</p>}

              {GRUPY_STYLU.map((grupa, gi) => (
                <details key={grupa} open={gi === 0}>
                  <summary>{grupa}</summary>
                  {wiersze
                    .filter((w) => w.spec.grupa === grupa)
                    .map(({ spec, obliczona, ustala }) => {
                      const edytowana = edycje.some((e) => e.selektor === selektor && e.wlasciwosc === spec.prop)
                      const pokaz = ustala?.wartosc ?? obliczona
                      const inna = ustala !== null && ustala.selektor !== selektor
                      return (
                        <div key={spec.prop} className={`lab-token${edytowana ? ' lab-token--zmieniony' : ''}`}>
                          <div className="lab-token-naglowek">
                            <span title={spec.podpowiedz}>{spec.etykieta}</span>
                            <code>{spec.prop}</code>
                            {edytowana && selektor && (
                              <button type="button" className="lab-mini" title="Cofnij tę zmianę" onClick={() => usun(selektor, spec.prop)}>
                                ↺
                              </button>
                            )}
                          </div>
                          <PoleStylu spec={spec} wartosc={pokaz} obliczona={obliczona} onZmien={(w) => zmien(spec, w, pokaz)} />
                          {ustala && (
                            <small className={inna ? 'lab-przeslonieta' : undefined}>
                              {inna ? 'Ustala inna reguła: ' : 'Ustala ta reguła: '}
                              <code>{ustala.selektor}</code>{' '}
                              {inna &&
                                (ustala.edytowalna ? (
                                  <button type="button" className="lab-mini" onClick={() => setCel(ustala.selektor)}>
                                    edytuj tę regułę
                                  </button>
                                ) : (
                                  '(stary styl poza edytorem)'
                                ))}
                            </small>
                          )}
                          {spec.podpowiedz && <small>{spec.podpowiedz}</small>}
                        </div>
                      )
                    })}
                </details>
              ))}
            </>
          )}

          <details>
            <summary>Notatka do elementu</summary>
            <p className="lab-podpis">
              Dla zmian, których edytor nie zrobi (przeniesienie elementu, nowy element). Wpis trafia do <code>docs/design/prosby-ukladu.md</code>.
            </p>
            <textarea className="lab-notatka" rows={4} value={notatka} onChange={(e) => setNotatka(e.target.value)} placeholder="Np. „Przenieś ten przycisk pod listę gier”" />
            <button type="button" disabled={notatka.trim().length === 0} onClick={() => void dodajNotatke()}>
              Dodaj notatkę
            </button>
            {wynikNotatki && <p className="lab-wynik">{wynikNotatki}</p>}
          </details>
        </>
      )}
    </div>
  )
}
