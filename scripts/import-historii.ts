// Import historii ze starych plików Excel → remik-import.json + raport (poza repo).
// Uruchomienie: npm run import [-- ścieżka/do/import-config.json]
// Node uruchamia ten plik TypeScript bezpośrednio (bez kompilacji).
//
// W kodzie nie ma żadnych imion ani nazw plików – wszystko pochodzi z konfiguracji
// leżącej poza repo (wzór: scripts/import-config.example.json).
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import ExcelJS from 'exceljs'
import { FORMAT_IMPORTU, WERSJA_IMPORTU } from '../src/model/typy.ts'
import type { PlikImportu } from '../src/model/typy.ts'
import { BladImportu, zbudujImport } from './import-logika.ts'
import type { ArkuszeGrupy, KonfigImportu, WierszGry, WierszRundy } from './import-logika.ts'

const DOMYSLNA_KONFIGURACJA = 'C:/Projekty/remik-dane/import-config.json'

const sha256 = (dane: string | Buffer) => createHash('sha256').update(dane).digest()

/** Wartość komórki bez formatowania: formuła → wynik, tekst sformatowany → zwykły tekst */
function wartosc(komorka: ExcelJS.CellValue): string | number | Date | null {
  if (komorka === null || komorka === undefined || komorka === '') return null
  if (typeof komorka === 'number' || typeof komorka === 'string' || komorka instanceof Date) return komorka
  if (typeof komorka === 'boolean') return String(komorka)
  if ('result' in komorka) return wartosc(komorka.result as ExcelJS.CellValue)
  if ('richText' in komorka) return komorka.richText.map((t) => t.text).join('')
  if ('text' in komorka) return String(komorka.text)
  return null
}

const tekst = (v: ReturnType<typeof wartosc>) => (v === null ? null : v instanceof Date ? v.toISOString() : String(v).trim() || null)

function liczba(v: ReturnType<typeof wartosc>, opis: string): number | null {
  if (v === null) return null
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'))
  if (Number.isNaN(n)) throw new BladImportu(`${opis}: "${String(v)}" nie jest liczbą.`)
  return n
}

/** Data z kolumny "Data": Excel zapisuje ją jako północ UTC */
function data(v: ReturnType<typeof wartosc>): string | null {
  if (v === null) return null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v).trim().slice(0, 10)
}

/** Nagłówki arkusza: nazwa → numer kolumny */
function naglowki(ws: ExcelJS.Worksheet): Map<string, number> {
  const mapa = new Map<string, number>()
  ws.getRow(1).eachCell((komorka, kol) => {
    const t = tekst(wartosc(komorka.value))
    if (t) mapa.set(t, kol)
  })
  return mapa
}

function wymagana(mapa: Map<string, number>, nazwa: string, arkusz: string): number {
  const kol = mapa.get(nazwa)
  if (!kol) throw new BladImportu(`${arkusz}: brak kolumny "${nazwa}".`)
  return kol
}

/** Gracze rozpoznawani po parach nagłówków "<gracz>_Status" i "<gracz>_Pkt" */
function graczeZNaglowkow(mapa: Map<string, number>, przyrostki: string[]): string[] {
  return [...mapa.entries()]
    .filter(([n]) => n.endsWith(`_${przyrostki[0]}`))
    .sort((a, b) => a[1] - b[1])
    .map(([n]) => n.slice(0, -przyrostki[0].length - 1))
    .filter((g) => przyrostki.every((p) => mapa.has(`${g}_${p}`)))
}

async function czytajArkusze(plik: string): Promise<ArkuszeGrupy> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(plik)
  const wsRund = wb.getWorksheet('BAZA_RUND')
  const wsGier = wb.getWorksheet('BAZA_GIER')
  if (!wsRund || !wsGier) throw new BladImportu(`${basename(plik)}: brak arkusza BAZA_RUND albo BAZA_GIER.`)

  // BAZA_RUND
  const nR = naglowki(wsRund)
  const kolId = wymagana(nR, 'ID_Gry', 'BAZA_RUND')
  const kolNr = wymagana(nR, 'Nr_Rundy', 'BAZA_RUND')
  const kolumny = graczeZNaglowkow(nR, ['Status', 'Pkt'])
  if (kolumny.length < 2) throw new BladImportu('BAZA_RUND: nie znaleziono kolumn graczy (*_Status / *_Pkt).')

  const rundy: WierszRundy[] = []
  wsRund.eachRow((row, nr) => {
    if (nr === 1) return
    const idGry = tekst(wartosc(row.getCell(kolId).value))
    if (!idGry) return // pusty wiersz
    const opis = `BAZA_RUND wiersz ${nr}`
    const nrRundy = liczba(wartosc(row.getCell(kolNr).value), opis)
    if (nrRundy === null) throw new BladImportu(`${opis}: brak numeru rundy.`)
    const wyniki: WierszRundy['wyniki'] = {}
    for (const g of kolumny) {
      wyniki[g] = {
        status: tekst(wartosc(row.getCell(wymagana(nR, `${g}_Status`, 'BAZA_RUND')).value)),
        punkty: liczba(wartosc(row.getCell(wymagana(nR, `${g}_Pkt`, 'BAZA_RUND')).value), opis),
      }
    }
    rundy.push({ wiersz: nr, idGry, nrRundy, wyniki })
  })

  // BAZA_GIER
  const nG = naglowki(wsGier)
  const gk = (nazwa: string) => wymagana(nG, nazwa, 'BAZA_GIER')
  const gry: WierszGry[] = []
  wsGier.eachRow((row, nr) => {
    if (nr === 1) return
    const idGry = tekst(wartosc(row.getCell(gk('ID_Gry')).value))
    if (!idGry) return
    const opis = `BAZA_GIER wiersz ${nr}`
    const sumy: WierszGry['sumy'] = {}
    const msc: WierszGry['miejsca'] = {}
    for (const g of kolumny) {
      sumy[g] = nG.has(`${g}_Suma`) ? liczba(wartosc(row.getCell(gk(`${g}_Suma`)).value), opis) : null
      msc[g] = nG.has(`${g}_Miejsce`) ? liczba(wartosc(row.getCell(gk(`${g}_Miejsce`)).value), opis) : null
    }
    gry.push({
      wiersz: nr,
      idGry,
      data: data(wartosc(row.getCell(gk('Data')).value)),
      liczbaRund: liczba(wartosc(row.getCell(gk('Liczba_Rund')).value), opis),
      sumy,
      miejsca: msc,
      lokalizacja: tekst(wartosc(row.getCell(gk('Miejsce_Rozgrywki')).value)),
    })
  })

  return { kolumny, rundy, gry }
}

async function main() {
  const sciezkaKonfiguracji = process.argv[2] ?? DOMYSLNA_KONFIGURACJA
  const konfig = JSON.parse(readFileSync(sciezkaKonfiguracji, 'utf-8')) as KonfigImportu

  const arkusze = new Map<string, ArkuszeGrupy>()
  const odciski = new Map<string, string>()
  for (const g of konfig.grupy) {
    arkusze.set(g.klucz, await czytajArkusze(g.plik))
    odciski.set(g.klucz, sha256(readFileSync(g.plik)).toString('hex'))
  }

  const wynik = zbudujImport(konfig, arkusze, (klucz) => sha256(klucz))

  const plik: PlikImportu = {
    format: FORMAT_IMPORTU,
    wersja: WERSJA_IMPORTU,
    wygenerowano: new Date().toISOString(),
    zrodla: wynik.podsumowanie.map((p) => {
      const g = konfig.grupy.find((x) => x.klucz === p.klucz)!
      return { plik: basename(g.plik), sha256: odciski.get(p.klucz)!, grupaId: p.grupaId, gier: p.gier, rund: p.rund }
    }),
    dane: wynik.dane,
  }

  const sciezkaJson = join(konfig.wyjscie, 'remik-import.json')
  const sciezkaRaportu = join(konfig.wyjscie, 'remik-import-raport.txt')
  writeFileSync(sciezkaJson, JSON.stringify(plik, null, 2) + '\n', 'utf-8')
  writeFileSync(
    sciezkaRaportu,
    [`Raport importu – ${plik.wygenerowano}`, 'Sumy i miejsca z rund są obowiązujące; BAZA_GIER tylko dla porównania.', '', ...wynik.raport, ''].join('\n'),
    'utf-8',
  )

  const d = wynik.dane
  /** "aktywne" albo "aktywne (+ N usuniętych)" */
  const ile = (lista: { usunieto: boolean }[]) => {
    const usuniete = lista.filter((r) => r.usunieto).length
    return `${lista.length - usuniete}${usuniete ? ` (+ ${usuniete} usuniętych)` : ''}`
  }
  console.log('Import gotowy.')
  console.log(`  grupy: ${d.grupy.length}, gracze: ${d.gracze.length}, lokalizacje: ${d.lokalizacje.length}`)
  for (const p of wynik.podsumowanie) {
    console.log(
      `  grupa "${p.klucz}": gier ${p.gier}, rund ${p.rund}` +
        (p.scalonych ? `, scalonych gier ${p.scalonych}` : '') +
        `, gier z niezgodną sumą w BAZA_GIER: ${p.niezgodneSumy}`,
    )
  }
  console.log(`  gry: ${ile(d.gry)}, gra_gracze: ${ile(d.graGracze)}, rundy_wyniki: ${ile(d.rundyWyniki)}`)
  console.log(`  wpisów w raporcie: ${wynik.raport.length}`)
  console.log(`Zapisano: ${sciezkaJson}`)
  console.log(`          ${sciezkaRaportu}`)
}

main().catch((e: unknown) => {
  console.error(e instanceof BladImportu ? `BŁĄD IMPORTU: ${e.message}` : e)
  process.exitCode = 1
})
