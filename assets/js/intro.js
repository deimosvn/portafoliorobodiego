// Tarjeta de presentación (sobre todo en celular): al abrir el portafolio un dron entrega la tarjeta en blanco,
// dos brazos colaborativos la toman y la levantan, el pórtico la graba con láser y la cámara la inspecciona.
// Tocar la tarjeta abre el portafolio. Todo sale de una línea de tiempo que se puede adelantar con un toque.
// Se muestra una vez por sesión en pantallas de celular; con ?tarjeta en la URL aparece siempre.
(function intro() {
  const root = document.documentElement;
  const api = (window.__intro = window.__intro || {});
  const ov = document.getElementById('intro');
  if (!ov) { root.classList.remove('intro-on'); return; }

  try {
    setup();
  } catch (err) {
    // si algo falla, nunca dejamos a nadie atrapado: se abre el portafolio
    root.classList.remove('intro-on', 'intro-out');
    if (window.console) console.error(err);
    document.dispatchEvent(new CustomEvent('intro:done'));
  }

  function setup() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const NS = 'http://www.w3.org/2000/svg';
    const D = Math.PI / 180;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const c01 = v => clamp(v, 0, 1);
    const lerp = (a, b, k) => a + (b - a) * k;
    const seg = (t, a, b) => c01((t - a) / (b - a));
    const eo = k => 1 - Math.pow(1 - k, 3);
    const ei = k => k * k * k;
    const eio = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    const bump = (t, a, b) => Math.sin(Math.PI * seg(t, a, b));
    const backOut = k => { const c = 1.25; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
    // resorte amortiguado de 0 a 1 (w en rad/s, z = amortiguamiento)
    const spring = (t, w, z) => {
      if (t <= 0) return 0;
      const wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
    };
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const alerp = (a, b, k) => a + wrap(b - a) * k;
    const n1 = v => v.toFixed(1), n2 = v => v.toFixed(2);

    /* ---------- escena (unidades de diseño: caja de 390 × 700) ---------- */
    const W0 = 390, H0 = 700;
    const CX = 195, CY = 300, CW = 300, CH = 189;                 // la tarjeta ya en su lugar
    const L = CX - CW / 2, R = CX + CW / 2, TOP = CY - CH / 2, BOT = CY + CH / 2;
    const P = 900, OX = 195, OY = 240;                             // perspectiva: la misma que en el CSS
    const FY = 600, RY = 58;                                       // piso y riel del pórtico
    const HOOK = 24, LC = 80, LAY = 78 * D;                        // gancho del dron, cable y tarjeta acostada
    const L1 = 88, L2 = 78, TOOL = 26;                             // eslabones de los brazos
    const PARK = 30, PARK2 = 352;                                  // el carro del pórtico se estaciona aquí
    const GUP = 34;                                                // al acercarse la cámara, el pórtico sube y se apaga
    const TL = {
      fly: [0.42, 1.32], reach: [1.0, 1.5], grip: 1.5, rel: [1.56, 1.84], away: [1.58, 2.36], back: [3.62, 4.45],
      flip: [1.7, 2.34], head: [2.08, 2.4], laser: [2.4, 3.28], retract: [3.28, 3.5], center: [3.34, 3.6],
      scan: [3.56, 3.98], bbox: 3.62, seal: 3.9, park: [4.0, 4.45], end: 4.45,
      push: [4.2, 5.15],   // la cámara se acerca a la tarjeta terminada (corre con el reloj de reposo)
    };

    const q = s => ov.querySelector(s);
    const box = q('.i-box'), back = q('#iBack'), front = q('#iFront'), cv = q('#iFx');
    const card = q('#iCard'), face = q('#iFace'), seal = q('.ic-seal'), sealRing = q('.ic-ring');
    const timeEl = q('#iTime'), hudT = q('.i-top'), hudB = q('.i-bot');
    const steps = [...ov.querySelectorAll('.i-steps li')];
    const stepsOl = q('.i-steps');
    const halves = [...ov.querySelectorAll('.ib > i')];
    const ring = q('.ib-ring'), seam = q('.ib-seam');
    const det = q('.i-det'), vacs = [...ov.querySelectorAll('.i-vac')];
    const ctx = cv.getContext('2d');

    function S(tag, at, parent) {
      const e = document.createElementNS(NS, tag);
      if (at) for (const k in at) e.setAttribute(k, at[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    const place = (e, x, y, a, sx) =>
      e.setAttribute('transform', `translate(${n2(x)} ${n2(y)})` + (a ? ` rotate(${n2(a / D)})` : '') + (sx != null ? ` scale(${sx.toFixed(3)} 1)` : ''));
    const capsule = (len, r0, r1) => `M0 ${-r0}L${len} ${-r1}A${r1} ${r1} 0 0 1 ${len} ${r1}L0 ${r0}A${r0} ${r0} 0 0 1 0 ${-r0}Z`;
    function joint(parent, r) {
      const g = S('g', null, parent);
      S('circle', { r, class: 'jt' }, g);
      S('circle', { r: r * 0.42, class: 'jt-in' }, g);
      S('path', { d: `M${n1(r * 0.42)} 0H${r - 1.6}`, class: 'jt-k' }, g);       // marca de giro
      const acc = S('circle', { r: r + 2.6, class: 'acc', opacity: 0 }, g);       // se enciende al moverse
      return { g, acc, a: null, v: 0 };
    }

    /* ---------- capa de atrás: plano de la tarjeta, piso y brazos ---------- */
    const gPh = S('g', { class: 'i-ph' }, back);
    S('rect', { x: L, y: TOP, width: CW, height: CH, rx: 11, class: 'dash' }, gPh);
    S('path', { d: `M${L - 14} ${CY}H${R + 14}M${CX} ${TOP - 14}V${BOT + 14}`, class: 'cl' }, gPh);
    const gDim = S('g', { class: 'i-dim' }, back);
    const dmy = BOT + 22, dmx = R + 18;
    S('path', { d: `M${L} ${BOT + 5}V${dmy + 5}M${R} ${BOT + 5}V${dmy + 5}M${R + 5} ${TOP}H${dmx + 5}M${R + 5} ${BOT}H${dmx + 5}`, class: 'ext' }, gDim);
    S('path', { d: `M${L + 2} ${dmy}H${CX - 18}M${CX + 18} ${dmy}H${R - 2}M${dmx} ${TOP + 2}V${CY - 15}M${dmx} ${CY + 15}V${BOT - 2}`, class: 'dim' }, gDim);
    S('path', { d: `M${L} ${dmy}l7 -2.3v4.6zM${R} ${dmy}l-7 -2.3v4.6zM${dmx} ${TOP}l-2.3 7h4.6zM${dmx} ${BOT}l-2.3 -7h4.6z`, class: 'ar' }, gDim);
    S('text', { x: CX, y: dmy + 2.5, 'text-anchor': 'middle' }, gDim).textContent = '85.6';
    S('text', { 'text-anchor': 'middle', transform: `translate(${dmx + 2.5} ${CY}) rotate(-90)` }, gDim).textContent = '54.0';

    const gFl = S('g', { class: 'i-floor' }, back);
    S('path', { d: `M-420 ${FY}H810`, class: 'fl' }, gFl);
    let hatch = '';
    for (let x = -420; x < 810; x += 10) hatch += `M${x} ${FY + 1.5}l-8 9`;
    S('path', { d: hatch, class: 'hatch' }, gFl);

    function makeArm(x, s) {        // s = 1 izquierda, -1 derecha (los codos abren hacia afuera)
      const g = S('g', { class: 'i-arm' }, back);
      S('path', { d: `M${x - 31} ${FY}V${FY - 8}H${x + 31}V${FY}Z`, class: 'pl solid' }, g);
      S('rect', { x: x - 17, y: 500, width: 34, height: FY - 508, class: 'pl' }, g);
      S('path', { d: `M${x - 17} 522H${x + 17}M${x - 17} 574H${x + 17}M${x - 8} 531V565M${x + 8} 531V565`, class: 'ln' }, g);
      S('path', { d: `M${x - 25} ${FY - 4}h.01M${x + 25} ${FY - 4}h.01`, class: 'bolt' }, g);
      S('rect', { x: x - 23, y: 482, width: 46, height: 19, rx: 5, class: 'pl solid' }, g);   // J1
      S('path', { d: `M${x - 23} 494H${x + 23}`, class: 'ln' }, g);
      const hose = S('path', { class: 'hose' }, g);
      const ga = S('g', null, g);
      S('path', { d: capsule(L1, 9.5, 7.5), class: 'pl lk' }, ga);
      S('path', { d: `M14 0H${L1 - 12}`, class: 'cl' }, ga);
      const gb = S('g', null, g);
      S('path', { d: capsule(L2, 7.5, 6), class: 'pl lk' }, gb);
      S('path', { d: `M11 0H${L2 - 9}`, class: 'cl' }, gb);
      const gt = S('g', null, g);
      S('rect', { x: 0, y: -5.5, width: 6, height: 11, rx: 1.6, class: 'pl solid' }, gt);
      S('rect', { x: 6, y: -2.2, width: 12, height: 4.4, class: 'pl' }, gt);
      const cup = S('path', { d: 'M18 -4.5h3.5v9H18zM21.5 -6.5H26v13h-4.5z', class: 'pl solid cup' }, gt);
      const j2 = joint(g, 12), j3 = joint(g, 9.5), j4 = joint(g, 7);
      const anchor = s > 0 ? 'end' : 'start';
      const t2 = S('text', { class: 'rd', 'text-anchor': anchor }, g);
      const t3 = S('text', { class: 'rd', 'text-anchor': anchor }, g);
      // en reposo: brazo arriba, antebrazo doblado y la ventosa viendo al piso
      const rest = s > 0 ? [-100 * D, 22 * D, 80 * D] : [-80 * D, 158 * D, 100 * D];
      return { g, J: [x, 478], s, hose, ga, gb, gt, cup, j2, j3, j4, t2, t3, rest, ax: s > 0 ? -88 : 88 };
    }
    const arms = [makeArm(72, 1), makeArm(318, -1)];

    /* ---------- capa de enfrente: pórtico con láser y cámara, dron y detección ---------- */
    const gGan = S('g', { class: 'i-gan' }, front);
    S('path', { d: 'M36 -300V44M44 -300V44M346 -300V44M354 -300V44', class: 'ln' }, gGan);
    S('rect', { x: 30, y: 43, width: 20, height: 7, rx: 1.5, class: 'pl solid' }, gGan);
    S('rect', { x: 340, y: 43, width: 20, height: 7, rx: 1.5, class: 'pl solid' }, gGan);
    const chain = S('path', { class: 'chain' }, gGan);
    S('rect', { x: 4, y: 50, width: 382, height: 13, rx: 2.5, class: 'pl solid' }, gGan);
    let rack = '';
    for (let x = 10; x < 382; x += 6) rack += `M${x} 58.5V62.5`;
    S('path', { d: rack, class: 'tick' }, gGan);
    S('path', { d: 'M4 56.5H386', class: 'ln' }, gGan);
    S('rect', { x: -3, y: 46, width: 9, height: 21, rx: 2, class: 'pl solid' }, gGan);
    S('rect', { x: 384, y: 46, width: 9, height: 21, rx: 2, class: 'pl solid' }, gGan);
    const head = S('g', null, gGan);
    const hs = [[7.5, 0, 0.38], [5.6, 0.3, 0.7], [3.9, 0.62, 1]].map(([w, a, b]) => ({ a, b, el: S('rect', { x: -w, width: 2 * w, rx: 1.2, class: 'pl solid' }, head) }));
    const noz = S('g', null, head);
    S('path', { d: 'M-6.5 0H6.5L3 8.5H-3Z', class: 'pl solid' }, noz);
    S('circle', { cy: 9.4, r: 1.7, class: 'lens' }, noz);
    const car = S('g', null, gGan);
    S('rect', { x: -23, y: -14, width: 46, height: 28, rx: 4.5, class: 'pl solid' }, car);
    S('path', { d: 'M-23 -4H23M-16 5H6', class: 'ln' }, car);
    S('circle', { cx: -13, cy: -9, r: 3, class: 'pl' }, car);
    S('circle', { cx: 13, cy: -9, r: 3, class: 'pl' }, car);
    const cled = S('circle', { cx: 16, cy: 5, r: 1.9, class: 'led' }, car);
    S('rect', { x: 23, y: -3, width: 13, height: 12, rx: 2, class: 'pl solid' }, car);     // cámara de inspección
    S('circle', { cx: 29.5, cy: 9.5, r: 2.8, class: 'pl solid' }, car);
    S('circle', { cx: 29.5, cy: 9.5, r: 1.1, class: 'lens' }, car);
    const xr = S('text', { class: 'rd', 'text-anchor': 'middle', y: 37 }, gGan);

    const cables = [0, 1, 2, 3].map(() => S('line', { class: 'cable' }, front));
    const gDr = S('g', { class: 'i-drone' }, front);
    const blades = [];
    [-1, 1].forEach(sx => {
      S('path', { d: `M${sx * 22} -5L${sx * 47} -12V-7L${sx * 22} 1Z`, class: 'pl solid' }, gDr);
      S('rect', { x: sx * 50 - 4.5, y: -16, width: 9, height: 10, rx: 1.5, class: 'pl solid' }, gDr);
      S('ellipse', { cx: sx * 50, cy: -18, rx: 24, ry: 2.8, class: 'prop' }, gDr);
      blades.push({ x: sx * 50, el: S('path', { class: 'blade' }, gDr) });
      S('circle', { cx: sx * 50, cy: -5, r: 1.6, class: 'led' }, gDr);
    });
    S('path', { d: 'M-15 8L-21 21M15 8L21 21M-28 21H-13M13 21H28', class: 'ln2' }, gDr);
    S('rect', { x: -24, y: -9, width: 48, height: 17, rx: 7, class: 'pl solid' }, gDr);
    S('rect', { x: -12, y: -14.5, width: 24, height: 6, rx: 3, class: 'pl solid' }, gDr);
    S('path', { d: 'M-17 -1H17', class: 'ln' }, gDr);
    S('circle', { cx: -10, cy: 11.5, r: 4.4, class: 'pl solid' }, gDr);
    S('circle', { cx: -10, cy: 11.5, r: 1.5, class: 'lens' }, gDr);
    S('path', { d: `M0 8V${HOOK - 2.2}`, class: 'ln2' }, gDr);
    S('circle', { cy: HOOK, r: 2.2, class: 'pl solid' }, gDr);

    const locks = [0, 1].map(() => S('circle', { class: 'lock', r: 4, opacity: 0 }, front));
    const bbox = S('path', { class: 'bbox', opacity: 0 }, front);

    /* ---------- estado ---------- */
    let u = 1, bx = 0, by = 0, dpr = 1, vw = 0, vh = 0, rmax = 600;
    let u0 = 1, bx0 = 0, by0 = 0, zoomMax = 1, zk = 0, cu = 1;
    let state = 'pre', T = 0, E = 0, N = 0, idle = 0, speed = 1, raf = 0, last = 0;
    let ready = false, laserOn = false, shine = -1;
    const C = { x: CX, y: CY, g: 0, th: LAY, ph: 0, k: 1 };
    const tilt = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    const sparks = [];

    /* ---------- medidas: la caja de diseño cabe entre el encabezado y el pie ---------- */
    function layout() {
      vw = ov.clientWidth; vh = ov.clientHeight;
      const land = vw > vh && vh < 560;
      ov.classList.toggle('is-land', land);
      const top = hudT.getBoundingClientRect().bottom + 4;
      const bot = vh - hudB.getBoundingClientRect().top + 4;
      const y0 = land ? 26 : 16, y1 = land ? 456 : 604;
      const avail = Math.max(160, vh - top - bot);
      u0 = Math.min(vw / W0, avail / (y1 - y0), 1.45);
      bx0 = (vw - W0 * u0) / 2;
      by0 = top + (avail - (y1 - y0) * u0) / 2 - y0 * u0;
      const gx = bx0 + CX * u0, gy = by0 + CY * u0, hl = vw * 0.495;
      // acercamiento final: la tarjeta crece hasta ~84 % del ancho (y cabe entre el tablero de arriba y el de abajo),
      // sin pasar de un tamaño de lectura cómodo; en pantallas grandes casi no hace falta
      const roomY = Math.min(gy - top, vh - bot - gy);
      zoomMax = clamp(Math.min(vw * 0.84 / (CW * u0), roomY / ((CH / 2 + 24) * u0), 1.22 / u0, 1.34), 1, 1.34);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      boxU = -1;
      applyZoom();
      halves[0].style.setProperty('--gx', n1(gx) + 'px');
      halves[1].style.setProperty('--gx', n1(gx - hl) + 'px');
      halves[1].style.setProperty('--hx', n1(-hl) + 'px');
      halves.forEach(h => h.style.setProperty('--gy', n1(gy) + 'px'));
      ring.style.left = n1(gx) + 'px';
      ring.style.top = n1(gy) + 'px';
      rmax = Math.hypot(Math.max(gx, vw - gx), Math.max(gy, vh - gy)) + 30;
    }

    // Acercamiento con el centro de la tarjeta fijo en pantalla. Mientras se mueve es sólo una transformación
    // de la caja (la compone la GPU, sin volver a maquetar); al terminar la caja se vuelve a medir a la nueva
    // escala para que el texto y los trazos queden nítidos.
    let boxU = -1;
    function applyZoom() {
      const moving = zk > 0 && zk < 1;
      const target = u0 * lerp(1, zoomMax, moving ? 0 : zk);
      if (target !== boxU) {
        boxU = u = target;
        bx = bx0 + CX * (u0 - u);
        by = by0 + CY * (u0 - u);
        ov.style.setProperty('--u', u.toFixed(4) + 'px');
        box.style.left = n1(bx) + 'px';
        box.style.top = n1(by) + 'px';
        box.style.transformOrigin = `${n1(CX * u)}px ${n1(CY * u)}px`;
        cu = u;
        cv.width = Math.round(W0 * u * dpr);
        cv.height = Math.round(H0 * u * dpr);
      }
      box.style.transform = moving ? `scale(${lerp(1, zoomMax, zk).toFixed(4)})` : '';
    }

    /* ---------- proyección: la misma cadena de transformaciones que el CSS de la tarjeta ---------- */
    function proj(lx, ly) {
      const x = lx * C.k, y = ly * C.k;
      const cp = Math.cos(C.ph), sp = Math.sin(C.ph);
      const x1 = x * cp, z1 = -x * sp;                               // rotateY
      const ct = Math.cos(C.th), st = Math.sin(C.th);
      const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;            // rotateX
      const cg = Math.cos(C.g), sg = Math.sin(C.g);
      const X = C.x + x1 * cg - y2 * sg, Y = C.y + x1 * sg + y2 * cg; // rotateZ y traslación
      const f = P / (P - z2);
      return [OX + (X - OX) * f, OY + (Y - OY) * f];
    }
    function cardCss(op) {
      const flat = Math.abs(C.th) < 2e-3 && Math.abs(C.ph) < 2e-3 && Math.abs(C.g) < 2e-3 && Math.abs(C.k - 1) < 1e-4;
      const mv = `translate3d(${n2((C.x - CX) * u)}px,${n2((C.y - CY) * u)}px,0)`;
      card.style.transform = flat ? mv : `${mv} rotateZ(${n2(C.g / D)}deg) rotateX(${n2(C.th / D)}deg) rotateY(${n2(C.ph / D)}deg) scale(${C.k.toFixed(4)})`;
      card.style.opacity = op == null ? '' : op.toFixed(3);
    }

    /* ---------- dron: trayectoria, inclinación y balanceo de la carga ---------- */
    const bez = (a, b, c, d, k) => {
      const m = 1 - k, A = m * m * m, B = 3 * m * m * k, Cc = 3 * m * k * k, Dd = k * k * k;
      return [A * a[0] + B * b[0] + Cc * c[0] + Dd * d[0], A * a[1] + B * b[1] + Cc * c[1] + Dd * d[1]];
    };
    const DP0 = [540, -250], DC0 = [430, 70], DC1 = [240, 205], DP1 = [195, 196];
    function droneAt(t) {
      if (t <= TL.fly[0]) return DP0;
      if (t < TL.fly[1]) return bez(DP0, DC0, DC1, DP1, eo(seg(t, TL.fly[0], TL.fly[1])));
      const hv = [DP1[0], DP1[1] + Math.sin((t - TL.fly[1]) * 4.4) * 1.8 * (1 - seg(t, 1.12, 1.46))];
      if (t < TL.away[0]) return hv;
      if (t < TL.away[1]) { const k = seg(t, TL.away[0], TL.away[1]); return bez(hv, [hv[0] - 4, hv[1] - 150], [40, -40], [-170, -150], Math.pow(k, 1.5)); }
      if (t < TL.back[0]) return [-170, -150];
      // regresa y se queda flotando junto al pórtico, mirando la tarjeta
      const bob = Math.sin(idle * 2.1) * 2.4;
      // con el acercamiento de cámara el punto de espera se arrima al centro para no salirse del cuadro
      const ph = [lerp(DH[0], DHZ[0], zk), lerp(DH[1], DHZ[1], zk)];
      if (t < TL.back[1]) return bez([-170, -150], [-60, -40], [70, 150], ph, eo(seg(t, TL.back[0], TL.back[1])));
      return [ph[0], ph[1] + bob];
    }
    const DH = [64, 128], DHZ = [96, 138];
    const velX = t => (droneAt(t + 1 / 120)[0] - droneAt(t - 1 / 120)[0]) * 60;
    const droneTilt = t => clamp(velX(t) * 0.045, -24, 24) * D;
    const pend = { t: 0, a: 0, v: 0 };
    function swing(t) {        // la tarjeta cuelga y se queda atrás con la velocidad del dron, luego oscila y se calma
      if (t < pend.t) { pend.t = 0; pend.a = 0; pend.v = 0; }
      const h = 1 / 240;
      while (pend.t + h <= t) {
        const tgt = clamp(velX(pend.t) * 0.00028, -0.3, 0.3);
        pend.v += (42 * (tgt - pend.a) - 2.6 * pend.v) * h;
        pend.a += pend.v * h;
        pend.t += h;
      }
      return pend.a;
    }

    /* ---------- brazos: cinemática inversa de dos eslabones ---------- */
    function ik(arm, wx, wy) {
      const [jx, jy] = arm.J;
      const dx = wx - jx, dy = wy - jy;
      const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.5, L1 + L2 - 0.5);
      const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const p1 = Math.atan2(dy, dx) - arm.s * a;
      const ex = jx + L1 * Math.cos(p1), ey = jy + L1 * Math.sin(p1);
      return [p1, Math.atan2(wy - ey, wx - ex)];
    }
    function spin(j, x, y, a, dt) {
      if (j.a != null && dt > 0) j.v += (Math.abs(wrap(a - j.a)) / dt - j.v) * Math.min(1, dt * 9);
      j.a = a;
      place(j.g, x, y, a);
      j.acc.setAttribute('opacity', n2(c01(j.v / 2.4) * 0.95));
    }
    function drawArm(arm, ang, len, dt) {
      const [p1, p2, ps] = ang, [jx, jy] = arm.J, s = arm.s;
      const ex = jx + L1 * Math.cos(p1), ey = jy + L1 * Math.sin(p1);
      const wx = ex + L2 * Math.cos(p2), wy = ey + L2 * Math.sin(p2);
      place(arm.ga, jx, jy, p1);
      place(arm.gb, ex, ey, p2);
      place(arm.gt, wx, wy, ps, len);
      spin(arm.j2, jx, jy, p1, dt);
      spin(arm.j3, ex, ey, p2, dt);
      spin(arm.j4, wx, wy, ps, dt);
      const mx = ex + (wx - ex) * 0.5, my = ey + (wy - ey) * 0.5;
      arm.hose.setAttribute('d', `M${jx - s * 9} 486Q${n1(ex - s * 16)} ${n1(ey + 4)} ${n1(mx - s * 6)} ${n1(my - 4)}`);
      const j2 = (s > 0 ? -p1 : Math.PI + p1) / D, j3 = wrap(p2 - p1) / D * -s;
      arm.t2.setAttribute('x', jx - s * 17); arm.t2.setAttribute('y', jy + 22);
      arm.t2.textContent = `J2 ${n1(j2)}°`;
      arm.t3.setAttribute('x', n1(ex - s * 15)); arm.t3.setAttribute('y', n1(ey + 17));
      arm.t3.textContent = `J3 ${n1(j3)}°`;
    }

    /* ---------- chispas del grabado ---------- */
    function emit(x, n) {
      for (let i = 0; i < n; i++) {
        sparks.push({ x, y: C.y - CH / 2 + 4 + Math.random() * (CH - 8), vx: (Math.random() * 1.6 - 0.45) * 110, vy: -30 - Math.random() * 130, l: 0, m: 0.22 + Math.random() * 0.4, w: Math.random() < 0.3 });
      }
    }
    function stepSparks(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.l += dt;
        if (p.l >= p.m) { sparks.splice(i, 1); continue; }
        p.vy += 430 * dt; p.vx *= 1 - dt * 1.5;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }

    /* ---------- pórtico ---------- */
    function carX(t) {
      if (t < TL.head[0]) return PARK;
      if (t < TL.laser[0]) return lerp(PARK, L, eio(seg(t, TL.head[0], TL.laser[0])));
      if (t < TL.laser[1]) return lerp(L, R, eio(seg(t, TL.laser[0], TL.laser[1])));
      if (t < TL.park[0]) return lerp(R, CX, eio(seg(t, TL.center[0], TL.center[1])));
      return lerp(CX, PARK2, eio(seg(t, TL.park[0], TL.park[1])));
    }
    const headExt = t => eo(seg(t, TL.head[0] + 0.06, TL.head[1])) * (1 - eio(seg(t, TL.retract[0], TL.retract[1])));
    function drawGantry(x, ext) {
      place(car, x, RY);
      const H = 14 + ext * (TOP - 17 - 72 - 14);
      hs.forEach(h => { h.el.setAttribute('y', n2(h.a * H)); h.el.setAttribute('height', n2(Math.max(1, (h.b - h.a) * H))); });
      place(noz, 0, H);
      place(head, x, 72);
      const ah = 6 + (378 - x) * 0.03;
      chain.setAttribute('d', `M${n1(x + 12)} 44C${n1(x + 12)} ${n1(44 - ah)} 378 ${n1(44 - ah)} 378 44`);
      xr.setAttribute('x', n1(x));
      xr.textContent = `X ${n1((x - PARK) * 0.29)}`;
      return 72 + H + 9.4;   // punta de la boquilla
    }

    /* ---------- un cuadro de la animación ---------- */
    function render(dt) {
      const t = T;
      // acercamiento de cámara cuando la tarjeta ya está lista (con movimiento reducido queda puesto desde el inicio)
      const nz = reduce ? (t >= TL.end ? 1 : 0) : eio(seg(t + idle, TL.push[0], TL.push[1]));
      if (nz !== zk) { zk = nz; applyZoom(); }
      // escenario: la cuadrícula se revela desde la tarjeta y el anillo de arranque corre por delante
      const kr = eo(seg(t, 0, 0.95));
      halves.forEach(h => h.style.setProperty('--gr', n1(kr * rmax) + 'px'));
      const rr = Math.max(1, kr * rmax);
      ring.style.width = ring.style.height = n1(rr * 2) + 'px';
      ring.style.opacity = n2((1 - seg(t, 0.6, 0.95)) * seg(t, 0, 0.05));

      // tablero
      const hk = eo(seg(t, 0.08, 0.55));
      hudT.style.opacity = hudB.style.opacity = n2(hk);
      hudT.style.transform = `translateY(${n1((hk - 1) * 10)}px)`;
      hudB.style.transform = `translateY(${n1((1 - hk) * 10)}px)`;
      const ts = 'T+' + n2(Math.min(t, TL.end)) + ' s';
      if (timeEl.textContent !== ts) timeEl.textContent = ts;
      const prog = [seg(t, TL.fly[0], TL.rel[1]), seg(t, TL.head[0], TL.retract[1]), seg(t, TL.center[0], TL.seal + 0.3), seg(t, TL.seal + 0.25, TL.end)];
      // la lista de pasos se queda un momento completa y luego se retira; abajo sólo queda la indicación
      const kso = reduce ? 0 : eo(seg(t + idle, TL.push[1] - 0.2, TL.push[1] + 0.35));
      stepsOl.style.opacity = kso ? n2(1 - kso) : '';
      stepsOl.style.transform = kso ? `translateY(${n1(kso * 8)}px)` : '';
      steps.forEach((li, i) => {
        li.style.setProperty('--p', prog[i].toFixed(3));
        li.classList.toggle('on', prog[i] > 0 && prog[i] < 1);
        li.classList.toggle('ok', prog[i] >= 1);
      });

      // piezas fijas: el pórtico baja del techo, el piso y los brazos suben, las cotas se fijan
      const kg = eo(seg(t, 0.12, 0.6)), kb = eo(seg(t, 0.2, 0.68)), kp = eo(seg(t, 0.25, 0.75));
      gGan.setAttribute('opacity', n2(kg * (1 - 0.7 * zk)));
      gGan.setAttribute('transform', `translate(0 ${n1((kg - 1) * 24 - GUP * zk)})`);
      [gFl, ...arms.map(a => a.g)].forEach(g => { g.setAttribute('opacity', n2(kb)); g.setAttribute('transform', `translate(0 ${n1((1 - kb) * 22)})`); });
      const sc = 1 + (1 - kp) * 0.12;
      gPh.setAttribute('opacity', n2(kp * (1 - 0.6 * seg(t, TL.flip[0], TL.flip[0] + 0.5))));
      gPh.setAttribute('transform', `translate(${n1(CX * (1 - sc))} ${n1(CY * (1 - sc))}) scale(${sc.toFixed(3)})`);
      gDim.setAttribute('opacity', n2(kp));

      // dron y tarjeta
      const dp = droneAt(t), dtl = droneTilt(t);
      place(gDr, dp[0], dp[1], dtl);
      const tt = performance.now() / 1000;
      blades.forEach((b, i) => {
        const w = 22 * Math.abs(Math.cos(tt * 70 + i * 1.7));
        b.el.setAttribute('d', `M${n1(b.x - w)} -18H${n1(b.x + w)}`);
      });
      gDr.setAttribute('opacity', t < TL.away[1] || t >= TL.back[0] ? '1' : '0');
      const hx = dp[0] - Math.sin(dtl) * HOOK, hy = dp[1] + Math.cos(dtl) * HOOK;
      if (t < TL.grip) {
        C.g = swing(t) * (1 - eio(seg(t, 1.22, 1.5)));
        C.x = hx - Math.sin(C.g) * LC;
        C.y = hy + Math.cos(C.g) * LC;
        C.th = LAY; C.ph = 0;
      } else if (t < TL.end) {
        C.g = 0; C.x = CX; C.ph = 0;
        C.th = LAY * (1 - backOut(seg(t, TL.flip[0], TL.flip[1])));
        C.y = CY - 6 * eo(seg(t, TL.flip[0], TL.flip[0] + 0.6));
      }
      C.k = 1;
      // cables: se sueltan y se recogen en el dron
      const kc = 1 - eio(seg(t, TL.rel[0], TL.rel[1]));
      const corners = [[-150, -94.5], [150, -94.5], [150, 94.5], [-150, 94.5]];
      cables.forEach((c, i) => {
        if (kc <= 0.001) { c.setAttribute('opacity', '0'); return; }
        const p = proj(corners[i][0], corners[i][1]);
        c.setAttribute('opacity', '1');
        c.setAttribute('x1', n1(hx)); c.setAttribute('y1', n1(hy));
        c.setAttribute('x2', n1(lerp(hx, p[0], kc))); c.setAttribute('y2', n1(lerp(hy, p[1], kc)));
      });
      return t;
    }

    function renderRest(dt) {
      const t = T;
      // reposo: la tarjeta flota y sigue al dedo (o al giroscopio)
      if (t >= TL.end) {
        stepTilt(dt);
        C.g = 0; C.x = CX; C.k = 1;
        C.th = tilt.x; C.ph = tilt.y;
        C.y = CY - 6 + (reduce ? 0 : Math.sin(idle * 1.7) * 2.2);
      }
      const op = state === 'out' ? exitCard() : t < TL.fly[0] ? 0 : null;
      cardCss(op);

      // brazos
      const tipK = 0.35 + 0.65 * Math.sin(Math.max(0, C.th));
      const kReach = eio(seg(t, TL.reach[0], TL.reach[1]));
      const kDrop = state === 'out' ? eio(seg(E, 0, 0.45)) : 0;
      arms.forEach((arm, i) => {
        const tip = proj(arm.ax, 28);
        const want = ik(arm, tip[0], tip[1] + TOOL * tipK);
        const ang = [alerp(arm.rest[0], want[0], kReach), alerp(arm.rest[1], want[1], kReach), alerp(arm.rest[2], -90 * D, kReach)];
        if (kDrop) for (let j = 0; j < 3; j++) ang[j] = alerp(ang[j], arm.rest[j], kDrop);
        drawArm(arm, ang, lerp(1, tipK, kReach), dt);
        const ko = zk ? n2(1 - zk) : '1';                // las lecturas de las juntas se apagan con el acercamiento
        arm.t2.setAttribute('opacity', ko); arm.t3.setAttribute('opacity', ko);
        // anillo de agarre
        const kl = seg(t, TL.grip, TL.grip + 0.55);
        const lk = locks[i];
        if (kl > 0 && kl < 1) {
          lk.setAttribute('cx', n1(tip[0])); lk.setAttribute('cy', n1(tip[1]));
          lk.setAttribute('r', n1(3 + 15 * eo(kl)));
          lk.setAttribute('opacity', n2(1 - kl));
        } else lk.setAttribute('opacity', '0');
        arm.cup.classList.toggle('on', t >= TL.grip && t < TL.rel[1] + 0.3);
        const kv = seg(t, TL.grip, TL.grip + 0.2) * (1 - seg(t, 3.2, 3.45));
        vacs[i].style.opacity = n2(kv);
        vacs[i].style.transform = `translate(${n1((i ? 266 : 86) * u)}px,${n1((448 + (1 - kv) * 6) * u)}px)`;
      });

      // pórtico, láser y cámara
      const cx = carX(t), ext = headExt(t);
      const tipY = drawGantry(cx, ext);
      cled.setAttribute('opacity', t < TL.end ? (ext > 0.9 && t > TL.laser[0] && t < TL.laser[1] ? '1' : '.75') : (Math.sin(idle * 5) > 0 ? '1' : '.3'));
      laserOn = !reduce && t > TL.laser[0] && t < TL.laser[1] && state === 'run';
      const rev = t >= TL.laser[1] ? 1 : t <= TL.laser[0] ? 0 : c01((cx - L) / CW);
      card.style.setProperty('--rev', rev.toFixed(4));
      card.style.setProperty('--burn', n2(bump(t, TL.laser[0], TL.laser[1] + 0.25)));

      // inspección: recuadro de detección, etiqueta y sello
      const kbx = t - TL.bbox;
      if (kbx > 0) {
        const pad = lerp(26, 7, spring(kbx, 13, 0.55));
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        [[-150, -94.5], [150, -94.5], [150, 94.5], [-150, 94.5]].forEach(([a, b]) => {
          const p = proj(a, b);
          x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
        });
        x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
        const c = 16;
        bbox.setAttribute('d', `M${n1(x0)} ${n1(y0 + c)}V${n1(y0)}H${n1(x0 + c)}M${n1(x1 - c)} ${n1(y0)}H${n1(x1)}V${n1(y0 + c)}M${n1(x1)} ${n1(y1 - c)}V${n1(y1)}H${n1(x1 - c)}M${n1(x0 + c)} ${n1(y1)}H${n1(x0)}V${n1(y1 - c)}`);
        const ob = c01(kbx / 0.12) * (state === 'out' ? 1 - seg(E, 0, 0.2) : 1);
        bbox.setAttribute('opacity', n2(ob));
        const kd = c01((kbx - 0.16) / 0.3);
        det.style.opacity = n2(Math.min(ob, kd > 0 ? 1 : 0));
        det.style.transform = `translate(${n1((x0 + 1) * u)}px,${n1((y0 - 3) * u)}px) translateY(-100%) scale(${n2(0.6 + 0.4 * spring(kd * 0.6, 16, 0.5))})`;
      } else { bbox.setAttribute('opacity', '0'); det.style.opacity = '0'; }
      const ks = t - TL.seal;
      if (ks > 0) {
        seal.style.opacity = n2(c01(ks / 0.08));
        seal.style.transform = `rotate(${n1(lerp(-50, -12, eo(c01(ks / 0.4))))}deg) scale(${n2(lerp(2.3, 1, spring(ks, 17, 0.42)))})`;
        const kr = c01((ks - 0.1) / 0.5);
        sealRing.setAttribute('r', n1(17 + 15 * eo(kr)));
        sealRing.setAttribute('opacity', n2(kr > 0 && !reduce ? (1 - kr) * 0.9 : 0));
      } else { seal.style.opacity = '0'; sealRing.setAttribute('opacity', '0'); }

      // brillo que cruza la tarjeta cuando queda lista y luego sigue la inclinación
      if (shine >= 0) shine += dt;
      const gx = shine >= 0 && shine < 1.1 ? lerp(-70, 70, eio(c01(shine / 1.1))) : clamp(tilt.y / D * 4, -60, 60);
      face.style.setProperty('--gx', n1(gx) + '%');
      face.style.setProperty('--go', n2(shine >= 0 && shine < 1.1 ? bump(shine, 0, 1.1) : c01((Math.abs(tilt.y) + Math.abs(tilt.x)) / (10 * D))));

      // efectos de luz
      if (laserOn && dt > 0) emit(cx, Math.max(1, Math.round(dt * 260 * Math.random() * 1.6)));
      stepSparks(dt);
      fx(t, cx, tipY);
    }

    function fx(t, cx, tipY) {
      ctx.setTransform(dpr * cu, 0, 0, dpr * cu, 0, 0);
      ctx.clearRect(0, 0, W0, H0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (laserOn) {
        const y1 = C.y + CH / 2 + 1;
        [[9, 'rgba(134,240,207,.16)'], [3.2, 'rgba(134,240,207,.5)'], [1, 'rgba(255,255,255,.95)']].forEach(([w, c]) => {
          ctx.strokeStyle = c; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(cx, tipY); ctx.lineTo(cx, y1); ctx.stroke();
        });
        const g = ctx.createRadialGradient(cx, tipY, 0, cx, tipY, 12);
        g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(134,240,207,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, tipY, 12, 0, 7); ctx.fill();
      }
      sparks.forEach(p => {
        const a = 1 - p.l / p.m;
        ctx.strokeStyle = p.w ? `rgba(255,255,255,${n2(a)})` : `rgba(134,240,207,${n2(a)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.stroke();
      });
      const kscan = seg(t, TL.scan[0], TL.scan[1]);
      if (!reduce && kscan > 0 && kscan < 1 && state === 'run') {
        const sy = lerp(C.y - CH / 2 + 2, C.y + CH / 2 - 2, eio(kscan)), ex = cx + 29.5, ey = RY + 9.5;
        const fade = bump(kscan, 0, 1);
        ctx.fillStyle = `rgba(134,240,207,${n2(0.07 * fade)})`;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(L - 4, sy); ctx.lineTo(R + 4, sy); ctx.closePath(); ctx.fill();
        const g = ctx.createLinearGradient(0, sy - 30, 0, sy);
        g.addColorStop(0, 'rgba(134,240,207,0)'); g.addColorStop(1, `rgba(134,240,207,${n2(0.26 * fade)})`);
        ctx.fillStyle = g; ctx.fillRect(L, Math.max(C.y - CH / 2, sy - 30), CW, Math.min(30, sy - C.y + CH / 2));
        ctx.strokeStyle = `rgba(190,255,235,${n2(0.95 * fade)})`; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(L - 7, sy); ctx.lineTo(R + 7, sy); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /* ---------- inclinación con el dedo, el cursor o el giroscopio ---------- */
    function stepTilt(dt) {
      if (reduce || dt <= 0) return;
      const k = 90, c = 13;
      tilt.vx += (k * (tilt.tx - tilt.x) - c * tilt.vx) * dt; tilt.x += tilt.vx * dt;
      tilt.vy += (k * (tilt.ty - tilt.y) - c * tilt.vy) * dt; tilt.y += tilt.vy * dt;
    }
    function aim(e) {
      const r = face.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (CW * u * 0.5), dy = (e.clientY - (r.top + r.height / 2)) / (CH * u * 0.5);
      tilt.ty = clamp(dx, -1.4, 1.4) * 11 * D;
      tilt.tx = -clamp(dy, -1.4, 1.4) * 9 * D;
    }
    let ori0 = null;
    function onOri(e) {
      if (!ready || drag || e.beta == null || e.gamma == null) return;
      if (!ori0) ori0 = [e.beta, e.gamma];
      tilt.tx = clamp((e.beta - ori0[0]) * 0.35, -8, 8) * D;
      tilt.ty = clamp((e.gamma - ori0[1]) * 0.45, -10, 10) * D;
    }

    /* ---------- salida: la tarjeta viene hacia ti y el plano se abre en dos ---------- */
    function exitCard() {
      const e = E;
      C.k = 1 - 0.035 * bump(e, 0, 0.12) + 1.55 * ei(seg(e, 0.07, 0.62));
      C.th = lerp(C.th, 0, seg(e, 0, 0.3));
      C.ph = lerp(C.ph, 0, seg(e, 0, 0.3));
      return 1 - seg(e, 0.3, 0.62);
    }
    function renderExit() {
      const e = E;
      const kh = eo(seg(e, 0, 0.24));
      hudT.style.opacity = hudB.style.opacity = n2(1 - kh);
      hudT.style.transform = `translateY(${n1(-kh * 12)}px)`;
      hudB.style.transform = `translateY(${n1(kh * 12)}px)`;
      const kb = eo(seg(e, 0.02, 0.42));
      [gFl, ...arms.map(a => a.g)].forEach(g => { g.setAttribute('opacity', n2(1 - kb)); g.setAttribute('transform', `translate(0 ${n1(kb * 40)})`); });
      gPh.setAttribute('opacity', '0');
      gDim.setAttribute('opacity', n2(1 - kb));
      const kf = eo(seg(e, 0, 0.34));
      gGan.setAttribute('transform', `translate(0 ${n1(-kf * 36 - GUP * zk)})`);
      back.style.opacity = n2(1 - kb);
      front.style.opacity = n2(1 - kf);
      const kd = eio(seg(e, 0.16, 0.8));
      halves[0].style.transform = `translateX(${n2(-kd * 101)}%)`;
      halves[1].style.transform = `translateX(${n2(kd * 101)}%)`;
      seam.style.opacity = n2(seg(e, 0.06, 0.16) * (1 - seg(e, 0.24, 0.5)));
      seam.style.transform = `scaleY(${n2(eo(seg(e, 0.06, 0.22)))})`;
      if (e >= 0.84) finish();
    }

    /* ---------- bucle ---------- */
    // un error a mitad de la animación tampoco puede dejar la página tapada
    function frame(now) {
      try { tick(now); } catch (err) { bail(err); }
    }
    function bail(err) {
      if (window.console) console.error(err);
      try { sessionStorage.setItem('demc-card', '1'); } catch (e) {}
      try { finish(); } catch (e) {
        state = 'off';
        root.classList.remove('intro-on', 'intro-out');
        setInert(false);
        document.dispatchEvent(new CustomEvent('intro:done'));
      }
    }
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) * (api.rate || 1);
      last = now;
      if (state === 'enter') {
        N += dt;
        const k = eio(c01(N / 0.55));
        halves[0].style.transform = `translateX(${n2(-(1 - k) * 101)}%)`;
        halves[1].style.transform = `translateX(${n2((1 - k) * 101)}%)`;
        if (N >= 0.55) { state = 'run'; root.classList.remove('intro-out'); T = 0; last = now; }
        else { raf = requestAnimationFrame(frame); return; }
      }
      if (state === 'run') {
        if (T < TL.end) {
          T = Math.min(TL.end, T + dt * speed);
          if (T >= TL.end) becomeReady();
        } else idle += dt;
      } else if (state === 'out') E += dt;
      render(dt);
      renderRest(dt);
      if (state === 'out') renderExit();
      if (state === 'run' || state === 'out') raf = requestAnimationFrame(frame);
    }
    function becomeReady() {
      if (ready) return;
      ready = true; speed = 1; shine = 0;
      ov.classList.add('is-ready');
    }

    /* ---------- abrir y cerrar ---------- */
    let inerted = [], outTimer = 0;
    function setInert(on) {
      if (on) {
        inerted = [...document.body.children].filter(el => el !== ov && el.tagName !== 'SCRIPT' && !el.inert);
        inerted.forEach(el => { el.inert = true; });
      } else {
        inerted.forEach(el => { el.inert = false; });
        inerted = [];
      }
    }
    function resetVisuals() {
      halves.forEach(h => { h.style.transform = ''; });
      back.style.opacity = front.style.opacity = '';
      seam.style.opacity = '0';
      hudT.style.cssText = hudB.style.cssText = '';
      sparks.length = 0;
      pend.t = 0; pend.a = 0; pend.v = 0;
      tilt.x = tilt.y = tilt.vx = tilt.vy = tilt.tx = tilt.ty = 0;
      arms.forEach(a => { [a.j2, a.j3, a.j4].forEach(j => { j.a = null; j.v = 0; }); });
      ready = false; shine = -1; speed = 1; idle = 0; E = 0; N = 0; ori0 = null; zk = 0;
      ov.classList.remove('is-ready', 'is-fade', 'is-nudge');
    }
    function play(replay) {
      if (state === 'run' || state === 'enter' || state === 'out') return;
      clearTimeout(outTimer);
      resetVisuals();
      root.classList.add('intro-on');
      if (replay && !reduce) root.classList.add('intro-out');
      ov.classList.add('is-run');
      setInert(true);
      layout();
      T = reduce ? TL.end : 0;
      state = replay && !reduce ? 'enter' : 'run';
      if (state === 'enter') halves.forEach((h, i) => { h.style.transform = `translateX(${i ? 101 : -101}%)`; });
      render(0); renderRest(0);
      if (reduce) becomeReady();
      try { ov.focus({ preventScroll: true }); } catch (e) { ov.focus(); }
      if (!reduce && 'DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') addEventListener('deviceorientation', onOri);
      if (!reduce) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function close() {
      if (state === 'off' || state === 'out') return;
      try { sessionStorage.setItem('demc-card', '1'); } catch (e) {}
      if (state === 'pre') { finish(); return; }
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {}
      root.classList.add('intro-out');
      document.dispatchEvent(new CustomEvent('intro:out'));
      if (reduce || state === 'enter') {
        state = 'out';
        ov.classList.add('is-fade');
        setTimeout(finish, 260);
        return;
      }
      state = 'out'; E = 0; laserOn = false;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function finish() {
      if (state === 'off') return;
      const was = state;
      state = 'off';
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      removeEventListener('deviceorientation', onOri);
      root.classList.remove('intro-on');
      ov.classList.remove('is-run', 'is-ready', 'is-fade', 'is-nudge');
      setInert(false);
      sparks.length = 0;
      if (ov.contains(document.activeElement)) document.activeElement.blur();
      if (was === 'pre') root.classList.remove('intro-out');
      else outTimer = setTimeout(() => root.classList.remove('intro-out'), 1400);
      document.dispatchEvent(new CustomEvent('intro:done'));
    }
    function nudge() {
      ov.classList.remove('is-nudge');
      void ov.offsetWidth;
      ov.classList.add('is-nudge');
    }

    /* ---------- toques ---------- */
    let pid = null, sx0 = 0, sy0 = 0, moved = 0, drag = false;
    ov.addEventListener('pointerdown', e => {
      if (e.target.closest('#iSkip')) return;
      pid = e.pointerId; sx0 = e.clientX; sy0 = e.clientY; moved = 0;
      if (ready && state === 'run' && !reduce) { drag = true; aim(e); }
    });
    ov.addEventListener('pointermove', e => {
      if (pid === e.pointerId) {
        moved = Math.max(moved, Math.hypot(e.clientX - sx0, e.clientY - sy0));
        if (drag) aim(e);
      } else if (e.pointerType === 'mouse' && ready && state === 'run' && !reduce) aim(e);
    });
    const release = e => {
      if (pid !== e.pointerId) return;
      pid = null; drag = false;
      tilt.tx = 0; tilt.ty = 0;
    };
    ov.addEventListener('pointerup', release);
    ov.addEventListener('pointercancel', release);
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tilt.tx = 0; tilt.ty = 0; } });
    ov.addEventListener('click', e => {
      if (e.target.closest('#iSkip')) { close(); return; }
      if (moved > 14) { moved = 0; return; }      // fue un arrastre para inclinar la tarjeta
      if (state === 'enter' || state === 'out' || state === 'off') return;
      if (!ready) { speed = 6; return; }          // un toque adelanta el ensamble
      if (e.target.closest('#iFace')) close();
      else nudge();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (state === 'run' || state === 'enter' || state === 'pre') && root.classList.contains('intro-on')) { e.preventDefault(); close(); }
    });
    addEventListener('resize', () => {
      if (state === 'off' || state === 'pre') return;
      layout(); render(0); renderRest(0);
    });

    /* ---------- arranque ---------- */
    api.play = () => play(true);
    api.close = close;
    api.seek = t => { T = clamp(t, 0, TL.end); if (T >= TL.end) becomeReady(); render(0); renderRest(0); };
    api.pause = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    api.step = dt => { last = performance.now() - dt * 1000 / (api.rate || 1); frame(performance.now()); api.pause(); };
    Object.defineProperty(api, 'state', { get: () => state, configurable: true });
    Object.defineProperty(api, 'time', { get: () => T + idle, configurable: true });
    api.end = TL.end;
    const replay = document.getElementById('cardReplay');
    if (replay) replay.addEventListener('click', () => play(true));
    if (root.classList.contains('intro-on')) {
      const go = () => { if (state === 'pre') play(false); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
      else go();
    }
  }
})();
