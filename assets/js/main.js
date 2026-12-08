// Interfaz y motor de scroll: tema, índice, desplazamiento suave, cambio de hoja entre secciones, láminas apiladas y animaciones ligadas al scroll.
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
  const index = document.getElementById('index');
  function goTo(hash) {
    const el = hash === '#inicio' ? document.body : document.querySelector(hash);
    if (!el) return;
    if (lenis) lenis.scrollTo(hash === '#inicio' ? 0 : el, { offset: -64, duration: 1.4 });
    else (hash === '#inicio' ? window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }) : el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const hash = a.getAttribute('href');
    if (hash.length < 2 || hash === '#main') return;
    e.preventDefault();
    if (index && index.matches(':popover-open')) index.hidePopover();
    goTo(hash);
  });
  // El visor CAD detiene el desplazamiento de la página
  const dlg = document.getElementById('cad');
  if (dlg && lenis) new MutationObserver(() => (dlg.open ? lenis.stop() : lenis.start())).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  if (index && lenis) index.addEventListener('toggle', e => (e.newState === 'open' ? lenis.stop() : lenis.start()));

  // ---------- elementos que reaccionan al scroll ----------
  const pages = [...document.querySelectorAll('[data-page]')];
  const menuLinks = [...document.querySelectorAll('.menu a, .index a')];
  const siN = document.getElementById('siN'), siT = document.getElementById('siT');
  const progress = document.querySelector('.progress');
  const stacks = [...document.querySelectorAll('[data-stack]')].map(s => [...s.children]);
  const stackMQ = matchMedia('(min-width: 1000px) and (min-height: 760px)');
  const anims = reduce ? [] : [...document.querySelectorAll('[data-anim]')];
  if (anims.length) root.classList.add('anim');
  const heroPlate = document.querySelector('.hero-plate');
  let lastHp = -1;

  // Desfase escalonado para tarjetas en la misma fila de una cuadrícula
  function measureOffsets() {
    anims.forEach(el => {
      const p = el.parentElement, cs = getComputedStyle(p);
      let off = 0;
      if (cs.display === 'grid' && cs.gridAutoFlow.indexOf('column') === -1) {
        const cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length || 1;
        const idx = [...p.children].filter(c => c.hasAttribute('data-anim')).indexOf(el);
        off = (idx % cols) * 70;
      }
      el._off = off;
    });
  }
  measureOffsets();

  let current = -1;
  function setSheet(i, force) {
    if (i === current && !force) return;
    current = i;
    const sec = pages[i];
    if (siN && siT) {
      siN.textContent = sec.dataset.page; siT.textContent = I.t('page.' + sec.id).replace(/<[^>]+>/g, '');
      [siN, siT].forEach(el => { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); });
    }
    menuLinks.forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + sec.id ? 'true' : 'false'));
    placeInd();
  }
  // Píldora que se desliza dentro del menú hasta la sección actual
  const menu = document.querySelector('.topbar .menu');
  function placeInd() {
    if (!menu) return;
    const a = menu.querySelector('a[aria-current="true"]');
    if (!a || !a.offsetWidth) { menu.style.setProperty('--io', '0'); return; }
    const r = a.getBoundingClientRect(), m = menu.getBoundingClientRect();
    menu.style.setProperty('--ix', (r.left - m.left - menu.clientLeft).toFixed(1) + 'px');
    menu.style.setProperty('--iw', r.width.toFixed(1) + 'px');
    menu.style.setProperty('--io', '1');
  }

  function update() {
    const h = innerHeight;
    // hoja actual
    let cur = 0;
    pages.forEach((sec, i) => { if (sec.getBoundingClientRect().top <= h * 0.42) cur = i; });
    setSheet(cur);

    // cambio de hoja: la sección que se va se encoge y se desvanece; la que llega sube
    if (!reduce) pages.forEach(sec => {
      const r = sec.getBoundingClientRect();
      const out = easeOut(clamp01((h * 0.38 - r.bottom) / (h * 0.38)));
      const inn = easeOut(clamp01((h - r.top) / (h * 0.3)));
      if (out <= 0.001 && inn >= 0.999) { if (sec._t) { sec.style.transform = ''; sec.style.opacity = ''; sec._t = false; } return; }
      sec._t = true;
      sec.style.transform = `translate3d(0, ${((1 - inn) * 70 - out * 40).toFixed(1)}px, 0) scale(${(1 - out * 0.07).toFixed(4)})`;
      sec.style.opacity = (1 - out * 0.75).toFixed(3);
    });

    // aparición de títulos, tarjetas y dibujos
    anims.forEach(el => {
      const r = el.getBoundingClientRect();
      let e;
      if (r.top > h + 60) e = 0;
      else if (r.bottom < -60) e = 1;
      else e = easeOut(clamp01((h - r.top - (el._off || 0) * 0.6) / (h * 0.28)));
      if (Math.abs(e - (el._e ?? -1)) > 0.002) { el._e = e; el.style.setProperty('--e', e.toFixed(3)); }
    });

    // láminas apiladas
    stacks.forEach(sheets => sheets.forEach((s, i) => {
      let p = 0;
      const next = sheets[i + 1];
      if (stackMQ.matches && !reduce && next) {
        const r = s.getBoundingClientRect(), rn = next.getBoundingClientRect();
        p = clamp01((r.bottom - rn.top) / r.height);
      }
      s.style.setProperty('--cover', p.toFixed(3));
    }));

    // salida del inicio: la placa se inclina hacia el fondo cuando su borde inferior sube por la pantalla
    if (heroPlate && !reduce) {
      const hp = clamp01((h * 0.75 - heroPlate.getBoundingClientRect().bottom) / (h * 0.75));
      if (Math.abs(hp - lastHp) > 0.001) { lastHp = hp; heroPlate.style.setProperty('--hp', hp.toFixed(3)); }
    }

    const max = root.scrollHeight - h;
    if (progress) progress.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  }
  let ticking = false;
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { measureOffsets(); placeInd(); request(); });
  document.addEventListener('langchange', () => { if (current >= 0) setSheet(current, true); measureOffsets(); request(); });
  // las fuentes cambian el ancho de los enlaces: se vuelve a medir cuando terminan de cargar
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeInd);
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
