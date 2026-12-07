// Generuje src/wyglad/logo.svg (REMIK SCORE) i public/favicon.svg (ikona z literą R).
// Uruchomienie: npm run logo (po zmianie ikony także: npm run ikony)
//
// Litery są obrysowane ze wzoru docs/design/wzor-ekran-glowny.jpeg jako zwykłe ścieżki,
// więc logo nie zależy od żadnej czcionki. Wypełnienie to rewers karty (ukośna kratka z białymi
// krzyżykami), kolory czytane z src/wyglad/tokeny.css – po zmianie tokenu uruchom skrypt ponownie.
import { readFileSync, writeFileSync } from 'node:fs'
import { token } from './token.ts'

// Współrzędne odczytane z czterech powiększonych (×2) wycinków wzoru. Każda grupa liter ma lewy
// górny róg swojego wycinka; `obrys` przelicza punkt z wycinka na piksele wzoru. W ścieżkach są
// tylko polecenia M, L, C, Z, więc wszystkie liczby to pary x y.
function obrys(x0: number, y0: number, sciezka: string): string {
  let nr = 0
  return sciezka.replace(/\d+/g, (liczba) => String((nr++ % 2 === 0 ? x0 : y0) + Number(liczba) / 2))
}

// Litera R z napisu REMIK – używana też w ikonie
const LITERA_R = [
  obrys(170, 190, 'M51 64 L255 64 C385 64 466 125 466 236 C466 330 438 392 384 420 L478 722 L330 722 L238 422 L194 422 L194 722 L51 722 Z'),
  obrys(170, 190, 'M196 167 L248 167 C300 167 327 195 327 258 C327 325 300 355 245 355 L196 355 Z'),
].join(' ')

const REMIK = [
  LITERA_R,
  // E
  obrys(170, 190, 'M573 64 L903 64 L903 174 L719 174 L719 333 L863 333 L863 438 L719 438 L719 614 L906 614 L906 723 L573 723 Z'),
  // M, I, K
  obrys(650, 190, 'M50 64 L227 64 L315 478 L404 64 L580 64 L604 723 L477 723 L462 282 L368 723 L263 723 L165 282 L153 723 L27 723 Z'),
  obrys(650, 190, 'M712 64 L858 64 L858 723 L712 723 Z'),
  obrys(650, 190, 'M975 64 L1118 64 L1118 352 L1246 64 L1393 64 L1264 362 L1401 723 L1246 723 L1139 428 L1118 485 L1118 723 L975 723 Z'),
].join(' ')

const SCORE = [
  // S
  obrys(160, 600, 'M250 66 C350 66 412 130 425 258 L297 275 C288 205 272 175 240 175 C207 175 188 195 188 235 C188 262 205 282 240 305 L350 385 C410 432 436 490 436 570 C436 680 360 742 240 742 C130 742 55 670 45 535 L175 515 C182 580 200 633 240 633 C275 633 292 610 292 572 C292 540 275 515 235 488 L130 412 C75 370 47 315 47 230 C47 130 130 66 250 66 Z'),
  // C
  obrys(160, 600, 'M722 66 C850 66 922 150 925 318 L787 318 C787 230 768 175 722 175 C678 175 660 215 660 300 L660 510 C660 595 678 633 722 633 C768 633 787 590 787 490 L925 490 C922 650 850 742 722 742 C585 742 515 640 515 460 L515 350 C515 165 590 66 722 66 Z'),
  // O
  obrys(650, 600, 'M245 66 C385 66 458 190 458 405 C458 620 385 742 245 742 C105 742 32 620 32 405 C32 190 105 66 245 66 Z'),
  obrys(650, 600, 'M246 175 C200 175 180 240 180 405 C180 570 200 633 246 633 C292 633 312 570 312 405 C312 240 292 175 246 175 Z'),
  // R
  obrys(650, 600, 'M562 75 L790 75 C905 78 973 140 973 245 C973 340 945 405 891 435 L985 735 L837 735 L735 462 L706 462 L706 735 L562 735 Z'),
  obrys(650, 600, 'M706 178 L760 178 C812 178 835 208 835 272 C835 340 810 367 755 367 L706 367 Z'),
  // E
  obrys(650, 600, 'M1081 75 L1406 75 L1406 183 L1223 183 L1223 342 L1369 342 L1369 448 L1223 448 L1223 624 L1408 624 L1408 735 L1081 735 Z'),
].join(' ')

/** Kafelek rewersu karty 50×50: kratka 45° i krzyżyk w co drugim polu */
function rewers(id: string, tlo: string): string {
  const bialy = token('bialy')
  const kratka = 'M0 0L50 50M50 0L0 50M-5 5L5-5M45-5L55 5M-5 45L5 55M45 55L55 45'
  const krzyzyki = [
    [25, 0],
    [25, 50],
    [0, 25],
    [50, 25],
  ]
    .map(([x, y]) => `M${x - 10} ${y}h20M${x} ${y - 10}v20`)
    .join('')
  return (
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="50" height="50">` +
    `<rect width="50" height="50" fill="${tlo}"/>` +
    `<path d="${kratka}" fill="none" stroke="${bialy}" stroke-width="4" opacity=".7"/>` +
    `<path d="${krzyzyki}" fill="none" stroke="${bialy}" stroke-width="5" opacity=".85"/>` +
    `</pattern>`
  )
}

/** Trzy warstwy: biała obwódka, rewers karty i cień przy wewnętrznej krawędzi liter */
function napis(id: string, wzor: string): string {
  const bialy = token('bialy')
  return (
    `<use href="#${id}" fill="${bialy}" stroke="${bialy}" stroke-width="28" stroke-linejoin="round"/>` +
    `<use href="#${id}" fill="url(#${wzor})"/>` +
    `<g clip-path="url(#przyciecie-${id})" fill="none" stroke="#000">` +
    `<use href="#${id}" stroke-width="24" opacity=".18"/>` +
    `<use href="#${id}" stroke-width="12" opacity=".25"/>` +
    `</g>`
  )
}

const litery = (id: string, d: string) =>
  `<path id="${id}" d="${d}" fill-rule="evenodd" clip-rule="evenodd"/>` +
  `<clipPath id="przyciecie-${id}"><use href="#${id}"/></clipPath>`

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="166 205 1204 783" width="1204" height="783">` +
  `<defs>${rewers('rewers-czerwony', token('czerwien'))}${rewers('rewers-granatowy', token('granat'))}` +
  `${litery('remik', REMIK)}${litery('score', SCORE)}</defs>` +
  `${napis('remik', 'rewers-czerwony')}${napis('score', 'rewers-granatowy')}` +
  `</svg>\n`

writeFileSync(new URL('../src/wyglad/logo.svg', import.meta.url), svg)
console.log(`Zapisano src/wyglad/logo.svg (${Math.round(svg.length / 1024)} KB)`)

// --- Ikona aplikacji (specyfikacja, rozdz. 10) ---

// Wzór kart ten sam co na tle aplikacji: bierzemy zawartość kafelka i barwimy na kolor tokenu.
const kafelek = readFileSync(new URL('../src/wyglad/wzor-tla.svg', import.meta.url), 'utf-8')
const wzorKart = kafelek
  .slice(kafelek.indexOf('<defs>'), kafelek.lastIndexOf('</svg>'))
  .replaceAll('#000', token('tlo-wzor'))

// Litera ma 300 z 512 px wysokości i leży na środku, więc mieści się w „bezpiecznym kole”
// ikony maskable (Android może przyciąć rogi). Środek obrysu R we wzorze: (302, 386), wysokość 329.
const naSrodku = `translate(256 256) scale(${(300 / 329).toFixed(3)}) translate(-302 -386)`

const ikona =
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512" width="512" height="512">` +
  `<defs>` +
  `<radialGradient id="sukno" r=".71"><stop offset="0" stop-color="${token('tlo-srodek')}"/>` +
  `<stop offset="1" stop-color="${token('tlo-brzeg')}"/></radialGradient>` +
  `<pattern id="karty" patternUnits="userSpaceOnUse" width="160" height="160">` +
  `<g fill="${token('tlo-wzor')}">${wzorKart}</g></pattern>` +
  `<filter id="rozmycie" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>` +
  rewers('rewers-czerwony', token('czerwien')) +
  litery('r', LITERA_R) +
  `</defs>` +
  `<rect width="512" height="512" fill="url(#sukno)"/>` +
  // Pełne krycie (na tle aplikacji słabsze): przy 180 px słabszy wzór był niewidoczny
  `<rect width="512" height="512" fill="url(#karty)"/>` +
  `<g transform="${naSrodku}">` +
  `<use href="#r" y="10" stroke="#000" stroke-width="28" stroke-linejoin="round" opacity=".55" filter="url(#rozmycie)"/>` +
  napis('r', 'rewers-czerwony') +
  `</g></svg>\n`

writeFileSync(new URL('../public/favicon.svg', import.meta.url), ikona)
console.log(`Zapisano public/favicon.svg (${Math.round(ikona.length / 1024)} KB)`)
