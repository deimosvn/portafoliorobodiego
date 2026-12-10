// Laboratorio de simulación (Physical AI): bípedo, MicroDuck, perro robot y rover en un solo visor 3D.
// Cinemática inversa analítica, marchas por fase, empujones con recuperación (resorte-amortiguador),
// suspensión rocker-bogie sobre terreno, LiDAR, brazo con trayectoria planificada y una cámara a bordo
// con bordes (Sobel) y detecciones proyectadas, como en una tubería de OpenCV. Todo corre en el navegador.
(function simlab() {
  const T = window.THREE;
  const root = document.getElementById('simlab');
  const view = root && root.querySelector('.lab-view');
  const canvas = view && view.querySelector('.lab-gl');
  if (!T || !canvas) return;
  // hasta que la escena se construye, el panel de abajo guarda su lugar (así la página no salta al llegar)
  root.classList.add('lab-wait');
  const I = window.i18n || { t: k => k, tr: s => s, lang: 'es', locale: 'es-MX' };
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LI = { es: 0, en: 1, ja: 2, zh: 3 };
  const say = a => (Array.isArray(a) ? (a[LI[I.lang] || 0] != null ? a[LI[I.lang] || 0] : a[0]) : a);
  const isDark = () => (html.dataset.theme ? html.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = s => s * s * (3 - 2 * s);
  const TAU = Math.PI * 2;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const num = (v, n = 2) => v.toLocaleString(I.locale || 'es-MX', { minimumFractionDigits: n, maximumFractionDigits: n });
  const deg = r => (r * 180) / Math.PI;

  function build() {
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { root.classList.add('no-gl'); return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const ANISO = renderer.capabilities.getMaxAnisotropy();

    /* ---------- materiales: plástico inyectado, aluminio anodizado, hule y vidrio ---------- */
    const lin = hex => new T.Color(hex).convertSRGBToLinear();
    const std = (hex, o) => new T.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness: 0.5, metalness: 0.05 }, o));
    const M = {
      shell: std(0xf2f4f7, { roughness: 0.32 }),
      shell2: std(0xd5dbe3, { roughness: 0.46 }),
      dark: std(0x29303a, { roughness: 0.5, metalness: 0.35 }),
      joint: std(0x39414d, { roughness: 0.36, metalness: 0.65 }),
      alu: std(0xbcc3cd, { roughness: 0.26, metalness: 0.88 }),
      rubber: std(0x15181d, { roughness: 0.93 }),
      blue: std(0x1f56b4, { roughness: 0.34, metalness: 0.12 }),
      orange: std(0xf0862a, { roughness: 0.42 }),
      glass: new T.MeshPhysicalMaterial({ color: lin(0x0a1120), roughness: 0.06, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04 }),
      led: new T.MeshStandardMaterial({ color: lin(0xa8ccff), emissive: lin(0x4f93ff), emissiveIntensity: 2.4, roughness: 0.3 }),
      lens: std(0x04060a, { roughness: 0.04, metalness: 0.5 }),
      gold: std(0xc8a04a, { roughness: 0.28, metalness: 0.92 }),
      solar: std(0x18284a, { roughness: 0.18, metalness: 0.55 }),
      red: new T.MeshBasicMaterial({ color: 0xff4d3d }),
    };

    /* ---------- geometría ---------- */
    const B = (w, h, d) => new T.BoxGeometry(w, h, d);
    const Cy = (rt, rb, h, s = 24) => new T.CylinderGeometry(rt, rb, h, s);
    const Sp = (r, w = 24, h = 16) => new T.SphereGeometry(r, w, h);
    function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = cast; m.receiveShadow = true;
      return m;
    }
    const G = (x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); return g; };
    // Caja con aristas redondeadas (carcasas tipo producto)
    const rcache = {};
    function rbox(w, h, d, b = 0.02) {
      const key = [w, h, d, b].join();
      if (rcache[key]) return rcache[key];
      b = Math.min(b, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
      const sw = w - 2 * b, sh = h - 2 * b, k = Math.min(sw, sh) * 0.2;
      const s = new T.Shape();
      s.moveTo(-sw / 2 + k, -sh / 2);
      s.lineTo(sw / 2 - k, -sh / 2); s.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + k);
      s.lineTo(sw / 2, sh / 2 - k); s.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - k, sh / 2);
      s.lineTo(-sw / 2 + k, sh / 2); s.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - k);
      s.lineTo(-sw / 2, -sh / 2 + k); s.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + k, -sh / 2);
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(d - 2 * b, 0.001), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4 });
      g.center();
      return (rcache[key] = g);
    }
    // Eslabón: caja redondeada colgada de su articulación (el origen queda arriba, el eslabón baja en -Y)
    function link(len, w, d, mat, b = 0.018) {
      const m = mesh(rbox(w, len, d, b), mat, 0, -len / 2, 0);
      return m;
    }
    // Motor de la articulación: cilindro con su eje en Z (eje lateral del robot)
    function servo(r, len, mat = M.joint) { const m = mesh(Cy(r, r, len, 28), mat); m.rotation.x = Math.PI / 2; return m; }
    const UPV = V(0, 1, 0), tmp = V();
    function setRod(m, a, b) {
      tmp.subVectors(b, a);
      const L = tmp.length() || 1e-6;
      m.position.addVectors(a, b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UPV, tmp.multiplyScalar(1 / L));
      m.scale.set(1, L, 1);
    }
    // Ejes RGB de un marco TF (como en RViz)
    function axes(s = 0.12) {
      const g = new T.Group(), mk = (c, x, y, z) => { const ge = new T.BufferGeometry().setFromPoints([V(), V(x, y, z)]); g.add(new T.Line(ge, new T.LineBasicMaterial({ color: c, depthTest: false, transparent: true }))); };
      mk(0xff3b30, s, 0, 0); mk(0x34c759, 0, s, 0); mk(0x0a84ff, 0, 0, s);
      g.renderOrder = 10; g.visible = false;
      return g;
    }

    /* ---------- ruido para el terreno ---------- */
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    function vnoise(x, z) {
      const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
      const u = smooth(xf), w = smooth(zf);
      return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), w);
    }
    const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, z * 4.3) * 0.17;

    /* ---------- escena, luces y mapa de entorno ---------- */
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(36, 16 / 9, 0.04, 140);
    const hemi = new T.HemisphereLight(0xffffff, 0x7d8696, 0.5);
    const sun = new T.DirectionalLight(0xffffff, 1.75);
    const SM = (window.innerWidth || 1200) < 760 ? 1024 : 2048;
    sun.castShadow = true;
    sun.shadow.mapSize.set(SM, SM);
    Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 0.5, far: 30 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.015;
    const rim = new T.DirectionalLight(0xdfe8ff, 0.45);
    scene.add(hemi, sun, sun.target, rim);

    // Estudio fotográfico procedural para los reflejos (softboxes sobre un domo degradado)
    function studio(top, bottom, boxes) {
      const s = new T.Scene();
      // Domo con degradado por vértices: un material estándar, para que el PMREM codifique bien la luz
      const g = new T.SphereGeometry(30, 32, 16), p = g.attributes.position, col = new Float32Array(p.count * 3);
      const a = lin(top), b = lin(bottom), c = new T.Color();
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / 30, k = clamp((y + 0.25) / 0.85, 0, 1);
        c.copy(b).lerp(a, smooth(k));
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, depthWrite: false })));
      boxes.forEach(([w, h, x, y, z, k]) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
      });
      return s;
    }
    const pmrem = new T.PMREMGenerator(renderer);
    const ENV = {
      lab: pmrem.fromScene(studio(0xffffff, 0x8f98a6, [[14, 5, 0, 16, 4, 5], [6, 10, -16, 6, -4, 3], [8, 6, 14, 8, -8, 2.2]]), 0.035).texture,
      mars: pmrem.fromScene(studio(0xf3d2b0, 0x7a4b33, [[16, 6, -6, 15, 6, 4.2], [6, 8, 15, 5, -6, 1.6]]), 0.035).texture,
    };
    pmrem.dispose();

    /* ---------- mundo 1: laboratorio con piso de rejilla, conos, cajas y marcadores ArUco ---------- */
    const lab = new T.Group(), mars = new T.Group();
    scene.add(lab, mars);
    function gridTex() {
      const c = document.createElement('canvas'); c.width = c.height = 512;
      const x = c.getContext('2d');
      x.fillStyle = '#a9b0bb'; x.fillRect(0, 0, 512, 512);
      // ligera variación del concreto pulido
      for (let i = 0; i < 2200; i++) { const v = 158 + Math.random() * 30 | 0; x.fillStyle = `rgba(${v},${v + 3},${v + 8},.2)`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
      x.strokeStyle = 'rgba(40,52,70,.2)'; x.lineWidth = 1;
      for (let i = 0; i <= 512; i += 64) { x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, 512); x.stroke(); x.beginPath(); x.moveTo(0, i + 0.5); x.lineTo(512, i + 0.5); x.stroke(); }
      x.strokeStyle = 'rgba(31,86,180,.42)'; x.lineWidth = 2;
      x.strokeRect(1, 1, 510, 510);
      const t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(30, 30); t.anisotropy = ANISO; t.encoding = T.sRGBEncoding;
      return t;
    }
    const floorMat = new T.MeshStandardMaterial({ map: gridTex(), roughness: 0.78, metalness: 0.02, envMapIntensity: 0.25 });
    const floor = mesh(new T.PlaneGeometry(60, 60), floorMat, 0, 0, 0, false);
    floor.rotation.x = -Math.PI / 2;
    lab.add(floor);

    // Objetos que la cámara a bordo puede detectar: { obj, label, world }
    const targets = [];
    const LBL = {
      cone: ['cono', 'cone', 'コーン', '锥桶'], box: ['caja', 'crate', '箱', '箱子'], aruco: ['ArUco', 'ArUco', 'ArUco', 'ArUco'],
      rock: ['roca', 'rock', '岩', '岩石'], sample: ['muestra', 'sample', 'サンプル', '样本'], step: ['escalón', 'step', '段差', '台阶'],
    };
    function cone(x, z) {
      const g = G(x, 0, z);
      g.add(mesh(B(0.3, 0.03, 0.3), M.dark, 0, 0.015, 0));
      g.add(mesh(Cy(0.025, 0.13, 0.46, 28), M.orange, 0, 0.26, 0));
      g.add(mesh(Cy(0.06, 0.085, 0.09, 28), M.shell, 0, 0.27, 0));
      lab.add(g); targets.push({ obj: g, label: 'cone', world: 'lab' });
    }
    function crate(x, z, r, s = 0.5) {
      const g = G(x, 0, z); g.rotation.y = r;
      g.add(mesh(rbox(s, s * 0.8, s * 0.7, 0.025), M.shell2, 0, s * 0.4, 0));
      g.add(mesh(rbox(s * 1.02, 0.05, s * 0.72, 0.012), M.blue, 0, s * 0.8, 0));
      g.add(mesh(B(s * 0.36, 0.06, 0.02), M.dark, 0, s * 0.55, s * 0.36));
      lab.add(g); targets.push({ obj: g, label: 'box', world: 'lab', s });
    }
    function arucoTex(id) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#000'; x.fillRect(32, 32, 192, 192);
      // patrón de 4×4 bits determinista para cada id
      for (let i = 0; i < 16; i++) if (hash(id * 7.1, i * 3.3) > 0.5) { x.fillStyle = '#fff'; x.fillRect(64 + (i % 4) * 32, 64 + ((i / 4) | 0) * 32, 32, 32); }
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = ANISO;
      return t;
    }
    function aruco(x, z, r, id) {
      const g = G(x, 0, z); g.rotation.y = r;
      g.add(mesh(Cy(0.02, 0.02, 1.0, 12), M.alu, 0, 0.5, 0));
      g.add(mesh(B(0.36, 0.02, 0.36), M.dark, 0, 0.01, 0));
      g.add(mesh(B(0.42, 0.42, 0.02), M.shell, 0, 1.15, 0));
      const face = mesh(new T.PlaneGeometry(0.36, 0.36), new T.MeshStandardMaterial({ map: arucoTex(id), roughness: 0.6 }), 0, 1.15, 0.011, false);
      g.add(face);
      lab.add(g); targets.push({ obj: g, label: 'aruco', id, world: 'lab' });
    }
    // Escalones de prueba para el perro robot
    function step(x, z, r, h) {
      const g = G(x, 0, z); g.rotation.y = r;
      g.add(mesh(rbox(0.7, h, 0.5, 0.01), M.shell2, 0, h / 2, 0));
      g.add(mesh(B(0.7, 0.004, 0.06), M.orange, 0, h + 0.002, 0.22, false));
      lab.add(g); targets.push({ obj: g, label: 'step', world: 'lab' });
    }
    [[3.9, 0.6], [-1.2, 3.8], [-3.6, -1.6], [1.6, -3.7], [5.3, 4.2], [-5.6, 2.8]].forEach(([x, z]) => cone(x, z));
    [[4.4, -2.4, 0.4], [-4.4, 1.0, -0.2], [0.6, 4.6, 0.9], [-2.2, -4.5, 0.15], [6.1, -0.6, 0.7]].forEach(([x, z, r], i) => crate(x, z, r, i % 2 ? 0.42 : 0.55));
    aruco(2.2, 2.6, -2.3, 7); aruco(-2.6, -2.4, 0.9, 23); aruco(-0.2, -4.4, 0.2, 42);
    step(3.5, -1.7, 0.45, 0.06); step(-3.6, 2.4, -0.55, 0.08);

    /* ---------- mundo 2: patio marciano con terreno, rocas y muestras ---------- */
    const terrainH = (x, z) => {
      const ridge = fbm(x * 0.22 + 11, z * 0.22 - 7) * 0.9 - 0.42;
      const fine = (vnoise(x * 1.9, z * 1.9) - 0.5) * 0.05;
      return ridge * 0.55 + fine;
    };
    {
      const g = new T.PlaneGeometry(44, 44, 176, 176);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
      const sand = lin(0xc2825a), dust = lin(0xd7a57c), dark = lin(0x8a5036);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = terrainH(x, z);
        p.setY(i, y);
        const n = fbm(x * 0.9 + 3, z * 0.9);
        c.copy(sand).lerp(dust, clamp((y + 0.15) * 2.2, 0, 1)).lerp(dark, clamp((n - 0.55) * 1.6, 0, 0.6));
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      g.computeVertexNormals();
      const ground = mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }), 0, 0, 0, false);
      mars.add(ground);
    }
    // Ruta del rover: elipse que Nav2 recorre; las rocas grandes se colocan lejos de ella
    const PATH = { a: 4.6, b: 3.2 };
    const pathAt = u => V(Math.cos(u) * PATH.a, 0, Math.sin(u) * PATH.b);
    const rocks = [];
    function rock(x, z, s, stretch = 1) {
      const g = new T.IcosahedronGeometry(s, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 0.78 + hash(p.getX(i) * 9 + x, p.getZ(i) * 9 + z) * 0.38;
        p.setXYZ(i, p.getX(i) * k * stretch, p.getY(i) * k * 0.72, p.getZ(i) * k);
      }
      g.computeVertexNormals();
      const m = mesh(g, std(0x7c4a33, { roughness: 0.9, flatShading: true }), x, terrainH(x, z) + s * 0.3, z);
      m.rotation.y = hash(x, z) * TAU;
      mars.add(m);
      rocks.push({ x, z, r: s * stretch * 0.95, m });
      return m;
    }
    for (let i = 0; i < 46; i++) {
      const u = hash(i, 1.7) * TAU, off = (hash(i, 9.1) - 0.5) * 2;
      const k = 1 + (Math.abs(off) < 0.35 ? 0.35 * Math.sign(off || 1) : off) * 0.42;
      const x = Math.cos(u) * PATH.a * k, z = Math.sin(u) * PATH.b * k;
      const s = 0.08 + hash(i, 4.4) * (i < 14 ? 0.32 : 0.14);
      const m = rock(x, z, s, 1 + hash(i, 2.2) * 0.5);
      if (s > 0.2) targets.push({ obj: m, label: 'rock', world: 'mars' });
    }
    // Muestras con bandera naranja donde el rover se detiene a recoger
    const SAMPLES = [0.9, 3.6].map(u => {
      const c = pathAt(u), n = V(Math.cos(u) / PATH.a, 0, Math.sin(u) / PATH.b).normalize();
      const pos = c.clone().addScaledVector(n, 0.92);
      const g = G(pos.x, terrainH(pos.x, pos.z), pos.z);
      const stone = mesh(new T.DodecahedronGeometry(0.05, 0), std(0x5d3a2a, { roughness: 0.85, flatShading: true }), 0, 0.035, 0);
      g.add(stone);
      g.add(mesh(Cy(0.005, 0.005, 0.42, 8), M.alu, -0.12, 0.21, 0));
      const flag = mesh(B(0.11, 0.07, 0.004), M.orange, -0.065, 0.38, 0); g.add(flag);
      mars.add(g); targets.push({ obj: g, label: 'sample', world: 'mars' });
      return { u, g, stone, pos };
    });

    /* ---------- locomoción: fases, trayectorias de pie, IK y empujones ---------- */
    // Pie según su fase: en apoyo se desliza hacia atrás a la velocidad del cuerpo; en vuelo sigue una cicloide
    function footPath(p, duty, d, h) {
      if (p < duty) return [d / 2 - (d * p) / duty, 0, true];
      const s = (p - duty) / (1 - duty);
      return [-d / 2 + d * (s - Math.sin(TAU * s) / TAU), h * Math.sin(Math.PI * s), false];
    }
    // IK analítica de dos eslabones en el plano sagital (dx adelante, dy arriba).
    // knee = 1: rodilla hacia adelante (humano); knee = -1: hacia atrás (digitígrado, como aves y cuadrúpedos)
    function ik2(dx, dy, L1, L2, knee) {
      const D = clamp(Math.hypot(dx, dy), 1e-4, L1 + L2 - 1e-4);
      const a = Math.atan2(dx, -dy);
      const b = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
      const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
      return knee > 0 ? [a + b, -bend] : [a - b, bend];
    }
    // Perturbación del tronco: resorte-amortiguador que el controlador lleva de vuelta a cero
    const spring = (k, c) => ({ x: 0, v: 0, step(dt) { this.v += (-k * this.x - c * this.v) * dt; this.x += this.v * dt; } });
    const arrow = new T.ArrowHelper(V(0, 0, 1), V(), 0.55, 0xff4d3d, 0.14, 0.09);
    arrow.visible = false;
    [arrow.line.material, arrow.cone.material].forEach(m => { m.depthTest = false; m.transparent = true; });
    arrow.renderOrder = 12;
    scene.add(arrow);
    let arrowT = 0;
    const qa = new T.Quaternion(), qb = new T.Quaternion(), eul = new T.Euler(), wp = V();

    const robots = {};
    function base(id, world, o) {
      const r = Object.assign({ id, world, g: new T.Group(), t: 0.3, theta: 0, frames: [], px: spring(26, 6.5), pz: spring(32, 7.2), contacts: [], joints: [] }, o);
      r.g.visible = false;
      scene.add(r.g);
      r.cam = new T.PerspectiveCamera(64, 16 / 9, 0.03, 30);
      r.cam.rotation.order = 'YXZ';
      robots[id] = r;
      return r;
    }
    // Avanza sobre un círculo de radio R (sentido antihorario); el eje +X local apunta en la dirección de avance
    function walkCircle(r, R, v, dt) {
      r.theta += (v / R) * dt;
      const c = Math.cos(r.theta), s = Math.sin(r.theta);
      r.g.position.set(R * c, 0, R * s);
      r.g.rotation.y = Math.atan2(-c, -s);
    }
    // Inclinación del tronco respecto al marco del robot, como la reportaría una IMU
    function imu(r, part) {
      part.getWorldQuaternion(qb);
      qa.copy(r.g.quaternion).invert().multiply(qb);
      eul.setFromQuaternion(qa, 'XZY');
      return { roll: eul.x, pitch: eul.z };
    }
    function push(r) {
      const a = Math.random() * TAU, k = r.pushK || 1;
      r.px.v += Math.cos(a) * 0.5 * k;
      r.pz.v += Math.sin(a) * 0.9 * k;
      const dir = V(Math.cos(a), 0, Math.sin(a)).applyQuaternion(r.g.quaternion).normalize();
      r.core.getWorldPosition(wp);
      arrow.setLength(0.5 * (r.scale || 1), 0.14 * (r.scale || 1), 0.09 * (r.scale || 1));
      arrow.setDirection(dir);
      arrow.position.copy(wp).addScaledVector(dir, -0.56 * (r.scale || 1));
      arrow.visible = true; arrowT = 0.5;
    }

    /* ---------- robot 1: humanoide bípedo (19 articulaciones en el modelo) ---------- */
    {
      const r = base('biped', 'lab', { R: 2.4, v: 0.5, dof: 19 });
      const L1 = 0.4, L2 = 0.4, ANK = 0.075, PH = 0.93;
      const pel = new T.Group(); r.g.add(pel); r.core = pel;
      pel.add(mesh(rbox(0.17, 0.12, 0.31, 0.03), M.dark));
      pel.add(mesh(rbox(0.012, 0.03, 0.2, 0.005), M.blue, 0.09, 0, 0, false));
      const waist = G(0, 0.07, 0); pel.add(waist);
      waist.add(mesh(Cy(0.075, 0.085, 0.08, 28), M.joint, 0, 0.02, 0));
      const torso = G(0, 0.08, 0); waist.add(torso);
      torso.add(mesh(rbox(0.22, 0.38, 0.36, 0.06), M.shell, 0, 0.21, 0));
      torso.add(mesh(rbox(0.05, 0.22, 0.25, 0.02), M.dark, 0.1, 0.22, 0));
      torso.add(mesh(rbox(0.01, 0.035, 0.15, 0.004), M.led, 0.127, 0.29, 0, false));
      torso.add(mesh(rbox(0.11, 0.27, 0.27, 0.03), M.shell2, -0.15, 0.21, 0));
      torso.add(mesh(rbox(0.02, 0.2, 0.06, 0.008), M.blue, -0.21, 0.21, 0));
      const neck = G(0, 0.41, 0); torso.add(neck);
      neck.add(mesh(Cy(0.035, 0.04, 0.07, 20), M.joint, 0, 0.03, 0));
      const head = G(0, 0.07, 0); neck.add(head);
      head.add(mesh(rbox(0.17, 0.16, 0.18, 0.055), M.shell, 0, 0.08, 0));
      head.add(mesh(rbox(0.03, 0.075, 0.155, 0.028), M.glass, 0.078, 0.085, 0));
      [-0.035, 0.035].forEach(z => head.add(mesh(Cy(0.011, 0.011, 0.012, 16).rotateZ(Math.PI / 2), M.lens, 0.094, 0.085, z, false)));
      head.add(mesh(Cy(0.008, 0.008, 0.06, 8), M.alu, -0.04, 0.18, 0));
      head.add(r.cam); r.cam.position.set(0.1, 0.085, 0); r.cam.rotation.set(-0.2, -Math.PI / 2, 0);
      function arm(side) {
        const sh = G(0, 0.34, side * 0.218); torso.add(sh);
        sh.add(servo(0.05, 0.075));
        const roll = new T.Group(); sh.add(roll);
        roll.add(link(0.26, 0.08, 0.085, M.shell));
        roll.add(mesh(rbox(0.02, 0.12, 0.05, 0.008), M.blue, 0.042, -0.13, 0));
        const elbow = G(0, -0.26, 0); roll.add(elbow);
        elbow.add(servo(0.04, 0.08));
        elbow.add(link(0.23, 0.066, 0.07, M.shell2));
        elbow.add(mesh(rbox(0.075, 0.085, 0.05, 0.02), M.dark, 0.01, -0.27, 0));
        return { sh, roll, elbow };
      }
      function leg(side) {
        const hip = G(0, -0.05, side * 0.1); pel.add(hip);
        hip.add(servo(0.056, 0.085));
        const roll = new T.Group(); hip.add(roll);
        const pitch = new T.Group(); roll.add(pitch);
        pitch.add(link(L1, 0.105, 0.115, M.shell, 0.03));
        pitch.add(mesh(rbox(0.016, 0.2, 0.07, 0.006), M.blue, 0.055, -0.2, 0));
        const knee = G(0, -L1, 0); pitch.add(knee);
        knee.add(servo(0.052, 0.105));
        knee.add(link(L2, 0.085, 0.095, M.shell2, 0.025));
        const ankle = G(0, -L2, 0); knee.add(ankle);
        ankle.add(servo(0.036, 0.075));
        const aroll = new T.Group(); ankle.add(aroll);
        aroll.add(mesh(rbox(0.27, 0.045, 0.125, 0.016), M.dark, 0.035, -ANK + 0.026, 0));
        aroll.add(mesh(rbox(0.26, 0.012, 0.12, 0.005), M.rubber, 0.035, -ANK + 0.006, 0));
        const tf = axes(0.1); aroll.add(tf); r.frames.push(tf);
        return { roll, pitch, knee, ankle, aroll };
      }
      const arms = [arm(-1), arm(1)], legs = [leg(-1), leg(1)];
      [pel, head].forEach(o => { const tf = axes(0.16); o.add(tf); r.frames.push(tf); });
      r.update = function (dt, run) {
        const Tg = 1.05, duty = 0.6, d = this.v * duty * Tg;
        if (run) this.t += dt;
      walkCircle(this, this.R, this.v, run ? dt : 0);
        this.px.step(dt); this.pz.step(dt);
        const ph = (this.t / Tg) % 1;
        const sway = -0.032 * Math.cos(TAU * (ph - duty / 2)), bob = -0.012 * Math.cos(2 * TAU * ph);
        pel.position.set(this.px.x, PH + bob, sway + this.pz.x);
        const xs = [];
        legs.forEach((lg, i) => {
          const p = (ph + i * 0.5) % 1, [fx, fy, st] = footPath(p, duty, d, 0.085);
          const rl = Math.asin(clamp((sway + this.pz.x) / (L1 + L2), -0.5, 0.5));
          lg.roll.rotation.x = rl; lg.aroll.rotation.x = -rl;
          const [hp, kn] = ik2(fx - this.px.x, (fy + ANK - (PH + bob - 0.05)) / Math.cos(rl), L1, L2, 1);
          lg.pitch.rotation.z = hp; lg.knee.rotation.z = kn; lg.ankle.rotation.z = -(hp + kn);
          this.contacts[i] = st; this.joints[i * 2] = hp; this.joints[i * 2 + 1] = kn;
          xs[i] = fx / (d / 2);
        });
        waist.rotation.y = 0.07 * Math.sin(TAU * ph);
        torso.rotation.x = -this.pz.v * 0.22;
        torso.rotation.z = this.px.v * 0.18;
        arms.forEach((a, i) => {
          a.sh.rotation.z = -0.4 * xs[i] - this.px.v * 0.3;
          a.roll.rotation.x = (i ? -1 : 1) * (0.08 + Math.max(0, (i ? 1 : -1) * this.pz.v) * 0.5);
          a.elbow.rotation.z = 0.34 + 0.12 * Math.max(0, xs[i]);
        });
        neck.rotation.y = 0.32 * Math.sin(this.t * 0.45);
        head.rotation.x = -torso.rotation.x * 0.8;
        this.phase = ph;
        this.tilt = imu(this, torso);
      };
      r.jointNames = ['hip_l', 'knee_l', 'hip_r', 'knee_r'];
    }

    /* ---------- robot 2: MicroDuck, bípedo pequeño con piernas digitígradas y cabeza estabilizada ---------- */
    {
      const r = base('duck', 'lab', { R: 1.5, v: 0.2, dof: 14, scale: 0.45, pushK: 0.32, look: 0 });
      r.px = spring(40, 8); r.pz = spring(46, 8.5);
      const L1 = 0.1, L2 = 0.105, ANK = 0.022, BH = 0.262;
      const bd = new T.Group(); r.g.add(bd); r.core = bd;
      const shell = mesh(Sp(1, 40, 24), M.shell); shell.scale.set(0.15, 0.1, 0.115); bd.add(shell);
      const belly = mesh(Sp(1, 32, 18), M.shell2); belly.scale.set(0.125, 0.07, 0.1); belly.position.y = -0.036; bd.add(belly);
      bd.add(mesh(rbox(0.12, 0.02, 0.085, 0.008), M.dark, -0.01, 0.094, 0));
      bd.add(mesh(rbox(0.05, 0.006, 0.05, 0.002), M.led, -0.01, 0.105, 0, false));
      const tail = mesh(Cy(0.004, 0.04, 0.08, 20), M.shell); tail.rotation.z = 1.05; tail.position.set(-0.165, 0.04, 0); bd.add(tail);
      [-1, 1].forEach(s => { const w = mesh(Sp(1, 24, 14), M.shell2); w.scale.set(0.085, 0.045, 0.02); w.position.set(-0.01, 0.015, s * 0.112); w.rotation.z = -0.25; bd.add(w); });
      const n1 = G(0.11, 0.055, 0); bd.add(n1);
      n1.add(servo(0.022, 0.05));
      n1.add(mesh(rbox(0.036, 0.11, 0.042, 0.014), M.dark, 0, 0.055, 0));
      const n2 = G(0, 0.11, 0); n1.add(n2);
      n2.add(servo(0.02, 0.046));
      const head = new T.Group(); n2.add(head);
      head.add(mesh(rbox(0.1, 0.082, 0.092, 0.032), M.shell, 0.025, 0.034, 0));
      head.add(mesh(rbox(0.012, 0.044, 0.072, 0.006), M.glass, 0.075, 0.04, 0));
      [-0.019, 0.019].forEach(z => head.add(mesh(Sp(0.0085, 16, 10), M.led, 0.081, 0.044, z, false)));
      head.add(mesh(rbox(0.058, 0.015, 0.052, 0.007), M.orange, 0.092, 0.012, 0));
      head.add(r.cam); r.cam.position.set(0.085, 0.04, 0); r.cam.rotation.set(-0.12, -Math.PI / 2, 0);
      function leg(side) {
        const hip = G(0.005, -0.05, side * 0.06); bd.add(hip);
        hip.add(servo(0.02, 0.04));
        const roll = new T.Group(); hip.add(roll);
        const pitch = new T.Group(); roll.add(pitch);
        pitch.add(link(L1, 0.036, 0.04, M.dark, 0.012));
        const knee = G(0, -L1, 0); pitch.add(knee);
        knee.add(servo(0.018, 0.044));
        knee.add(link(L2, 0.03, 0.034, M.shell2, 0.01));
        const ankle = G(0, -L2, 0); knee.add(ankle);
        ankle.add(servo(0.012, 0.03));
        const aroll = new T.Group(); ankle.add(aroll);
        aroll.add(mesh(rbox(0.09, 0.015, 0.062, 0.006), M.orange, 0.022, -ANK + 0.008, 0));
        const tf = axes(0.05); aroll.add(tf); r.frames.push(tf);
        return { roll, pitch, knee, ankle, aroll };
      }
      const legs = [leg(-1), leg(1)];
      [bd, head].forEach(o => { const tf = axes(0.07); o.add(tf); r.frames.push(tf); });
      const tp = V();
      r.update = function (dt, run) {
        const Tg = 0.46, duty = 0.56, d = this.v * duty * Tg;
        if (run) this.t += dt;
      walkCircle(this, this.R, this.v, run ? dt : 0);
        this.px.step(dt); this.pz.step(dt);
        const ph = (this.t / Tg) % 1;
        const sway = -0.011 * Math.cos(TAU * (ph - duty / 2)), bob = -0.004 * Math.cos(2 * TAU * ph);
        const wad = -0.075 * Math.cos(TAU * (ph - duty / 2)) - this.pz.v * 0.6;
        bd.position.set(this.px.x, BH + bob, sway + this.pz.x);
        bd.rotation.x = wad;
        bd.rotation.z = 0.035 * Math.sin(2 * TAU * ph) + this.px.v * 0.5;
        legs.forEach((lg, i) => {
          const p = (ph + i * 0.5) % 1, [fx, fy, st] = footPath(p, duty, d, 0.032);
          const rl = Math.asin(clamp((sway + this.pz.x) / (L1 + L2), -0.6, 0.6));
          lg.roll.rotation.x = rl - wad; lg.aroll.rotation.x = -rl;
          const [hp, kn] = ik2(fx - this.px.x, (fy + ANK - (BH + bob - 0.05)) / Math.cos(rl), L1, L2, -1);
          lg.pitch.rotation.z = hp - bd.rotation.z; lg.knee.rotation.z = kn; lg.ankle.rotation.z = -(hp + kn);
          this.contacts[i] = st; this.joints[i * 2] = hp; this.joints[i * 2 + 1] = kn;
        });
        // La cabeza se queda nivelada (como un ave) y mira el objetivo más cercano que tenga enfrente
        let want = 0.5 * Math.sin(this.t * 0.35), best = 2.4;
        targets.forEach(o => {
          if (o.world !== 'lab') return;
          o.obj.getWorldPosition(tp); this.g.worldToLocal(tp);
          const dist = Math.hypot(tp.x, tp.z), ang = Math.atan2(-tp.z, tp.x);
          if (dist < best && Math.abs(ang) < 1.1) { best = dist; want = ang; }
        });
        this.look = lerp(this.look, clamp(want, -1, 1), Math.min(1, dt * 3));
        n1.rotation.z = -0.22 + 0.06 * Math.sin(2 * TAU * ph);
        n2.rotation.z = -n1.rotation.z - bd.rotation.z;
        n2.rotation.x = -bd.rotation.x;
        head.rotation.y = this.look;
        this.phase = ph;
        this.tilt = imu(this, bd);
      };
      r.jointNames = ['hip_l', 'knee_l', 'hip_r', 'knee_r'];
    }
    /* ---------- LiDAR a 10 Hz: 3D de 16 anillos en el laboratorio (/points) y 2D en Marte (/scan) ---------- */
    const AZ = 360, RINGS = [-15, -13, -11, -9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11, 13, 15].map(d => (d * Math.PI) / 180);
    const RTAN = RINGS.map(Math.tan), RCOS = RINGS.map(Math.cos);
    const SCAN_MAX = AZ * RINGS.length;
    const scanPos = new Float32Array(SCAN_MAX * 3), scanCol = new Float32Array(SCAN_MAX * 3);
    const scanGeo = new T.BufferGeometry();
    scanGeo.setAttribute('position', new T.BufferAttribute(scanPos, 3));
    scanGeo.setAttribute('color', new T.BufferAttribute(scanCol, 3));
    scanGeo.setDrawRange(0, 0);
    const scan = new T.Points(scanGeo, new T.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
    scan.frustumCulled = false; scan.visible = false; scan.renderOrder = 5; scan.layers.set(1);
    scene.add(scan);
    // Geometría que "ve" el LiDAR: cilindros que se afilan (conos, postes) y caras planas (cajas, tableros ArUco)
    const OBST = { lab: [], mars: [] };
    function cyl(o, r0, r1, y0, y1) { OBST.lab.push({ k: 0, x: o.position.x, z: o.position.z, r0, r1, y0, y1, b: Math.max(r0, r1) }); }
    function wall(o, lx, lz, alongZ, hw, y0, y1) {
      const c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y);
      OBST.lab.push({ k: 1, x: o.position.x + lx * c + lz * s, z: o.position.z - lx * s + lz * c, wx: alongZ ? s : c, wz: alongZ ? c : -s, hw, y0, y1, b: hw });
    }
    targets.forEach(t => {
      const o = t.obj;
      if (t.label === 'cone') cyl(o, 0.13, 0.03, 0, 0.49);
      if (t.label === 'aruco') { cyl(o, 0.025, 0.025, 0, 0.94); wall(o, 0, 0, false, 0.21, 0.94, 1.36); }
      if (t.label === 'box') {
        const s = t.s, top = s * 0.83;
        wall(o, 0, s * 0.35, false, s / 2, 0, top); wall(o, 0, -s * 0.35, false, s / 2, 0, top);
        wall(o, s / 2, 0, true, s * 0.35, 0, top); wall(o, -s / 2, 0, true, s * 0.35, 0, top);
      }
    });
    // (las rocas de Marte se agregan con el rover, después de despejar su ruta)
    const lo = V(), near = [], C_NEAR = lin(0x14c8ff), C_FAR = lin(0x6d4bff), pc = new T.Color();
    function put(n, x, y, z, d, range) {
      scanPos[n * 3] = x; scanPos[n * 3 + 1] = y; scanPos[n * 3 + 2] = z;
      pc.copy(C_NEAR).lerp(C_FAR, clamp(d / range, 0, 1));
      scanCol[n * 3] = pc.r; scanCol[n * 3 + 1] = pc.g; scanCol[n * 3 + 2] = pc.b;
    }
    // Primer impacto de un rayo (dirección horizontal dx,dz y pendiente m) contra la geometría cercana
    function cast(dx, dz, m, hmax) {
      let best = hmax;
      for (let j = 0; j < near.length; j++) {
        const o = near[j], qx = o.x - lo.x, qz = o.z - lo.z;
        let t;
        if (o.k === 0) {
          let r = o.b;
          for (let it = 0; it < 2; it++) {
            const b = qx * dx + qz * dz, disc = b * b - (qx * qx + qz * qz - r * r);
            if (disc < 0) { t = -1; break; }
            t = b - Math.sqrt(disc);
            const y = lo.y + t * m;
            if (y < o.y0 || y > o.y1) { t = -1; break; }
            r = lerp(o.r0, o.r1, (y - o.y0) / (o.y1 - o.y0));
          }
        } else {
          const den = dx * o.wz - dz * o.wx;
          if (Math.abs(den) < 1e-6) continue;
          t = (qx * o.wz - qz * o.wx) / den;
          const u = (qx * dz - qz * dx) / den, y = lo.y + t * m;
          if (Math.abs(u) > o.hw || y < o.y0 || y > o.y1) continue;
        }
        if (t > 0.05 && t < best) best = t;
      }
      return best;
    }
    function lidarScan(r) {
      const range = r.lidar.range;
      r.lidar.at.getWorldPosition(lo);
      let n = 0;
      if (r.world === 'lab') {
        near.length = 0;
        OBST.lab.forEach(o => { if (Math.hypot(o.x - lo.x, o.z - lo.z) - o.b < range) near.push(o); });
        for (let k = 0; k < RINGS.length; k++) {
          const m = RTAN[k], hmax = range * RCOS[k], floorT = m < 0 ? lo.y / -m : Infinity;
          for (let i = 0; i < AZ; i++) {
            const a = (i / AZ) * TAU, dx = Math.cos(a), dz = -Math.sin(a);
            const t = cast(dx, dz, m, Math.min(hmax, floorT));
            if (t >= hmax) continue;
            const ground = t >= floorT - 1e-6, tt = ground ? t : t - 0.025;
            put(n++, lo.x + dx * tt, ground ? 0.015 : lo.y + t * m, lo.z + dz * tt, t / RCOS[k], range);
          }
        }
      } else {
        const list = OBST.mars;
        for (let i = 0; i < AZ; i++) {
          const a = (i / AZ) * TAU, dx = Math.cos(a), dz = -Math.sin(a);
          let best = range, hit = null;
          for (let j = 0; j < list.length; j++) {
            const o = list[j], fx = lo.x - o.x, fz = lo.z - o.z, b = fx * dx + fz * dz, disc = b * b - (fx * fx + fz * fz - o.r * o.r);
            if (disc < 0) continue;
            const t = -b - Math.sqrt(disc);
            if (t > 0.05 && t < best) { best = t; hit = o; }
          }
          if (!hit) continue;
          const x = lo.x + dx * (best - 0.03), z = lo.z + dz * (best - 0.03);
          put(n++, x, terrainH(x, z) + hit.r * 0.35, z, best, range);
        }
      }
      scanGeo.attributes.position.needsUpdate = true;
      scanGeo.attributes.color.needsUpdate = true;
      scanGeo.setDrawRange(0, n);
      return n;
    }

    /* ---------- robot 3: perro robot (12 articulaciones), trote diagonal, LiDAR y cámara frontal ---------- */
    {
      const r = base('dog', 'lab', { R: 2.75, v: 0.6, dof: 12, pushK: 0.75, scale: 0.9 });
      r.px = spring(34, 7.4); r.pz = spring(40, 8.2);
      const L1 = 0.21, L2 = 0.22, FR = 0.024, BH = 0.39, OFF = 0.066, HX = 0.235, HZ = 0.082;
      const body = new T.Group(); r.g.add(body); r.core = body;
      body.add(mesh(rbox(0.62, 0.14, 0.26, 0.045), M.shell));
      body.add(mesh(rbox(0.44, 0.03, 0.2, 0.012), M.dark, -0.03, 0.072, 0));
      [-1, 1].forEach(s => {
        body.add(mesh(rbox(0.36, 0.06, 0.014, 0.005), M.shell2, -0.02, -0.01, s * 0.131));
        body.add(mesh(rbox(0.24, 0.01, 0.006, 0.003), M.blue, -0.02, 0.028, s * 0.139, false));
        body.add(mesh(rbox(0.3, 0.014, 0.014, 0.005), M.alu, -0.07, 0.094, s * 0.062));
      });
      // frente: visor de vidrio con cámara estéreo y luz
      body.add(mesh(rbox(0.07, 0.11, 0.23, 0.03), M.dark, 0.3, -0.004, 0));
      body.add(mesh(rbox(0.012, 0.052, 0.17, 0.006), M.glass, 0.336, 0.008, 0));
      [-0.045, 0.045].forEach(z => body.add(mesh(Cy(0.011, 0.011, 0.012, 16).rotateZ(Math.PI / 2), M.lens, 0.343, 0.008, z, false)));
      body.add(mesh(rbox(0.006, 0.01, 0.1, 0.003), M.led, 0.338, -0.034, 0, false));
      body.add(mesh(rbox(0.05, 0.08, 0.2, 0.02), M.dark, -0.305, -0.004, 0));
      // LiDAR giratorio sobre el lomo
      body.add(mesh(Cy(0.048, 0.054, 0.024, 32), M.dark, 0.15, 0.098, 0));
      const lid = G(0.15, 0.128, 0); body.add(lid);
      lid.add(mesh(Cy(0.041, 0.041, 0.036, 32), M.joint));
      lid.add(mesh(Cy(0.0415, 0.0415, 0.014, 32), M.glass, 0, 0.002, 0, false));
      lid.add(mesh(B(0.012, 0.012, 0.02), M.led, 0.038, 0.002, 0, false));
      r.lidar = { at: lid, range: 6, topic: '/points' };
      body.add(r.cam); r.cam.position.set(0.345, 0.008, 0); r.cam.rotation.set(-0.1, -Math.PI / 2, 0);
      function leg(fx, fz) {
        const x = fx * HX, z = fz * HZ;
        const hip = G(x, -0.03, z); body.add(hip);
        const hm = mesh(Cy(0.04, 0.04, 0.08, 28), M.joint); hm.rotation.z = Math.PI / 2; hip.add(hm);
        const roll = new T.Group(); hip.add(roll);
        const pitch = G(0, 0, fz * OFF); roll.add(pitch);
        pitch.add(servo(0.046, 0.058));
        pitch.add(link(L1, 0.052, 0.056, M.shell, 0.02));
        pitch.add(mesh(rbox(0.012, 0.11, 0.04, 0.005), M.blue, 0.027, -0.1, 0, false));
        const knee = G(0, -L1, 0); pitch.add(knee);
        knee.add(servo(0.028, 0.05));
        knee.add(link(L2, 0.03, 0.034, M.dark, 0.012));
        const foot = mesh(Sp(FR, 20, 14), M.rubber, 0, -L2, 0); knee.add(foot);
        const tf = axes(0.07); foot.add(tf); r.frames.push(tf);
        return { roll, pitch, knee, x, z, o: fz * OFF, off: 0 };
      }
      // Orden FL, FR, RL, RR; el trote mueve juntas las diagonales (FL+RR y FR+RL)
      const legs = [leg(1, -1), leg(1, 1), leg(-1, -1), leg(-1, 1)];
      legs[1].off = legs[2].off = 0.5;
      { const tf = axes(0.16); body.add(tf); r.frames.push(tf); }
      const hp = V(), dv = V(), qi = new T.Quaternion();
      r.update = function (dt, run) {
        const Tg = 0.5, duty = 0.55, d0 = this.v * duty * Tg;
        if (run) { this.t += dt; lid.rotation.y += dt * 18; }
      walkCircle(this, this.R, this.v, run ? dt : 0);
        this.px.step(dt); this.pz.step(dt);
        const ph = (this.t / Tg) % 1;
        body.position.set(this.px.x, BH - 0.006 * Math.cos(2 * TAU * ph), this.pz.x);
        body.rotation.set(-this.pz.v * 0.28, 0, 0.01 * Math.sin(2 * TAU * ph) - this.px.v * 0.22);
        body.updateMatrix();
        qi.copy(body.quaternion).invert();
        legs.forEach((lg, i) => {
          const p = (ph + lg.off) % 1, d = (d0 * (this.R - lg.z)) / this.R;
          const [fx, fy, st] = footPath(p, duty, d, 0.07);
          // vector cadera→pie en el marco del tronco; la abducción deja el pie en el plano de la pierna
          hp.set(lg.x, -0.03, lg.z).applyMatrix4(body.matrix);
          dv.set(lg.x + fx, FR + fy, lg.z + lg.o).sub(hp).applyQuaternion(qi);
          const h = -dv.y, rr = Math.hypot(h, dv.z);
          const phi = Math.asin(clamp(lg.o / rr, -1, 1)) - Math.atan2(dv.z, h);
          const yl = -h * Math.cos(phi) + dv.z * Math.sin(phi);
          const [a, b] = ik2(dv.x, yl, L1, L2, -1);
          lg.roll.rotation.x = phi; lg.pitch.rotation.z = a; lg.knee.rotation.z = b;
          this.contacts[i] = st; this.joints[i] = b;
        });
        this.phase = ph;
        this.tilt = imu(this, body);
      };
      r.jointNames = ['knee_fl', 'knee_fr', 'knee_rl', 'knee_rr'];
    }

    /* ---------- robot 4: rover rocker-bogie con LiDAR, mástil con cámara y brazo de 4 ejes ---------- */
    // Despeja la ruta: las rocas grandes se recorren hacia afuera y se ponen piedras bajas sobre las huellas
    rocks.forEach(k => {
      const u = Math.atan2(k.z / PATH.b, k.x / PATH.a), q = Math.hypot(k.x / PATH.a, k.z / PATH.b);
      const n = Math.hypot(PATH.a * Math.cos(u), PATH.b * Math.sin(u)), need = k.r + 0.6;
      if (Math.abs(q - 1) * n >= need) return;
      const nq = 1 + Math.sign(q - 1 || 1) * (need / n), off = k.m.position.y - terrainH(k.x, k.z);
      k.x = nq * PATH.a * Math.cos(u); k.z = nq * PATH.b * Math.sin(u);
      k.m.position.set(k.x, terrainH(k.x, k.z) + off, k.z);
    });
    const bumps = [[0.35, 1], [1.45, -1], [2.3, 1], [3.05, -1], [4.25, 1], [5.1, -1], [5.75, 1]].map(([u, s], i) => {
      const c = pathAt(u), nn = V(Math.cos(u) / PATH.a, 0, Math.sin(u) / PATH.b).normalize();
      const p = c.addScaledVector(nn, -s * 0.365);
      const sz = 0.075 + hash(i, 5.5) * 0.04;
      rock(p.x, p.z, sz, 1.25);
      return { x: p.x, z: p.z, r: sz * 1.25 + 0.06, h: sz * 0.95 };
    });
    rocks.forEach(k => OBST.mars.push({ x: k.x, z: k.z, r: k.r, y: 0 }));
    const groundAt = (x, z) => {
      let h = terrainH(x, z);
      for (let i = 0; i < bumps.length; i++) {
        const b = bumps[i], d = Math.hypot(x - b.x, z - b.z);
        if (d < b.r) h += b.h * Math.cos((Math.PI / 2) * (d / b.r));
      }
      return h;
    };
    targets.forEach(o => { if (o.label === 'sample') o.s = SAMPLES.find(s => s.g === o.obj); });
    {
      const r = base('rover', 'mars', { v: 0.32, dof: 21, scale: 1.4, noPush: true, u: -0.5, state: 'drive', st: 0, step: 0, picked: 0, grip: 1, ds: 0, speed: 0, look: 0 });
      const WR = 0.105, WW = 0.085, XF = 0.42, XB = -0.21, XK = 0.06, ZW = 0.365, ZL = 0.29;
      const body = new T.Group(); r.g.add(body); r.core = body;
      body.add(mesh(rbox(0.74, 0.15, 0.44, 0.03), M.shell2));
      body.add(mesh(rbox(0.75, 0.016, 0.45, 0.006), M.gold, 0, -0.078, 0));
      body.add(mesh(rbox(0.62, 0.02, 0.38, 0.008), M.dark, 0.01, 0.083, 0));
      [-1, 1].forEach(s => body.add(mesh(rbox(0.5, 0.012, 0.006, 0.003), M.blue, 0, 0.02, s * 0.222, false)));
      // panel solar trasero
      const sol = G(-0.23, 0.104, 0); body.add(sol);
      sol.add(mesh(rbox(0.27, 0.014, 0.42, 0.005), M.alu));
      sol.add(mesh(B(0.25, 0.004, 0.4), M.solar, 0, 0.008, 0, false));
      // antena de alta ganancia
      const hga = G(-0.01, 0.094, 0.13); body.add(hga);
      hga.add(mesh(Cy(0.012, 0.016, 0.09, 12), M.alu, 0, 0.045, 0));
      const dish = mesh(Cy(0.075, 0.075, 0.012, 6), M.shell, 0, 0.1, 0); dish.rotation.set(0.5, 0, 0.3); hga.add(dish);
      // caché de muestras y barra diferencial
      body.add(mesh(rbox(0.09, 0.05, 0.08, 0.01), M.shell, 0, 0.118, -0.16));
      body.add(mesh(B(0.06, 0.006, 0.05), M.dark, 0, 0.144, -0.16, false));
      body.add(mesh(rbox(0.035, 0.022, 0.62, 0.008), M.alu, -0.08, 0.107, 0));
      // LiDAR al frente
      body.add(mesh(Cy(0.012, 0.016, 0.06, 12), M.alu, 0.31, 0.12, 0));
      const lid = G(0.31, 0.168, 0); body.add(lid);
      lid.add(mesh(Cy(0.038, 0.042, 0.036, 32), M.dark));
      lid.add(mesh(Cy(0.0385, 0.0385, 0.013, 32), M.glass, 0, 0.003, 0, false));
      lid.add(mesh(B(0.01, 0.01, 0.018), M.led, 0.036, 0.003, 0, false));
      r.lidar = { at: lid, range: 5, topic: '/scan' };
      // mástil con cámara de navegación (pan/tilt)
      const mast = G(0.24, 0.094, 0.15); body.add(mast);
      mast.add(mesh(Cy(0.014, 0.018, 0.42, 14), M.alu, 0, 0.21, 0));
      const pan = G(0, 0.43, 0); mast.add(pan);
      pan.add(mesh(Cy(0.024, 0.024, 0.04, 16), M.joint));
      const tilt = G(0, 0.04, 0); pan.add(tilt);
      tilt.add(mesh(rbox(0.07, 0.06, 0.17, 0.016), M.shell));
      tilt.add(mesh(rbox(0.012, 0.03, 0.13, 0.006), M.glass, 0.035, 0.004, 0, false));
      [-0.045, 0.045].forEach(z => tilt.add(mesh(Cy(0.012, 0.012, 0.014, 16).rotateZ(Math.PI / 2), M.lens, 0.04, 0.004, z, false)));
      tilt.add(r.cam); r.cam.position.set(0.045, 0.004, 0); r.cam.rotation.set(0, -Math.PI / 2, 0);
      r.cam.fov = 50; r.cam.updateProjectionMatrix();
      // brazo: base giratoria, hombro, codo y muñeca, con pinza
      const LA = 0.46, LB = 0.42, LG = 0.13, SH = 0.07;
      const tur = G(0.26, 0.094, -0.15); body.add(tur);
      tur.add(mesh(Cy(0.05, 0.058, 0.04, 28), M.dark, 0, 0.02, 0));
      const yawG = new T.Group(); tur.add(yawG);
      yawG.add(mesh(rbox(0.075, 0.07, 0.085, 0.016), M.shell, 0, 0.055, 0));
      const shG = G(0, SH, 0); yawG.add(shG);
      shG.add(servo(0.036, 0.1));
      shG.add(mesh(rbox(LA, 0.046, 0.05, 0.016), M.shell, LA / 2, 0, 0));
      shG.add(mesh(rbox(LA * 0.6, 0.01, 0.054, 0.004), M.blue, LA / 2, 0.02, 0, false));
      const elG = G(LA, 0, 0); shG.add(elG);
      elG.add(servo(0.03, 0.08));
      elG.add(mesh(rbox(LB, 0.036, 0.04, 0.012), M.shell2, LB / 2, 0, 0));
      const wrG = G(LB, 0, 0); elG.add(wrG);
      wrG.add(servo(0.025, 0.062, M.dark));
      wrG.add(mesh(rbox(0.06, 0.042, 0.05, 0.01), M.dark, 0.035, 0, 0));
      const fingers = [-1, 1].map(s => { const f = mesh(rbox(0.07, 0.012, 0.012, 0.004), M.alu, 0.095, 0, s * 0.024); f.userData.s = s; wrG.add(f); return f; });
      const tcp = G(LG, 0, 0); wrG.add(tcp);
      [body, tcp, tilt].forEach((o, i) => { const tf = axes(i ? 0.09 : 0.2); o.add(tf); r.frames.push(tf); });
      // ruedas: dirección en las esquinas, giro y soporte con motor
      const W = [[XF, 1], [0, 1], [-XF, 1], [XF, -1], [0, -1], [-XF, -1]].map(([x, s]) => {
        const g = new T.Group(); r.g.add(g);
        const steer = new T.Group(); g.add(steer);
        const spin = new T.Group(); steer.add(spin);
        const tire = mesh(Cy(WR, WR, WW, 36), M.alu); tire.rotation.x = Math.PI / 2; spin.add(tire);
        const hub = mesh(Cy(0.045, 0.045, WW + 0.014, 24), M.dark); hub.rotation.x = Math.PI / 2; spin.add(hub);
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, gr = mesh(B(0.012, 0.018, WW + 0.004), M.dark, Math.cos(a) * WR, Math.sin(a) * WR, 0); gr.rotation.z = a; spin.add(gr); }
        steer.add(mesh(rbox(0.04, 0.12, 0.012, 0.004), M.dark, 0, 0.05, -s * 0.058));
        steer.add(mesh(rbox(0.06, 0.045, 0.05, 0.01), M.joint, 0, 0.1, -s * 0.075));
        return { g, steer, spin, x, z: s * ZW, y: WR };
      });
      // eslabones del rocker y del bogie (se reacomodan cada cuadro según el terreno)
      const rodM = (rad, mat = M.alu) => { const m = mesh(Cy(rad, rad, 1, 12), mat); r.g.add(m); return m; };
      const pivot = rad => { const m = mesh(Cy(rad, rad, 0.05, 20), M.joint); m.rotation.x = Math.PI / 2; r.g.add(m); return m; };
      const SIDES = [1, -1].map(s => ({ s, rk: [rodM(0.02), rodM(0.02)], bg: [rodM(0.017), rodM(0.017)], ax: rodM(0.014, M.joint), pr: pivot(0.034), pb: pivot(0.028) }));
      // plan de Nav2 (línea hasta la meta) y meta
      const NAV = 90;
      const navGeo = new T.BufferGeometry(); navGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(NAV * 3), 3));
      const nav = new T.Line(navGeo, new T.LineBasicMaterial({ color: 0x2f7bff, transparent: true, opacity: 0.9 }));
      nav.frustumCulled = false; nav.layers.set(1); mars.add(nav);
      const goal = new T.Mesh(new T.RingGeometry(0.15, 0.2, 40), new T.MeshBasicMaterial({ color: 0x2f7bff, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false }));
      goal.rotation.x = -Math.PI / 2; goal.layers.set(1); mars.add(goal);
      // trayectoria planeada del brazo (como la muestra MoveIt en RViz)
      const TRAIL = 40;
      const trailGeo = new T.BufferGeometry(); trailGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(TRAIL * 3), 3));
      const trail = new T.Line(trailGeo, new T.LineBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, depthTest: false }));
      trail.renderOrder = 11; trail.frustumCulled = false; trail.layers.set(1); body.add(trail);

      const speedAt = u => Math.hypot(PATH.a * Math.sin(u), PATH.b * Math.cos(u));
      const curvAt = u => (PATH.a * PATH.b) / Math.pow(Math.pow(PATH.a * Math.sin(u), 2) + Math.pow(PATH.b * Math.cos(u), 2), 1.5);
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      SAMPLES.forEach(s => { s.next = s.u; s.hidden = false; s.home = s.stone.position.clone(); });
      const Q_STOW = [0.1, 1.05, -2.55, -Math.PI / 2 + 1.5];
      r.q = Q_STOW.slice();
      const STEPS = [['plan', 0.8], ['reach', 1.8, 'pre'], ['descend', 1.0, 'grasp'], ['grip', 0.6], ['lift', 0.9, 'pre'], ['carry', 1.8, 'cache'], ['release', 0.5], ['home', 1.6, 'stow']];
      const tw = V(), fkv = V(), pa = V(), pb = V(), tp = V();
      function fk(q, out) {
        const a1 = q[1], a2 = a1 + q[2], a3 = a2 + q[3];
        const rr = LA * Math.cos(a1) + LB * Math.cos(a2) + LG * Math.cos(a3);
        const yy = SH + LA * Math.sin(a1) + LB * Math.sin(a2) + LG * Math.sin(a3);
        return out.set(tur.position.x + rr * Math.cos(q[0]), tur.position.y + yy, tur.position.z - rr * Math.sin(q[0]));
      }
      // IK con la pinza vertical: base hacia el objetivo y codo arriba
      function ikArm(t, ref) {
        const dx = t.x - tur.position.x, dz = t.z - tur.position.z;
        const yaw = ref + wrap(Math.atan2(-dz, dx) - ref), rho = Math.hypot(dx, dz), h = t.y + LG - tur.position.y - SH;
        const D = clamp(Math.hypot(rho, h), 0.06, LA + LB - 1e-3);
        const q2 = -Math.acos(clamp((D * D - LA * LA - LB * LB) / (2 * LA * LB), -1, 1));
        const q1 = Math.atan2(h, rho) - Math.atan2(LB * Math.sin(q2), LA + LB * Math.cos(q2));
        return [yaw, q1, q2, -Math.PI / 2 - q1 - q2];
      }
      function drawTrail(qa, qb) {
        const p = trailGeo.attributes.position, q = [0, 0, 0, 0];
        for (let i = 0; i < TRAIL; i++) {
          const k = smooth(i / (TRAIL - 1));
          for (let j = 0; j < 4; j++) q[j] = lerp(qa[j], qb[j], k);
          fk(q, fkv); p.setXYZ(i, fkv.x, fkv.y, fkv.z);
        }
        p.needsUpdate = true;
        trail.material.opacity = 1;
      }
      let goals = null, seg = null;
      function beginStep() {
        const [name, dur, goalName] = STEPS[r.step];
        seg = { name, dur, q0: r.q.slice() };
        const g = goalName || (name === 'plan' ? STEPS[r.step + 1][2] : null);
        if (!g) return;
        const q1 = g === 'stow' ? Q_STOW.slice() : ikArm(goals[g], r.q[0]);
        q1[0] = r.q[0] + wrap(q1[0] - r.q[0]);
        if (goalName) seg.q1 = q1;
        drawTrail(r.q, q1);
      }
      function startArm(s) {
        r.g.updateMatrixWorld(true);
        s.stone.getWorldPosition(tw); body.worldToLocal(tw);
        goals = { s, pre: tw.clone().setY(tw.y + 0.17), grasp: tw.clone().setY(tw.y + 0.015), cache: V(0, 0.2, -0.16) };
        r.state = 'arm'; r.step = 0; r.st = 0;
        beginStep();
      }
      function rod(m, x1, y1, z1, x2, y2, z2) { pa.set(x1, y1, z1); pb.set(x2, y2, z2); setRod(m, pa, pb); }
      const A0 = Math.atan2(-0.06, XF - XB);
      r.update = function (dt, run) {
        this.ds = 0;
        const nextS = SAMPLES.reduce((a, b) => (b.next < a.next ? b : a));
        const uStop = nextS.next - 0.26 / speedAt(nextS.next);
        this.toGoal = Math.max(0, (uStop - this.u) * speedAt(this.u));
        if (run) {
          this.t += dt;
          lid.rotation.y += dt * 16;
          if (this.state === 'drive') {
            const left = (uStop - this.u) * speedAt(this.u);
            const v = this.v * clamp(left / 0.7, 0.1, 1);
            this.ds = Math.min(v * dt, Math.max(left, 0));
            this.u += this.ds / speedAt(this.u);
            trail.material.opacity = Math.max(0, trail.material.opacity - dt * 0.8);
            if (left < 0.004) startArm(nextS);
          } else {
            this.st += dt;
            const k = clamp(this.st / seg.dur, 0, 1), e = smooth(k);
            if (seg.q1) for (let j = 0; j < 4; j++) this.q[j] = lerp(seg.q0[j], seg.q1[j], e);
            if (seg.name === 'grip') this.grip = 1 - e;
            if (seg.name === 'release') this.grip = e;
            if (seg.name === 'plan') trail.material.opacity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.st * 20));
            if (k >= 1) {
              const s = goals.s;
              if (seg.name === 'plan') trail.material.opacity = 1;
              if (seg.name === 'grip') tcp.attach(s.stone);
              if (seg.name === 'release') { s.g.add(s.stone); s.stone.position.copy(s.home); s.stone.rotation.set(0, 0, 0); s.stone.visible = false; s.hidden = true; this.picked++; }
              if (++this.step >= STEPS.length) { this.state = 'drive'; s.next += TAU; seg = null; }
              else { this.st = 0; beginStep(); }
            }
          }
        }
        this.speed = dt > 0 ? this.ds / dt : 0;
        SAMPLES.forEach(s => { if (s.hidden && s.next - this.u < Math.PI) { s.hidden = false; s.stone.visible = true; } });
        // pose sobre la ruta
        const u = this.u, x = PATH.a * Math.cos(u), z = PATH.b * Math.sin(u);
        const yaw = Math.atan2(-PATH.b * Math.cos(u), -PATH.a * Math.sin(u));
        this.g.position.set(x, 0, z); this.g.rotation.y = yaw; this.heading = yaw;
        const cy = Math.cos(yaw), sy = Math.sin(yaw), Rt = 1 / curvAt(u);
        W.forEach(w => {
          w.y = groundAt(x + cy * w.x + sy * w.z, z - sy * w.x + cy * w.z) + WR;
          w.g.position.set(w.x, w.y, w.z);
          if (w.x) w.steer.rotation.y = -Math.atan2(w.x, Rt - w.z);
          w.spin.rotation.z -= this.ds / WR;
        });
        // rocker-bogie: el bogie promedia sus dos ruedas, el rocker une la delantera con el bogie
        const ang = [0, 0], piv = [0, 0];
        SIDES.forEach((sd, k) => {
          const f = W[k * 3], m = W[k * 3 + 1], b = W[k * 3 + 2], zl = sd.s * ZL;
          const ft = f.y + 0.1, mt = m.y + 0.1, bt = b.y + 0.1;
          const yb = (mt + bt) / 2 + 0.06, yk = lerp(yb, ft, (XK - XB) / (XF - XB)) + 0.08;
          rod(sd.rk[0], XK, yk, zl, XF, ft, zl); rod(sd.rk[1], XK, yk, zl, XB, yb, zl);
          rod(sd.bg[0], XB, yb, zl, 0, mt, zl); rod(sd.bg[1], XB, yb, zl, -XF, bt, zl);
          rod(sd.ax, XK, yk, sd.s * 0.2, XK, yk, zl);
          sd.pr.position.set(XK, yk, zl); sd.pb.position.set(XB, yb, zl);
          ang[k] = Math.atan2(ft - yb, XF - XB); piv[k] = yk;
        });
        // el diferencial deja el chasis con el promedio de ambos rockers
        body.position.set(0, (piv[0] + piv[1]) / 2 + 0.03, 0);
        body.rotation.set(-Math.atan2(piv[0] - piv[1], 2 * ZL), 0, (ang[0] + ang[1]) / 2 - A0);
        // brazo y pinza
        yawG.rotation.y = this.q[0]; shG.rotation.z = this.q[1]; elG.rotation.z = this.q[2]; wrG.rotation.z = this.q[3];
        fingers.forEach(f => { f.position.z = f.userData.s * (0.011 + 0.014 * this.grip); });
        // cámara del mástil: sigue a la muestra o al objetivo más cercano que tenga enfrente
        let want = 0.35 * Math.sin(this.t * 0.3), best = 5.5;
        this.g.updateMatrixWorld(true);
        if (this.state === 'arm') {
          goals.s.g.getWorldPosition(tp); body.worldToLocal(tp);
          want = Math.atan2(-(tp.z - mast.position.z), tp.x - mast.position.x);
        } else targets.forEach(o => {
          if (o.world !== 'mars' || (o.s && o.s.hidden)) return;
          o.obj.getWorldPosition(tp); body.worldToLocal(tp);
          const dx = tp.x - mast.position.x, dz = tp.z - mast.position.z, dist = Math.hypot(dx, dz), a = Math.atan2(-dz, dx);
          if (dist < best && Math.abs(a) < 1.2) { best = dist; want = a; }
        });
        // al manejar no gira hacia el lado del brazo plegado, para que no tape la vista
        this.look = lerp(this.look, clamp(want, -1.7, this.state === 'arm' ? 1.7 : 0.25), Math.min(1, dt * 2.5));
        pan.rotation.y = this.look;
        tilt.rotation.z = lerp(tilt.rotation.z, this.state === 'arm' ? -0.62 : -0.26, Math.min(1, dt * 2));
        // Nav2: plan hasta la pose de parada y meta pulsante
        const pp = navGeo.attributes.position, span = this.state === 'drive' ? Math.max(uStop - u, 0) : 0;
        for (let i = 0; i < NAV; i++) {
          const uu = u + (span * i) / (NAV - 1), px = PATH.a * Math.cos(uu), pz = PATH.b * Math.sin(uu);
          pp.setXYZ(i, px, groundAt(px, pz) + 0.035, pz);
        }
        pp.needsUpdate = true;
        nav.visible = span > 0.01;
        const gx = PATH.a * Math.cos(uStop), gz = PATH.b * Math.sin(uStop);
        goal.position.set(gx, groundAt(gx, gz) + 0.03, gz);
        goal.scale.setScalar(1 + 0.12 * Math.sin(this.t * 4));
        goal.visible = this.state === 'drive';
        this.contacts = [1, 1, 1, 1, 1, 1];
        this.joints = this.q;
        this.tilt = { roll: body.rotation.x, pitch: body.rotation.z };
        this.segName = seg ? seg.name : null;
      };
      r.jointNames = ['arm_yaw', 'shoulder', 'elbow', 'wrist'];
    }

    /* ---------- marcadores de depuración (TF, flecha): solo los ve la cámara del visor ---------- */
    arrow.traverse(o => o.layers.set(1));
    Object.values(robots).forEach(r => r.frames.forEach(f => f.traverse(o => o.layers.set(1))));
    cam.layers.enable(1);

    /* ---------- textos de la interfaz ---------- */
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
    const TX = {
      biped: {
        n: ['Humanoide bípedo', 'Bipedal humanoid', '二足歩行ヒューマノイド', '双足人形机器人'],
        p: ['Marcha por fase con cinemática inversa analítica en cada pierna, balanceo lateral del tronco y brazos en contrafase. Si lo empujas, un lazo resorte-amortiguador regresa el tronco al centro.',
          'Phase-based gait with analytic inverse kinematics on each leg, lateral torso sway and counter-swinging arms. If you push it, a spring-damper loop brings the torso back to center.',
          '各脚の解析的逆運動学による位相ベースの歩行、胴体の横揺れ、逆位相の腕振り。押すと、ばね・ダンパのループが胴体を中心に戻します。',
          '基于相位的步态，每条腿使用解析逆运动学，躯干横向摆动，手臂反相摆动。推它时，弹簧-阻尼回路会把躯干拉回中心。'],
        tags: ['ROS 2', 'Isaac Sim', 'PyBullet'],
      },
      duck: {
        n: ['MicroDuck', 'MicroDuck', 'MicroDuck', 'MicroDuck'],
        p: ['Bípedo pequeño con piernas digitígradas: la rodilla dobla hacia atrás, como en las aves. Camina contoneándose y mantiene la cabeza nivelada mientras sigue al objetivo más cercano.',
          'A small biped with digitigrade legs: the knee bends backward, like a bird’s. It waddles while keeping its head level and tracking the nearest target.',
          '趾行性の脚を持つ小型二足ロボット。膝は鳥のように後ろへ曲がります。体を揺らして歩きながら、頭を水平に保って最も近い対象を追います。',
          '腿部为趾行式的小型双足机器人：膝盖像鸟一样向后弯。它摇摆前行，头部保持水平并跟踪最近的目标。'],
        tags: ['ROS 2', 'PyBullet', 'Webots'],
      },
      dog: {
        n: ['Perro robot', 'Robot dog', '四足ロボット犬', '四足机器狗'],
        p: ['Cuadrúpedo de 12 articulaciones con trote diagonal: abducción, cadera y rodilla por pata, resueltas con IK. Un LiDAR 3D de 16 anillos barre el entorno y una cámara frontal alimenta la visión.',
          'A 12-joint quadruped with a diagonal trot: abduction, hip and knee per leg, solved with IK. A 16-ring 3D LiDAR scans the surroundings and a front camera feeds the vision pipeline.',
          '12関節の四足ロボットで、対角トロットで歩行。各脚の外転・股・膝を IK で解きます。16リングの3D LiDAR が周囲をスキャンし、前方カメラが画像処理に映像を送ります。',
          '12 关节四足机器人，采用对角小跑步态：每条腿的外展、髋和膝由 IK 求解。16 线 3D LiDAR 扫描环境，前置相机为视觉流程提供图像。'],
        tags: ['ROS 2', 'Gazebo', 'Isaac Sim', 'OpenCV'],
      },
      rover: {
        n: ['Rover marciano', 'Mars rover', '火星ローバー', '火星车'],
        p: ['Suspensión rocker-bogie sobre terreno irregular, dirección en las cuatro esquinas y una ruta planeada hasta cada muestra. Al llegar, el brazo planea su trayectoria, toma la muestra y la guarda.',
          'Rocker-bogie suspension on rough terrain, four-corner steering and a planned route to each sample. On arrival, the arm plans its trajectory, picks up the sample and stores it.',
          '凹凸地形を走るロッカー・ボギー式サスペンション、四隅の操舵、各サンプルまでの計画経路。到着するとアームが軌道を計画し、サンプルを採取して格納します。',
          '摇臂-转向架悬架行驶于崎岖地形，四角转向，并规划到每个样本的路线。到达后，机械臂规划轨迹，拾取样本并收纳。'],
        tags: ['ROS 2', 'Gazebo', 'MoveIt', 'OpenCV'],
      },
      dof: ['GDL', 'DOF', '自由度', '自由度'],
      pause: ['Pausa', 'Pause', '一時停止', '暂停'],
      play: ['Reanudar', 'Resume', '再開', '继续'],
      gait: ['fase · apoyos', 'phase · contacts', '位相 · 接地', '相位 · 触地'],
      state: ['estado', 'state', '状態', '状态'],
      samples: ['muestras', 'samples', 'サンプル', '样本'],
      pts: ['puntos', 'points', '点', '点'],
      det: ['objetos', 'objects', '件', '个目标'], det1: ['objeto', 'object', '件', '个目标'],
      noPush: ['El rover no se empuja', 'The rover can’t be pushed', 'ローバーは押せません', '火星车不能推'],
      st: {
        drive: ['Nav2 · hacia la meta', 'Nav2 · to the goal', 'Nav2 · ゴールへ', 'Nav2 · 前往目标'],
        plan: ['MoveIt · planeando', 'MoveIt · planning', 'MoveIt · 計画中', 'MoveIt · 规划中'],
        exec: ['MoveIt · ejecutando', 'MoveIt · executing', 'MoveIt · 実行中', 'MoveIt · 执行中'],
        grip: ['Pinza · cerrando', 'Gripper · closing', 'グリッパー · 把持', '夹爪 · 闭合'],
        release: ['Pinza · a la caché', 'Gripper · into the cache', 'グリッパー · 格納', '夹爪 · 放入样本仓'],
      },
    };
    const ORDER = ['biped', 'duck', 'dog', 'rover'];
    const VIEW = {
      biped: { d: 3.4, y: 0.12, yaw: 0.85, pitch: 0.16 },
      duck: { d: 1.35, y: 0.05, yaw: 0.9, pitch: 0.3 },
      dog: { d: 2.6, y: 0.02, yaw: 0.95, pitch: 0.3 },
      rover: { d: 3.7, y: 0.12, yaw: 1.15, pitch: 0.4 },
    };

    /* ---------- visión a bordo: render a textura, filtro Sobel y detecciones proyectadas ---------- */
    const RT_W = 384, RT_H = 216;
    const rt = new T.WebGLRenderTarget(RT_W, RT_H, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    const sobel = new T.ShaderMaterial({
      uniforms: { map: { value: rt.texture }, px: { value: new T.Vector2(1 / RT_W, 1 / RT_H) } },
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: [
        'uniform sampler2D map; uniform vec2 px; varying vec2 vUv;',
        'float L(vec2 o){ return dot(texture2D(map, vUv + o * px).rgb, vec3(.2126,.7152,.0722)); }',
        'void main(){',
        '  float a=L(vec2(-1.,1.)), b=L(vec2(0.,1.)), c=L(vec2(1.,1.)), d=L(vec2(-1.,0.)), f=L(vec2(1.,0.)), g=L(vec2(-1.,-1.)), h=L(vec2(0.,-1.)), i=L(vec2(1.,-1.));',
        '  float gx = -a - 2.*d - g + c + 2.*f + i, gy = -a - 2.*b - c + g + 2.*h + i;',
        '  float e = smoothstep(.05, .3, sqrt(gx*gx + gy*gy));',
        '  float y = pow(max(L(vec2(0.)), 0.), 1./2.2);',
        '  vec2 q = vUv - .5; float vig = 1. - dot(q, q) * 1.1;',
        '  vec3 col = mix(vec3(.02,.04,.08), vec3(.6,.68,.8), y * y) * vig;',
        '  gl_FragColor = vec4(mix(col, vec3(.4,.72,1.), e), 1.);',
        '}',
      ].join('\n'),
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), sobel);
    quad.frustumCulled = false;
    const quadScene = new T.Scene(), quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quadScene.add(quad);
    const camBox = view.querySelector('.lab-cam'), ov = camBox && camBox.querySelector('.lab-ov'), camNote = camBox && camBox.querySelector('.lab-cam-f');
    const octx = ov && ov.getContext('2d');
    const COL = { cone: '#ffad5c', box: '#8fd0ff', aruco: '#c8f46e', rock: '#ffb995', sample: '#ff7b6b', step: '#c3b5ff' };
    const cpos = V(), ctr = V(), pv = V();
    let dets = 0;
    function drawBoxes() {
      const c = active.cam, d = renderer.getPixelRatio(), w = ov.width, h = ov.height;
      octx.clearRect(0, 0, w, h);
      c.getWorldPosition(cpos);
      octx.font = `600 ${Math.round(10 * d)}px "IBM Plex Mono", ui-monospace, monospace`;
      octx.textBaseline = 'middle';
      let n = 0;
      targets.forEach(o => {
        if (o.world !== active.world || (o.s && o.s.hidden)) return;
        const box = o.box || (o.box = new T.Box3().setFromObject(o.obj));
        box.getCenter(ctr);
        const dist = ctr.distanceTo(cpos);
        if (dist > 7.5) return;
        pv.copy(ctr).applyMatrix4(c.matrixWorldInverse);
        if (pv.z > -0.1) return;
        let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
        for (let k = 0; k < 8; k++) {
          pv.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).project(c);
          x0 = Math.min(x0, pv.x); x1 = Math.max(x1, pv.x); y0 = Math.min(y0, pv.y); y1 = Math.max(y1, pv.y);
        }
        if (x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) return;
        const L0 = ((clamp(x0, -1, 1) + 1) / 2) * w, R0 = ((clamp(x1, -1, 1) + 1) / 2) * w;
        const T0 = ((1 - clamp(y1, -1, 1)) / 2) * h, B0 = ((1 - clamp(y0, -1, 1)) / 2) * h;
        if (R0 - L0 < 6 * d || B0 - T0 < 6 * d) return;
        const col = COL[o.label] || '#fff';
        octx.strokeStyle = col; octx.lineWidth = 1.5 * d;
        octx.strokeRect(L0, T0, R0 - L0, B0 - T0);
        const tag = `${say(LBL[o.label])}${o.id != null ? ' #' + o.id : ''} · ${num(dist, 1)} m`;
        const tw2 = octx.measureText(tag).width + 8 * d, th = 14 * d, ty = T0 - th < 0 ? T0 : T0 - th;
        octx.fillStyle = col; octx.fillRect(L0, ty, tw2, th);
        octx.fillStyle = '#06101f'; octx.fillText(tag, L0 + 4 * d, ty + th / 2 + 0.5);
        n++;
      });
      dets = n;
    }

    /* ---------- HUD con datos de la simulación (nombres de tópicos al estilo ROS 2) ---------- */
    const hud = view.querySelector('.lab-hud'), info = root.querySelector('.lab-info'), tabsEl = root.querySelector('.lab-tabs');
    let cells = {}, bars = [];
    function buildHUD() {
      const r = active, rows = [['t', '/clock'], ['fps', 'fps · RTF'], ['odom', '/odom'], ['imu', '/imu']];
      if (r.lidar) rows.push(['scan', r.lidar.topic]);
      if (r.id === 'rover') rows.push(['state', say(TX.state)], ['samples', say(TX.samples)]);
      else rows.push(['gait', say(TX.gait)]);
      hud.innerHTML = `<p class="lab-hud-h"><b>${esc(say(TX[r.id].n))}</b><span>${r.dof} ${esc(say(TX.dof))}</span></p>` +
        `<dl>${rows.map(([k, t]) => `<div><dt>${esc(t)}</dt><dd data-k="${k}">—</dd></div>`).join('')}</dl>` +
        `<p class="lab-js-h">/joint_states</p><div class="lab-js">${r.jointNames.map(n => `<span><em>${n}</em><i><s></s></i><b>0°</b></span>`).join('')}</div>`;
      cells = {};
      hud.querySelectorAll('[data-k]').forEach(d => { cells[d.dataset.k] = d; });
      bars = [...hud.querySelectorAll('.lab-js span')].map(s => ({ s: s.querySelector('s'), b: s.querySelector('b') }));
    }
    function updateHUD() {
      const r = active, c = cells;
      c.t.textContent = num(r.t, 1) + ' s';
      c.fps.textContent = Math.round(fpsE) + ' · ' + num(rtfE, 2);
      const v = r.id === 'rover' ? r.speed : playing ? r.v : 0;
      const hd = ((deg(r.g.rotation.y) % 360) + 360) % 360;
      c.odom.textContent = `${num(v, 2)} m/s · ${Math.round(hd)}°`;
      const tl = r.tilt || { roll: 0, pitch: 0 };
      c.imu.textContent = `r ${num(deg(tl.roll), 1)}° · p ${num(deg(tl.pitch), 1)}°`;
      if (c.scan) c.scan.textContent = `${scanN} ${say(TX.pts)}`;
      if (c.gait) c.gait.innerHTML = `${num(r.phase || 0, 2)} <span class="lab-dots">${r.contacts.map(x => `<i${x ? ' class="on"' : ''}></i>`).join('')}</span>`;
      if (c.state) {
        const s = r.segName, key = !s ? 'drive' : s === 'plan' || s === 'grip' || s === 'release' ? s : 'exec';
        c.state.textContent = say(TX.st[key]) + (key === 'drive' ? ` · ${num(r.toGoal || 0, 1)} m` : '');
      }
      if (c.samples) c.samples.textContent = String(r.picked);
      r.joints.forEach((q, i) => {
        const b = bars[i];
        if (!b) return;
        const dg = deg(wrapPi(q));
        b.s.style.left = `${50 + clamp(dg / 180, -1, 1) * 50}%`;
        b.b.textContent = `${Math.round(dg)}°`;
      });
      if (camNote) camNote.textContent = `OpenCV · ${dets} ${say(dets === 1 ? TX.det1 : TX.det)}`;
    }
    function setInfo() {
      const r = active, t = TX[r.id];
      info.innerHTML = `<div class="lab-info-t"><p class="lab-k">${String(ORDER.indexOf(r.id) + 1).padStart(2, '0')} / 04 · ${r.dof} ${esc(say(TX.dof))}</p><h4>${esc(say(t.n))}</h4><p>${esc(say(t.p))}</p></div>` +
        `<ul class="tags">${t.tags.map(x => `<li>${x}</li>`).join('')}</ul>` +
        `<button class="pbtn" type="button" data-project="sim-${r.id}"><svg aria-hidden="true"><use href="#i-tab"/></svg><span>${esc(I.t('ui.project'))}</span></button>`;
    }

    /* ---------- estado, tema y selección de robot ---------- */
    let active = null, playing = !reduce, showVision = true, showScan = true, showTF = false, dirty = true, jump = true;
    let raf = 0, last = 0, fpsE = 60, rtfE = 1, hudT = 0, scanT = 0, scanN = 0, autoT = 0, W = 0, H = 0, ready = false, vis = false, drag = null;
    const orbit = { yaw: 0.9, pitch: 0.25, auto: !reduce };
    let inset = { x: 0, y: 0, w: 0, h: 0 };
    function applyTheme() {
      const dark = isDark(), w = active ? active.world : 'lab';
      const bg = w === 'mars' ? (dark ? 0x22160f : 0xe3c5a4) : dark ? 0x0e1217 : 0xe7ebf0;
      scene.background = new T.Color(bg);
      // con tema oscuro, Marte al atardecer: niebla más cercana y menos exposición
      scene.fog = w === 'mars' ? (dark ? new T.Fog(bg, 4.5, 17) : new T.Fog(bg, 7, 21)) : new T.Fog(bg, 8, 24);
      floorMat.color.copy(lin(dark ? 0x6b727d : 0xffffff));
      hemi.intensity = w === 'mars' ? (dark ? 0.36 : 0.5) : dark ? 0.24 : 0.32;
      renderer.toneMappingExposure = w === 'mars' ? (dark ? 0.74 : 0.98) : 1.02;
      dirty = true;
    }
    function syncButtons() {
      tabsEl.querySelectorAll('[data-robot]').forEach(b => { const on = b.dataset.robot === active.id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      const q = s => root.querySelector(`[data-act="${s}"]`);
      const pb = q('push'); pb.disabled = !!active.noPush; pb.title = active.noPush ? say(TX.noPush) : '';
      const pl = q('play'); pl.setAttribute('aria-pressed', String(!playing));
      pl.querySelector('span').textContent = say(playing ? TX.pause : TX.play);
      pl.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
      q('vision').setAttribute('aria-pressed', String(showVision));
      q('scan').setAttribute('aria-pressed', String(showScan && !!active.lidar)); q('scan').disabled = !active.lidar;
      q('tf').setAttribute('aria-pressed', String(showTF));
    }
    function select(id) {
      if (!robots[id] || (active && active.id === id)) return;
      if (active) active.g.visible = false;
      active = robots[id];
      active.g.visible = true;
      lab.visible = active.world === 'lab'; mars.visible = active.world === 'mars';
      scene.environment = ENV[active.world];
      applyTheme();
      scan.visible = showScan && !!active.lidar; scanN = 0; scanGeo.setDrawRange(0, 0);
      arrow.visible = false; arrowT = 0;
      const v = VIEW[id]; orbit.yaw = v.yaw; orbit.pitch = v.pitch; orbit.auto = !reduce; autoT = 0;
      active.update(0, false);
      jump = true; dirty = true;
      buildHUD(); setInfo(); syncButtons();
      root.dataset.sel = id;
    }
    function setPlaying(p) { playing = p; last = 0; dirty = true; syncButtons(); }

    /* ---------- cámara del visor: sigue al robot, gira despacio y se puede arrastrar ---------- */
    const focus = V(), fw = V(), want = V();
    function follow(dt) {
      const r = active, v = VIEW[r.id];
      r.core.getWorldPosition(fw); fw.y += v.y;
      if (jump) focus.copy(fw); else focus.lerp(fw, 1 - Math.exp(-dt * 5));
      const yaw = r.g.rotation.y + orbit.yaw + (orbit.auto ? 0.5 * Math.sin(autoT * 0.09) : 0), cp = Math.cos(orbit.pitch);
      want.set(focus.x + Math.cos(yaw) * cp * v.d, focus.y + Math.sin(orbit.pitch) * v.d, focus.z - Math.sin(yaw) * cp * v.d);
      want.y = Math.max(want.y, (r.world === 'mars' ? terrainH(want.x, want.z) : 0) + 0.2);
      if (jump) cam.position.copy(want); else cam.position.lerp(want, 1 - Math.exp(-dt * 3.2));
      cam.lookAt(focus);
      sun.position.set(focus.x + 2.6, focus.y + 5.4, focus.z + 1.9);
      sun.target.position.copy(focus);
      rim.position.set(focus.x - 3.2, focus.y + 2.4, focus.z - 2.6);
      jump = false;
    }
    rim.target = sun.target;
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (orbit.auto) { orbit.yaw += 0.5 * Math.sin(autoT * 0.09); orbit.auto = false; }
      canvas.setPointerCapture(e.pointerId);
      view.classList.add('is-drag');
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      orbit.yaw -= (e.clientX - drag.x) * 0.006;
      orbit.pitch = clamp(orbit.pitch + (e.clientY - drag.y) * 0.004, 0.04, 1.2);
      drag.x = e.clientX; drag.y = e.clientY; dirty = true;
    });
    const endDrag = e => { if (drag && e.pointerId === drag.id) { drag = null; view.classList.remove('is-drag'); } };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    /* ---------- controles ---------- */
    root.addEventListener('click', e => {
      const t = e.target.closest('button[data-robot]');
      if (t) { select(t.dataset.robot); return; }
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const a = b.dataset.act;
      if (a === 'push' && !active.noPush) { if (!playing) setPlaying(true); push(active); }
      if (a === 'play') setPlaying(!playing);
      if (a === 'vision') { showVision = !showVision; camBox.hidden = !showVision; resize(); }
      if (a === 'scan') { showScan = !showScan; scan.visible = showScan && !!active.lidar; }
      if (a === 'tf') { showTF = !showTF; Object.values(robots).forEach(r => r.frames.forEach(f => { f.visible = showTF; })); }
      syncButtons(); dirty = true;
    });
    tabsEl.addEventListener('keydown', e => {
      const k = e.key;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) return;
      e.preventDefault();
      const i = ORDER.indexOf(active.id), j = k === 'Home' ? 0 : k === 'End' ? 3 : (i + (k === 'ArrowRight' ? 1 : 3)) % 4;
      select(ORDER[j]);
      tabsEl.querySelector(`[data-robot="${ORDER[j]}"]`).focus();
    });

    /* ---------- tamaño, tema, idioma y ciclo de vida ---------- */
    function resize() {
      const w = view.clientWidth, h = view.clientHeight;
      if (!w || !h) return;
      W = w; H = h;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      inset = { x: 0, y: 0, w: 0, h: 0 };
      // Medidas de diseño (offset*), no getBoundingClientRect: así no las alteran las transiciones con transform
      if (ov && showVision && camBox.offsetWidth > 0) {
        const bw = camBox.offsetWidth, bh = camBox.offsetHeight, d = renderer.getPixelRatio();
        inset = { x: camBox.offsetLeft, y: h - camBox.offsetTop - bh, w: bw, h: bh };
        ov.width = Math.round(bw * d); ov.height = Math.round(bh * d);
      }
      dirty = true;
    }
    new ResizeObserver(resize).observe(view);
    new MutationObserver(applyTheme).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
    document.addEventListener('langchange', () => { buildHUD(); setInfo(); syncButtons(); dirty = true; });

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const real = last ? Math.min((now - last) / 1000, 0.25) : 1 / 60;
      last = now;
      fpsE = lerp(fpsE, 1 / Math.max(real, 1e-3), 0.08);
      if (!playing && !drag && !dirty) return;
      if (!W) { resize(); if (!W) return; }
      const dt = playing ? Math.min(real, 1 / 30) : 0;
      rtfE = lerp(rtfE, playing ? dt / real : 0, 0.08);
      if (playing && orbit.auto) autoT += dt;
      active.update(dt, playing);
      if (arrowT > 0) { arrowT -= real; if (arrowT <= 0) arrow.visible = false; }
      if (scan.visible) { scanT += real; if (scanT >= 0.1 || dirty) { scanT = 0; scanN = lidarScan(active); } }
      follow(real);
      renderer.shadowMap.needsUpdate = true;
      const vision = showVision && inset.w > 0;
      if (vision) { renderer.setRenderTarget(rt); renderer.render(scene, active.cam); renderer.setRenderTarget(null); }
      renderer.setViewport(0, 0, W, H);
      renderer.render(scene, cam);
      if (vision) {
        renderer.setScissorTest(true);
        renderer.setScissor(inset.x, inset.y, inset.w, inset.h);
        renderer.setViewport(inset.x, inset.y, inset.w, inset.h);
        renderer.render(quadScene, quadCam);
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, W, H);
        drawBoxes();
      }
      hudT += real;
      if (hudT > 0.12 || dirty) { hudT = 0; updateHUD(); }
      dirty = false;
      if (!ready) { ready = true; root.classList.add('is-ready'); }
    }
    const start = () => { if (!raf) { last = 0; dirty = true; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (vis) start(); });

    select('biped');
    resize();
    return {
      select: id => { select(id); dirty = true; },
      setVisible: v => { vis = v; if (v && !document.hidden) start(); else stop(); },
    };
  }

  // La escena se construye la primera vez que el laboratorio entra en pantalla; antes no cuesta nada
  let api = null, wanted = null;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sim]');
    if (!b) return;
    wanted = b.dataset.sim;
    if (api) api.select(wanted);
  });
  const io = new IntersectionObserver(es => {
    const on = es[es.length - 1].isIntersecting;
    if (on && !api) { api = build() || { select() {}, setVisible() {} }; if (wanted) api.select(wanted); }
    if (api) api.setVisible(on);
  }, { rootMargin: '160px 0px' });
  io.observe(view);
})();
