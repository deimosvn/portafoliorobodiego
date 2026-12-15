// Inicio: línea de manufactura 3D con robots detallados (plástico blanco, metal y hule con luz suave y sombras),
// cuadrícula azul animada en el piso y capa de visión artificial: detecciones, trayectoria planeada, estelas,
// barrido lidar del AMR y cono de escaneo del dron, que además sigue al cursor.
(function cell() {
  const T = window.THREE;
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('cell');
  if (!T || !stage || !canvas) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tok = n => getComputedStyle(root).getPropertyValue(n).trim();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clamp01 = v => clamp(v, 0, 1);
  const ease = s => (s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2);
  const easeOut = s => 1 - Math.pow(1 - s, 3);
  const pad = n => String(n).padStart(2, '0');
  const tr = s => (window.i18n ? window.i18n.tr(s) : s);
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const lift = (v, h) => V(v.x, v.y + h, v.z);

  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return; }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  /* ---------- materiales ---------- */
  const lin = hex => new T.Color(hex).convertSRGBToLinear();
  const std = (hex, o) => new T.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness: 0.5, metalness: 0.04 }, o));
  const M = {
    white: std(0xf4f6f9, { roughness: 0.36 }),
    shell: std(0xe2e7ee, { roughness: 0.55 }),
    grey: std(0xc2c9d3, { roughness: 0.42, metalness: 0.18 }),
    steel: std(0xaab3c0, { roughness: 0.26, metalness: 0.78 }),
    dark: std(0x2b313a, { roughness: 0.58 }),
    rubber: std(0x1a1e25, { roughness: 0.9 }),
    belt: std(0x252a32, { roughness: 0.82 }),
    blue: std(0x2563eb, { roughness: 0.32, emissive: lin(0x1d4ed8), emissiveIntensity: 0.5 }),
    // pieza elegida por la IA: vidrio azul que brilla
    glow: new T.MeshStandardMaterial({ color: lin(0xb4cfff), emissive: lin(0x3b82f6), emissiveIntensity: 0.9, roughness: 0.12, transparent: true, opacity: 0.78 }),
    prop: new T.MeshStandardMaterial({ color: lin(0xcbd5e1), roughness: 0.4, transparent: true, opacity: 0.32, depthWrite: false }),
  };
  const AI_HEX = () => (isDark() ? 0x8fb2f6 : 0x2563eb);

  /* ---------- geometría ---------- */
  const B = (w, h, d) => new T.BoxGeometry(w, h, d);
  const Cy = (rt, rb, h, s = 28) => new T.CylinderGeometry(rt, rb, h, s);
  function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow; m.receiveShadow = true;
    return m;
  }
  const alongX = m => { m.rotation.z = Math.PI / 2; return m; };
  const alongZ = m => { m.rotation.x = Math.PI / 2; return m; };
  // Caja con aristas redondeadas: perfil redondeado extruido con bisel (carcasas tipo producto)
  const rcache = {};
  function rbox(w, h, d, b = 0.04) {
    const key = w + ',' + h + ',' + d + ',' + b;
    if (rcache[key]) return rcache[key];
    b = Math.min(b, w / 2 - 0.003, h / 2 - 0.003, d / 2 - 0.003);
    const sw = w - 2 * b, sh = h - 2 * b, k = Math.min(sw, sh) * 0.18;
    const s = new T.Shape();
    s.moveTo(-sw / 2 + k, -sh / 2);
    s.lineTo(sw / 2 - k, -sh / 2); s.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + k);
    s.lineTo(sw / 2, sh / 2 - k); s.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - k, sh / 2);
    s.lineTo(-sw / 2 + k, sh / 2); s.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - k);
    s.lineTo(-sw / 2, -sh / 2 + k); s.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + k, -sh / 2);
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 3 });
    g.center();
    return (rcache[key] = g);
  }
  // Disco con agujero central, acostado
  function ringGeo(r0, r1, h) {
    const s = new T.Shape(); s.absarc(0, 0, r0, 0, Math.PI * 2, false);
    const hole = new T.Path(); hole.absarc(0, 0, r1, 0, Math.PI * 2, true); s.holes.push(hole);
    const g = new T.ExtrudeGeometry(s, { depth: h - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 28 });
    g.center(); g.rotateX(-Math.PI / 2);
    return g;
  }
  const UPV = V(0, 1, 0), tmp = V();
  // Varilla (cilindro de altura 1) estirada entre dos puntos
  function setRod(m, a, b) {
    tmp.subVectors(b, a);
    const L = tmp.length() || 1e-6;
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UPV, tmp.multiplyScalar(1 / L));
    m.scale.set(1, L, 1);
  }

  /* ---------- escena, luces y piso ---------- */
  const scene = new T.Scene();
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, -60, 60);
  const target = V(0.72, 1.05, 0.1);
  const hemi = new T.HemisphereLight(lin(0xffffff), lin(0xa9b5c7), 0.62);
  const sun = new T.DirectionalLight(lin(0xffffff), 0.86);
  sun.position.set(-4.2, 9, 3.2);
  sun.castShadow = true;
  const SM = (window.innerWidth || 1200) < 700 ? 1024 : 2048;
  sun.shadow.mapSize.set(SM, SM);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const fill = new T.DirectionalLight(lin(0xdfe8ff), 0.3);
  fill.position.set(6, 3, -4);
  scene.add(hemi, sun, sun.target, fill);

  const shadowMat = new T.ShadowMaterial({ opacity: 0.2 });
  const floor = mesh(new T.PlaneGeometry(14, 12), shadowMat, 0, 0, -0.3, false);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  // Cuadrícula azul del piso: se desvanece hacia los bordes, una onda la recorre y se ilumina bajo el cursor
  const gridU = { uColor: { value: new T.Color(0x2563eb) }, uTime: { value: 0 }, uMouse: { value: new T.Vector2(99, 99) }, uMouseOn: { value: 0 }, uAlpha: { value: 1 } };
  const gridMat = new T.ShaderMaterial({
    uniforms: gridU, transparent: true, depthWrite: false, extensions: { derivatives: true },
    vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.0);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: [
      'uniform vec3 uColor;uniform float uTime;uniform vec2 uMouse;uniform float uMouseOn;uniform float uAlpha;varying vec2 vP;',
      'float line(vec2 p,float s){vec2 q=p/s;vec2 g=abs(fract(q-0.5)-0.5)/fwidth(q);return 1.0-min(min(g.x,g.y),1.0);}',
      'void main(){',
      '  float d=length((vP-vec2(0.1,-0.45))*vec2(0.8,1.08));',
      '  float fade=1.0-smoothstep(2.4,5.4,d);',
      '  float minor=line(vP,0.35),major=line(vP,1.75);',
      '  float wave=smoothstep(0.6,0.0,abs(d-mod(uTime*1.35,10.0)));',
      '  float glow=uMouseOn*(1.0-smoothstep(0.0,1.5,length(vP-uMouse)));',
      '  float a=(minor*0.2+major*0.4)*fade*(1.0+wave*2.4+glow*2.8)+glow*fade*0.05;',
      '  gl_FragColor=vec4(uColor,a*uAlpha);',
      '}',
    ].join('\n'),
  });
  const grid = new T.Mesh(new T.PlaneGeometry(14, 12), gridMat);
  grid.rotation.x = -Math.PI / 2; grid.position.set(0, 0.003, -0.3); grid.renderOrder = -1;
  scene.add(grid);

  const intro = [];
  const queue = (obj, off, delay) => intro.push({ obj, p0: obj.position.clone(), off: V(...off), delay });
  const addQ = (obj, off, delay) => { scene.add(obj); queue(obj, off, delay); return obj; };

  /* ---------- banda transportadora con rodillos ---------- */
  const BELT_Z = 1.0, BELT_Y = 0.55, X0 = -2.75, X1 = 2.75, CUBE = 0.28;
  const SPEED = 0.45, INTERVAL = 1.5;
  const conv = new T.Group();
  [-1, 1].forEach(sd => conv.add(mesh(rbox(X1 - X0 + 0.12, 0.12, 0.07, 0.025), M.white, 0, BELT_Y - 0.02, BELT_Z + sd * 0.39)));
  conv.add(mesh(B(X1 - X0, 0.05, 0.7), M.belt, 0, BELT_Y - 0.025, BELT_Z));
  [X0, X1].forEach(x => {
    conv.add(alongZ(mesh(Cy(0.07, 0.07, 0.72, 28), M.belt, x, BELT_Y - 0.07, BELT_Z)));
    [-1, 1].forEach(sd => conv.add(alongZ(mesh(Cy(0.1, 0.1, 0.06, 28), M.white, x, BELT_Y - 0.07, BELT_Z + sd * 0.4))));
  });
  for (let x = X0 + 0.4; x <= X1 - 0.35; x += 1.18) {
    [-1, 1].forEach(sd => {
      conv.add(mesh(rbox(0.06, BELT_Y - 0.12, 0.06, 0.015), M.grey, x, (BELT_Y - 0.12) / 2 + 0.02, BELT_Z + sd * 0.3));
      conv.add(mesh(rbox(0.14, 0.02, 0.14, 0.008), M.dark, x, 0.01, BELT_Z + sd * 0.3));
    });
    conv.add(mesh(rbox(0.05, 0.05, 0.6, 0.012), M.grey, x, BELT_Y - 0.16, BELT_Z));
  }
  addQ(conv, [0, 1.4, 0], 0.02);
  // juntas de la banda que avanzan
  const SLATS = 22, SLAT_GAP = (X1 - X0) / SLATS;
  const slatPos = new Float32Array(SLATS * 6);
  const slatGeo = new T.BufferGeometry();
  slatGeo.setAttribute('position', new T.BufferAttribute(slatPos, 3));
  const slats = new T.LineSegments(slatGeo, new T.LineBasicMaterial({ color: lin(0x485160) }));
  slats.frustumCulled = false;
  scene.add(slats);
  let slatShift = 0;
  function updateSlats() {
    for (let i = 0; i < SLATS; i++) {
      const x = X0 + ((i * SLAT_GAP + slatShift) % (X1 - X0));
      slatPos.set([x, BELT_Y + 0.002, BELT_Z - 0.34, x, BELT_Y + 0.002, BELT_Z + 0.34], i * 6);
    }
    slatGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- secuencias de movimiento: tramos que siguen una pieza o van a un punto ---------- */
  function enter(r) {
    const s = r.seq[r.i];
    r.p0.copy(r.cur); r.gFrom = r.grip;
    if (s.start) s.start();
    if (s.track) s.off = r.p0.clone().sub(s.track()); else s.goal = s.to();
  }
  function pose(r, s, k) {
    const e = ease(Math.min(1, k));
    if (s.track) r.cur.copy(s.track()).addScaledVector(s.off, 1 - e);
    else r.lerp(r.p0, s.goal, e, r.cur);
    r.grip = r.gFrom + (s.g - r.gFrom) * Math.min(1, k / 0.7);
  }
  function run(r, dt) {
    if (!r.seq) return;
    r.t += dt;
    while (r.seq && r.t >= r.seq[r.i].d) {
      const s = r.seq[r.i];
      r.t -= s.d; pose(r, s, 1);
      if (s.end) s.end();
      r.i++;
      if (r.i >= r.seq.length) { r.seq = null; if (r.after) r.after(); }
      else enter(r);
    }
    if (r.seq) pose(r, r.seq[r.i], r.t / r.seq[r.i].d);
  }
  const linear = (p, q, s, out) => out.lerpVectors(p, q, s);

  /* ---------- piezas: cubos y discos con agujero ---------- */
  const items = [];
  const cubeGeo = rbox(CUBE, CUBE, CUBE, 0.03), discGeo = ringGeo(0.12, 0.045, 0.06);
  const PATTERN = ['cube', 'disc', null, 'disc'];
  let simT = 0, spawnClock = 0, pat = 0, nDisc = 0, placed = 0, itemId = 0;
  function spawn() {
    const kind = PATTERN[pat++ % PATTERN.length];
    if (!kind) return;
    const m = kind === 'cube'
      ? mesh(cubeGeo, M.white, X0 + 0.14, BELT_Y + CUBE / 2, BELT_Z)
      : mesh(discGeo, M.white, X0 + 0.14, BELT_Y + 0.03, BELT_Z + (nDisc++ % 2 ? 0.13 : -0.13));
    m.scale.setScalar(0.001);
    scene.add(m);
    itemId++;
    // conf: confianza que muestra la capa de visión
    items.push({ m, kind, state: 'belt', claimed: false, id: itemId, conf: 0.88 + ((itemId * 37) % 11) / 100, seen: null, born: simT });
  }
  function placeOn(r) {
    const c = r.held; if (!c) return;
    r.held = null; c.state = 'placed';
    c.m.position.copy(r.slots[r.slot]);
    c.m.material = M.white;
    items.splice(items.indexOf(c), 1);
    r.stack.push(c); r.slot++; placed++;
    if (r.slot >= r.slots.length) { r.slot = 0; r.clearAt = simT + 1.0; }
  }
  function clearStack(r) {
    if (!r.clearAt || simT < r.clearAt) return;
    const k = Math.min(1, (simT - r.clearAt) / 0.7);
    r.stack.forEach(c => c.m.scale.setScalar(Math.max(0.001, 1 - ease(k))));
    if (k >= 1) { r.stack.forEach(c => scene.remove(c.m)); r.stack = []; r.clearAt = 0; }
  }

  /* ---------- 1 · cobot de 6 ejes que paletiza cubos ---------- */
  const ARM = { H0: 0.78, A1: 0.15, L1: 1.05, L2: 1.0, LT: 0.42, OPEN: 0.22, SHUT: 0.155 };
  function cobot(parent) {
    const { H0, A1, L1, L2, LT, OPEN } = ARM;
    const parts = [];
    const add = (g, m) => { g.add(m); parts.push(m); return m; };
    const base = new T.Group(); parent.add(base);
    add(base, mesh(Cy(0.33, 0.35, 0.05, 40), M.dark, 0, 0.025, 0));
    add(base, mesh(Cy(0.26, 0.28, 0.3, 40), M.white, 0, 0.2, 0));
    add(base, mesh(Cy(0.266, 0.266, 0.03, 40), M.blue, 0, 0.36, 0));
    const j1 = new T.Group(); base.add(j1);
    add(j1, mesh(Cy(0.24, 0.26, 0.34, 40), M.white, 0, 0.54, 0));
    const sh = new T.Group(); sh.position.set(0, H0, A1); j1.add(sh);
    add(sh, alongX(mesh(Cy(0.18, 0.18, 0.42, 40), M.white)));
    add(sh, alongX(mesh(Cy(0.186, 0.186, 0.03, 40), M.blue, -0.19, 0, 0)));
    add(sh, alongX(mesh(Cy(0.12, 0.12, 0.03, 32), M.dark, -0.215, 0, 0)));
    const j2 = new T.Group(); sh.add(j2);
    add(j2, alongX(mesh(Cy(0.13, 0.13, 0.12, 32), M.white, 0.2, 0, 0)));
    add(j2, alongZ(mesh(Cy(0.1, 0.1, L1 - 0.16, 32), M.white, 0.2, 0, L1 / 2)));
    const j3 = new T.Group(); j3.position.z = L1; j2.add(j3);
    add(j3, alongX(mesh(Cy(0.145, 0.145, 0.42, 36), M.white, 0.1, 0, 0)));
    add(j3, alongX(mesh(Cy(0.151, 0.151, 0.025, 36), M.blue, -0.1, 0, 0)));
    add(j3, alongX(mesh(Cy(0.1, 0.1, 0.03, 28), M.dark, -0.125, 0, 0)));
    add(j3, alongZ(mesh(Cy(0.075, 0.085, L2 - 0.16, 32), M.white, 0, 0, L2 / 2)));
    const j5 = new T.Group(); j5.position.z = L2; j3.add(j5);
    add(j5, alongX(mesh(Cy(0.09, 0.09, 0.24, 32), M.white)));
    add(j5, alongX(mesh(Cy(0.094, 0.094, 0.02, 32), M.blue, 0.1, 0, 0)));
    const j6 = new T.Group(); j5.add(j6);
    add(j6, alongZ(mesh(Cy(0.08, 0.08, 0.12, 32), M.white, 0, 0, 0.1)));
    add(j6, alongZ(mesh(Cy(0.066, 0.066, 0.04, 28), M.dark, 0, 0, 0.18)));
    add(j6, mesh(rbox(0.16, 0.12, 0.08, 0.03), M.dark, 0, 0, 0.22));
    add(j6, mesh(rbox(0.52, 0.07, 0.06, 0.022), M.dark, 0, 0, LT - 0.19));
    const fL = add(j6, mesh(rbox(0.035, 0.09, 0.22, 0.012), M.grey, -OPEN, 0, LT - 0.05));
    const fR = add(j6, mesh(rbox(0.035, 0.09, 0.22, 0.012), M.grey, OPEN, 0, LT - 0.05));
    return { base, j1, j2, j3, j5, j6, fL, fR, parts };
  }
  function armPose(rig, yaw, e2, q3, grip = 0) {
    const e3 = e2 - q3;
    rig.j1.rotation.y = yaw;
    rig.j2.rotation.x = -e2;
    rig.j3.rotation.x = q3;
    rig.j5.rotation.x = Math.PI / 2 + e3;
    rig.j6.rotation.z = yaw;
    const g = ARM.OPEN - (ARM.OPEN - ARM.SHUT) * grip;
    rig.fL.position.x = -g; rig.fR.position.x = g;
  }
  // Cinemática inversa con la herramienta vertical hacia abajo
  function armIK(cur, base) {
    const { H0, A1, L1, L2, LT } = ARM;
    const lx = cur.x - base.x, lz = cur.z - base.z;
    const yaw = Math.atan2(lx, lz);
    const r = Math.hypot(lx, lz) - A1;
    const wy = cur.y + LT - H0;
    const d = Math.min(Math.hypot(r, wy), L1 + L2 - 1e-3);
    const q3 = Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
    const e2 = Math.atan2(wy, r) + Math.atan2(L2 * Math.sin(q3), L1 + L2 * Math.cos(q3));
    return { yaw, e2, q3 };
  }
  const arm = (() => {
    const bx = 1.2, bz = -0.2, px = 2.25, pz = -0.95;
    const holder = new T.Group(); holder.position.set(bx, 0, bz); scene.add(holder);
    const rig = cobot(holder);
    rig.parts.forEach((m, j) => queue(m, [Math.sin(j * 1.7) * 0.5, 0.9 + (j % 3) * 0.25, Math.cos(j * 1.3) * 0.5], 0.35 + Math.min(j, 18) * 0.035));
    // tarima: tablas claras sobre largueros
    const pal = new T.Group(); pal.position.set(px, 0, pz);
    [-0.36, 0, 0.36].forEach(z => {
      pal.add(mesh(rbox(0.98, 0.04, 0.26, 0.012), M.shell, 0, 0.1, z));
      pal.add(mesh(rbox(0.98, 0.08, 0.12, 0.012), M.grey, 0, 0.04, z));
    });
    addQ(pal, [0, 1.2, 0], 0.4);
    const slots = [];
    for (let l = 0; l < 2; l++) for (let i = 0; i < 4; i++)
      slots.push(V(px + (i % 2 ? 0.2 : -0.2), 0.12 + CUBE / 2 + l * (CUBE + 0.004), pz + (i < 2 ? -0.2 : 0.2)));
    const a = { rig, base: V(bx, 0, bz), pickX: bx, home: V(bx, 1.3, bz + 1.0), cur: V(bx, 1.3, bz + 1.0), p0: V(), grip: 0, gFrom: 0,
      seq: null, i: 0, t: 0, held: null, slots, slot: 0, stack: [], clearAt: 0, label: V(bx + 0.1, 2.1, bz) };
    // Interpola en coordenadas cilíndricas alrededor de la base (como gira un brazo real)
    a.lerp = (p, q, s, out) => {
      const ax = p.x - a.base.x, az = p.z - a.base.z, bx2 = q.x - a.base.x, bz2 = q.z - a.base.z;
      const ta = Math.atan2(ax, az), ra = Math.hypot(ax, az), rb = Math.hypot(bx2, bz2);
      let d = Math.atan2(bx2, bz2) - ta; d = Math.atan2(Math.sin(d), Math.cos(d));
      const t = ta + d * s, r = ra + (rb - ra) * s;
      return out.set(a.base.x + Math.sin(t) * r, p.y + (q.y - p.y) * s, a.base.z + Math.cos(t) * r);
    };
    return a;
  })();

  // Trayectoria planeada: línea discontinua que se dibuja al decidir el agarre y se consume mientras el brazo avanza
  const PSEG = 18, PLAN_MAX = 9 * PSEG + 1;
  const planPos = new Float32Array(PLAN_MAX * 3), planDist = new Float32Array(PLAN_MAX), planLD = new Float32Array(PLAN_MAX);
  const planGeo = new T.BufferGeometry();
  planGeo.setAttribute('position', new T.BufferAttribute(planPos, 3));
  planGeo.setAttribute('lineDistance', new T.BufferAttribute(planLD, 1));
  planGeo.setDrawRange(0, 0);
  const planMat = new T.LineDashedMaterial({ color: lin(0x2563eb), dashSize: 0.07, gapSize: 0.06, transparent: true, depthWrite: false });
  const planLine = new T.Line(planGeo, planMat);
  planLine.frustumCulled = false;
  scene.add(planLine);
  const plan = { n: 0, t0: 0 };
  function makePlan(c) {
    const p = c.m.position, sl = arm.slots[arm.slot];
    const at = t => V(p.x + SPEED * t, p.y, p.z);
    const w = [arm.cur.clone(), lift(at(1.05), 0.36), at(1.55), at(1.85), lift(at(1.85), 0.45), lift(sl, 0.42), sl.clone(), sl.clone(), lift(sl, 0.4), arm.home.clone()];
    const q = V(), prev = V();
    let n = 0, dist = 0;
    for (let s = 0; s < w.length - 1; s++) for (let j = s ? 1 : 0; j <= PSEG; j++) {
      arm.lerp(w[s], w[s + 1], j / PSEG, q);
      if (n) dist += q.distanceTo(prev);
      prev.copy(q);
      planPos[n * 3] = q.x; planPos[n * 3 + 1] = q.y; planPos[n * 3 + 2] = q.z;
      planDist[n++] = dist;
    }
    plan.n = n; plan.t0 = simT;
    planGeo.attributes.position.needsUpdate = true;
  }
  function updatePlan() {
    if (!plan.n) return;
    const from = arm.seq ? Math.floor((arm.i + ease(Math.min(1, arm.t / arm.seq[arm.i].d))) * PSEG) : plan.n;
    const to = Math.ceil(plan.n * (reduce ? 1 : easeOut(clamp01((simT - plan.t0) / 0.6))));
    planGeo.setDrawRange(from, Math.max(0, to - from));
    for (let i = 0; i < plan.n; i++) planLD[i] = planDist[i] - simT * 0.3;
    planGeo.attributes.lineDistance.needsUpdate = true;
  }
  function armBegin(c) {
    c.claimed = true;
    c.m.material = M.glow;
    makePlan(c);
    const pos = () => c.m.position;
    arm.seq = [
      { d: 1.05, g: 0, track: () => lift(pos(), 0.36) },
      { d: 0.5, g: 0, track: () => pos().clone() },
      { d: 0.3, g: 1, track: () => pos().clone(), end: () => { c.state = 'held'; arm.held = c; } },
      { d: 0.5, g: 1, to: () => lift(arm.cur, 0.45) },
      { d: 1.3, g: 1, to: () => lift(arm.slots[arm.slot], 0.42) },
      { d: 0.5, g: 1, to: () => arm.slots[arm.slot].clone() },
      { d: 0.28, g: 0, to: () => arm.cur.clone(), start: () => placeOn(arm) },
      { d: 0.4, g: 0, to: () => lift(arm.cur, 0.4) },
      { d: 0.95, g: 0, to: () => arm.home.clone() },
    ];
    arm.i = 0; arm.t = 0; enter(arm);
  }
  function armSolve() {
    const ik = armIK(arm.cur, arm.base);
    armPose(arm.rig, ik.yaw, ik.e2, ik.q3, arm.grip);
    if (arm.held) arm.held.m.position.copy(arm.cur);
  }

  /* ---------- 2 · robot delta dentro de su marco, clasifica discos ---------- */
  const delta = (() => {
    const X = -1.4, Y = 1.85, Z = BELT_Z, RB = 0.3, LA = 0.42, LB = 1.1, RP = 0.09, TIP = 0.15, TZ = BELT_Z - 0.55;
    const g = new T.Group(); scene.add(g);
    const fx = 0.62, z0 = Z - 0.86, z1 = Z + 0.86, top = 2.08;
    [[X - fx, z0], [X + fx, z0], [X - fx, z1], [X + fx, z1]].forEach(([x, z]) => {
      g.add(mesh(rbox(0.08, top, 0.08, 0.02), M.white, x, top / 2, z));
      g.add(mesh(rbox(0.17, 0.03, 0.17, 0.01), M.grey, x, 0.015, z));
    });
    [z0, z1].forEach(z => g.add(mesh(rbox(2 * fx + 0.08, 0.08, 0.08, 0.02), M.white, X, top, z)));
    [X - fx, X + fx].forEach(x => g.add(mesh(rbox(0.08, 0.08, z1 - z0, 0.02), M.white, x, top, Z)));
    g.add(mesh(rbox(2 * fx, 0.07, 0.16, 0.025), M.white, X, top - 0.03, Z));
    g.add(mesh(Cy(RB + 0.13, RB + 0.13, 0.12, 6), M.white, X, Y + 0.1, Z));
    g.add(mesh(Cy(RB + 0.135, RB + 0.135, 0.02, 6), M.blue, X, Y + 0.03, Z));
    const angs = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
    angs.forEach(f => g.add(mesh(rbox(0.15, 0.13, 0.15, 0.03), M.dark, X + Math.cos(f) * RB, Y - 0.02, Z - Math.sin(f) * RB)));
    const uppers = angs.map(() => { const m = mesh(Cy(0.034, 0.034, 1, 14), M.white); g.add(m); return m; });
    const lowers = [];
    for (let i = 0; i < 6; i++) { const m = mesh(Cy(0.012, 0.012, 1, 8), M.steel); g.add(m); lowers.push(m); }
    const plat = new T.Group();
    plat.add(mesh(Cy(RP + 0.03, RP + 0.03, 0.04, 6), M.white));
    plat.add(mesh(Cy(0.03, 0.03, 0.08, 14), M.grey, 0, -0.07, 0));
    plat.add(mesh(Cy(0.05, 0.026, 0.04, 16), M.dark, 0, -0.13, 0));
    g.add(plat);
    // mesa donde deja los discos
    g.add(mesh(rbox(0.07, 0.46, 0.07, 0.02), M.grey, X, 0.23, TZ));
    g.add(mesh(rbox(0.58, 0.05, 0.58, 0.02), M.white, X, 0.485, TZ));
    const slots = [];
    for (let i = 0; i < 4; i++) slots.push(V(X + (i % 2 ? 0.13 : -0.13), 0.54, TZ + (i < 2 ? -0.13 : 0.13)));
    const P = V(), J = V(), E = V(), A = V(), e1 = V(), e2 = V(), a1 = V(), a2 = V();
    function solve(cur) {
      P.set(cur.x, cur.y + TIP, cur.z);
      const px = P.x - X, py = P.y - Y, pz = P.z - Z;
      angs.forEach((f, i) => {
        const c = Math.cos(f), s = Math.sin(f);
        const xr = px * c - pz * s, zr = px * s + pz * c;
        const dx = xr + RP - RB, dy = py;
        const K = LB * LB - zr * zr - LA * LA - dx * dx - dy * dy;
        const a = -2 * LA * dx, b = 2 * LA * dy, R = Math.hypot(a, b) || 1e-6;
        const ang = Math.atan2(b, a), d = Math.acos(clamp(K / R, -1, 1));
        let th = ang + d; const th2 = ang - d;
        if (Math.cos(th2) > Math.cos(th)) th = th2;
        const ex = RB + LA * Math.cos(th), ey = -LA * Math.sin(th);
        J.set(X + c * RB, Y, Z - s * RB);
        E.set(X + c * ex, Y + ey, Z - s * ex);
        setRod(uppers[i], J, E);
        A.set(P.x + c * RP, P.y, P.z - s * RP);
        const tx = s * 0.05, tz = c * 0.05;
        e1.set(E.x + tx, E.y, E.z + tz); a1.set(A.x + tx, A.y, A.z + tz);
        e2.set(E.x - tx, E.y, E.z - tz); a2.set(A.x - tx, A.y, A.z - tz);
        setRod(lowers[i * 2], e1, a1); setRod(lowers[i * 2 + 1], e2, a2);
      });
      plat.position.copy(P);
    }
    queue(g, [0, 1.8, 0], 0.55);
    return { g, X, cur: V(X, 1.0, BELT_Z - 0.2), home: V(X, 1.0, BELT_Z - 0.2), p0: V(), grip: 0, gFrom: 0, seq: null, i: 0, t: 0,
      held: null, slots, slot: 0, stack: [], clearAt: 0, solve, lerp: linear, label: V(X - 0.3, 2.15, Z - 0.6) };
  })();
  function deltaBegin(it) {
    const d = delta; it.claimed = true;
    const top = () => V(it.m.position.x, it.m.position.y + 0.03, it.m.position.z);
    d.seq = [
      { d: 0.36, g: 0, track: () => lift(top(), 0.24) },
      { d: 0.16, g: 0, track: top },
      { d: 0.08, g: 1, track: top, end: () => { it.state = 'held'; d.held = it; } },
      { d: 0.16, g: 1, to: () => lift(d.cur, 0.24) },
      { d: 0.34, g: 1, to: () => lift(d.slots[d.slot], 0.27) },
      { d: 0.16, g: 1, to: () => lift(d.slots[d.slot], 0.03) },
      { d: 0.07, g: 0, to: () => d.cur.clone(), start: () => placeOn(d) },
      { d: 0.16, g: 0, to: () => lift(d.cur, 0.22) },
      { d: 0.3, g: 0, to: () => d.home.clone() },
    ];
    d.i = 0; d.t = 0; enter(d);
  }

  /* ---------- 3 · robot SCARA con su ducto de cables, ensambla en una mesa ---------- */
  const scara = (() => {
    const BX = -0.75, BZ = -1.35, A1 = 0.5, A2 = 0.42, H = 1.15, UPY = 1.05, TZt = BZ + 0.7;
    const g = new T.Group(); scene.add(g);
    g.add(mesh(rbox(1.42, 0.06, 0.52, 0.02), M.white, BX, 0.7, TZt));
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => g.add(mesh(rbox(0.05, 0.67, 0.05, 0.012), M.grey, BX + sx * 0.64, 0.335, TZt + sz * 0.2))));
    const PA = V(BX - 0.45, 0.77, TZt), PB = V(BX + 0.45, 0.77, TZt);
    [PA, PB].forEach(p => g.add(mesh(rbox(0.2, 0.04, 0.2, 0.012), M.dark, p.x, 0.75, p.z)));
    g.add(mesh(Cy(0.21, 0.23, 0.08, 36), M.dark, BX, 0.04, BZ));
    g.add(mesh(rbox(0.32, H - 0.14, 0.32, 0.07), M.white, BX, 0.08 + (H - 0.14) / 2, BZ));
    const j1 = new T.Group(); j1.position.set(BX, H, BZ); g.add(j1);
    j1.add(mesh(Cy(0.15, 0.15, 0.12, 36), M.white));
    j1.add(mesh(Cy(0.155, 0.155, 0.02, 36), M.blue, 0, -0.07, 0));
    j1.add(mesh(rbox(A1 + 0.26, 0.12, 0.26, 0.055), M.white, A1 / 2, 0, 0));
    j1.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(-0.06, 0.06, -0.08), V(0.02, 0.44, -0.1), V(A1 * 0.72, 0.44, -0.06), V(A1, 0.15, -0.02)]), 32, 0.022, 8), M.dark));
    const j2 = new T.Group(); j2.position.set(A1, 0.11, 0); j1.add(j2);
    j2.add(mesh(Cy(0.12, 0.12, 0.12, 32), M.white));
    j2.add(mesh(rbox(A2 + 0.22, 0.1, 0.21, 0.045), M.white, A2 / 2, 0, 0));
    j2.add(mesh(Cy(0.075, 0.075, 0.16, 28), M.white, A2, 0.04, 0));
    j2.add(mesh(Cy(0.078, 0.078, 0.02, 28), M.blue, A2, 0.13, 0));
    const quill = mesh(Cy(0.022, 0.022, 0.7, 14), M.steel); quill.position.x = A2; j2.add(quill);
    const tool = new T.Group(); tool.position.x = A2; j2.add(tool);
    tool.add(mesh(Cy(0.055, 0.055, 0.05, 20), M.dark));
    const fa = mesh(rbox(0.022, 0.07, 0.05, 0.008), M.grey, -0.075, -0.05, 0), fb = mesh(rbox(0.022, 0.07, 0.05, 0.008), M.grey, 0.075, -0.05, 0);
    tool.add(fa, fb);
    const piece = mesh(Cy(0.05, 0.05, 0.1, 24), M.blue, PA.x, PA.y + 0.05, PA.z); g.add(piece);
    const s = { g, cur: V(PA.x, UPY, PA.z), p0: V(), grip: 0, gFrom: 0, seq: null, i: 0, t: 0, held: false, src: PA, dst: PB, lerp: linear, label: V(BX, 1.6, BZ) };
    s.solve = () => {
      const t = s.cur, dx = t.x - BX, dz = t.z - BZ;
      const q2 = Math.acos(clamp((dx * dx + dz * dz - A1 * A1 - A2 * A2) / (2 * A1 * A2), -1, 1));
      const q1 = Math.atan2(-dz, dx) - Math.atan2(A2 * Math.sin(q2), A1 + A2 * Math.cos(q2));
      j1.rotation.y = q1; j2.rotation.y = q2;
      const ty = t.y + 0.05 - (H + 0.11);
      tool.position.y = ty; quill.position.y = ty + 0.37;
      const gap = 0.075 - 0.013 * s.grip;
      fa.position.x = -gap; fb.position.x = gap;
      if (s.held) piece.position.copy(t);
    };
    s.cycle = () => {
      const a = s.src, b = s.dst, hold = a.y + 0.05, at = (p, y) => V(p.x, y, p.z);
      s.seq = [
        { d: 0.32, g: 0, to: () => at(a, hold) },
        { d: 0.14, g: 1, to: () => at(a, hold), end: () => { s.held = true; } },
        { d: 0.3, g: 1, to: () => at(a, UPY) },
        { d: 0.8, g: 1, to: () => at(b, UPY) },
        { d: 0.3, g: 1, to: () => at(b, hold) },
        { d: 0.14, g: 0, to: () => at(b, hold), start: () => { s.held = false; piece.position.set(b.x, hold, b.z); } },
        { d: 0.3, g: 0, to: () => at(b, UPY) },
      ];
      s.i = 0; s.t = 0; enter(s);
    };
    s.after = () => { const t = s.src; s.src = s.dst; s.dst = t; s.cycle(); };
    s.cycle();
    queue(g, [0, 1.5, 0], 0.7);
    return s;
  })();

  /* ---------- 4 · robot móvil AMR con lidar que barre 360° ---------- */
  const fanMat = new T.MeshBasicMaterial({ color: lin(0x2563eb), vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false });
  const lidarMat = new T.LineBasicMaterial({ color: lin(0x2563eb), transparent: true, opacity: 0.55 });
  const lidarRing = new T.LineBasicMaterial({ color: lin(0x2563eb), transparent: true, opacity: 0.2 });
  const amr = (() => {
    const g = new T.Group(); scene.add(g);
    g.add(mesh(rbox(0.86, 0.07, 0.6, 0.03), M.dark, 0, 0.08, 0));
    g.add(mesh(rbox(0.82, 0.2, 0.56, 0.08), M.white, 0, 0.2, 0));
    [-1, 1].forEach(sd => g.add(mesh(B(0.5, 0.022, 0.01), M.blue, 0, 0.2, sd * 0.283, false)));
    g.add(mesh(B(0.01, 0.022, 0.36), M.blue, 0.413, 0.2, 0, false));
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => g.add(alongZ(mesh(Cy(0.075, 0.075, 0.06, 24), M.rubber, sx * 0.26, 0.075, sz * 0.29)))));
    g.add(mesh(Cy(0.07, 0.075, 0.07, 28), M.dark, 0.28, 0.335, 0));
    g.add(mesh(rbox(0.42, 0.24, 0.38, 0.035), M.shell, -0.1, 0.42, 0));
    const sweep = new T.Group(); sweep.position.set(0.28, 0.345, 0); g.add(sweep);
    const fanGeo = new T.CircleGeometry(0.95, 20, -0.45, 0.9), nf = fanGeo.attributes.position.count;
    const fanCol = new Float32Array(nf * 4);
    for (let i = 0; i < nf; i++) fanCol.set([1, 1, 1, i ? ((i - 1) / (nf - 2)) * 0.3 : 0.2], i * 4);
    fanGeo.setAttribute('color', new T.BufferAttribute(fanCol, 4));
    const fan = new T.Mesh(fanGeo, fanMat); fan.rotation.x = -Math.PI / 2;
    const rayG = new T.BufferGeometry().setFromPoints([V(0, 0, 0), V(0.95 * Math.cos(0.45), 0, -0.95 * Math.sin(0.45))]);
    const ringPts = [];
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; ringPts.push(V(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95)); }
    sweep.add(fan, new T.Line(rayG, lidarMat), new T.Line(new T.BufferGeometry().setFromPoints(ringPts), lidarRing));
    const XA = -3.2, XB = -0.4, ZA = 2.6, ZB = 2.05, R = (ZA - ZB) / 2, ZC = (ZA + ZB) / 2;
    const Ls = XB - XA, Lc = Math.PI * R, total = 2 * Ls + 2 * Lc;
    function at(s, out) {
      s = ((s % total) + total) % total;
      if (s < Ls) return out.set(XA + s, 0, ZA);
      s -= Ls;
      if (s < Lc) { const a = s / R; return out.set(XB + Math.sin(a) * R, 0, ZC + Math.cos(a) * R); }
      s -= Lc;
      if (s < Ls) return out.set(XB - s, 0, ZB);
      s -= Ls;
      const a = s / R; return out.set(XA - Math.sin(a) * R, 0, ZC - Math.cos(a) * R);
    }
    const o = { g, s: 1.2, label: V(), p: V(), q: V() };
    o.update = (dt) => {
      o.s += dt * 0.6;
      at(o.s, o.p); at(o.s + 0.05, o.q);
      g.position.copy(o.p);
      g.rotation.y = Math.atan2(-(o.q.z - o.p.z), o.q.x - o.p.x);
      sweep.rotation.y += dt * 3.2;
      o.label.set(o.p.x, 0.8, o.p.z);
    };
    o.update(0);
    queue(g, [0, 1.2, 0], 0.85);
    return o;
  })();

  /* ---------- 5 · dron de inventario: patrulla solo o sigue al cursor ---------- */
  const drone = (() => {
    const g = new T.Group(); scene.add(g);
    g.add(mesh(rbox(0.3, 0.09, 0.24, 0.04), M.white));
    g.add(mesh(rbox(0.18, 0.05, 0.15, 0.024), M.shell, -0.01, 0.06, 0));
    g.add(mesh(B(0.012, 0.014, 0.08), M.blue, 0.152, 0.01, 0, false));
    const blades = [];
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      const x = sx * 0.25, z = sz * 0.21;
      const armM = mesh(rbox(Math.hypot(x, z), 0.03, 0.045, 0.012), M.white, x / 2, 0, z / 2);
      armM.rotation.y = -Math.atan2(z, x); g.add(armM);
      g.add(mesh(Cy(0.036, 0.036, 0.06, 18), M.dark, x, 0.02, z));
      g.add(mesh(Cy(0.135, 0.135, 0.004, 36), M.prop, x, 0.057, z, false));
      const bl = mesh(rbox(0.25, 0.008, 0.032, 0.003), M.dark, x, 0.058, z, false); g.add(bl); blades.push(bl);
    });
    g.add(mesh(Cy(0.018, 0.018, 0.05, 10), M.dark, 0.1, -0.07, 0));
    g.add(mesh(new T.SphereGeometry(0.045, 20, 14), M.dark, 0.1, -0.11, 0));
    g.add(alongX(mesh(Cy(0.022, 0.022, 0.012, 18), M.glow, 0.144, -0.11, 0, false)));
    [-1, 1].forEach(sz => {
      [-0.06, 0.06].forEach(x => g.add(mesh(B(0.012, 0.09, 0.012), M.grey, x, -0.08, sz * 0.09)));
      g.add(mesh(rbox(0.22, 0.016, 0.016, 0.007), M.grey, 0, -0.125, sz * 0.09));
    });
    g.scale.setScalar(1.3);
    // follow: el cursor lo guía; fb mezcla la ruta de patrulla con el punto del cursor
    const o = { g, t: 0, label: V(), aim: V(), follow: false, fb: 0, pos: V(0.3, 2.2, -0.55), goal: V(), vx: 0, vz: 0 };
    o.update = (dt) => {
      o.t += dt;
      const t = o.t * 0.32;
      o.goal.set(0.3 + Math.sin(t) * 1.25, 2.2, -0.55 + Math.sin(t * 2) * 0.4);
      o.fb += ((o.follow ? 1 : 0) - o.fb) * (1 - Math.exp(-dt * 2.4));
      if (o.fb > 0.001) o.goal.lerp(o.aim, o.fb);
      const x0 = o.pos.x, z0 = o.pos.z;
      o.pos.lerp(o.goal, 1 - Math.exp(-dt * 4.5));
      if (dt > 0) {
        const k = Math.min(1, dt * 8);
        o.vx += ((o.pos.x - x0) / dt - o.vx) * k;
        o.vz += ((o.pos.z - z0) / dt - o.vz) * k;
      }
      g.position.set(o.pos.x, o.pos.y + Math.sin(o.t * 1.9) * 0.05, o.pos.z);
      g.rotation.y = Math.sin(t) * 0.5;
      g.rotation.x = clamp(o.vz * 0.25, -0.32, 0.32);
      g.rotation.z = clamp(-o.vx * 0.25, -0.32, 0.32);
      blades.forEach((b, i) => { b.rotation.y += dt * (i % 2 ? 34 : -34); });
      o.label.set(g.position.x, g.position.y + 0.32, g.position.z);
    };
    o.update(0);
    queue(g, [0, 1.5, 0], 1.0);
    return o;
  })();

  // Cono de escaneo del dron hacia el piso, con su huella
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const conePos = new Float32Array(16 * 3);
  const coneGeo = new T.BufferGeometry();
  coneGeo.setAttribute('position', new T.BufferAttribute(conePos, 3));
  const coneMat = new T.LineBasicMaterial({ color: lin(0x2563eb), transparent: true, opacity: 0.45, depthWrite: false });
  const cone = new T.LineSegments(coneGeo, coneMat);
  cone.frustumCulled = false;
  const spotMat = new T.MeshBasicMaterial({ color: lin(0x2563eb), transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide });
  const spot = new T.Mesh(new T.PlaneGeometry(1, 1), spotMat);
  spot.rotation.x = -Math.PI / 2;
  scene.add(cone, spot);
  function updateCone() {
    const p = drone.g.position, s = 0.24 + Math.sin(drone.t * 2.2) * 0.03, top = p.y - 0.14, fy = 0.012;
    let k = 0;
    const put = (x, y, z) => { conePos[k++] = x; conePos[k++] = y; conePos[k++] = z; };
    CORNERS.forEach(([a, b], i) => {
      const [c, d] = CORNERS[(i + 1) % 4];
      put(p.x, top, p.z); put(p.x + a * s, fy, p.z + b * s);
      put(p.x + a * s, fy, p.z + b * s); put(p.x + c * s, fy, p.z + d * s);
    });
    coneGeo.attributes.position.needsUpdate = true;
    spot.position.set(p.x, fy, p.z);
    spot.scale.set(2 * s, 2 * s, 1);
  }

  // Estelas: últimas posiciones de cada herramienta (se dibujan en la capa 2D)
  const TRAIL_N = 34, trails = [];
  function makeTrail(get) {
    const pos = new Float32Array(TRAIL_N * 3);
    trails.push({ pos, get, reset() { const p = get(); for (let i = 0; i < TRAIL_N; i++) pos.set([p.x, p.y, p.z], i * 3); } });
  }
  [() => arm.cur, () => delta.cur, () => scara.cur, () => drone.g.position].forEach(makeTrail);
  let trailClock = 0;
  function updateTrails(dt) {
    trailClock += dt;
    const push = trailClock >= 1 / 24;
    if (push) trailClock = Math.min(trailClock - 1 / 24, 1 / 24);
    trails.forEach(o => {
      const p = o.get();
      if (push) o.pos.copyWithin(3, 0, (TRAIL_N - 1) * 3);
      o.pos[0] = p.x; o.pos[1] = p.y; o.pos[2] = p.z;
    });
  }

  /* ---------- simulación ---------- */
  function step(dt) {
    simT += dt;
    slatShift = (slatShift + SPEED * dt) % (X1 - X0);
    spawnClock -= dt;
    if (spawnClock <= 0) { spawn(); spawnClock += INTERVAL; }
    for (const it of items) {
      if (it.state !== 'belt') continue;
      it.m.position.x += SPEED * dt;
      const x = it.m.position.x;
      // aparece al inicio de la banda y se desvanece al final
      it.m.scale.setScalar(Math.max(0.001, Math.min(easeOut(clamp01((simT - it.born) / 0.4)), clamp01((X1 - 0.08 - x) / 0.3))));
      if (!it.claimed) {
        if (it.kind === 'cube' && !arm.seq && x >= arm.pickX - 0.75 && x <= arm.pickX + 0.25) armBegin(it);
        else if (it.kind === 'disc' && !delta.seq && x >= delta.X - 0.4 && x <= delta.X + 0.15) deltaBegin(it);
      }
      if (x > X1 - 0.08) it.state = 'gone';
    }
    for (let i = items.length - 1; i >= 0; i--) if (items[i].state === 'gone') { scene.remove(items[i].m); items.splice(i, 1); }
    run(arm, dt); armSolve();
    run(delta, dt); delta.solve(delta.cur);
    if (delta.held) delta.held.m.position.set(delta.cur.x, delta.cur.y - 0.03, delta.cur.z);
    run(scara, dt); scara.solve();
    clearStack(arm); clearStack(delta);
    amr.update(dt); drone.update(dt);
    updateCone(); updatePlan(); updateTrails(dt);
  }

  // Arranca con la línea ya en marcha (con movimiento reducido, las estelas quedan como una foto de larga exposición)
  for (let i = 0; i < 26 * 30; i++) step(1 / 30);
  updateSlats();
  intro.forEach(it => it.p0.copy(it.obj.position));
  if (!reduce) trails.forEach(o => o.reset());

  // Ensamble de entrada: las piezas bajan a su lugar mientras la cámara gira y se acerca
  const INTRO = intro.reduce((m, it) => Math.max(m, it.delay), 0) + 0.9;
  let introT = reduce ? INTRO : -0.3;
  const callWrap = document.getElementById('callouts');
  function applyIntro() {
    const show = introT >= INTRO - 0.45;
    items.forEach(c => { c.m.visible = show; });
    [arm, delta].forEach(r => r.stack.forEach(c => { c.m.visible = show; }));
    planLine.visible = cone.visible = spot.visible = show;
    if (callWrap) callWrap.style.opacity = show ? '1' : '0';
    intro.forEach(it => {
      const k = easeOut(clamp01((introT - it.delay) / 0.9));
      it.obj.position.copy(it.p0).addScaledVector(it.off, 1 - k);
    });
  }
  applyIntro();

  /* ---------- etiquetas numeradas ---------- */
  const calls = [
    [1, 'Brazo de 6 ejes', '6 ejes', () => arm.label],
    [2, 'Robot delta', 'Delta', () => delta.label],
    [3, 'Robot SCARA', 'SCARA', () => scara.label],
    [4, 'Robot móvil AMR', 'AMR', () => amr.label],
    [5, 'Dron de inventario', 'Dron', () => drone.label],
  ].map(([n, t, s, p]) => {
    const el = document.createElement('span');
    el.className = 'callout';
    if (callWrap) callWrap.appendChild(el);
    return { el, p, n, t, s };
  });
  const measureCalls = () => calls.forEach(c => { c.w = c.el.offsetWidth || 30; c.h = c.el.offsetHeight || 29; });
  const labelCalls = () => { calls.forEach(c => { c.el.innerHTML = `<i>${c.n}</i><span class="cl-l">${tr(c.t)}</span><span class="cl-s">${tr(c.s)}</span>`; }); measureCalls(); };
  labelCalls();
  const pv = V();
  let cw = 1, ch = 1;
  // Cada etiqueta va sobre su robot; si choca con otra, sube y su línea guía se alarga hasta el robot
  function placeCalls(snap) {
    calls.forEach(c => {
      pv.copy(c.p()).project(cam);
      c.x = ((pv.x + 1) / 2) * cw - 13;
      c.y = ((1 - pv.y) / 2) * ch - c.h - 14;
    });
    const done = [];
    calls.slice().sort((a, b) => b.y - a.y).forEach(c => {
      let y = c.y;
      for (let k = 0; k < 5; k++) {
        const o = done.find(d => c.x < d.x + d.w + 6 && c.x + c.w + 6 > d.x && y < d.ty + d.h + 5 && y + c.h + 5 > d.ty);
        if (!o) break;
        y = o.ty - c.h - 5;
      }
      c.ty = Math.max(2, y);
      done.push(c);
    });
    calls.forEach(c => {
      const want = c.y - c.ty;
      c.lift = snap || c.lift == null ? want : c.lift + (want - c.lift) * 0.14;
      c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${(c.y - c.lift).toFixed(1)}px)`;
      const lead = (15 + c.lift).toFixed(0);
      if (lead !== c.lead) { c.lead = lead; c.el.style.setProperty('--lead', lead + 'px'); }
    });
  }

  /* ---------- visión artificial: cajas de detección, etiquetas y estelas en una capa 2D ---------- */
  const vis = document.getElementById('vision');
  const vctx = vis && vis.getContext('2d');
  const HALF = { cube: [CUBE / 2, CUBE / 2, CUBE / 2], disc: [0.12, 0.03, 0.12] };
  let NAMES = {}, FONT = '', VC = {}, visCount = 0;
  const relabel = () => { NAMES = { cube: tr('cubo'), disc: tr('disco') }; FONT = '500 10px ' + (tok('--f-mono') || 'monospace'); };
  relabel();
  // Colores que dependen del tema (líneas de IA, piso, sombras)
  function paint() {
    const dark = isDark(), ai = AI_HEX();
    VC = dark
      ? { line: '#8fb2f6', fill: 'rgba(143,178,246,.08)', chip: 'rgba(24,28,34,.92)', chipLine: 'rgba(236,237,239,.16)', ink: '#ecedef', trail: '143,178,246' }
      : { line: '#2563eb', fill: 'rgba(37,99,235,.07)', chip: 'rgba(255,255,255,.95)', chipLine: 'rgba(15,23,42,.12)', ink: '#0f172a', trail: '37,99,235' };
    gridU.uColor.value.set(ai);
    gridU.uAlpha.value = dark ? 0.75 : 1;
    shadowMat.opacity = dark ? 0.4 : 0.2;
    hemi.groundColor.copy(lin(dark ? 0x5b6575 : 0xa9b5c7));
    [planMat, coneMat, spotMat, fanMat, lidarMat, lidarRing].forEach(m => m.color.copy(lin(ai)));
  }
  paint();
  function rr(x, y, w, h, r) {
    vctx.beginPath();
    vctx.moveTo(x + r, y); vctx.arcTo(x + w, y, x + w, y + h, r); vctx.arcTo(x + w, y + h, x, y + h, r);
    vctx.arcTo(x, y + h, x, y, r); vctx.arcTo(x, y, x + w, y, r); vctx.closePath();
  }
  const vp = V(), tsx = new Float32Array(TRAIL_N), tsy = new Float32Array(TRAIL_N);
  function drawVision() {
    if (!vctx) return;
    vctx.clearRect(0, 0, cw, ch);
    visCount = 0;
    if (introT < INTRO - 0.45) return;
    // estelas: trazo azul que se adelgaza y se desvanece hacia la cola
    vctx.lineCap = 'round';
    trails.forEach(o => {
      for (let i = 0; i < TRAIL_N; i++) {
        vp.set(o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2]).project(cam);
        tsx[i] = ((vp.x + 1) / 2) * cw; tsy[i] = ((1 - vp.y) / 2) * ch;
      }
      for (let i = 0; i < TRAIL_N - 1; i++) {
        if (Math.abs(tsx[i] - tsx[i + 1]) + Math.abs(tsy[i] - tsy[i + 1]) < 0.4) continue;
        const f = 1 - i / (TRAIL_N - 1);
        vctx.strokeStyle = `rgba(${VC.trail},${(Math.pow(f, 1.4) * 0.7).toFixed(3)})`;
        vctx.lineWidth = 0.6 + 2 * f;
        vctx.beginPath(); vctx.moveTo(tsx[i], tsy[i]); vctx.lineTo(tsx[i + 1], tsy[i + 1]); vctx.stroke();
      }
    });
    vctx.lineCap = 'butt';
    const labels = cw >= 460, taken = [];
    vctx.font = FONT;
    vctx.textBaseline = 'middle';
    for (const it of items) {
      const p = it.m.position;
      if (p.x < X0 + 0.5 || p.x > X1 - 0.35) continue;
      const [hx, hy, hz] = HALF[it.kind];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        vp.set(p.x + (i & 1 ? hx : -hx), p.y + (i & 2 ? hy : -hy), p.z + (i & 4 ? hz : -hz)).project(cam);
        const sx = ((vp.x + 1) / 2) * cw, sy = ((1 - vp.y) / 2) * ch;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      if (it.seen == null) it.seen = simT;
      visCount++;
      // la caja se cierra sobre la pieza al detectarla
      const k = reduce ? 1 : easeOut(clamp01((simT - it.seen) / 0.45));
      const gap = 4 + (1 - k) * 16;
      const bx = Math.round(x0 - gap) + 0.5, by = Math.round(y0 - gap) + 0.5;
      const bw = Math.round(x1 - x0 + gap * 2), bh = Math.round(y1 - y0 + gap * 2);
      const L = Math.max(5, Math.min(10, bw * 0.32, bh * 0.32));
      vctx.globalAlpha = k;
      vctx.fillStyle = VC.fill;
      vctx.fillRect(bx, by, bw, bh);
      vctx.strokeStyle = VC.line;
      vctx.lineWidth = it.claimed ? 2 : 1.4;
      vctx.beginPath();
      vctx.moveTo(bx, by + L); vctx.lineTo(bx, by); vctx.lineTo(bx + L, by);
      vctx.moveTo(bx + bw - L, by); vctx.lineTo(bx + bw, by); vctx.lineTo(bx + bw, by + L);
      vctx.moveTo(bx + bw, by + bh - L); vctx.lineTo(bx + bw, by + bh); vctx.lineTo(bx + bw - L, by + bh);
      vctx.moveTo(bx + L, by + bh); vctx.lineTo(bx, by + bh); vctx.lineTo(bx, by + bh - L);
      vctx.stroke();
      if (!labels) continue;
      // etiqueta en píldora: punto (o rombo si un robot ya la eligió), clase y confianza
      const conf = Math.min(0.99, it.conf + Math.sin(Math.floor(simT * 3) * 1.7 + it.id) * 0.012);
      const txt = NAMES[it.kind] + ' ' + conf.toFixed(2);
      const tw = Math.ceil(vctx.measureText(txt).width) + 26;
      const lx = Math.min(Math.round(bx - 1), cw - tw - 2), ly0 = by - 25 < 2 ? Math.round(by + bh + 4) : Math.round(by - 24);
      let ly = ly0;
      for (let t = 0; t < 4; t++) {
        const o = taken.find(r => lx < r[0] + r[2] && lx + tw > r[0] && ly < r[1] + 21 && ly + 21 > r[1]);
        if (!o) break;
        ly = o[1] - 22;
      }
      taken.push([lx, ly, tw]);
      if (ly !== ly0) { vctx.fillStyle = VC.line; vctx.fillRect(lx + 10, ly + 19, 1, Math.max(0, by - ly - 19)); }
      vctx.shadowColor = 'rgba(15,23,42,.18)'; vctx.shadowBlur = 8; vctx.shadowOffsetY = 2;
      rr(lx, ly, tw, 19, 9.5);
      vctx.fillStyle = VC.chip; vctx.fill();
      vctx.shadowColor = 'transparent'; vctx.shadowBlur = 0; vctx.shadowOffsetY = 0;
      vctx.strokeStyle = VC.chipLine; vctx.lineWidth = 1; vctx.stroke();
      vctx.fillStyle = VC.line;
      if (it.claimed) { vctx.beginPath(); vctx.moveTo(lx + 11, ly + 5.5); vctx.lineTo(lx + 15, ly + 9.5); vctx.lineTo(lx + 11, ly + 13.5); vctx.lineTo(lx + 7, ly + 9.5); vctx.closePath(); vctx.fill(); }
      else { vctx.beginPath(); vctx.arc(lx + 11, ly + 9.5, 3, 0, Math.PI * 2); vctx.fill(); }
      vctx.fillStyle = VC.ink;
      vctx.fillText(txt, lx + 19, ly + 10);
    }
    vctx.globalAlpha = 1;
  }

  /* ---------- cámara isométrica: entra desde arriba, gira y se acerca; paralaje con el cursor ---------- */
  let aspect = 1.3, px = 0, py = 0, tx = 0, ty = 0;
  const AZ = -0.7, EL = 0.62, CAM = INTRO + 0.9;
  let camT = reduce ? CAM : -0.3;
  function size() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    cw = r.width; ch = r.height; aspect = r.width / r.height;
    const hh = Math.max(2.95, 3.05 / aspect);
    // en pantallas angostas la escena baja un poco para dejar libre la tarjeta del HUD
    const oy = aspect < 1 ? hh * 0.15 : aspect < 1.2 ? hh * 0.1 : 0;
    cam.left = -hh * aspect; cam.right = hh * aspect; cam.top = hh + oy; cam.bottom = -hh + oy;
    cam.updateProjectionMatrix();
    measureCalls();
    if (vctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      vis.width = Math.round(r.width * dpr); vis.height = Math.round(r.height * dpr);
      vctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  function view(time) {
    px += (tx - px) * 0.05; py += (ty - py) * 0.05;
    const k = Math.pow(1 - clamp01(camT / CAM), 4);
    const az = AZ + px * 0.1 + (reduce ? 0 : Math.sin(time * 0.1) * 0.04) - k * 0.6;
    const el = EL - py * 0.04 + k * 0.3;
    const d = 40;
    cam.position.set(target.x + d * Math.cos(el) * Math.sin(az), target.y + d * Math.sin(el), target.z + d * Math.cos(el) * Math.cos(az));
    cam.lookAt(target);
    const z = 1 - k * 0.3;
    if (Math.abs(cam.zoom - z) > 1e-4) { cam.zoom = z; cam.updateProjectionMatrix(); }
  }

  // Cursor: paralaje, el dron lo sigue a 2.1 de altura y la cuadrícula se ilumina debajo
  const caster = new T.Raycaster(), ndc = new T.Vector2(), flyPlane = new T.Plane(V(0, 1, 0), -2.1), floorPlane = new T.Plane(V(0, 1, 0), 0), hit = V();
  let touchUntil = 0, hover = false;
  function aimAt(e) {
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    ndc.set(tx, -ty);
    caster.setFromCamera(ndc, cam);
    if (caster.ray.intersectPlane(floorPlane, hit)) gridU.uMouse.value.set(hit.x, hit.z);
    if (!caster.ray.intersectPlane(flyPlane, hit)) return false;
    drone.aim.set(clamp(hit.x, -3.2, 3.2), 2.1, clamp(hit.z, -2.6, 1.8));
    return true;
  }
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && aimAt(e)) { drone.follow = true; hover = true; } });
  stage.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') { drone.follow = false; hover = false; tx = 0; ty = 0; } });
  stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && aimAt(e)) { drone.follow = true; hover = true; touchUntil = performance.now() + 2600; } });

  /* ---------- ciclo de dibujo ---------- */
  const hc = document.getElementById('hudCount'), hv = document.getElementById('hudVis');
  const hud = () => { if (hc) hc.textContent = String(placed).padStart(4, '0'); if (hv) hv.textContent = pad(visCount); };
  let running = false, raf = 0, last = 0, hudT = 0, clock = 0;
  function draw() {
    view(simT);
    renderer.render(scene, cam);
    placeCalls(!running); drawVision();
    stage.classList.add('is-live');
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    clock += dt;
    gridU.uTime.value = clock;
    gridU.uMouseOn.value += ((hover ? 1 : 0) - gridU.uMouseOn.value) * Math.min(1, dt * 5);
    if (camT < CAM) camT += dt;
    if (introT < INTRO) { introT += dt; applyIntro(); }
    else { step(dt); updateSlats(); }
    if (touchUntil && now > touchUntil) { touchUntil = 0; drone.follow = false; hover = false; }
    draw();
    hudT -= dt; if (hudT <= 0) { hud(); hudT = 0.2; }
    if (running) raf = requestAnimationFrame(frame);
  }
  // mientras la tarjeta de presentación está abierta (y mientras sale) la línea espera: así su entrada se ve completa
  // y la salida de la tarjeta no compite por cuadros con la escena 3D
  const held = () => root.classList.contains('intro-on');
  function start() { if (running || reduce || held()) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  size(); draw(); hud();
  document.addEventListener('langchange', () => { labelCalls(); relabel(); if (!running) draw(); });
  const onTheme = () => { paint(); if (!running) draw(); };
  new MutationObserver(onTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onTheme);
  new ResizeObserver(() => { size(); if (!running) draw(); }).observe(stage);
  let inView = true;
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; inView && !document.hidden ? start() : stop(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { inView && !document.hidden ? start() : stop(); });
  document.addEventListener('intro:done', () => { if (inView && !document.hidden) start(); });
})();
