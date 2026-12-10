// Interfaz: tema, pestañas por sección (con enlace propio y transición), índice, paginador, desplazamiento suave, láminas apiladas y animaciones ligadas al scroll.
(function ui() {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const I = window.i18n || { t: k => k, tr: s => s };
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const easeOut = s => 1 - Math.pow(1 - s, 3);

  // ---------- tema ----------
  try { const saved = localStorage.getItem('dm-theme'); if (saved) root.dataset.theme = saved; } catch (e) {}
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  // El tema nuevo se revela en un círculo que crece desde el botón
  document.getElementById('themeToggle').addEventListener('click', (ev) => {
    const next = isDark() ? 'light' : 'dark';
    const apply = () => { root.dataset.theme = next; try { localStorage.setItem('dm-theme', next); } catch (e) {} };
    if (!document.startViewTransition || reduce) return apply();
    const b = ev.currentTarget.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('vt-theme');
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 720, easing: 'cubic-bezier(.65,0,.15,1)', pseudoElement: '::view-transition-new(root)' }
    )).catch(() => {});
    vt.finished.finally(() => root.classList.remove('vt-theme'));
  });

  // ---------- copiar correo ----------
  const copyBtn = document.getElementById('copyMail');
  const mail = document.getElementById('mail');
  if (copyBtn && mail) copyBtn.addEventListener('click', () => {
    const label = copyBtn.querySelector('span');
    const done = (t) => { label.textContent = I.tr(t); setTimeout(() => { label.textContent = I.tr('Copiar'); }, 1800); };
    const select = () => { const r = document.createRange(); r.selectNodeContents(mail); const s = getSelection(); s.removeAllRanges(); s.addRange(r); done('Seleccionado'); };
    try { navigator.clipboard.writeText(mail.textContent.trim()).then(() => done('Copiado'), select); } catch (e) { select(); }
  });
  const copyLabel = () => { if (copyBtn) copyBtn.querySelector('span').textContent = I.tr('Copiar'); };
  copyLabel();
  document.addEventListener('langchange', copyLabel);

  // ---------- mapa multiespectral del cultivo (lámina 06) ----------
  document.querySelectorAll('svg[data-heat]').forEach(svg => {
    const NS = 'http://www.w3.org/2000/svg';
    const scan = svg.querySelector('.scan');
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const hot = [[13, 1], [14, 2], [5, 4], [6, 4], [9, 0]];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 18; c++) {
      const cell = document.createElementNS(NS, 'rect');
      cell.setAttribute('x', 12 + c * 21); cell.setAttribute('y', 8 + r * 21);
      cell.setAttribute('width', 19); cell.setAttribute('height', 19);
      const isHot = hot.some(([hc, hr]) => hc === c && hr === r);
      cell.setAttribute('class', isHot ? 'cell hot' : 'cell');
      cell.style.setProperty('--o', (0.08 + rnd() * 0.32).toFixed(2));
      svg.insertBefore(cell, scan);
    }
    hot.forEach(([c, r]) => {
      const ring = document.createElementNS(NS, 'circle');
      ring.setAttribute('cx', 12 + c * 21 + 9.5); ring.setAttribute('cy', 8 + r * 21 + 9.5); ring.setAttribute('r', 13);
      ring.setAttribute('class', 'flag');
      svg.insertBefore(ring, scan);
    });
  });
  if (reduce) document.querySelectorAll('svg').forEach(s => { if (s.pauseAnimations) s.pauseAnimations(); });

  // ---------- desplazamiento suave (solo con mouse o trackpad) ----------
  let lenis = null;
  if (window.Lenis && !reduce && matchMedia('(pointer: fine)').matches) {
    lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 0.95, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const topbar = document.querySelector('.topbar');
  const headH = () => (topbar ? topbar.offsetHeight : 0) + 14;
  // Posición de layout: se suma offsetTop hasta el documento, así no cuentan los desplazamientos de las
  // apariciones (un bloque que aún no entra está corrido hacia abajo). Las láminas fijas (sticky) reportan
  // su posición pegada, no la real: se miden con el elemento en su lugar.
  const yOf = el => {
    const st = getComputedStyle(el).position === 'sticky';
    if (st) el.style.position = 'static';
    let y = 0;
    for (let n = el; n; n = n.offsetParent) y += n.offsetTop + (n.offsetParent ? n.offsetParent.clientTop : 0);
    if (st) el.style.position = '';
    return y - headH();
  };
  function scrollToY(y, smooth) {
    y = Math.max(0, Math.round(y));
    if (lenis) {
      // si un visor se acaba de cerrar o se está yendo, Lenis aún está detenido (su observador corre después): se reanuda aquí
      if (!document.querySelector('dialog[open]:not(.is-closing)')) lenis.start();
      lenis.scrollTo(y, smooth ? { duration: 1.1 } : { immediate: true, force: true });
    }
    else window.scrollTo({ top: y, behavior: smooth && !reduce ? 'smooth' : 'instant' });
  }
  // Los visores (CAD y proyectos) y el índice detienen el desplazamiento de la página
  const index = document.getElementById('index');
  // el índice se abre en un círculo que nace en su botón
  if (index) index.addEventListener('beforetoggle', e => {
    if (e.newState !== 'open') return;
    const b = document.querySelector('.idx-btn'), r = b && b.getBoundingClientRect();
    if (r && r.width) {
      index.style.setProperty('--ox', Math.round(r.left + r.width / 2) + 'px');
      index.style.setProperty('--oy', Math.round(r.top + r.height / 2) + 'px');
    }
  });
  if (lenis) {
    ['cad', 'pv'].forEach(id => {
      const d = document.getElementById(id);
      // la página vuelve a moverse en cuanto el visor empieza a irse (is-closing), no hasta que termina
      if (d) new MutationObserver(() => (document.querySelector('dialog[open]:not(.is-closing)') ? lenis.stop() : lenis.start())).observe(d, { attributes: true, attributeFilter: ['open', 'class'] });
    });
    if (index) index.addEventListener('toggle', e => (e.newState === 'open' ? lenis.stop() : lenis.start()));
  }

  // ---------- pestañas: cada sección es una vista propia, enlazada con el hash de la URL ----------
  const pages = [...document.querySelectorAll('main > .page')];
  // El router decide el scroll de cada vista; el del navegador regresaba a posiciones viejas al usar «atrás»
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const navLinks = [...document.querySelectorAll('.menu a, .index a, .top-cta')];
  const menu = document.querySelector('.topbar .menu');
  const NAME = 'Diego Eduardo Martínez Cruz';
  const label = pg => I.t('page.' + pg.id).replace(/<[^>]+>/g, '');
  const pageOf = id => { const el = id && document.getElementById(id); return el ? el.closest('main > .page') : null; };
  let cur = null, lastHash = null;

  // Píldora que se desliza hasta la sección actual. Sus dos bordes viajan con un desfase (el de adelante sale
  // primero), así se estira en el camino y se recoge al llegar. Otra píldora, más tenue, sigue al cursor.
  const tabX = a => {
    const r = a.getBoundingClientRect(), m = menu.getBoundingClientRect();
    const x = r.left - m.left - menu.clientLeft + menu.scrollLeft;
    return [x, x + r.width];
  };
  // sin transición en el primer acomodo (y en el primer paso de la píldora del cursor)
  const jump = cls => { menu.classList.add(cls); void menu.offsetWidth; requestAnimationFrame(() => menu.classList.remove(cls)); };
  let indL = null;
  function placeInd(center) {
    if (!menu) return;
    const a = menu.querySelector('a[aria-current="page"]');
    if (!a || !a.offsetWidth) { menu.style.setProperty('--io', '0'); return; }
    const [x, xr] = tabX(a);
    if (indL == null) menu.classList.add('ind-jump');
    else if (Math.abs(x - indL) > 1) {
      const right = x > indL;
      menu.style.setProperty('--dl', right ? '80ms' : '0ms');
      menu.style.setProperty('--dr', right ? '0ms' : '80ms');
    }
    menu.style.setProperty('--il', x.toFixed(1) + 'px');
    menu.style.setProperty('--ir', xr.toFixed(1) + 'px');
    menu.style.setProperty('--io', '1');
    if (indL == null) jump('ind-jump');
    indL = x;
    if (center && menu.scrollWidth > menu.clientWidth + 2) menu.scrollTo({ left: x - (menu.clientWidth - (xr - x)) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }
  // Bordes desvanecidos cuando la barra de pestañas tiene más contenido a los lados
  function edges() {
    if (!menu) return;
    const max = menu.scrollWidth - menu.clientWidth;
    menu.classList.toggle('fade-l', max > 2 && menu.scrollLeft > 4);
    menu.classList.toggle('fade-r', max > 2 && menu.scrollLeft < max - 4);
  }
  if (menu) menu.addEventListener('scroll', edges, { passive: true });
  if (menu && !reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let hovOn = false;
    menu.addEventListener('pointerover', e => {
      const a = e.target.closest('a');
      if (!a || !menu.contains(a)) return;
      const [x, xr] = tabX(a);
      if (!hovOn) menu.classList.add('hov-jump');
      menu.style.setProperty('--pl', x.toFixed(1) + 'px');
      menu.style.setProperty('--pr', xr.toFixed(1) + 'px');
      menu.style.setProperty('--ho', '1');
      if (!hovOn) { hovOn = true; jump('hov-jump'); }
    });
    menu.addEventListener('pointerleave', () => { hovOn = false; menu.style.setProperty('--ho', '0'); });
  }

  function setTitle() { if (cur) document.title = cur.id === 'inicio' ? NAME : label(cur) + ' · ' + NAME; }
  function markNav() {
    navLinks.forEach(a => { if (a.getAttribute('href') === '#' + cur.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    placeInd(true); edges();
  }
  function focusHead(pg) {
    const h = pg && pg.querySelector('h1, h2');
    if (!h) return;
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }

  // Muestra una pestaña; si trae un ancla interna (#planta, #cad-herds…) baja hasta ella
  function show(page, opts = {}) {
    const { inner = null, animate = false, smooth = false, focus = false } = opts;
    if (page === cur) { scrollToY(inner ? yOf(inner) : 0, smooth); return; }
    const from = cur;
    const swap = () => {
      pages.forEach(p => { p.hidden = p !== page; });
      if (from && from.id === 'inicio') root.classList.add('hero-seen');
      cur = page;
      root.dataset.page = page.id;
      markNav(); setTitle(); arm(page);
      scrollToY(inner ? yOf(inner) : 0, false);
      if (lenis) lenis.resize();
      update();
      dispatchEvent(new Event('scroll'));
      document.dispatchEvent(new CustomEvent('pagechange', { detail: { id: page.id } }));
      if (focus) focusHead(page);
    };
    if (!animate || !from || reduce) return swap();
    if (document.startViewTransition) {
      root.dataset.dir = pages.indexOf(page) < pages.indexOf(from) ? 'back' : 'fwd';
      root.classList.add('vt-page');
      document.startViewTransition(swap).finished.finally(() => root.classList.remove('vt-page'));
    } else {
      swap();
      page.classList.remove('pg-in'); void page.offsetWidth; page.classList.add('pg-in');
    }
  }

  function route(how) {
    if (how !== 'click' && location.hash === lastHash) return;
    const prev = lastHash || '';
    lastHash = location.hash;
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
    const P = window.projects;
    // Un proyecto abierto en el visor tiene su propio enlace (#p-qubiko); detrás queda la pestaña donde vive
    if (id.startsWith('p-') && P && P.has(id.slice(2))) {
      if (!cur) show(pageOf(P.home(id.slice(2))) || pages[0]);
      P.open(id.slice(2), { route: true });
      return;
    }
    if (P) P.hide();
    const page = pageOf(id) || pages[0];
    const inner = id && id !== page.id ? document.getElementById(id) : null;
    // al cerrar el visor con «atrás» la página se queda donde estaba
    if (prev.startsWith('#p-') && how !== 'click' && page === cur && !inner) return;
    show(page, { inner, animate: how !== 'init', smooth: how === 'click', focus: how === 'click' && !inner });
  }
  const go = (hash, state = null) => { if (hash !== location.hash) history.pushState(state, '', hash); route('click'); };
  const setHash = (hash) => { history.replaceState(history.state, '', hash); lastHash = location.hash; };

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const hash = a.getAttribute('href');
    if (hash.length < 2) return;
    e.preventDefault();
    if (index && index.matches(':popover-open')) index.hidePopover();
    if (hash === '#main') { focusHead(cur); return; }
    go(hash);
  });
  addEventListener('popstate', () => route('pop'));
  addEventListener('hashchange', () => route('hash'));

  // ---------- paginador al final de cada pestaña: anterior y siguiente ----------
  const pagers = pages.map((pg, i) => {
    const w = document.createElement('div');
    w.className = 'wrap pager-wrap';
    w.innerHTML = '<nav class="pager"></nav>';
    pg.appendChild(w);
    return { nav: w.firstChild, i };
  });
  function fillPagers() {
    const cell = (pg, dir) => !pg ? '<span class="pg-gap" aria-hidden="true"></span>' :
      `<a class="pg-${dir}" href="#${pg.id}"><span class="pg-k">${dir === 'prev' ? '<svg aria-hidden="true"><use href="#i-left"/></svg>' + I.tr('Anterior') : I.tr('Siguiente') + '<svg aria-hidden="true"><use href="#i-right"/></svg>'}</span><b><i>${pg.dataset.page}</i>${label(pg)}</b></a>`;
    pagers.forEach(({ nav, i }) => {
      nav.setAttribute('aria-label', I.tr('Más secciones'));
      nav.innerHTML = cell(pages[i - 1], 'prev') + cell(pages[i + 1], 'next');
    });
  }
  fillPagers();

  // ---------- aparición del contenido: cada bloque entra cuando llega a la pantalla, escalonado ----------
  // Se arma otra vez cada vez que se muestra una pestaña, así cada hoja tiene su propia entrada.
  const anims = reduce ? [] : [...document.querySelectorAll('[data-anim]')];
  if (anims.length) root.classList.add('anim');
  let armedAt = 0;
  const io = anims.length && 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    const vis = entries.filter(en => en.isIntersecting)
      .sort((a, b) => (a.boundingClientRect.top - b.boundingClientRect.top) || (a.boundingClientRect.left - b.boundingClientRect.left));
    // recién cambiada la pestaña, el contenido espera a que la hoja nueva termine de llegar
    const base = performance.now() - armedAt < 500 ? 150 : 0;
    vis.forEach((en, i) => {
      io.unobserve(en.target);
      en.target.style.setProperty('--rd', (base + Math.min(i, 8) * 85) + 'ms');
      en.target.classList.add('is-shown');
    });
  }, { rootMargin: '0px 0px -7% 0px' }) : null;
  if (!io) anims.forEach(el => el.classList.add('is-shown'));
  function arm(page) {
    if (!io) return;
    armedAt = performance.now();
    anims.forEach(el => {
      if (!page.contains(el)) return;
      el.classList.remove('is-shown');
      io.observe(el);
    });
  }

  // Títulos de sección: cada palabra en su propia máscara. En japonés y chino (sin espacios) entra la línea completa.
  const heads = anims.filter(el => el.dataset.anim === 'head').map(el => el.querySelector('.h2')).filter(Boolean);
  function splitWords(h) {
    h.classList.remove('is-split');
    h.removeAttribute('aria-label');
    if (/^(ja|zh)/.test(I.lang || root.lang || '')) return;
    const text = h.textContent.replace(/\s+/g, ' ').trim();
    let wi = 0;
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'), i = document.createElement('i');
          w.className = 'w'; i.textContent = t; i.style.setProperty('--wi', wi++);
          w.appendChild(i); frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains('w')) walk(n);
    });
    walk(h);
    h.setAttribute('aria-label', text);
    h.classList.add('is-split');
  }
  heads.forEach(splitWords);

  // ---------- elementos que reaccionan al scroll dentro de la pestaña ----------
  const progress = document.querySelector('.progress');
  const stacks = [...document.querySelectorAll('[data-stack]')].map(s => [...s.children]);
  const stackMQ = matchMedia('(min-width: 1000px) and (min-height: 760px)');
  const heroPlate = document.querySelector('.hero-plate');
  let lastHp = -1;

  function update() {
    const h = innerHeight;
    // láminas apiladas
    stacks.forEach(sheets => sheets.forEach((s, i) => {
      let p = 0;
      const next = sheets[i + 1];
      if (stackMQ.matches && !reduce && next && (!cur || cur.contains(s))) {
        const r = s.getBoundingClientRect(), rn = next.getBoundingClientRect();
        p = clamp01((r.bottom - rn.top) / r.height);
      }
      s.style.setProperty('--cover', p.toFixed(3));
    }));

    // salida del inicio: la placa se inclina hacia el fondo cuando su borde inferior sube por la pantalla
    if (heroPlate && !reduce && (!cur || cur.id === 'inicio')) {
      const hp = clamp01((h * 0.75 - heroPlate.getBoundingClientRect().bottom) / (h * 0.75));
      if (Math.abs(hp - lastHp) > 0.001) { lastHp = hp; heroPlate.style.setProperty('--hp', hp.toFixed(3)); }
    }

    const max = root.scrollHeight - h;
    if (progress) progress.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
    root.classList.toggle('scrolled', scrollY > 8);
  }
  let ticking = false;
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { placeInd(); edges(); request(); });
  document.addEventListener('langchange', () => { heads.forEach(splitWords); fillPagers(); setTitle(); placeInd(); edges(); request(); });
  // las fuentes cambian el ancho de las pestañas: se vuelve a medir cuando terminan de cargar
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeInd(true); edges(); });

  window.site = { go, setHash, route, current: () => (cur ? cur.id : 'inicio'), scrollTo: (el, smooth = true) => scrollToY(yOf(el), smooth && !reduce) };
  route('init');
  update();

  // ---------- contadores ----------
  const fmt = n => n.toLocaleString('en-US');
  if (!reduce && 'IntersectionObserver' in window) {
    const co = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      co.unobserve(en.target);
      const el = en.target, end = +el.dataset.count, pre = el.dataset.prefix || '';
      const t0 = performance.now(), dur = 1400;
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        el.textContent = pre + fmt(Math.round(end * easeOut(k)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), { threshold: 0.6 });
    document.querySelectorAll('[data-count]').forEach(c => co.observe(c));
  }

  // ---------- cuadrículas azules: barrido al entrar, deriva pausada fuera de pantalla y foco de luz bajo el cursor ----------
  const figs = [...document.querySelectorAll('.bp-fig, .hb-fig, .q-demo, .area-fig, .sim, .cad-view, .mini-fig')];
  if ('IntersectionObserver' in window) {
    const fo = new IntersectionObserver(entries => entries.forEach(en => {
      en.target.classList.toggle('is-off', !en.isIntersecting);
      if (en.isIntersecting) en.target.classList.add('is-in');
    }), { threshold: 0.2 });
    figs.forEach(f => fo.observe(f));
  }
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) figs.forEach(f => {
    f.addEventListener('pointermove', e => {
      const r = f.getBoundingClientRect();
      f.style.setProperty('--sx', Math.round(e.clientX - r.left) + 'px');
      f.style.setProperty('--sy', Math.round(e.clientY - r.top) + 'px');
    });
    f.addEventListener('pointerleave', () => { f.style.removeProperty('--sx'); f.style.removeProperty('--sy'); });
  });
})();
