/* Fluinty — skrypt strony. Bez bibliotek. Cztery rzeczy: menu, wjazdy sekcji,
   liczniki, kalkulator. Plus pauzowanie animacji poza ekranem. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = motionQuery.matches;

  /* --- SMIL w SVG (<animate>, <animateMotion>) nie slucha prefers-reduced-motion
         ani animation-play-state, wiec pauzujemy je z JS --- */
  var svgsIn = function (el) { return Array.prototype.slice.call(el.querySelectorAll('svg')); };
  var pauseSvg = function (svg) { if (typeof svg.pauseAnimations === 'function') svg.pauseAnimations(); };
  var playSvg = function (svg) { if (!reduce && typeof svg.unpauseAnimations === 'function') svg.unpauseAnimations(); };
  var pauseAllSvg = function () { svgsIn(document).forEach(pauseSvg); };
  if (reduce) pauseAllSvg();
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', function (e) { reduce = e.matches; if (reduce) pauseAllSvg(); });
  }
  // jedno miejsce dla klasy .paused: CSS zatrzymuje keyframes, tu dodatkowo SMIL w srodku
  var setPaused = function (el, off) {
    el.classList.toggle('paused', off);
    svgsIn(el).forEach(off ? pauseSvg : playSvg);
  };

  /* --- menu mobilne --- */
  var burger = document.querySelector('[data-menu-toggle]');
  var drawer = document.getElementById('menu-mobile');
  if (burger && drawer) {
    var header = burger.closest('header') || drawer.parentNode;
    var isOpen = function () { return drawer.getAttribute('data-open') === 'true'; };
    // elementy naglowka, ktore da sie zobaczyc (pasek zostaje widoczny nad otwarta szuflada)
    var focusables = function () {
      return Array.prototype.filter.call(header.querySelectorAll('a[href], button:not([disabled])'), function (el) {
        return el.getClientRects().length > 0;
      });
    };
    var setMenu = function (open) {
      drawer.setAttribute('data-open', open ? 'true' : 'false');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.setAttribute('data-menu', open ? 'open' : 'closed');
      // na <svg> wlasciwosc .hidden nic nie robi, dziala tylko atrybut
      burger.querySelector('[data-icon-open]').toggleAttribute('hidden', open);
      burger.querySelector('[data-icon-close]').toggleAttribute('hidden', !open);
      // szuflada zaczyna sie pod naglowkiem, gdziekolwiek on teraz jest (np. pod paskiem podgladu)
      if (open) drawer.style.top = Math.max(0, Math.round(header.getBoundingClientRect().bottom)) + 'px';
      if (open) { var first = drawer.querySelector('a[href]'); if (first) first.focus(); }
    };
    burger.addEventListener('click', function () {
      setMenu(!isOpen());
    });
    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { setMenu(false); burger.focus(); }
    });
    // Tab krazy po pasku i szufladzie, nie ucieka pod nakladke do tresci
    header.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !isOpen()) return;
      var list = focusables();
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1100 && isOpen()) setMenu(false);
    });
  }

  /* --- wjazdy sekcji --- */
  var reveal = Array.prototype.slice.call(document.querySelectorAll('.sr'));
  if (reveal.length && 'IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveal.forEach(function (el) { io.observe(el); });
  } else {
    reveal.forEach(function (el) { el.classList.add('in'); });
  }
  document.querySelectorAll('.sr-grid').forEach(function (grid) {
    Array.prototype.forEach.call(grid.children, function (child, i) { child.style.setProperty('--i', i); });
  });

  /* --- liczniki --- */
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count-to]'));
  var runCount = function (el) {
    var to = parseFloat(el.getAttribute('data-count-to'));
    var from = parseFloat(el.getAttribute('data-count-from') || '0');
    if (reduce || isNaN(to)) { el.textContent = String(to); return; }
    var t0 = null, dur = 1400;
    var step = function (t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (counters.length && 'IntersectionObserver' in window) {
    var ioc = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { runCount(en.target); ioc.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { ioc.observe(el); });
  } else {
    counters.forEach(runCount);
  }

  /* --- kalkulator kosztu status quo --- */
  var hours = document.getElementById('calc-h');
  var rate = document.getElementById('calc-r');
  var out = document.getElementById('calc-out');
  var sub = document.getElementById('calc-sub');
  var hoursVal = document.getElementById('calc-h-val');
  var rateVal = document.getElementById('calc-r-val');
  if (hours && rate && out) {
    // jezyk strony decyduje o formacie liczb i jednostkach
    var en = (document.documentElement.lang || 'pl').indexOf('en') === 0;
    var fmt = function (n) {
      return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : ' ');
    };
    var recalc = function () {
      var h = parseInt(hours.value, 10);
      var r = parseInt(rate.value, 10);
      var month = h * r;
      var year = month * 12;
      // etat liczymy wzgledem 168 h miesiecznie (pelny etat), tak jak na makiecie
      var etat = (Math.round(h / 168 * 10) / 10).toString();
      if (!en) etat = etat.replace('.', ',');
      if (hoursVal) hoursVal.textContent = h + ' h';
      if (rateVal) rateVal.textContent = en ? r + ' PLN' : r + ' zł';
      out.textContent = en ? fmt(year) + ' PLN' : fmt(year) + ' zł';
      if (sub) sub.textContent = en
        ? fmt(month) + ' PLN a month · about ' + etat + ' FTE'
        : fmt(month) + ' zł miesięcznie · około ' + etat + ' etatu';
    };
    hours.addEventListener('input', recalc);
    rate.addEventListener('input', recalc);
    recalc();
  }

  /* --- karuzela logotypow: przycisk pauzy (WCAG 2.2.2, ruch dluzszy niz 5 s) --- */
  var isEn = (document.documentElement.lang || 'pl').indexOf('en') === 0;
  var L = isEn
    ? { stop: 'Pause the logo carousel', go: 'Resume the logo carousel' }
    : { stop: 'Zatrzymaj przesuwanie logotypów', go: 'Wznów przesuwanie logotypów' };
  document.querySelectorAll('.marquee').forEach(function (m) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'marquee-pause';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', L.stop);
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="3" height="10" rx="1"></rect><rect x="9" y="3" width="3" height="10" rx="1"></rect></svg>';
    btn.addEventListener('click', function () {
      var stopped = !m.classList.contains('paused');
      setPaused(m, stopped);
      btn.setAttribute('aria-pressed', stopped ? 'true' : 'false');
      btn.setAttribute('aria-label', stopped ? L.go : L.stop);
      btn.innerHTML = stopped
        ? '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 3.5l7 4.5-7 4.5z"></path></svg>'
        : '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="3" height="10" rx="1"></rect><rect x="9" y="3" width="3" height="10" rx="1"></rect></svg>';
    });
    m.appendChild(btn);
  });

  /* --- animacje stoja poza ekranem --- */
  var animated = Array.prototype.slice.call(document.querySelectorAll('[data-animated]'));
  if (animated.length && 'IntersectionObserver' in window) {
    var iop = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { setPaused(en.target, !en.isIntersecting); });
    }, { rootMargin: '120px' });
    animated.forEach(function (el) { iop.observe(el); });
  }
  /* --- demo na stronie glownej: rusza, gdy wjedzie na ekran; przycisk puszcza je od nowa --- */
  document.querySelectorAll('[data-demo]').forEach(function (demo) {
    var play = function () { demo.classList.remove('run'); void demo.offsetWidth; demo.classList.add('run'); };
    if (reduce || !('IntersectionObserver' in window)) { demo.classList.add('run'); }
    else {
      var iod = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { play(); iod.unobserve(demo); } });
      }, { threshold: 0.35 });
      iod.observe(demo);
    }
    var box = demo.closest('.wrap');
    var btn = box && box.querySelector('[data-demo-replay]');
    if (btn && reduce) btn.hidden = true;
    if (btn) btn.addEventListener('click', play);
  });
})();

/* Pomiar zgłoszeń w Analytics: wejście na stronę podziękowania po wysłaniu formularza
   i umówione spotkanie w osadzonym Calendly. Jedno zgłoszenie na sesję, żeby odświeżenie strony nie dublowało. */
(function () {
  if (typeof window.gtag !== 'function') return;
  var sciezka = location.pathname;
  var raz = function (klucz) {
    try {
      if (sessionStorage.getItem(klucz)) return false;
      sessionStorage.setItem(klucz, '1');
    } catch (e) { /* bez dostępu do sessionStorage liczymy każde wejście */ }
    return true;
  };
  if (/\/(dziekujemy|thank-you)\/?$/.test(sciezka) && raz('fl-zgloszenie')) {
    window.gtag('event', 'zgloszenie_formularz', { strona: sciezka });
  }
  window.addEventListener('message', function (e) {
    var host = '';
    try { host = new URL(e.origin).hostname; } catch (err) { return; }
    if (!/(^|\.)calendly\.com$/.test(host)) return;
    if (e.data && e.data.event === 'calendly.event_scheduled' && raz('fl-spotkanie')) {
      window.gtag('event', 'umowione_spotkanie', { strona: sciezka });
    }
  });
})();
