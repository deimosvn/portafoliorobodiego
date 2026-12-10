// Microinteracciones de todo el sitio: botones que se rellenan desde el punto por donde entra el cursor,
// tarjetas con un borde de luz que lo sigue, fotos que aparecen suaves al cargar y la cinta de logos
// del inicio, que acelera con la velocidad del scroll.
(function motion() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- botones: el relleno crece desde la entrada del cursor y se retira por donde sale ----------
  const BTN = '.btn, .pbtn';
  const aim = (el, e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--bx', Math.round(e.clientX - r.left) + 'px');
    el.style.setProperty('--by', Math.round(e.clientY - r.top) + 'px');
  };
  if (fine && !reduce) {
    document.addEventListener('pointerover', e => {
      const b = e.target.closest(BTN);
      if (b && !b.contains(e.relatedTarget)) aim(b, e);
    });
    document.addEventListener('pointerout', e => {
      const b = e.target.closest(BTN);
      if (b && !b.contains(e.relatedTarget)) aim(b, e);
    });
  }

  // ---------- tarjetas: un borde de luz sigue al cursor ----------
  const CARD = '.mini, .area, .clip, .cert, .cl-card, .pager a, .pl-tile, .plate, .hb, .metric';
  if (fine && !reduce) {
    let card = null, px = 0, py = 0, raf = 0;
    const paint = () => {
      raf = 0;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', Math.round(px - r.left) + 'px');
      card.style.setProperty('--my', Math.round(py - r.top) + 'px');
    };
    document.addEventListener('pointermove', e => {
      const c = e.target.closest && e.target.closest(CARD);
      if (c !== card) { if (card) card.classList.remove('is-lit'); card = c; if (card) card.classList.add('is-lit'); }
      px = e.clientX; py = e.clientY;
      if (card && !raf) raf = requestAnimationFrame(paint);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { if (card) card.classList.remove('is-lit'); card = null; });
  }

  // ---------- fotos: las que aún no cargan aparecen con un fundido al llegar (también las que se agregan después) ----------
  function soft(img) {
    if (reduce || img.complete || img.classList.contains('img-wait')) return;
    img.classList.add('img-wait');
    const done = () => { img.classList.remove('img-wait'); img.classList.add('img-in'); };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  }
  document.querySelectorAll('img').forEach(soft);
  if ('MutationObserver' in window && !reduce) {
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.tagName === 'IMG') soft(n); else n.querySelectorAll && n.querySelectorAll('img').forEach(soft);
    }))).observe(document.body, { childList: true, subtree: true });
  }

  // ---------- cinta de logos: acelera mientras haces scroll y vuelve a su ritmo al detenerte ----------
  const track = document.querySelector('.mq-track');
  if (track && !reduce && track.getAnimations) {
    let lastY = scrollY, lastT = performance.now(), boost = 0, rate = 1, raf = 0;
    const tick = () => {
      raf = 0;
      boost *= 0.9;
      const want = 1 + Math.min(boost, 6);
      rate += (want - rate) * 0.12;
      const a = track.getAnimations()[0];
      if (a && a.playState === 'running') a.updatePlaybackRate ? a.updatePlaybackRate(rate) : (a.playbackRate = rate);
      if (Math.abs(rate - 1) > 0.01 || boost > 0.01) raf = requestAnimationFrame(tick);
    };
    addEventListener('scroll', () => {
      const now = performance.now(), dt = Math.max(16, now - lastT);
      boost = Math.max(boost, Math.abs(scrollY - lastY) / dt * 3);
      lastY = scrollY; lastT = now;
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
  }
})();
