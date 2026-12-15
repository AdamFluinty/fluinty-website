// Robi obrazek podgladu linku (og:image, 1200x630) dla wpisow na blogu: logo, etykieta BLOG i naglowek h1 wpisu.
// Kazdy nowy wpis dostaje wlasny obrazek. Kolejnosc: node build.mjs && node og-blog.mjs && node check-site.mjs
//   node og-blog.mjs                 robi obrazki wpisom, ktore ich jeszcze nie maja
//   node og-blog.mjs --wszystkie     robi od nowa obrazki wszystkim wpisom (np. po zmianie wygladu)
//   node og-blog.mjs <slug> [...]    robi od nowa obrazek jednego wpisu, np. automatyzacja-procesow-magazynowych
//   node og-blog.mjs --okladka       robi od nowa wspolne obrazki reszty strony (og-cover.png i og-cover-en.png, tekst w OKLADKI)
// Obrazek trafia do assets/og/<adres strony z myslnikami>.png, np. assets/og/blog-automatyzacja-procesow-magazynowych.png.
// build.mjs wpisuje go w og:image, a check-site.mjs zglasza wpis, ktory obrazka nie ma.
// Potrzebny Chrome albo Edge. Gdy leza w nietypowym miejscu, podaj sciezke w zmiennej CHROME.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const WPIS = /^(en\/)?blog\/[^/]+\/index\.html$/
export const ogPlik = (out) => 'assets/og/' + out.replace(/\/index\.html$/, '').replace(/\//g, '-') + '.png'

const KANDYDACI = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)

const FONT = '"Segoe UI",-apple-system,BlinkMacSystemFont,"Helvetica Neue","Noto Sans","DejaVu Sans",sans-serif'
const SZABLON = `<!doctype html><html lang="{{LANG}}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&family=IBM+Plex+Sans:wght@500&family=IBM+Plex+Mono:wght@500&display=block">
<style>
html,body{margin:0;padding:0}
/* granat jak nawigacja i wezwanie na stronie; tresc trzyma sie 136 px od bokow, bo LinkedIn moze przyciac miniature do 3:2 */
body{width:1200px;height:630px;overflow:hidden;position:relative;color:#F4F8FC;font-family:"IBM Plex Sans",${FONT};
  background:radial-gradient(760px 420px at 85% 125%,rgba(0,196,180,.32),transparent 70%),#0B3D70}
.pasek{position:absolute;left:0;right:0;top:0;height:14px;z-index:1;background:linear-gradient(90deg,#00C4B4,#2DD4BF)}
.kolo{position:absolute;right:-120px;top:-250px;width:460px;height:460px;border-radius:50%;background:linear-gradient(135deg,#00C4B4,#2DD4BF)}
.marka{position:absolute;left:136px;top:70px;display:flex;align-items:center;gap:16px;font:700 54px/1 "Space Grotesk",${FONT};letter-spacing:-.04em}
.marka img{width:60px;height:60px}
.marka span{background:linear-gradient(90deg,#00C4B4,#2DD4BF);-webkit-background-clip:text;background-clip:text;color:transparent}
.tresc{position:absolute;left:136px;right:136px;bottom:72px}
.etykieta{font:500 28px/1 "IBM Plex Mono",Consolas,"SF Mono","DejaVu Sans Mono",monospace;letter-spacing:.14em;color:#2DD4BF;margin-bottom:22px}
.etykieta::before{content:"";display:inline-block;width:16px;height:16px;border-radius:4px;background:#00C4B4;margin-right:14px;vertical-align:2px}
h1{margin:0;font-family:"Space Grotesk",${FONT};font-weight:700;letter-spacing:-.03em;line-height:1.04;text-wrap:balance;color:#F4F8FC}
p{margin:20px 0 0;line-height:1.28;color:#C9D8E8;text-wrap:pretty}
p:empty{display:none}
</style></head><body>
<div class="pasek"></div><div class="kolo"></div>
<div class="marka"><img src="{{ZNAK}}" alt=""><span>fluinty.</span></div>
<div class="tresc"><div class="etykieta">BLOG</div><h1 id="t">{{TYTUL}}</h1><p id="p">{{PODTYTUL}}</p></div>
<script>
(async () => {
  try { await document.fonts.ready } catch (e) {}
  const t = document.getElementById('t'), p = document.getElementById('p'), tresc = document.querySelector('.tresc')
  const miejsce = 630 - 72 - 232  // tresc konczy sie najwyzej na y=232, pod znakiem i pod kolem
  let ft = 104
  const ustaw = () => { t.style.fontSize = ft + 'px'; p.style.fontSize = Math.max(28, Math.round(ft * 0.42)) + 'px' }
  ustaw()
  while ((tresc.offsetHeight > miejsce || t.offsetHeight > ft * 1.04 * 3 + 4) && ft > 52) { ft -= 2; ustaw() }
})()
</script></body></html>`

const encje = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', ndash: '–', mdash: '—' }
const tekst = (html) => html.replace(/<[^>]+>/g, '').replace(/&(#\d+|[a-z]+);/g, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(+e.slice(1)) : (encje[e] ?? m)).replace(/\s+/g, ' ').trim()
// krotkie slowo (a, i, o, u, w, z, do, na, od, po, za, ze, we) nie zostaje na koncu linii: twarda spacja wiaze je z nastepnym
const KROTKIE = /(^|[\s\u00A0])(a|i|o|u|w|z|do|na|od|po|za|ze|we) /gi
const sierotki = (s) => s.replace(KROTKIE, '$1$2\u00A0').replace(KROTKIE, '$1$2\u00A0')
const html = (s) => sierotki(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// "Tytul. Podtytul" -> ["Tytul", "Podtytul"]; znak zapytania zostaje w tytule, kropka i dwukropek odpadaja
const podziel = (h1) => {
  const m = h1.match(/^(.+?)([.?:])\s+(\S.*)$/)
  if (!m) return [h1, '']
  const tytul = m[2] === '?' ? m[1] + '?' : m[1]
  return [tytul, m[3].charAt(0).toUpperCase() + m[3].slice(1)]
}

const wymiary = (png) => { const b = readFileSync(png); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

// Wspolne obrazki reszty strony (strony PL maja og-cover.png, strony EN og-cover-en.png). Uruchomienie: node og-blog.mjs --okladka
const OKLADKI = [
  { plik: 'assets/og-cover.png', lang: 'pl', liczba: '160 godzin', linie: ['zaoszczędzonych', 'co miesiąc'],
    pod: ['Zamówienia z maili same trafiają do ERP.', 'Wdrożyliśmy to u producenta etykiet.'] },
  { plik: 'assets/og-cover-en.png', lang: 'en', liczba: '160 hours', linie: ['of manual work', 'saved monthly'],
    pod: ['Email orders land in the ERP by themselves.', 'Implementation at a label producer.'] },
]
const SZABLON_OKLADKI = `<!doctype html><html lang="{{LANG}}"><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#F8FAFC;color:#0F172A;font-family:${FONT}}
.pasek{position:absolute;left:0;right:0;top:0;height:12px;background:#00C4B4}
.kolo{position:absolute;left:758px;top:-304px;width:364px;height:364px;border-radius:50%;background:#EEFCFA}
.marka{position:absolute;left:80px;top:88px;font-size:52px;font-weight:600;line-height:1;letter-spacing:-.5px;color:#0B3D70}
.marka i{font-style:normal;color:#00C4B4}
.tresc{position:absolute;left:80px;bottom:40px}
.liczba{font-size:112px;font-weight:600;line-height:1;letter-spacing:-2px}
.linie{margin-top:6px;font-size:62px;font-weight:600;line-height:1.18}
.pod{margin-top:24px;font-size:29px;line-height:1.38;color:#64748B}
</style></head><body>
<div class="pasek"></div><div class="kolo"></div>
<div class="marka">fluinty<i>.</i></div>
<div class="tresc"><div class="liczba">{{LICZBA}}</div><div class="linie">{{LINIE}}</div><div class="pod">{{POD}}</div></div>
</body></html>`

// Zapisuje strone HTML jako PNG 1200x630 przez Chrome albo Edge bez okna.
const zrzut = (chrome, tmp, strona, png) => {
  const plik = join(tmp, 'og.html')
  writeFileSync(plik, strona)
  rmSync(png, { force: true })
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${join(tmp, 'profil')}`, '--force-device-scale-factor=1', '--window-size=1200,630',
    '--virtual-time-budget=10000', `--screenshot=${png}`, pathToFileURL(plik).href], { stdio: 'ignore', timeout: 90000 })
  if (!existsSync(png)) return 'przegladarka nie zapisala obrazka'
  const [w, h] = wymiary(png)
  return w === 1200 && h === 630 ? '' : `obrazek ma ${w}x${h}, a ma miec 1200x630`
}

if (process.argv[1] && resolve(process.argv[1]) === resolve('og-blog.mjs')) {
  const args = process.argv.slice(2)
  const okladka = args.includes('--okladka')
  const wszystkie = args.includes('--wszystkie')
  const wybrane = args.filter((a) => !a.startsWith('--'))
  const wpisy = [...readFileSync('build.mjs', 'utf8').matchAll(/\bout:\s*'([^']+)'/g)].map((m) => m[1]).filter((o) => WPIS.test(o))
  const doZrobienia = okladka ? [] : wpisy.filter((o) => {
    if (wybrane.length) return wybrane.some((s) => o.split('/').includes(s))
    return wszystkie || !existsSync(ogPlik(o))
  })
  if (wybrane.length && !doZrobienia.length) { console.error(`Nie ma takiego wpisu w build.mjs: ${wybrane.join(', ')}`); process.exit(1) }
  if (!okladka && !doZrobienia.length) { console.log('Kazdy wpis ma juz obrazek podgladu.'); process.exit(0) }

  const chrome = KANDYDACI.find((p) => existsSync(p))
  if (!chrome) { console.error('Nie znalazlem Chrome ani Edge. Podaj sciezke w zmiennej CHROME.'); process.exit(1) }
  mkdirSync('assets/og', { recursive: true })
  const ZNAK = 'data:image/png;base64,' + readFileSync('assets/logo.png').toString('base64')
  const tmp = mkdtempSync(join(tmpdir(), 'og-blog-'))
  let bledy = 0
  try {
    if (okladka) {
      for (const o of OKLADKI) {
        const blad = zrzut(chrome, tmp, SZABLON_OKLADKI.replace('{{LANG}}', o.lang).replace('{{LICZBA}}', () => html(o.liczba))
          .replace('{{LINIE}}', () => o.linie.map(html).join('<br>')).replace('{{POD}}', () => o.pod.map(html).join('<br>')), resolve(o.plik))
        if (blad) { console.error(`  ! ${o.plik}: ${blad}`); bledy++ } else console.log(`  ${o.plik}  ${o.liczba} ${o.linie.join(' ')}`)
      }
    }
    for (const out of doZrobienia) {
      if (!existsSync(out)) { console.error(`  ! ${out}: brak zbudowanej strony, najpierw node build.mjs`); bledy++; continue }
      const h1 = readFileSync(out, 'utf8').match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
      if (!h1) { console.error(`  ! ${out}: brak h1`); bledy++; continue }
      const [tytul, podtytul] = podziel(tekst(h1[1]))
      const blad = zrzut(chrome, tmp, SZABLON.replace('{{LANG}}', out.startsWith('en/') ? 'en' : 'pl').replace('{{ZNAK}}', () => ZNAK)
        .replace('{{TYTUL}}', () => html(tytul)).replace('{{PODTYTUL}}', () => html(podtytul)), resolve(ogPlik(out)))
      if (blad) { console.error(`  ! ${out}: ${blad}`); bledy++; continue }
      console.log(`  ${ogPlik(out)}  ${tytul}${podtytul ? ' / ' + podtytul : ''}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  process.exitCode = bledy ? 1 : 0
}
