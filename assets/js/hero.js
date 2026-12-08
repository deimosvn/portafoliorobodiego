// Motion design del inicio: reloj de Mexicali, nombre con eje variable que reacciona al cursor,
// frase rotativa que se decodifica, demo de Qubiko (idea → proyecto), botones magnéticos,
// tarjetas con foco de luz y rótulo de la figura que se escribe solo.
(function hero() {
  const hero = document.getElementById('inicio');
  if (!hero) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const I = window.i18n || { t: k => k, tr: s => s, lang: 'es', locale: 'es-MX' };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const cjk = () => /^(ja|zh)/.test(I.lang || '');
  const watch = (el, fn, opts) => { if (el && 'IntersectionObserver' in window) new IntersectionObserver(([en]) => fn(en.isIntersecting), opts).observe(el); };

  // ---------- reloj local de Mexicali ----------
  const clock = document.getElementById('heroClock');
  function tick() {
    if (!clock) return;
    try {
      const d = new Date();
      clock.textContent = new Intl.DateTimeFormat(I.locale || 'es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Tijuana', timeZoneName: 'short' }).format(d);
      clock.dateTime = d.toISOString();
    } catch (e) { clock.textContent = ''; }
  }
  tick();
  setInterval(tick, 15000);
  document.addEventListener('langchange', tick);

  // ---------- nombre: cada letra ensancha su eje variable cerca del cursor ----------
  const letters = $$('.hn-w>span', hero);
  const top = $('.hero-top', hero);
  if (fine && !reduce && top && letters.length) {
    let px = 0, py = 0, on = false, raf = 0;
    const apply = () => {
      raf = 0;
      const c = letters.map(l => { const r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      letters.forEach((l, i) => {
        const k = on ? Math.max(0, 1 - Math.hypot(px - c[i][0], (py - c[i][1]) * 1.3) / 170) : 0;
        const e = k * k * (3 - 2 * k);
        l.style.fontStretch = e > 0.01 ? (100 + 25 * e).toFixed(1) + '%' : '';
        l.style.fontWeight = e > 0.01 ? String(Math.round(780 + 120 * e)) : '';
        l.style.color = e > 0.5 ? 'var(--blue-ink)' : '';
      });
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(apply); };
    top.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; on = true; req(); });
    top.addEventListener('pointerleave', () => { on = false; req(); });
  }

  // ---------- frase rotativa: las letras se decodifican como en una terminal ----------
  const rot = document.getElementById('heroRot');
  const rotSr = document.getElementById('heroRotSr');
  const WORDS = ['startups de IA', 'robots que aprenden', 'hardware educativo', 'comunidad de founders'];
  const GLYPHS = '01<>/\\[]{}=+*#%_';
  const words = () => WORDS.map(w => I.tr(w));
  let wi = 0, scr = 0, topOn = true;
  watch(top, v => { topOn = v; });
  function scramble(to) {
    cancelAnimationFrame(scr);
    if (cjk()) {
      rot.textContent = to;
      if (rot.animate) rot.animate([{ opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)' }], { duration: 420, easing: 'ease-out' });
      return;
    }
    const from = rot.textContent, len = Math.max(from.length, to.length);
    const at = Array.from({ length: len }, (_, i) => 0.12 + (i / len) * 0.6 + Math.random() * 0.25);
    const t0 = performance.now(), dur = 760;
    const step = (now) => {
      const t = (now - t0) / dur;
      let s = '';
      for (let i = 0; i < len; i++) {
        const c = to[i] || '';
        if (t >= at[i]) s += c;
        else if (t >= at[i] - 0.3) s += c === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        else s += from[i] || '';
      }
      rot.textContent = s;
      if (t < 1.02) scr = requestAnimationFrame(step); else rot.textContent = to;
    };
    scr = requestAnimationFrame(step);
  }
  if (rot) {
    const fill = () => { rot.textContent = words()[wi]; if (rotSr) rotSr.textContent = words().join(', '); };
    fill();
    if (!reduce) setInterval(() => { if (topOn && !document.hidden) { wi = (wi + 1) % WORDS.length; scramble(words()[wi]); } }, 2900);
    document.addEventListener('langchange', () => { cancelAnimationFrame(scr); fill(); });
  }

  // ---------- demo de Qubiko: una idea se convierte en diseño 3D, código, diagrama y pasos ----------
  const demo = $('.q-demo', hero);
  const PROMPTS = ['Un robot que riegue mis plantas', 'Un brazo que ordene piezas por color', 'Un carrito que siga una línea'];
  if (demo && reduce) {
    // Sin animación: queda el primer proyecto terminado, traducido
    const still = () => { $('#qdText', demo).textContent = I.tr(PROMPTS[0]); $('#qdStatus', demo).textContent = I.tr('Proyecto listo'); };
    still();
    document.addEventListener('langchange', still);
  }
  if (demo && !reduce) {
    const text = $('#qdText', demo), status = $('#qdStatus', demo);
    const steps = $$('.qd-steps li', demo), arts = $$('.qd-art', demo);
    let p = 0, timers = [], running = false;
    const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const say = s => { status.textContent = I.tr(s); };
    function cycle() {
      clear();
      const prompt = I.tr(PROMPTS[p]);
      demo.dataset.state = 'typing';
      steps.forEach(s => { s.className = ''; });
      arts.forEach((a, i) => a.classList.toggle('on', i === p % arts.length));
      text.textContent = '';
      say('Esperando idea');
      let i = 0;
      const type = () => {
        text.textContent = prompt.slice(0, ++i);
        if (i < prompt.length) later(type, 34 + Math.random() * 46);
        else later(generate, 420);
      };
      later(type, 380);
      function generate() {
        demo.dataset.state = 'gen';
        say('Generando proyecto');
        const T0 = 120, STEP = 540;
        steps.forEach((s, k) => {
          later(() => s.classList.add('run'), T0 + k * STEP);
          later(() => { s.classList.remove('run'); s.classList.add('done'); }, T0 + k * STEP + 480);
        });
        const end = T0 + steps.length * STEP;
        later(() => { demo.dataset.state = 'done'; say('Proyecto listo'); }, end);
        later(() => { demo.dataset.state = 'out'; }, end + 2700);
        later(() => { p = (p + 1) % PROMPTS.length; cycle(); }, end + 3100);
      }
    }
    watch(demo, v => {
      if (v && !running) { running = true; cycle(); }
      else if (!v && running) { running = false; clear(); }
    }, { threshold: 0.2 });
    document.addEventListener('langchange', () => { if (running) cycle(); });
  }

  // ---------- botones magnéticos y tarjetas con foco de luz ----------
  if (fine && !reduce) $$('.mag', hero).forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      b.style.transform = `translate(${(x * 12).toFixed(1)}px, ${(y * 9).toFixed(1)}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
  if (fine) $$('.hb, .metric', hero).forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', Math.round(e.clientX - r.left) + 'px');
    c.style.setProperty('--my', Math.round(e.clientY - r.top) + 'px');
  }));

  // ---------- rótulo de la figura que se escribe al arrancar la escena ----------
  const fig = $('.stage .fig-label', hero);
  if (fig && !reduce) {
    const full = fig.textContent;
    let i = 0, stop = false;
    fig.textContent = '';
    const type = () => {
      if (stop) return;
      i++;
      fig.textContent = full.slice(0, i) + (i < full.length ? '▍' : '');
      if (i < full.length) setTimeout(type, 16);
    };
    setTimeout(type, 1150);
    document.addEventListener('langchange', () => { stop = true; }, { once: true });
  }

  // ---------- las animaciones decorativas se pausan fuera de pantalla ----------
  $$('.hb-fig, .marquee', hero).forEach(el => watch(el, v => el.classList.toggle('is-paused', !v)));
})();
