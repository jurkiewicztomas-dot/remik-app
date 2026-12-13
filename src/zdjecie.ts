// Zmniejszanie zdjęcia w telefonie przed wysłaniem (etap 4K). Zdjęcia nigdzie nie zapisujemy –
// istnieje tylko w pamięci, dopóki otwarte jest okno z kartami.

/** Dłuższy bok po zmniejszeniu */
export const DLUZSZY_BOK_PX = 1600
const JAKOSC_JPEG = 0.85

/** Nowe wymiary z zachowaniem proporcji; małego zdjęcia nie powiększamy */
export function wymiaryPoZmniejszeniu(szerokosc: number, wysokosc: number, max = DLUZSZY_BOK_PX) {
  const skala = Math.min(1, max / Math.max(szerokosc, wysokosc))
  return { szerokosc: Math.round(szerokosc * skala), wysokosc: Math.round(wysokosc * skala) }
}

/**
 * Plik z aparatu albo biblioteki → JPEG w base64 (bez przedrostka „data:”).
 * Przez <img>, bo tak przeglądarka sama uwzględnia obrót zdjęcia zapisany w pliku (EXIF).
 */
export async function zmniejszZdjecie(plik: File): Promise<string> {
  const adres = URL.createObjectURL(plik)
  try {
    const obraz = new Image()
    obraz.src = adres
    try {
      await obraz.decode()
    } catch {
      throw new Error('Nie udało się otworzyć tego zdjęcia.')
    }
    const { szerokosc, wysokosc } = wymiaryPoZmniejszeniu(obraz.naturalWidth, obraz.naturalHeight)
    const plotno = document.createElement('canvas')
    plotno.width = szerokosc
    plotno.height = wysokosc
    const rysunek = plotno.getContext('2d')
    if (!rysunek) throw new Error('Nie udało się przygotować zdjęcia.')
    rysunek.drawImage(obraz, 0, 0, szerokosc, wysokosc)
    const dane = plotno.toDataURL('image/jpeg', JAKOSC_JPEG)
    plotno.width = plotno.height = 0 // iOS długo trzyma pamięć płótna
    return dane.slice(dane.indexOf(',') + 1)
  } finally {
    URL.revokeObjectURL(adres)
  }
}
