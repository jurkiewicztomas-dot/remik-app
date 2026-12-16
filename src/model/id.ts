// Identyfikatory (docs/model-danych.md, rozdział 2).
// Alfabet 32 znaków bez liter mylących się z cyframi (i, l, o, u).
export const ALFABET_ID = '0123456789abcdefghjkmnpqrstvwxyz'
export const DLUGOSC_ID = 10

/**
 * gr_ grupa, gc_ gracz, lk_ lokalizacja, ga_ gra, ur_ urządzenie (telefon – tylko w `meta`),
 * sd_ własna statystyka z kreatora (etap 6, tylko w `meta`)
 */
export type PrzedrostekId = 'gr_' | 'gc_' | 'lk_' | 'ga_' | 'ur_' | 'sd_'

/**
 * Zamienia bajty na ID: każdy bajt → jeden znak alfabetu.
 * 256 dzieli się przez 32 bez reszty, więc każdy znak jest równie prawdopodobny.
 */
export function idZBajtow(przedrostek: PrzedrostekId, bajty: Uint8Array): string {
  if (bajty.length < DLUGOSC_ID) throw new Error(`Za mało bajtów na ID: ${bajty.length}`)
  let id = przedrostek
  for (let i = 0; i < DLUGOSC_ID; i++) id += ALFABET_ID[bajty[i] % ALFABET_ID.length]
  return id
}

/** Losowe ID – można je wygenerować offline, bez pytania serwera. */
export function losoweId(przedrostek: PrzedrostekId): string {
  return idZBajtow(przedrostek, crypto.getRandomValues(new Uint8Array(DLUGOSC_ID)))
}

/** ID tabel łączących */
export const idGrupaGracz = (grupaId: string, graczId: string) => `${grupaId}:${graczId}`
export const idGraGracz = (graId: string, graczId: string) => `${graId}:${graczId}`
export const idRundaWynik = (graId: string, nrRundy: number, graczId: string) =>
  `${graId}:${nrRundy}:${graczId}`
