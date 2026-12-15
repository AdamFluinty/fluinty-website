// Sklada strony z czesci wspolnych (src/partials) i tresci stron (src/pages).
// Wynik laduje w katalogu repo, bo Netlify serwuje pliki wprost, bez budowania.
// Uruchomienie: node build.mjs        (dodaj --check, zeby tylko sprawdzic, nic nie zapisujac)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { WPIS, ogPlik } from './og-blog.mjs'

const SRC = 'src'
const CHECK = process.argv.includes('--check')
// --base new-design: podglad calej strony pod fluinty.pl/new-design/ (noindex, pasek z informacja)
const BASE_ARG = process.argv.indexOf('--base')
const BASE = BASE_ARG > -1 ? process.argv[BASE_ARG + 1].replace(/^\/|\/$/g, '') : ''
const PREFIX = BASE ? '/' + BASE : ''
const OUT_DIR = BASE ? join('preview', BASE) : '.'
const SITE = 'https://fluinty.pl'

const partial = (name) => readFileSync(join(SRC, 'partials', name + '.html'), 'utf8')
const HEAD = partial('head')
const PARTS = {
  pl: { nav: partial('nav'), footer: partial('footer'), cta: 'Bezpłatna konsultacja', contact: 'kontakt/', locale: 'pl_PL' },
  en: { nav: partial('nav-en'), footer: partial('footer-en'), cta: 'Free consultation', contact: 'en/contact/', locale: 'en_GB' },
}

// Mapa stron: plik zrodlowy -> adres w serwisie.
// active: ktora pozycja menu ma stan biezacej strony. alt: adres tej samej strony w drugim jezyku.
const PL = [
  { src: 'index',            out: 'index.html',                          path: '/',                         alt: '/en/',                                  active: null,        title: 'Automatyzacja procesów dla MŚP | Fluinty', desc: 'Wdrażamy agentów AI, którzy przejmują powtarzalne procesy: zamówienia z maili do ERP, dokumenty, reklamacje i windykację. Ceny podajemy na stronie, a pierwszy krok jest bezpłatny.' },
  { src: 'case-eticod',      out: 'realizacje/eticod/index.html',        path: '/realizacje/eticod/',       alt: '/en/case-studies/eticod/',              active: 'REALIZACJE', title: 'Eticod: zamówienia z maili prosto do ERP | Fluinty', desc: 'Agent czyta zamówienia ze skrzynki, sprawdza komplet danych i wpisuje je do ERP, który nie ma API. Według wyliczenia zespół oszczędza około 160 godzin miesięcznie, a od startu nie było ani jednego błędnego wpisu.' },
  { src: 'case-marbella',    out: 'realizacje/iim-marbella/index.html',  path: '/realizacje/iim-marbella/', alt: '/en/case-studies/iim-marbella/',        active: 'REALIZACJE', title: 'IIM Marbella: agent dla agentów i cold mailing | Fluinty', desc: 'Zbudowaliśmy asystenta AI, który co rano oddaje handlowcowi gotową listę kontaktów, i kanał cold mailingu od domen po odpowiedzi.' },
  { src: 'case-arttim',      out: 'realizacje/art-tim/index.html',       path: '/realizacje/art-tim/',      alt: '/en/case-studies/art-tim/',             active: 'REALIZACJE', title: 'Art-Tim: przypomnienia o terminach i koszty floty | Fluinty', desc: 'Zrobiliśmy dwa wdrożenia u podwykonawcy firm kurierskich. System przypomina o polisach i przeglądach miesiąc wcześniej i pobiera zamówienia, a kierownik przypisuje koszty do aut.' },
  { src: 'case-holbox',      out: 'realizacje/holbox/index.html',        path: '/realizacje/holbox/',       alt: '/en/case-studies/holbox/',              active: 'REALIZACJE', title: 'Holbox: faktury z maili same trafiają do raportów | Fluinty', desc: 'Faktury z maili i dokumenty z Dysku trafiają do arkusza i logu. Automat działa od listopada 2025 i przetworzył około 2 400 dokumentów.' },
  { src: 'case-bodtech',     out: 'realizacje/bodtech/index.html',       path: '/realizacje/bodtech/',      alt: '/en/case-studies/bodtech/',             active: 'REALIZACJE', title: 'Bodtech: agent obsługuje reklamacje ze zdjęciami | Fluinty', desc: 'Agent czyta zgłoszenia reklamacyjne w kilku językach, opisuje uszkodzenia na zdjęciach, zakłada folder i rejestr, a prośbę o kontakt z człowiekiem przekazuje od razu.' },
  { src: 'case-taxnet',      out: 'realizacje/tax-net/index.html',       path: '/realizacje/tax-net/',      alt: '/en/case-studies/tax-net/',             active: 'REALIZACJE', title: 'Tax-Net: treści i pozycjonowanie dla biura rachunkowego | Fluinty', desc: 'Na stałe piszemy treści i dbamy o SEO. W pięć miesięcy ruch organiczny wzrósł ze 176 do 349 wizyt, a siedem fraz z dziewięciu jest w top 3. Dane według szacunku Semrush.' },
  { src: 'produkt-debt',     out: 'produkty/fluintydebt/index.html',     path: '/produkty/fluintydebt/',    alt: '/en/products/fluintydebt/',             active: 'PRODUKTY',   title: 'FluintyDebt: przypomnienia o płatnościach bez windykatora | Fluinty', desc: 'System pilnuje terminów płatności na danych z KSeF i banku, wysyła przypomnienia w Waszym imieniu i przekazuje trudne sprawy człowiekowi.' },
  { src: 'produkt-fleet',    out: 'produkty/fluintyfleet/index.html',    path: '/produkty/fluintyfleet/',   alt: '/en/products/fluintyfleet/',            active: 'PRODUKTY',   title: 'FluintyFleet: koszt każdego auta i terminy floty | Fluinty', desc: 'System pobiera zamówienia od dostawców i przypomina o polisach oraz przeglądach miesiąc wcześniej, a kierownik przypisuje w nim koszty do aut.' },
  { src: 'ksiegowosc',       out: 'ksiegowosc-i-ksef/index.html',        path: '/ksiegowosc-i-ksef/',       alt: null,                                    active: 'CO',         title: 'Księgowość i KSeF: integracja i automat księgujący | Fluinty', desc: 'Porządkujemy wdrożenia KSeF 2.0 i budujemy automat, który proponuje dekrety, a wątpliwe dokumenty odsyła do księgowej.' },
  { src: 'kontakt',          out: 'kontakt/index.html',                  path: '/kontakt/',                 alt: '/en/contact/',                          active: 'KONTAKT',    title: 'Kontakt: bezpłatna konsultacja 30 minut | Fluinty', desc: 'Wybierzcie termin rozmowy o jednym procesie albo prezentacji produktu. Rozmowa do niczego nie zobowiązuje, a odzywamy się w ciągu 24 godzin.' },
  { src: 'blog',             out: 'blog/index.html',                     path: '/blog/',                    alt: '/en/blog/',                             active: 'BLOG',        title: 'Blog: jak automatyzujemy procesy w MŚP | Fluinty', desc: 'Piszemy o tym, co wdrażamy: o zamówieniach z maili, dokumentach, reklamacjach i flotach.' },
  { src: 'blog-post-automatyzacja-procesow-magazynowych', out: 'blog/automatyzacja-procesow-magazynowych/index.html', path: '/blog/automatyzacja-procesow-magazynowych/', alt: '/en/blog/warehouse-process-automation/', active: 'BLOG', title: 'Automatyzacja procesów magazynowych krok po kroku | Fluinty', desc: 'Pokazujemy krok po kroku, jak PZ powstaje z faktury zakupowej bez przepisywania i co przy tym sprawdza automat. Podajemy też ceny.' },
  { src: 'blog-post-automatyzacja-ai', out: 'blog/automatyzacja-ai/index.html', path: '/blog/automatyzacja-ai/', alt: '/en/blog/ai-automation/', active: 'BLOG', title: 'Automatyzacja AI dla firm: przykłady i ile kosztuje | Fluinty', desc: 'Automatyzację AI pokazujemy na przykładzie czterech wdrożeń w polskich firmach. Audyt kosztuje 2 500 zł netto, a wdrożenie od 5 000 zł netto.' },
  { src: 'blog-post-audyt-procesow', out: 'blog/audyt-procesow-w-firmie/index.html', path: '/blog/audyt-procesow-w-firmie/', alt: '/en/blog/process-audit/', active: 'BLOG', title: 'Audyt procesów przed automatyzacją: ile kosztuje i co daje | Fluinty', desc: 'Wyjaśniamy, co to jest audyt procesów w firmie i ile kosztuje. Pokazujemy przykładowe podsumowanie i piszemy, kiedy szkoda na audyt pieniędzy.' },
  { src: 'blog-post-automatyzacja-procesow-produkcyjnych', out: 'blog/automatyzacja-procesow-produkcyjnych/index.html', path: '/blog/automatyzacja-procesow-produkcyjnych/', alt: '/en/blog/manufacturing-process-automation/', active: 'BLOG', title: 'Automatyzacja procesów produkcyjnych w MŚP | Fluinty', desc: 'Podpowiadamy, co automatyzować w małym zakładzie na hali, a co w biurze przy produkcji. Pokazujemy to na zamówieniach, fakturach i reklamacjach w drukarni, u producenta ekspozytorów i w odlewni.' },
  { src: 'blog-post-co-to-jest-rpa', out: 'blog/co-to-jest-rpa/index.html', path: '/blog/co-to-jest-rpa/', alt: '/en/blog/what-is-rpa/', active: 'BLOG', title: 'Co to jest RPA i ile kosztuje? Przykład z polskiej firmy | Fluinty', desc: 'RPA (Robotic Process Automation) to program, który obsługuje inne programy jak pracownik. Pokazujemy, jak działa w drukarni z Katowic i ile kosztuje.' },
  { src: 'blog-post-wezwanie-do-zaplaty', out: 'blog/wezwanie-do-zaplaty-przypomnienie-o-platnosci/index.html', path: '/blog/wezwanie-do-zaplaty-przypomnienie-o-platnosci/', alt: '/en/blog/payment-reminders/', active: 'BLOG', title: 'Wezwanie do zapłaty i przypomnienie o płatności: wzory | Fluinty', desc: 'Dajemy wzory przypomnienia o płatności, ponaglenia i przedsądowego wezwania do zapłaty. Piszemy o kolejności kroków, rekompensacie 40, 70 lub 100 euro i o tym, co w windykacji może przejąć AI.' },
  { src: 'blog-post-bezpieczenstwo-danych-ai', out: 'blog/bezpieczenstwo-danych-ai/index.html', path: '/blog/bezpieczenstwo-danych-ai/', alt: '/en/blog/ai-data-security/', active: 'BLOG', title: 'Bezpieczeństwo danych przy AI: 5 wariantów i ich koszt | Fluinty', desc: 'Wyjaśniamy, dokąd trafiają dane, kiedy firma korzysta z AI: przez API, w chmurze w UE, w hybrydzie, na własnym serwerze albo na modelu postawionym u Was. Piszemy też, ile kosztuje każdy poziom ochrony i kiedy dokładanie zabezpieczeń przestaje się opłacać.' },
  { src: 'blog-post-odbieranie-faktur-ksef', out: 'blog/odbieranie-faktur-ksef/index.html', path: '/blog/odbieranie-faktur-ksef/', alt: '/en/blog/receiving-invoices-in-ksef/', active: 'BLOG', title: 'Odbieranie faktur w KSeF: ręcznie, automatycznie i co potem | Fluinty', desc: 'Wyjaśniamy, jak odbierać faktury w KSeF przez aplikację, program i biuro rachunkowe, kiedy faktura jest otrzymana i co da się zautomatyzować po odbiorze: opis, dopasowanie i dekret.' },
  { src: 'blog-post-automatyzacja-biznesu', out: 'blog/automatyzacja-biznesu/index.html', path: '/blog/automatyzacja-biznesu/', alt: '/en/blog/business-automation/', active: 'BLOG', title: 'Automatyzacja biznesu w MŚP: od czego zacząć i ile to kosztuje | Fluinty', desc: 'Pokazujemy automatyzację biznesu na przykładach z polskich firm: zamówień do ERP, faktur, reklamacji i sprzedaży. Podpowiadamy, jak policzyć, czy się opłaca, i od którego procesu zacząć.' },
  { src: 'blog-post-eticod', out: 'blog/zamowienia-z-maili-do-erp/index.html', path: '/blog/zamowienia-z-maili-do-erp/', alt: '/en/blog/email-orders-into-erp/', active: 'BLOG', title: 'Jak zamówienia z maili trafiają do ERP, który nie ma API. Przykład Eticodu | Fluinty', desc: 'Automat prowadzi zamówienia dwoma torami, sprawdza komplet danych i wpisuje je do systemu, który nie ma API. Opisujemy wdrożenie, w którym od startu nie było ani jednego błędnego wpisu.' },
  { src: 'autor-adam-nelip',  out: 'zespol/adam-nelip/index.html',  path: '/zespol/adam-nelip/',  alt: null, active: 'ZESPOL', title: 'Adam Nelip, współzałożyciel | Fluinty', desc: 'Adam Nelip współprowadzi Fluinty. Od dziesięciu lat pracuje nad produktami cyfrowymi: w Pronosie, Vazco, Aidar Solutions i McKinsey & Company. Pisze o automatyzacji procesów w MŚP.' },
  { src: 'autor-patryk-bielecki', out: 'zespol/patryk-bielecki/index.html', path: '/zespol/patryk-bielecki/', alt: null, active: 'ZESPOL', title: 'Patryk Bielecki, współzałożyciel Fluinty | Fluinty', desc: 'Patryk Bielecki współprowadzi Fluinty. Na co dzień pracuje jako Senior Product Manager w Semrush i buduje produkt, który mierzy widoczność marek w AI.' },
  { src: 'dziekujemy',       out: 'dziekujemy/index.html',               path: '/dziekujemy/',              alt: '/en/thank-you/',                        active: null,        title: 'Dziękujemy za wiadomość | Fluinty', desc: 'Wiadomość dotarła. Odpisujemy w 24 godziny.' },
  // 404 wyswietla sie pod dowolnym adresem, wiec linki musza byc liczone od katalogu glownego (absRoot)
  { src: '404',              out: '404.html',                            path: '/404.html',                 alt: null,                                    active: null,        absRoot: true, title: 'Nie ma takiej strony | Fluinty', desc: 'Ta strona nie istnieje albo zmieniła adres przy przebudowie fluinty.pl.' },
  { src: 'polityka',         out: 'polityka-prywatnosci/index.html',     path: '/polityka-prywatnosci/',    alt: '/en/privacy-policy/',                   active: null,        title: 'Polityka prywatności | Fluinty', desc: 'Piszemy, kto przetwarza dane z formularza kontaktowego, w jakim celu, jak długo i jakie macie prawa.' },
]

const EN = [
  { src: 'en-index',            out: 'en/index.html',                                path: '/en/',                              alt: '/',                               active: null,        title: 'Process automation for SMEs | Fluinty', desc: 'We deploy AI agents that take over repetitive processes: email orders into the ERP, documents, complaints, receivables. Transparent pricing, the first step is free.' },
  { src: 'en-case-eticod',      out: 'en/case-studies/eticod/index.html',            path: '/en/case-studies/eticod/',          alt: '/realizacje/eticod/',             active: 'REALIZACJE', title: 'Eticod: email orders straight into the ERP | Fluinty', desc: 'An agent reads orders from the inbox, checks the data is complete and enters them into an ERP with no API. 160 hours less manual work a month, zero incorrect entries since launch.' },
  { src: 'en-case-marbella',    out: 'en/case-studies/iim-marbella/index.html',      path: '/en/case-studies/iim-marbella/',    alt: '/realizacje/iim-marbella/',       active: 'REALIZACJE', title: 'IIM Marbella: an AI assistant for estate agents and cold email | Fluinty', desc: 'An AI assistant that hands each agent a ready contact list every morning, plus a cold email channel built from domains to replies.' },
  { src: 'en-case-arttim',      out: 'en/case-studies/art-tim/index.html',           path: '/en/case-studies/art-tim/',         alt: '/realizacje/art-tim/',            active: 'REALIZACJE', title: 'Art-Tim: fleet deadlines and purchase costs per vehicle | Fluinty', desc: 'Two implementations at a courier subcontractor: insurance and inspection reminders a month ahead, and purchase costs imported and assigned to vehicles.' },
  { src: 'en-case-holbox',      out: 'en/case-studies/holbox/index.html',            path: '/en/case-studies/holbox/',          alt: '/realizacje/holbox/',             active: 'REALIZACJE', title: 'Holbox: email invoices land in the reports on their own | Fluinty', desc: 'Invoices from email and documents from Drive go into a sheet and a log. Around 2,400 documents processed, in production since November 2025.' },
  { src: 'en-case-bodtech',     out: 'en/case-studies/bodtech/index.html',           path: '/en/case-studies/bodtech/',         alt: '/realizacje/bodtech/',            active: 'REALIZACJE', title: 'Bodtech: complaints with photos handled automatically | Fluinty', desc: 'An agent reads complaint emails in several languages, recognises the photos, creates the folder and register entry, and hands requests for a human over straight away.' },
  { src: 'en-case-taxnet',      out: 'en/case-studies/tax-net/index.html',           path: '/en/case-studies/tax-net/',         alt: '/realizacje/tax-net/',            active: 'REALIZACJE', title: 'Tax-Net: content and SEO for an accounting firm | Fluinty', desc: 'Ongoing content and SEO work: organic traffic from 176 to 349 in five months, seven of nine keywords in the top 3. Semrush estimate.' },
  { src: 'en-produkt-debt',     out: 'en/products/fluintydebt/index.html',           path: '/en/products/fluintydebt/',         alt: '/produkty/fluintydebt/',          active: 'PRODUKTY',   title: 'FluintyDebt: payment reminders without a debt collector | Fluinty', desc: 'The system watches due dates on e-invoice and bank data, sends reminders in your name and escalates cases to a human.' },
  { src: 'en-produkt-fleet',    out: 'en/products/fluintyfleet/index.html',          path: '/en/products/fluintyfleet/',        alt: '/produkty/fluintyfleet/',         active: 'PRODUKTY',   title: 'FluintyFleet: fleet costs per vehicle and deadlines | Fluinty', desc: 'Supplier invoices imported, every cost assigned to a vehicle, and reminders for insurance and inspections a month ahead.' },
  { src: 'en-kontakt',          out: 'en/contact/index.html',                        path: '/en/contact/',                      alt: '/kontakt/',                       active: 'KONTAKT',    title: 'Contact: a free 30-minute consultation | Fluinty', desc: 'Pick a slot to talk about one process or see a product demo. No commitment, and we reply within 24 hours.' },
  { src: 'en-blog',             out: 'en/blog/index.html',                           path: '/en/blog/',                         alt: '/blog/',                          active: 'BLOG',        title: 'Blog: how we automate processes in SMEs | Fluinty', desc: 'We write about what we build: email orders, documents, complaints, fleets. No generic advice.' },
  { src: 'en-blog-post-ksef', out: 'en/blog/receiving-invoices-in-ksef/index.html', path: '/en/blog/receiving-invoices-in-ksef/', alt: '/blog/odbieranie-faktur-ksef/', active: 'BLOG', title: 'Receiving invoices in KSeF: a guide for foreign companies | Fluinty', desc: 'What Poland\'s KSeF e-invoicing means for a foreign group with a Polish entity: who must use it, how to receive invoices, when they count as received and what to automate.' },
  { src: 'en-blog-post-eticod', out: 'en/blog/email-orders-into-erp/index.html',     path: '/en/blog/email-orders-into-erp/',   alt: '/blog/zamowienia-z-maili-do-erp/', active: 'BLOG',       title: 'Email orders into an ERP with no API. How it works at Eticod | Fluinty', desc: 'Two lanes, a completeness check and an entry into a system that has no API. The story of a deployment with zero incorrect entries since launch.' },
  { src: 'en-blog-post-warehouse-automation', out: 'en/blog/warehouse-process-automation/index.html', path: '/en/blog/warehouse-process-automation/', alt: '/blog/automatyzacja-procesow-magazynowych/', active: 'BLOG', title: 'Warehouse process automation: invoices to GRNs | Fluinty', desc: 'Six steps from a supplier invoice to a goods received note (PZ) with no retyping, what the automation checks along the way, and what it costs.' },
  { src: 'en-blog-post-ai-automation', out: 'en/blog/ai-automation/index.html', path: '/en/blog/ai-automation/', alt: '/blog/automatyzacja-ai/', active: 'BLOG', title: 'AI automation for business: four examples and costs | Fluinty', desc: 'See what AI, rule-based software and people each do in four automation projects at Polish companies, and what it costs (from 5,000 PLN net).' },
  { src: 'en-blog-post-process-audit', out: 'en/blog/process-audit/index.html', path: '/en/blog/process-audit/', alt: '/blog/audyt-procesow-w-firmie/', active: 'BLOG', title: 'Process audit before automation: what you get | Fluinty', desc: 'What a process audit is, what it costs (2,500 PLN net) and what the summary looks like. Plus the cases where an audit is not worth the money.' },
  { src: 'en-blog-post-manufacturing-automation', out: 'en/blog/manufacturing-process-automation/index.html', path: '/en/blog/manufacturing-process-automation/', alt: '/blog/automatyzacja-procesow-produkcyjnych/', active: 'BLOG', title: 'Manufacturing process automation for SMEs | Fluinty', desc: 'We show what a small or mid-sized manufacturer can automate on the shop floor and in the office, using real orders, invoices and complaints.' },
  { src: 'en-blog-post-what-is-rpa', out: 'en/blog/what-is-rpa/index.html', path: '/en/blog/what-is-rpa/', alt: '/blog/co-to-jest-rpa/', active: 'BLOG', title: 'What is RPA? Explained with an order-entry example | Fluinty', desc: 'RPA is software that operates other programs the way an employee would. See how it works at a label printer, where it fails, and what a rollout costs.' },
  { src: 'en-blog-post-payment-reminders', out: 'en/blog/payment-reminders/index.html', path: '/en/blog/payment-reminders/', alt: '/blog/wezwanie-do-zaplaty-przypomnienie-o-platnosci/', active: 'BLOG', title: 'Payment reminder and demand templates for Poland | Fluinty', desc: 'Templates for a payment reminder, chaser and pre-court demand under Polish law, the order of steps to court, and what AI can take over in B2B collections.' },
  { src: 'en-blog-post-ai-data-security', out: 'en/blog/ai-data-security/index.html', path: '/en/blog/ai-data-security/', alt: '/blog/bezpieczenstwo-danych-ai/', active: 'BLOG', title: 'Is AI safe for company data? Five options compared | Fluinty', desc: 'Where your data goes when a company uses AI: five options from a paid API to your own server, what each costs and when more protection stops paying off.' },
  { src: 'en-blog-post-business-automation', out: 'en/blog/business-automation/index.html', path: '/en/blog/business-automation/', alt: '/blog/automatyzacja-biznesu/', active: 'BLOG', title: 'Business automation for SMEs: first steps and costs | Fluinty', desc: 'We show business automation at Polish SMEs, from orders and invoices to complaints and sales, and how to check that it pays off.' },
  { src: 'en-dziekujemy',       out: 'en/thank-you/index.html',                      path: '/en/thank-you/',                    alt: '/dziekujemy/',                    active: null,        title: 'Thanks for your message | Fluinty', desc: 'Your message is in. We reply within 24 hours.' },
  { src: 'en-polityka',         out: 'en/privacy-policy/index.html',                 path: '/en/privacy-policy/',               alt: '/polityka-prywatnosci/',          active: null,        title: 'Privacy policy | Fluinty', desc: 'Who processes the data from the contact form, for what purpose, for how long, and what your rights are.' },
]

const PAGES = [...PL.map((p) => ({ ...p, lang: 'pl' })), ...EN.map((p) => ({ ...p, lang: 'en' }))]
const ACTIVE_KEYS = ['REALIZACJE', 'CO', 'PRODUKTY', 'ZESPOL', 'CENNIK', 'BLOG', 'KONTAKT']

function build() {
  const written = []
  const missing = []
  const problems = []

  for (const page of PAGES) {
    const file = join(SRC, 'pages', page.src + '.html')
    if (!existsSync(file)) { missing.push(page.out); continue }
    const body = readFileSync(file, 'utf8')
    const parts = PARTS[page.lang]

    // ile poziomow w gore do katalogu glownego
    const depth = page.out.split('/').length - 1
    const root = page.absRoot ? PREFIX + '/' : depth === 0 ? '' : '../'.repeat(depth)

    let navCta = `<a class="nav-cta" href="${root}${parts.contact}">${parts.cta}</a>`
    if (page.active === 'KONTAKT') navCta = ''

    const plPath = page.lang === 'pl' ? page.path : page.alt
    const enPath = page.lang === 'en' ? page.path : page.alt
    let hreflang = page.alt
      ? [`  <link rel="alternate" hreflang="pl" href="${SITE}${plPath}">`,
         `  <link rel="alternate" hreflang="en" href="${SITE}${enPath}">`,
         `  <link rel="alternate" hreflang="x-default" href="${SITE}${plPath}">`].join('\n')
      : ''
    const altHref = PREFIX + (page.alt || (page.lang === 'pl' ? '/en/' : '/'))
    if (BASE) hreflang = '  <meta name="robots" content="noindex, nofollow">'
    if (page.absRoot) hreflang = '  <meta name="robots" content="noindex">'

    const src = page.src.replace(/^en-/, '')
    const pageKind = src === 'index' ? 'home' : src.startsWith('case-') ? 'case' : src.startsWith('produkt-') ? 'product' : src.startsWith('blog') ? 'blog' : src === 'kontakt' ? 'contact' : 'other'
    let head = HEAD.replace('<body>', `<body class="page-${pageKind}">`)
    let foot = parts.footer
    if (pageKind === 'case' && existsSync('css/case.css')) head = head.replace('</head>', '  <link rel="stylesheet" href="{{ROOT}}css/case.css">\n</head>')
    if (pageKind === 'case' && existsSync('js/case.js')) foot = foot.replace('</body>', '  <script src="{{ROOT}}js/case.js" defer></script>\n</body>')
    let html = head + parts.nav + '\n' + body.trimEnd() + '\n' + foot
    // obrazek podgladu linku: kazdy wpis na blogu ma wlasny (robi go node og-blog.mjs), reszta stron wspolny, po angielsku osobny
    const ogImage = WPIS.test(page.out) ? ogPlik(page.out) : page.lang === 'en' ? 'assets/og-cover-en.png' : 'assets/og-cover.png'
    html = html
      .replace(/\{\{OG_IMAGE\}\}/g, ogImage)
      .replace(/\{\{LANG\}\}/g, page.lang)
      .replace(/\{\{LOCALE\}\}/g, parts.locale)
      .replace(/\{\{TITLE\}\}/g, page.title)
      .replace(/\{\{DESC\}\}/g, page.desc)
      .replace(/\{\{PATH\}\}/g, PREFIX + page.path)
      .replace(/\{\{HREFLANG\}\}/g, hreflang)
      .replace(/\{\{ALT\}\}/g, altHref)
      .replace(/\{\{NAV_CTA\}\}/g, navCta)
      .replace(/\{\{ROOT\}\}/g, root)
      .replace(/\{\{ABS\}\}/g, SITE + PREFIX + '/')

    for (const key of ACTIVE_KEYS) {
      html = html.replace(new RegExp(`\\{\\{ACTIVE_${key}\\}\\}`, 'g'),
        page.active === key ? ' aria-current="page"' : '')
    }

    if (BASE) {
      html = html
        .replace('href="/favicon.ico"', `href="${PREFIX}/favicon.ico"`)
        .replace('href="/apple-touch-icon.png"', `href="${PREFIX}/apple-touch-icon.png"`)
        .replace('<a class="skip"', (page.lang === 'pl'
          ? '<div style="background:#00C4B4;color:#0B3D70;font:600 13px/1.4 var(--body);text-align:center;padding:8px 16px;">Podgląd nowej strony fluinty.pl. Wersja robocza, nie dla klientów.</div>\n  <a class="skip"'
          : '<div style="background:#00C4B4;color:#0B3D70;font:600 13px/1.4 var(--body);text-align:center;padding:8px 16px;">Preview of the new fluinty.pl. Work in progress.</div>\n  <a class="skip"'))
    }

    const left = html.match(/\{\{[A-Z_]+\}\}/g)
    if (left) problems.push(`${page.out}: niepodmienione znaczniki ${[...new Set(left)].join(', ')}`)

    const opens = (html.match(/<div\b/g) || []).length
    const closes = (html.match(/<\/div>/g) || []).length
    if (opens !== closes) problems.push(`${page.out}: div ${opens} otwarc, ${closes} zamkniec`)
    if ((html.match(/<h1\b/g) || []).length !== 1) problems.push(`${page.out}: ma byc dokladnie jeden <h1>`)

    if (!CHECK) {
      const target = join(OUT_DIR, page.out)
      mkdirSync(dirname(target), { recursive: true })
      // 404 nie ma kanonicznego adresu
      if (page.absRoot) html = html.replace(/ {2}<link rel="canonical"[^\n]*\n/, '')
      writeFileSync(target, html, 'utf8')
    }
    written.push(page.out)
  }

  console.log(`${CHECK ? 'sprawdzone' : 'zapisane'}: ${written.length} stron`)
  written.forEach((w) => console.log('  ' + w))
  if (missing.length) {
    console.log(`\npominiete (brak zrodla w src/pages): ${missing.length}`)
    missing.forEach((m) => console.log('  - ' + m))
  }
  if (problems.length) {
    console.log('\nPROBLEMY:')
    problems.forEach((p) => console.log('  ! ' + p))
    process.exitCode = 1
  } else {
    console.log('\nbez problemow')
  }
}

build()
