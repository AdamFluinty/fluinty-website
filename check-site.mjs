// Sprawdza zbudowane strony: martwe linki, brakujace obrazki, naglowki, zakazane frazy, osoby na stronie.
// Uruchomienie: node check-site.mjs
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { dirname, join, normalize, parse } from 'node:path'
import { WPIS } from './og-blog.mjs'

// Strony bierzemy z listy w build.mjs, zeby nowa strona albo wpis nie wypadly ze sprawdzania
const PAGES = [...readFileSync('build.mjs', 'utf8').matchAll(/\bout:\s*'([^']+)'/g)].map((m) => m[1])

const BANNED = [/Sistrade/i, /LUXE/, /Tax-Libris/i, /440 tys/i, /7\s*900/, /24\s*900/, /39 zł\s*\/\s*pojazd/i, /potwierdził klient/i, /potwierdzone przez klienta/i, /Kontakt referencyjny/i, /reference contact at the client/i, /ręcznej poprawki/i, /poprawek ręcznych/i, /manual correction/i,
  // za dostawców AI nie obiecujemy, że nie trenują modeli; opisujemy tylko nasze ustawienia albo cytujemy ich warunki
  /nie pozwalają uczyć modeli/i, /Duzi dostawcy nie uczą/i, /do not allow training/i,
  // nazw dostawców AI nie podajemy przy naszych automatach i przy warunkach dostawców (Adam, 15.12.2026)
  /API OpenAI i Google/i, /OpenAI and Google APIs/i, /OpenAI pisze/i, /warunków OpenAI/i,
  // audyt przegląda kilka procesów i wskazuje jeden na start
  /audyt jednego procesu/i, /audit of one process/i,
  // zapowiedzi wpisów, których nie ma
  /coming soon/i]

// Osoby, ktore moga wystepowac na stronie: karty w sekcji zespolu, autorzy wpisow, podstrony w zespol/
// i zdjecia w assets/zespol/. Zanim ktos nowy pojawi sie na stronie, dopisujemy go tutaj.
const OSOBY = ['Adam Nelip', 'Patryk Bielecki']
const slug = (s) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const SLUGI = OSOBY.map(slug)

let bad = 0
const note = (page, msg) => { console.log(`  ! ${page}: ${msg}`); bad++ }

for (const page of PAGES) {
  if (!existsSync(page)) { note(page, 'brak pliku'); continue }
  const html = readFileSync(page, 'utf8')
  const dir = dirname(page)

  const h1 = (html.match(/<h1[\s>]/g) || []).length
  if (h1 !== 1) note(page, `${h1} naglowkow h1`)
  const left = html.match(/\{\{[A-Z_]+\}\}/g)
  if (left) note(page, `niepodmienione ${[...new Set(left)].join(', ')}`)
  for (const re of BANNED) if (re.test(html)) note(page, `zakazana fraza ${re}`)

  // ceny Fluinty zawsze z „netto” albo „net” (wpis o wezwaniu do zapłaty podaje kwoty z ustawy, nie nasze ceny)
  if (!page.includes('wezwanie')) {
    const tekst = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/\s+/g, ' ')
    for (const m of tekst.matchAll(/\b(2 500|od 5 000|od 500) zł(?! netto)/g)) note(page, `cena bez netto: ${m[0]}`)
    for (const m of tekst.matchAll(/\b(2,500|from 5,000|from 500) PLN(?! net)/g)) note(page, `cena bez net: ${m[0]}`)
  }

  // linki wewnetrzne
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])
  for (const href of hrefs) {
    if (/^(https?:|mailto:|tel:|#)/.test(href)) continue
    const [path, hash] = href.split('#')
    if (!path) continue
    let target = path.startsWith('/') ? normalize(path.slice(1)) : normalize(join(dir, path))
    if (target.endsWith('\\') || target.endsWith('/') || !path.includes('.')) target = join(target, 'index.html')
    if (!existsSync(target)) { note(page, `martwy link ${href} (szukalem ${target})`); continue }
    if (hash) {
      const targetHtml = readFileSync(target, 'utf8')
      if (!targetHtml.includes(`id="${hash}"`)) note(page, `kotwica #${hash} nie istnieje w ${target}`)
    }
  }

  // obrazki
  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    const src = m[1]
    if (/^(https?:|data:)/.test(src)) continue
    const target = src.startsWith('/') ? normalize(src.slice(1)) : normalize(join(dir, src))
    if (!existsSync(target)) note(page, `brak obrazka ${src}`)
    else if (statSync(target).size === 0) note(page, `pusty obrazek ${src}`)
  }
  // alt przy obrazkach
  for (const m of html.matchAll(/<img(?![^>]*\balt=)[^>]*>/g)) note(page, `img bez alt: ${m[0].slice(0, 70)}`)

  // obrazek podgladu linku (og:image): kazdy wpis na blogu ma wlasny, robi go node og-blog.mjs
  const og = (html.match(/<meta property="og:image" content="https:\/\/fluinty\.pl\/([^"]+)"/) || [])[1]
  if (!og) note(page, 'brak og:image')
  else if (!existsSync(og)) note(page, `brak obrazka podgladu ${og}${WPIS.test(page) ? ' (wpis na blogu: node og-blog.mjs)' : ''}`)
  else if (WPIS.test(page) && og === 'assets/og-cover.png') note(page, 'wpis na blogu ze wspolnym obrazkiem podgladu zamiast wlasnego')

  // ramka z wezwaniem w tresci wpisu (.art-cta, src/KLASY.md): ten sam tekst co granatowa sekcja na dole wpisu
  if (WPIS.test(page)) {
    const ramki = (html.match(/class="art-cta"/g) || []).length
    if (ramki !== 1) note(page, `${ramki} ramek z wezwaniem w tresci wpisu, ma byc jedna (class="art-cta", src/KLASY.md)`)
  }

  // osoby: autor w danych strukturalnych, karty w sekcji zespolu, podpis "Imie Nazwisko · 5 min"
  const osoby = [
    ...[...html.matchAll(/"@type":\s*"Person"[^}]*?"name":\s*"([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<div class="(?:[^"]*\s)?home-person(?:\s[^"]*)?">[\s\S]*?<h3>(?:<a[^>]*>)?([^<]+)/g)].map((m) => m[1]),
    ...[...html.matchAll(/>\s*([A-ZĄĆĘŁŃÓŚŹŻ]\p{Ll}+(?:[ -][A-ZĄĆĘŁŃÓŚŹŻ][\p{Ll}'-]+)+)\s*(?:<\/a>\s*)?&middot;\s*\d+\s*min/gu)].map((m) => m[1]),
  ]
  for (const o of new Set(osoby.map((s) => s.trim()))) if (!OSOBY.includes(o)) note(page, `osoba spoza listy OSOBY: ${o}`)
  for (const m of html.matchAll(/href="[^"]*zespol\/([a-z0-9-]+)\/?"/g)) if (!SLUGI.includes(m[1])) note(page, `link do podstrony spoza listy OSOBY: zespol/${m[1]}/`)
}

// podstrony i zdjecia zespolu
for (const [dir, rodzaj] of [['zespol', 'podstrona'], ['assets/zespol', 'zdjecie']]) {
  if (!existsSync(dir)) continue
  for (const f of readdirSync(dir)) if (!SLUGI.includes(parse(f).name)) note(dir, `${rodzaj} spoza listy OSOBY: ${f}`)
}

console.log(bad === 0 ? `\nOK: ${PAGES.length} stron bez problemow` : `\nznalezione problemy: ${bad}`)
process.exitCode = bad === 0 ? 0 : 1
