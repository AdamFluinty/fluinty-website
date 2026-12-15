// Robi obrazek podgladu linku (og:image, 1200x630) dla wpisow na blogu: logo, etykieta BLOG i naglowek h1 wpisu.
// Kazdy nowy wpis dostaje wlasny obrazek. Kolejnosc: node build.mjs && node og-blog.mjs && node check-site.mjs
//   node og-blog.mjs                 robi obrazki wpisom, ktore ich jeszcze nie maja
//   node og-blog.mjs --wszystkie     robi od nowa obrazki wszystkim wpisom (np. po zmianie wygladu)
//   node og-blog.mjs <slug> [...]    robi od nowa obrazek jednego wpisu, np. automatyzacja-procesow-magazynowych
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
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#F8FAFC;color:#0F172A;font-family:"IBM Plex Sans",${FONT}}
.pasek{position:absolute;left:0;right:0;top:0;height:12px;z-index:1;background:linear-gradient(90deg,#00C4B4,#2DD4BF)}
.kolo{position:absolute;right:-150px;top:-270px;width:540px;height:540px;border-radius:50%;background:#E6FAF8}
.marka{position:absolute;left:80px;top:74px;font:700 48px/1 "Space Grotesk",${FONT};letter-spacing:-.04em;color:#0B3D70}
.marka i{font-style:normal;color:#00C4B4}
.tresc{position:absolute;left:80px;right:120px;bottom:76px}
.etykieta{font:500 20px/1 "IBM Plex Mono",Consolas,"SF Mono","DejaVu Sans Mono",monospace;letter-spacing:.16em;color:#007A70;margin-bottom:24px}
h1{margin:0;font-family:"Space Grotesk",${FONT};font-weight:700;letter-spacing:-.03em;line-height:1.06;text-wrap:balance;color:#0F172A}
p{margin:22px 0 0;line-height:1.3;color:#475569;text-wrap:pretty}
p:empty{display:none}
</style></head><body>
<div class="pasek"></div><div class="kolo"></div>
<div class="marka">fluinty<i>.</i></div>
<div class="tresc"><div class="etykieta">BLOG</div><h1 id="t">{{TYTUL}}</h1><p id="p">{{PODTYTUL}}</p></div>
<script>
(async () => {
  try { await document.fonts.ready } catch (e) {}
  const t = document.getElementById('t'), p = document.getElementById('p'), tresc = document.querySelector('.tresc')
  const miejsce = 630 - 74 - 48 - 60 - 76
  let ft = 76
  const ustaw = () => { t.style.fontSize = ft + 'px'; p.style.fontSize = Math.max(24, Math.round(ft * 0.45)) + 'px' }
  ustaw()
  while ((tresc.offsetHeight > miejsce || t.offsetHeight > ft * 1.06 * 3 + 4) && ft > 44) { ft -= 2; ustaw() }
  document.body.dataset.gotowe = '1'
})()
</script></body></html>`

const encje = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', ndash: '–', mdash: '—' }
const tekst = (html) => html.replace(/<[^>]+>/g, '').replace(/&(#\d+|[a-z]+);/g, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(+e.slice(1)) : (encje[e] ?? m)).replace(/\s+/g, ' ').trim()
// jednoliterowe slowo (z, w, i, o, u, a) nie zostaje na koncu linii: twarda spacja wiaze je z nastepnym
const sierotki = (s) => s.replace(/(^|[\s ])([aiouwzAIOUWZ]) /g, '$1$2 ').replace(/(^|[\s ])([aiouwzAIOUWZ]) /g, '$1$2 ')
const html = (s) => sierotki(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// "Tytul. Podtytul" -> ["Tytul", "Podtytul"]; znak zapytania zostaje w tytule, kropka i dwukropek odpadaja
const podziel = (h1) => {
  const m = h1.match(/^(.+?)([.?:])\s+(\S.*)$/)
  if (!m) return [h1, '']
  const tytul = m[2] === '?' ? m[1] + '?' : m[1]
  return [tytul, m[3].charAt(0).toUpperCase() + m[3].slice(1)]
}

const wymiary = (png) => { const b = readFileSync(png); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

if (process.argv[1] && resolve(process.argv[1]) === resolve('og-blog.mjs')) {
  const args = process.argv.slice(2)
  const wszystkie = args.includes('--wszystkie')
  const wybrane = args.filter((a) => !a.startsWith('--'))
  const wpisy = [...readFileSync('build.mjs', 'utf8').matchAll(/\bout:\s*'([^']+)'/g)].map((m) => m[1]).filter((o) => WPIS.test(o))
  const doZrobienia = wpisy.filter((o) => {
    if (wybrane.length) return wybrane.some((s) => o.split('/').includes(s))
    return wszystkie || !existsSync(ogPlik(o))
  })
  if (wybrane.length && !doZrobienia.length) { console.error(`Nie ma takiego wpisu w build.mjs: ${wybrane.join(', ')}`); process.exit(1) }
  if (!doZrobienia.length) { console.log('Kazdy wpis ma juz obrazek podgladu.'); process.exit(0) }

  const chrome = KANDYDACI.find((p) => existsSync(p))
  if (!chrome) { console.error('Nie znalazlem Chrome ani Edge. Podaj sciezke w zmiennej CHROME.'); process.exit(1) }
  mkdirSync('assets/og', { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'og-blog-'))
  let bledy = 0
  try {
    for (const out of doZrobienia) {
      if (!existsSync(out)) { console.error(`  ! ${out}: brak zbudowanej strony, najpierw node build.mjs`); bledy++; continue }
      const h1 = readFileSync(out, 'utf8').match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
      if (!h1) { console.error(`  ! ${out}: brak h1`); bledy++; continue }
      const [tytul, podtytul] = podziel(tekst(h1[1]))
      const strona = join(tmp, 'og.html')
      writeFileSync(strona, SZABLON.replace('{{LANG}}', out.startsWith('en/') ? 'en' : 'pl')
        .replace('{{TYTUL}}', html(tytul)).replace('{{PODTYTUL}}', html(podtytul)))
      const png = resolve(ogPlik(out))
      rmSync(png, { force: true })
      execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${join(tmp, 'profil')}`, '--force-device-scale-factor=1', '--window-size=1200,630',
        '--virtual-time-budget=10000', `--screenshot=${png}`, pathToFileURL(strona).href], { stdio: 'ignore', timeout: 90000 })
      if (!existsSync(png)) { console.error(`  ! ${out}: przegladarka nie zapisala obrazka`); bledy++; continue }
      const [w, h] = wymiary(png)
      if (w !== 1200 || h !== 630) { console.error(`  ! ${out}: obrazek ma ${w}x${h}, a ma miec 1200x630`); bledy++; continue }
      console.log(`  ${ogPlik(out)}  ${tytul}${podtytul ? ' / ' + podtytul : ''}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  process.exitCode = bledy ? 1 : 0
}
