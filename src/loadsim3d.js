/* How to load your dumpster — interactive 3D guide.
   Containers are modelled to Champion's dimensioned drawings, in Champion's paint colour and stencilled phone number.
   Uses three.js (vendored in assets/vendor). Drag to rotate. */
import * as THREE from "./vendor/three.module.js";

const root = document.getElementById("how-to-load");
if (root) boot();

function boot() {
  const stage = root.querySelector(".ls3d");
  const capEl = root.querySelector(".ls-cap");
  const dotsEl = root.querySelector(".ls-dots");
  const labelsEl = root.querySelector(".ls3d-labels");
  const wtEl = root.querySelector(".ls-wt");
  const hint = root.querySelector(".ls3d-hint");
  const BASE = new URL("./img/tex/", import.meta.url).href;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let WT = {};
  try { WT = JSON.parse(root.dataset.wt || "{}"); } catch (e) {}

  // ---------------------------------------------------------------- renderer
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { stage.classList.add("nogl"); capEl.textContent = "Load heavy, flat items first and spread them across the floor, then bulky items, then fill gaps with bags. Keep everything level and below the top rim, and make sure lids and doors close."; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Interactive 3D model of a Champion dumpster being loaded. Drag to rotate.");
  stage.insertBefore(canvas, stage.firstChild);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1.6, 0.5, 300);
  const hemi = new THREE.HemisphereLight(0xdcebff, 0x8d8576, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(14, 24, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.7);
  fill.position.set(-12, 9, 16);
  scene.add(fill);

  // ---------------------------------------------------------------- helpers
  const rngf = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R0 = rngf(11);
  const mkCanvas = (w, h, fn) => { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); return c; };
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const ctex = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso; return t; };
  const speckle = (g, w, h, n, a, r = R0) => { for (let i = 0; i < n; i++) { const v = (r() * 255) | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
  const loadImg = (n) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + n + ".jpg"; });
  const imgTex = (img) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------------------------------------------------------------- textures & materials (built once, after photos load)
  let M = null;
  const PAINT = 0x7f979f, STENCIL = "#1f49b8", decals = {};
  // blue spray-stencil lettering, with the little bridges a real stencil leaves
  function stencil(text) {
    if (decals[text]) return decals[text];
    const px = 160, font = `800 ${px}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`, probe = document.createElement("canvas").getContext("2d");
    probe.font = font; const tw = Math.ceil(probe.measureText(text).width), pad = 14, rg = rngf(text.length * 31 + text.charCodeAt(0));
    const c = mkCanvas(tw + pad * 2, px + pad, (g, w, h) => {
      g.font = font; g.textBaseline = "alphabetic"; g.fillStyle = STENCIL; g.fillText(text, pad, px * 0.86 + pad / 2);
      g.globalCompositeOperation = "destination-out";
      let x = pad; for (const ch of text) { const cw = g.measureText(ch).width; if (/\d/.test(ch)) g.fillRect(x + cw / 2 - px * 0.022, 0, px * 0.044, h); x += cw; }
      for (let i = 0; i < w * 0.5; i++) { g.globalAlpha = rg() * 0.6; g.fillRect(rg() * w, rg() * h, 1 + rg() * 3, 1 + rg() * 2); }
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.dec = true;
    return (decals[text] = { mat: m, aspect: c.width / c.height });
  }
  async function loadAssets() {
    try { await Promise.race([document.fonts.load('800 64px "Barlow Condensed"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
    const mat = (o) => new THREE.MeshStandardMaterial(o);

    const tDry = ctex(mkCanvas(256, 128, (g, w, h) => { g.fillStyle = "#e7e3d7"; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, 0.07); g.strokeStyle = "rgba(120,110,90,.35)"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); }));
    const tPly = ctex(mkCanvas(256, 128, (g, w, h) => { g.fillStyle = "#c79d62"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.strokeStyle = `rgba(110,70,25,${0.12 + R0() * 0.2})`; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2); g.stroke(); } }));
    const cardC = mkCanvas(128, 128, (g, w, h) => { g.fillStyle = "#b98d55"; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, 0.08); g.fillStyle = "rgba(0,0,0,.05)"; for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1.5); });
    const tCard = ctex(cardC);
    const tCardTop = ctex(mkCanvas(128, 128, (g, w, h) => { g.drawImage(cardC, 0, 0); g.fillStyle = "#d9c89c"; g.fillRect(0, h / 2 - 9, w, 18); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, h / 2 - 9, w, 3); }));
    const tWood = ctex(mkCanvas(128, 128, (g, w, h) => { g.fillStyle = "#6f4627"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.strokeStyle = `rgba(30,15,5,${0.1 + R0() * 0.25})`; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 12) g.lineTo(x, y + Math.sin(x * 0.07 + y * 0.5) * 1.5); g.stroke(); } }));
    const tDrawers = ctex(mkCanvas(256, 256, (g, w, h) => { g.fillStyle = "#6f4627"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.strokeStyle = `rgba(30,15,5,${0.1 + R0() * 0.2})`; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 1); g.stroke(); } g.strokeStyle = "#2c1809"; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.strokeRect(10, 10 + i * 80, w - 20, 72); g.fillStyle = "#c9b27a"; g.beginPath(); g.arc(w / 2, 46 + i * 80, 7, 0, 7); g.fill(); } }));
    const tFabric = ctex(mkCanvas(128, 128, (g, w, h) => { g.fillStyle = "#5d6671"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.07)"; for (let i = 0; i < w; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } speckle(g, w, h, 400, 0.08); }), 2, 2);
    const tShingle = ctex(mkCanvas(256, 128, (g, w, h) => { g.fillStyle = "#34383b"; g.fillRect(0, 0, w, h); speckle(g, w, h, 1600, 0.16); g.fillStyle = "rgba(0,0,0,.35)"; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2); g.fillStyle = "rgba(0,0,0,.28)"; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 20; x < w; x += 40) g.fillRect(x, y, 2, 16); }));
    const tLid = ctex(mkCanvas(256, 256, (g, w, h) => { for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, "#1b1c1e"); gr.addColorStop(0.5, "#34373b"); gr.addColorStop(1, "#18191b"); g.fillStyle = gr; g.fillRect(x, 0, 16, h); } speckle(g, w, h, 600, 0.06); }), 1, 1);
    const tMattress = ctex(mkCanvas(256, 128, (g, w, h) => { g.fillStyle = "#e9e7df"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(90,120,160,.35)"; g.lineWidth = 3; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } speckle(g, w, h, 300, 0.06); }));
    const tDirt = ctex(mkCanvas(256, 256, (g, w, h) => { g.fillStyle = "#6b5236"; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const v = R0() > 0.5; g.fillStyle = v ? "rgba(130,100,65,.12)" : "rgba(40,28,15,.12)"; g.beginPath(); g.arc(R0() * w, R0() * h, 4 + R0() * 18, 0, 7); g.fill(); } speckle(g, w, h, 4000, 0.22); }), 3, 2);
    const tConc = ctex(mkCanvas(128, 128, (g, w, h) => { g.fillStyle = "#9b9a95"; g.fillRect(0, 0, w, h); speckle(g, w, h, 1200, 0.22); for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(60,60,58,.25)"; g.beginPath(); g.arc(R0() * w, R0() * h, 2 + R0() * 7, 0, 7); g.fill(); } }));
    const tAsph = ctex(mkCanvas(256, 256, (g, w, h) => { g.fillStyle = "#575c61"; g.fillRect(0, 0, w, h); speckle(g, w, h, 3500, 0.1); }), 22, 22);
    const tFloor = ctex(mkCanvas(256, 256, (g, w, h) => { g.fillStyle = "#4c545a"; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, 0.1); g.strokeStyle = "rgba(0,0,0,.25)"; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(R0() * w, R0() * h); g.lineTo(R0() * w, R0() * h); g.stroke(); } }), 4, 2);

    const paintCan = mat({ color: 0xb9bec2, roughness: 0.35, metalness: 0.7 });
    const tWear = ctex(mkCanvas(512, 512, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, 0.035); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(60,70,75,${0.05 + R0() * 0.08})`; g.lineWidth = 0.6 + R0(); g.beginPath(); const x = R0() * w, y = R0() * h; g.moveTo(x, y); g.lineTo(x + (R0() - 0.5) * 90, y + (R0() - 0.5) * 30); g.stroke(); } for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(110,70,40,${0.05 + R0() * 0.1})`; g.beginPath(); g.arc(R0() * w, R0() * h, 1 + R0() * 4, 0, 7); g.fill(); } }), 2, 1);
    M = {
      tAsph,
      paint: mat({ color: PAINT, map: tWear, roughness: 0.62, metalness: 0.22 }),
      paintIn: mat({ color: new THREE.Color(PAINT).multiplyScalar(0.62), map: tWear, roughness: 0.85, metalness: 0.15 }),
      hole: mat({ color: 0x15191c, roughness: 1 }),
      wheel: mat({ color: 0x23272a, roughness: 0.6, metalness: 0.4 }),
      lidP: mat({ color: 0x1d1f21, roughness: 0.55, metalness: 0.05 }),
      floor: mat({ map: tFloor, roughness: 0.85, metalness: 0.25 }),
      steel: mat({ color: 0x3a4146, roughness: 0.7, metalness: 0.5 }),
      steelLt: mat({ color: 0x9aa5ab, roughness: 0.6, metalness: 0.4 }),
      tire: mat({ color: 0x151515, roughness: 0.95 }),
      caster: mat({ color: 0x1c1c1c, roughness: 0.8 }),
      drywall: mat({ map: tDry, roughness: 0.95 }),
      ply: mat({ map: tPly, roughness: 0.85 }),
      card: mat({ map: tCard, roughness: 0.95 }),
      cardTop: mat({ map: tCardTop, roughness: 0.95 }),
      wood: mat({ map: tWood, roughness: 0.8 }),
      drawers: mat({ map: tDrawers, roughness: 0.75 }),
      fabric: mat({ map: tFabric, roughness: 1 }),
      shingle: mat({ map: tShingle, roughness: 1 }),
      lid: mat({ map: tLid, roughness: 0.5, metalness: 0.2 }),
      mattress: mat({ map: tMattress, roughness: 1 }),
      dirt: mat({ map: tDirt, roughness: 1 }),
      conc: mat({ map: tConc, roughness: 1, flatShading: true }),
      bagB: mat({ color: 0x16191b, roughness: 0.3 }),
      bagG: mat({ color: 0x27412b, roughness: 0.32 }),
      bagW: mat({ color: 0xc9ced2, roughness: 0.28 }),
      bagT: mat({ color: 0x8a7a5e, roughness: 0.4 }),
      paintCan,
      paintLid: [0xc0392b, 0x2f6fb5, 0xd9b52b].map((c) => mat({ color: c, roughness: 0.5 })),
      leaf: mat({ color: 0x4f8a3d, roughness: 0.9, flatShading: true }),
      bark: mat({ color: 0x5a3d24, roughness: 1 }),
      edge: new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
    };
  }

  // ---------------------------------------------------------------- ground
  const groundMat = () => {
    const alpha = mkCanvas(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, "#fff"); gr.addColorStop(0.62, "#fff"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const at = new THREE.CanvasTexture(alpha);
    return new THREE.MeshStandardMaterial({ map: M.tAsph, alphaMap: at, transparent: true, roughness: 1, metalness: 0 });
  };
  let ground;

  // ---------------------------------------------------------------- item builders  (origin = bottom centre, length along x)
  const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y + h / 2, z); return m; };
  const grp = (...c) => { const g = new THREE.Group(); c.forEach((x) => g.add(x)); return g; };
  const lump = (geo, amt, rg, sx = 1, sy = 1, sz = 1, phase = 0) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + amt * Math.sin(x * 5.1 + phase) * Math.cos(z * 4.3 + y * 2.7 + phase * 1.7) + (rg() - 0.5) * amt * 0.5;
      p.setXYZ(i, x * n * sx, y * n * sy, z * n * sz);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const B = {
    drywall: () => ({ obj: box(8, 0.07, 4, M.drywall), l: 8, d: 4, h: 0.07 }),
    ply: () => ({ obj: box(8, 0.07, 4, M.ply), l: 8, d: 4, h: 0.07 }),
    flat: () => ({ obj: box(4, 0.06, 3, M.card), l: 4, d: 3, h: 0.06 }),
    lumber: (r = R0) => { const g = grp(box(8, 0.4, 0.85, M.wood), box(8, 0.38, 0.8, M.wood, 0, 0.4, 0.02)); g.rotation.y = (r() - 0.5) * 0.06; return { obj: g, l: 8, d: 0.9, h: 0.8 }; },
    wood: () => ({ obj: grp(box(4, 0.35, 0.8, M.wood), box(3.8, 0.3, 0.75, M.wood, 0.1, 0.35, 0.05)), l: 4, d: 0.9, h: 0.65 }),
    box: (r = R0) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.8), [M.card, M.card, M.cardTop, M.card, M.card, M.card])); m.position.y = 0.8; return { obj: grp(m), l: 2.2, d: 1.8, h: 1.6 }; },
    boxL: () => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(3, 2, 2.2), [M.card, M.card, M.cardTop, M.card, M.card, M.card])); m.position.y = 1; return { obj: grp(m), l: 3, d: 2.2, h: 2 }; },
    couch: () => ({ obj: grp(box(6.4, 1.0, 2.7, M.fabric, 0, 0.15), box(6.4, 1.4, 0.75, M.fabric, 0, 1.0, -0.98), box(0.8, 1.15, 2.7, M.fabric, -2.8, 1.0, 0), box(0.8, 1.15, 2.7, M.fabric, 2.8, 1.0, 0), box(1.6, 0.5, 1.8, M.fabric, -1.6, 1.15, 0.3), box(1.6, 0.5, 1.8, M.fabric, 0, 1.15, 0.3), box(1.6, 0.5, 1.8, M.fabric, 1.6, 1.15, 0.3), box(0.3, 0.3, 0.3, M.steel, -2.9, 0, 1), box(0.3, 0.3, 0.3, M.steel, 2.9, 0, 1), box(0.3, 0.3, 0.3, M.steel, -2.9, 0, -1), box(0.3, 0.3, 0.3, M.steel, 2.9, 0, -1)), l: 6.4, d: 2.8, h: 2.4 }),
    dresser: () => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(3.6, 3, 1.7), [M.wood, M.wood, M.wood, M.wood, M.drawers, M.wood])); m.position.y = 1.5; return { obj: grp(m), l: 3.6, d: 1.7, h: 3 }; },
    shingles: () => ({ obj: grp(box(3, 0.78, 1.6, M.shingle)), l: 3, d: 1.6, h: 0.78 }),
    mattress: () => ({ obj: box(6.4, 0.75, 3.4, M.mattress), l: 6.4, d: 3.4, h: 0.75 }),
    tire: () => { const m = sh(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.38, 14, 28), M.tire)); m.rotation.x = Math.PI / 2; m.position.y = 0.38; return { obj: grp(m), l: 2.2, d: 2.2, h: 0.76 }; },
    paint: () => { const g = new THREE.Group(); [[-0.5, 0], [0.5, 0.25], [0, -0.6]].forEach(([x, z], i) => { const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 18), M.paintCan)); c.position.set(x, 0.5, z); const l = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 18), M.paintLid[i % 3])); l.position.set(x, 1.04, z); g.add(c, l); }); return { obj: g, l: 1.8, d: 1.8, h: 1.1 }; },
    chunk: (r = R0, k = 1) => { const s = (0.9 + r() * 0.7) * k; const m = sh(new THREE.Mesh(lump(new THREE.IcosahedronGeometry(1, 1), 0.28, r, s * 1.25, s * 0.78, s, r() * 6), M.conc)); m.position.y = 0.72 * s; m.rotation.y = r() * 6; return { obj: grp(m), l: 2.2 * s, d: 1.8 * s, h: 1.45 * s, fp: 0.8 }; },
    bag: (r = R0, big) => {
      const s = (big ? 1.08 : 0.92) + (r() - 0.5) * 0.18;
      const m = sh(new THREE.Mesh(lump(new THREE.SphereGeometry(1, 22, 16), 0.16, r, 1.0 * s, 0.68 * s, 0.98 * s, r() * 9), (() => { const q = r(); return q < 0.4 ? M.bagB : q < 0.65 ? M.bagG : q < 0.85 ? M.bagW : M.bagT; })()));
      m.position.y = 0.66 * s; m.rotation.y = r() * 6;
      const knot = sh(new THREE.Mesh(new THREE.ConeGeometry(0.13 * s, 0.3 * s, 7), m.material)); knot.position.set(0.1 * s, 1.3 * s, 0); knot.rotation.z = (r() - 0.5) * 0.7;
      m.add(knot); knot.position.y = 0.66; knot.position.x = 0.05; knot.scale.setScalar(1 / s);
      return { obj: grp(m), l: 2.05 * s, d: 2.0 * s, h: 1.32 * s, fp: 0.6, sink: 0.25 * s };
    },
    branches: (r = R0) => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const len = 3.8 + r() * 2.2; const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, len, 6), M.bark)); c.rotation.z = Math.PI / 2 + (r() - 0.5) * 0.35; c.rotation.y = (r() - 0.5) * 0.9; c.position.set((r() - 0.5) * 1.2, 0.2 + r() * 0.7, (r() - 0.5) * 1.6); g.add(c); const lf = sh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + r() * 0.35, 0), M.leaf)); lf.position.set(c.position.x + (r() - 0.5) * 3.5, c.position.y + 0.15, c.position.z + (r() - 0.5) * 0.8); lf.scale.y = 0.7; g.add(lf); } return { obj: g, l: 6, d: 2.5, h: 1.1, fp: 0.9 }; },
  };

  // ---------------------------------------------------------------- packing (a height map so cargo rests on what is below it)
  class Pack {
    constructor(Li, Wi) { this.Li = Li; this.Wi = Wi; this.c = 0.5; this.nx = Math.ceil(Li / this.c); this.nz = Math.ceil(Wi / this.c); this.h = new Float32Array(this.nx * this.nz); }
    cells(x, z, l, d) { const c = this.c, x0 = Math.max(0, Math.floor((x - l / 2 + this.Li / 2) / c)), x1 = Math.min(this.nx - 1, Math.floor((x + l / 2 + this.Li / 2) / c - 1e-6)), z0 = Math.max(0, Math.floor((z - d / 2 + this.Wi / 2) / c)), z1 = Math.min(this.nz - 1, Math.floor((z + d / 2 + this.Wi / 2) / c - 1e-6)); return [x0, x1, z0, z1]; }
    top(x, z, l, d) { const [x0, x1, z0, z1] = this.cells(x, z, l, d); let m = 0; for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) m = Math.max(m, this.h[i * this.nz + j]); return m; }
    raise(x, z, l, d, top) { const [x0, x1, z0, z1] = this.cells(x, z, l, d); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) this.h[i * this.nz + j] = Math.max(this.h[i * this.nz + j], top); }
    avg(x, z, l, d) { const [x0, x1, z0, z1] = this.cells(x, z, l, d); let s = 0, n = 0; for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { s += this.h[i * this.nz + j]; n++; } return n ? s / n : 0; }
  }

  // plan builder: collects placed items into the current step
  function Planner(Li, Wi, Hi, rg) {
    const pk = new Pack(Li, Wi);
    const api = {
      pk, steps: [], cur: null,
      step(t, extra) { api.cur = Object.assign({ t, items: [] }, extra || {}); api.steps.push(api.cur); return api.cur; },
      spot(b, x, z) {
        const fp = b.fp || 1, ins = b.fp ? 0 : 0.35, l = Math.max(0.3, b.l * fp - ins), d = Math.max(0.3, b.d * fp - ins);
        x = clamp(x, -Li / 2 + b.l / 2 + 0.05, Li / 2 - b.l / 2 - 0.05); z = clamp(z, -Wi / 2 + b.d / 2 + 0.05, Wi / 2 - b.d / 2 - 0.05);
        return { x, z, l, d, top: pk.top(x, z, l, d) - (b.sink || 0) };
      },
      put(b, x, z, o = {}) {
        const s = api.spot(b, x, z); x = s.x; z = s.z; const l = s.l, d = s.d;
        const y = s.top + (o.lift || 0);
        pk.raise(x, z, l, d, y + b.h);
        b.obj.position.set(x, y, z);
        if (o.rotY) b.obj.rotation.y += o.rotY; else b.obj.rotation.y += (rg() - 0.5) * 0.08;
        api.cur.items.push({ obj: b.obj, y });
        return { x, y, z, top: y + b.h };
      },
      lane(seq, z, x0, x1, gap = 0.12) { let x = x0, i = 0; for (;;) { const b = seq[i % seq.length](); i++; if (x + b.l > x1 + 0.05) break; api.put(b, x + b.l / 2, z); x += b.l + gap; } return x; },
      // fill the lowest spots first until every spot reaches `target`
      fill(maker, target, o = {}) {
        const sx = o.sx || 2.1, sz = o.sz || 2.3, lanes = Math.max(1, Math.round(Wi / sz)), nx = Math.max(1, Math.floor((o.x1 ?? Li / 2) - (o.x0 ?? -Li / 2)) / sx | 0);
        const x0 = o.x0 ?? -Li / 2, x1 = o.x1 ?? Li / 2, cols = Math.max(1, Math.round((x1 - x0) / sx));
        const slots = []; for (let i = 0; i < cols; i++) for (let j = 0; j < lanes; j++) slots.push([x0 + (i + 0.5) * ((x1 - x0) / cols) + (j % 2 ? 0.25 : -0.1), -Wi / 2 + (j + 0.5) * (Wi / lanes)]);
        for (let pass = 0; pass < (o.passes || 9); pass++) {
          const order = slots.map((s) => [pk.top(s[0], s[1], sx * 0.75, sz * 0.75), s]).sort((a, b) => a[0] - b[0]);
          let placed = 0;
          for (const [h, s] of order) { const b = maker(), px = s[0] + (rg() - 0.5) * 0.3, pz = s[1] + (rg() - 0.5) * 0.3; if (api.spot(b, px, pz).top + b.h * 0.85 > target) continue; api.put(b, px, pz); placed++; }
          if (!placed) break;
        }
      },
    };
    return api;
  }

  // ---------------------------------------------------------------- per-size specs
  const SPEC = {
    3: { kind: "fl", L: 6, W: 4, H: 4, Hf: 3.4, Hb: 4, fy: 0.62, frontRibs: true, pocket: { y: 1.85, h: 0.55, len: 3.1, z: 0.35, fins: true }, label: "3 yard" },
    6: { kind: "fl", L: 6, W: 5.67, H: 5.55, Hf: 4.0, Hb: 4.25, peak: { run: 1.15, h: 5.55 }, fy: 0.32, pocket: { y: 2.0, h: 0.62, len: 2.3, z: 1.55 }, label: "6 yard" },
    10: { kind: "low", L: 16, W: 8, H: 2, doorH: 3.9, bays: 11, bands: [0.62], label: "10 yard low-boy" },
    25: { kind: "roll", L: 20, W: 8, H: 4, doorH: 4.35, bays: 12, bands: [0.45], label: "25 yard" },
    40: { kind: "roll", L: 22, W: 8, H: 6, doorH: 6.3, bays: 13, bands: [0.33, 0.62], label: "40 yard" },
  };
  const T_ROLL = ["Heavy, flat items go in first — spread them across the whole floor.", "Bulky items next. Break furniture down and keep the weight even from front to back.", "Fill the gaps with bags and loose debris so nothing is wasted.", "Keep it level and below the top rim, then close the rear door. Done right!"];
  const T_FRONT = ["Flatten boxes and break things down so they lie flat.", "Heavier items on the bottom, spread out evenly.", "Bags on top. Fill the gaps — no dirt or concrete in a 3 or 6-yard.", "Close the lids — they must shut all the way. Done right!"];
  const T_LOW = ["The 10-yard low-boy is for clean dirt, concrete, asphalt and rock only.", "Spread it evenly from front to back — don't pile it in one spot.", "Stop at the top of the walls and keep trash out of it. Done right!"];

  // geometry facts shared by plans and bins
  function dims(sp) { const t = 0.12; return { Li: sp.L - 2 * t, Wi: sp.W - 2 * t, Hi: sp.Hf || sp.H, fy: sp.fy || 1.0, t }; }

  function planRight(sp) {
    const { Li, Wi, Hi } = dims(sp), rg = rngf(5 + sp.L), P = Planner(Li, Wi, Hi, rg);
    const bagM = () => B.bag(rg, rg() > 0.45);
    if (sp.kind === "roll") {
      P.step(T_ROLL[0]);
      const seq = [B.drywall, B.ply, B.drywall, B.ply];
      [-Wi / 4, Wi / 4].forEach((z, k) => { const xe = P.lane(seq.slice(k), z, -Li / 2 + 0.1, Li / 2 - 0.1); P.lane([B.flat], z, xe, Li / 2 - 0.1); });
      for (let k = 0; k < 2; k++) [-Wi / 4, Wi / 4].forEach((z) => P.lane([B.flat, B.lumber].slice(k % 2, k % 2 + 1), z + (k ? 0.4 : -0.3), -Li / 2 + 0.2 + k, -Li / 2 + 8.2 + k * 8));
      P.step(T_ROLL[1]);
      const tall = Hi > 5, bx = () => B.box(rg);
      P.lane(tall ? [B.couch, B.boxL, B.dresser, bx, B.boxL] : [B.couch, B.boxL, bx, B.boxL, B.couch], -Wi / 4, -Li / 2 + 0.1, Li / 2 - 0.1, 0.2);
      P.lane(tall ? [B.dresser, bx, B.couch, B.boxL, B.dresser] : [B.boxL, bx, B.couch, bx, B.boxL], Wi / 4, -Li / 2 + 0.1, Li / 2 - 0.1, 0.2);
      P.step(T_ROLL[2]);
      P.fill(bagM, Hi * 0.7, { sx: 1.8, sz: 2.0 });
      P.step(T_ROLL[3], { done: true, closeDoor: true });
      P.fill(() => (rg() > 0.82 ? B.shingles() : bagM()), Hi * 0.94, { sx: 1.8, sz: 2.0, passes: 14 });
      return { steps: P.steps, fillTop: Hi, pk: P.pk };
    }
    if (sp.kind === "fl") {
      P.step(T_FRONT[0]);
      for (let k = 0; k < 3; k++) P.put(B.flat(), (rg() - 0.5) * 0.4, (rg() - 0.5) * 0.3, { rotY: (k % 2) * 0.12 });
      if (Wi > 4.5) P.put(B.flat(), 0, 0.2);
      P.step(T_FRONT[1]);
      P.put(B.wood(), -0.3, -Wi / 4); P.put(B.wood(), 0.3, Wi / 4);
      P.put(B.box(rg), -Li / 2 + 1.3, 0); P.put(B.box(rg), Li / 2 - 1.3, 0);
      P.step(T_FRONT[2]);
      P.fill(() => B.bag(rg, rg() > 0.5), Hi * 0.8, { sx: 2.0, sz: 2.0, passes: 8 });
      P.step(T_FRONT[3], { done: true, closeLid: true });
      return { steps: P.steps, fillTop: Hi, pk: P.pk };
    }
    // low-boy: rubble, then dirt (a morphing height-field mesh)
    P.step(T_LOW[0]);
    P.fill(() => B.chunk(rg, 0.6), 0.8, { sx: 1.9, sz: 2.0, passes: 2 });
    P.step(T_LOW[1], { dirt: { from: "heap", to: 0.55 } });
    P.step(T_LOW[2], { done: true, dirt: { from: 0.55, to: 0.93 } });
    return { steps: P.steps, fillTop: Hi, pk: P.pk };
  }

  function planWrong(sp) {
    const { Li, Wi, Hi } = dims(sp), rg = rngf(77 + sp.L), P = Planner(Li, Wi, Hi, rg);
    P.step("wrong"); const notes = [];
    const bagM = () => B.bag(rg, true);
    if (sp.kind === "roll") {
      // banned items at the front, everything else dumped at one end and piled over the rim
      const a = P.put(B.tire(), -Li / 2 + 1.6, -Wi / 4); P.put(B.tire(), -Li / 2 + 1.7, -Wi / 4, {});
      const b = P.put(B.mattress(), -Li / 2 + 3.9, Wi / 4 - 0.2); P.put(B.paint(), -Li / 2 + 1.5, Wi / 4);
      const x0 = Li * 0.12;
      P.lane([B.couch], -Wi / 4, x0, Li / 2 - 0.1); P.lane([B.dresser, B.boxL], Wi / 4, x0, Li / 2 - 0.1);
      P.fill(bagM, Hi * 1.45, { sx: 2.1, sz: 2.4, x0, x1: Li / 2, passes: 9 });
      notes.push({ p: [Li * 0.34, Hi * 1.62, 0], t: "Above the rim — the driver may unload it" }, { p: [Li * 0.02, -0.5, Wi / 2 + 0.5], t: "All the weight at one end — unsafe to haul" }, { p: [-Li / 2 + 2.6, Hi + 0.9, 0], t: "Tires, mattresses and paint aren't allowed" });
      return { steps: P.steps, notes, doorOpen: true };
    }
    if (sp.kind === "fl") {
      if (sp.L === 6 && sp.W === 4) { P.put(B.paint(), -1.6, 0); P.put({ ...B.chunk(rg) }, 0.6, 0); P.put(B.chunk(rg), 1.7, 0.3); }
      else { P.put(B.tire(), -1.4, -0.3); P.put(B.chunk(rg), 0.9, 0.9); P.put(B.chunk(rg), 1.9, -0.6); }
      P.fill(bagM, Hi * 1.5, { sx: 2.0, sz: 2.0, passes: 9 });
      if (sp.W > 4.5) P.put(B.mattress(), 0, 0, { rotY: 0.2 });
      notes.push({ p: [0, Hi * 1.95, 0], t: "Lid can't close — overfilled" }, sp.W > 4.5 ? { p: [0, Hi * 0.62, Wi / 2 + 0.3], t: "No concrete in a 6-yard" } : { p: [0, Hi * 0.62, Wi / 2 + 0.3], t: "No dirt or concrete in a 3-yard" }, { p: [0, -0.3, Wi / 2 + 0.4], t: sp.W > 4.5 ? "Tires and mattresses aren't allowed" : "Paint isn't allowed" });
      return { steps: P.steps, notes, lidStuck: true };
    }
    // low-boy
    P.put(B.couch(), Li * 0.28, -Wi / 5, { rotY: 0.3 }); P.put(B.bag(rg, true), -Li * 0.3, 0); P.put(B.bag(rg, true), -Li * 0.3 + 1.6, 1.2); P.put(B.chunk(rg, 0.7), Li * 0.02, 0.5);
    notes.push({ p: [0, Hi + 2.6, 0], t: "Piled above the walls in one spot" }, { p: [Li * 0.3, Hi + 1.6, -Wi / 5], t: "Trash mixed in = billed as mixed debris" });
    return { steps: P.steps, notes, dirtHeap: true };
  }

  // ---------------------------------------------------------------- bins
  const makeWall = (w, h, d, outerIdx, outerMat, innerMat, edge) => {
    const mats = Array.from({ length: 6 }, () => edge);
    mats[outerIdx] = outerMat; mats[outerIdx ^ 1] = innerMat;
    return sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats));
  };

  function buildBin(sp) {
    const { Li, Wi, Hi, fy } = dims(sp), L = sp.L, W = sp.W, H = sp.H;
    const g = new THREE.Group(), walls = [], mov = {};
    const cyl = (r, len, mat, x, y, z, axis = "z") => { const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 22), mat)); if (axis === "z") m.rotation.x = Math.PI / 2; else m.rotation.z = Math.PI / 2; m.position.set(x, y, z); return m; };
    // a wall is a group of parts with its own materials, so the cutaway can fade it as one piece
    const wall = (side, parent = g) => {
      const grp = new THREE.Group(); parent.add(grp);
      const paint = M.paint.clone(), dark = M.paintIn.clone(), edgeM = M.edge.clone();
      const w = { grp, side, ms: [paint, dark], o: 1, paint, edgeM };
      w.use = (m) => { const c = m.clone(); c.userData = { ...m.userData }; w.ms.push(c); return c; };
      w.box = (bw, bh, bd, x, y, z, m) => { const b = box(bw, bh, bd, m || paint, x, y, z); grp.add(b); return b; };
      w.panel = (bw, bh, bd, x, y, z, inner) => { const mats = Array.from({ length: 6 }, () => paint); mats[inner] = dark; const b = sh(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats)); b.position.set(x, y + bh / 2, z); b.add(new THREE.LineSegments(new THREE.EdgesGeometry(b.geometry), edgeM)); grp.add(b); return b; };
      w.decal = (text, ht, x, y, z, ry, maxW) => { const d = stencil(text); let wd = ht * d.aspect; if (maxW && wd > maxW) { ht *= maxW / wd; wd = maxW; } const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), w.use(d.mat)); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noShadow = true; grp.add(m); return m; };
      walls.push(w); return w;
    };
    g.add(box(L, 0.1, W, M.floor, 0, fy - 0.1, 0));

    if (sp.kind !== "fl") {
      // ---------------- roll-off / low-boy: front (hook end) at -x, rear doors at +x
      const dH = sp.doorH, nb = sp.bays, bw = L / nb, d0 = Math.floor((nb - 10) / 2), DIG = "8186054266";
      const bands = sp.bands, top = fy + H;
      const lo = sp.kind === "low" ? fy + 0.12 : fy + H * bands[bands.length - 1] + 0.14, hi = sp.kind === "low" ? fy + H * bands[0] : top - 0.3;
      const dht = Math.min(1.1, (hi - lo) * 0.74), dy = (lo + hi) / 2;
      [1, -1].forEach((s) => {
        const w = wall(s > 0 ? "+z" : "-z"), zo = s * (W / 2);
        w.panel(L - 0.2, H, 0.1, 0, fy, zo - s * 0.05, s > 0 ? 5 : 4);
        for (let i = 0; i <= nb; i++) w.box(0.26, H - 0.3, 0.2, clamp(-L / 2 + i * bw, -L / 2 + 0.13, L / 2 - 0.13), fy, zo + s * 0.1);
        w.box(L, 0.3, 0.42, 0, top - 0.3, zo + s * 0.09);
        w.box(L, 0.36, 0.36, 0, fy - 0.2, zo + s * 0.06);
        bands.forEach((f) => w.box(L - 0.3, 0.14, 0.1, 0, fy + H * f, zo + s * 0.05));
        for (let k = 0; k < 10; k++) w.decal(DIG[k], dht, s * (-L / 2 + (d0 + k + 0.5) * bw), dy, zo + s * 0.012, s > 0 ? 0 : Math.PI, bw - 0.45);
        if (sp.kind === "roll") { const st = w.use(M.steel); for (let y = fy + 0.55; y < top - 0.5; y += 0.85) w.box(bw - 0.5, 0.07, 0.07, -L / 2 + bw / 2, y, zo + s * 0.2, st); }
      });
      const f = wall("-x"), xo = -L / 2;
      f.panel(0.1, H, W - 0.2, xo + 0.05, fy, 0, 0);
      [-W / 2 + 0.15, -1.55, 1.55, W / 2 - 0.15].forEach((z) => f.box(0.22, H - 0.3, 0.28, xo - 0.1, fy, z));
      f.box(0.42, 0.3, W + 0.36, xo - 0.09, top - 0.3, 0);
      f.box(0.36, 0.36, W + 0.24, xo - 0.06, fy - 0.2, 0);
      const hh = Math.min(1.5, H * 0.62), dk = f.use(M.hole), st = f.use(M.steel);
      f.box(0.05, hh, 2.5, xo - 0.03, fy + 0.02, 0, dk); f.box(0.26, 0.18, 2.9, xo - 0.12, fy + hh, 0);
      f.box(0.12, 0.12, 2.5, xo - 0.12, fy + hh * 0.42, 0, st);
      // rear corner posts stay solid; the two door leaves swing on them
      [1, -1].forEach((s) => g.add(box(0.3, dH + 0.3, 0.3, M.paint, L / 2 - 0.15, fy - 0.2, s * (W / 2 + 0.06))));
      mov.doors = [];
      [1, -1].forEach((s) => {
        const piv = new THREE.Group(); piv.position.set(L / 2, fy, s * (W / 2 - 0.06)); g.add(piv);
        const w = wall("+x", piv), lw = W / 2 - 0.08, zc = -s * lw / 2;
        w.panel(0.1, dH, lw, 0.05, 0, zc, 1);
        [0, dH * 0.5 - 0.11, dH - 0.22].forEach((y) => w.box(0.14, 0.22, lw, 0.16, y, zc));
        [-s * 0.11, -s * (lw - 0.11)].forEach((z) => w.box(0.14, dH, 0.22, 0.16, 0, z));
        w.decal("818-605-4266", Math.min(0.62, dH * 0.2), 0.106, dH * 0.75, zc, Math.PI / 2, lw - 0.7);
        const sm = w.use(M.steel); w.box(0.1, 0.1, 0.9, 0.22, dH * 0.24, -s * (lw - 0.55), sm); w.box(0.12, 0.34, 0.12, 0.24, dH * 0.24 - 0.12, -s * (lw - 0.2), sm);
        mov.doors.push({ piv, s });
      });
      // under-frame: long rails with nose rollers in front, wheels at the rear
      [1.7, -1.7].forEach((z) => { g.add(box(L + 0.9, 0.5, 0.45, M.paint, -0.45, fy - 0.7, z)); g.add(cyl(0.3, 0.55, M.wheel, -L / 2 - 0.8, 0.32, z)); g.add(box(0.5, 0.34, 0.5, M.paint, -L / 2 - 0.62, fy - 0.9, z)); });
      [-L / 2 + 2, -L / 6, L / 6, L / 2 - 2].forEach((x) => g.add(box(0.3, 0.22, W - 0.3, M.paint, x, fy - 0.42, 0)));
      [W / 2 - 0.5, -W / 2 + 0.5].forEach((z) => { g.add(cyl(0.44, 0.42, M.wheel, L / 2 - 1.3, 0.44, z)); g.add(cyl(0.16, 0.46, M.steel, L / 2 - 1.3, 0.44, z)); g.add(box(1.2, 0.3, 0.6, M.paint, L / 2 - 1.3, fy - 0.5, z)); });
    } else {
      // ---------------- front-load: front face at +z, lids hinged toward the back
      const D = W, Hf = sp.Hf, Hb = sp.Hb, pk = sp.peak, zh = pk ? -D / 2 + pk.run : -D / 2, Hh = pk ? pk.h : Hb;
      [1, -1].forEach((s) => {
        const w = wall(s > 0 ? "+x" : "-x"), shp = new THREE.Shape();
        const pts = pk ? [[-D / 2, 0], [D / 2, 0], [D / 2, Hf], [zh, Hh], [-D / 2, Hb]] : [[-D / 2, 0], [D / 2, 0], [D / 2, Hf], [-D / 2, Hb]];
        pts.forEach((p, i) => (i ? shp.lineTo(p[0], p[1]) : shp.moveTo(p[0], p[1])));
        const m = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(shp, { depth: 0.08, bevelEnabled: false }), w.paint));
        m.rotation.y = -Math.PI / 2; m.position.set(s > 0 ? L / 2 : -L / 2 + 0.08, fy, 0); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), w.edgeM)); w.grp.add(m);
        // fork pocket sleeve
        const P = sp.pocket, dk = w.use(M.hole), x = s * (L / 2 + 0.2);
        w.box(0.4, P.h, P.len, x, fy + P.y, P.z);
        w.box(0.28, P.h - 0.14, 0.03, x, fy + P.y + 0.07, P.z + P.len / 2 + 0.005, dk);
        w.box(0.28, P.h - 0.14, 0.03, x, fy + P.y + 0.07, P.z - P.len / 2 - 0.005, dk);
        if (P.fins) [-0.25, 0.25].forEach((k) => w.box(0.3, 0.42, 0.06, s * (L / 2 + 0.15), fy + P.y + P.h, P.z + P.len * k));
      });
      const fw = wall("+z"), zf = D / 2;
      fw.panel(L, Hf, 0.08, 0, fy, zf - 0.04, 5);
      const P = sp.pocket;
      [1, -1].forEach((s) => fw.box(0.26, P.h + 0.3, 0.12, s * (L / 2 - 0.13), fy + P.y - 0.15, zf + 0.05));
      if (sp.frontRibs) {
        fw.box(L + 0.12, 0.34, 0.16, 0, fy + Hf - 0.34, zf + 0.03);
        [0.36, 0.66].forEach((k) => fw.box(L - 0.5, 0.09, 0.07, 0, fy + Hf * k, zf + 0.03));
        fw.decal("818-605-4266", 0.56, 0, fy + (Hf * 0.66 + 0.09 + Hf - 0.34) / 2, zf + 0.012, 0, L - 1.2);
      } else {
        fw.box(L + 0.12, 0.18, 0.14, 0, fy + Hf - 0.18, zf + 0.03);
        fw.decal("818-605-4266", 0.62, -0.5, fy + Hf - 0.95, zf + 0.012, 0, L - 1.6);
        [1.6, -1.6].forEach((x) => fw.box(0.34, 0.5, 0.14, x, fy - 0.3, zf + 0.03));
      }
      const bwl = wall("-z"); bwl.panel(L, Hb, 0.08, 0, fy, -D / 2 + 0.04, 4);
      if (pk) { const len = Math.hypot(pk.run, pk.h - Hb), pl = sh(new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 0.08, len + 0.1), M.paint)); pl.position.set(0, fy + (Hb + pk.h) / 2, (-D / 2 + zh) / 2); pl.rotation.x = -Math.atan2(pk.h - Hb, pk.run); g.add(pl); [1.6, -1.6].forEach((x) => g.add(box(0.34, 0.3, D - 0.4, M.paint, x, fy - 0.3, 0))); }
      else [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => { g.add(cyl(0.27, 0.2, M.wheel, a * (L / 2 - 0.55), 0.27, b * (D / 2 - 0.5), "x")); g.add(cyl(0.1, 0.24, M.steel, a * (L / 2 - 0.55), 0.27, b * (D / 2 - 0.5), "x")); g.add(box(0.36, 0.3, 0.5, M.steel, a * (L / 2 - 0.55), fy - 0.4, b * (D / 2 - 0.5))); });
      // black ribbed plastic lids
      const run = D / 2 - zh, th0 = Math.atan2(Hh - Hf, run), Ls = Math.hypot(run, Hh - Hf) + 0.32;
      g.add(cyl(0.05, L + 0.2, M.steel, 0, fy + Hh + 0.06, zh, "x"));
      mov.lids = [-1, 1].map((s) => {
        const piv = new THREE.Group(); piv.position.set(s * (L / 4), fy + Hh + 0.04, zh); piv.userData.rx0 = th0; piv.rotation.x = th0; g.add(piv);
        const lw = L / 2 - 0.03; piv.add(box(lw, 0.08, Ls, M.lidP, 0, 0, Ls / 2));
        for (let i = 0; i < 6; i++) piv.add(box(0.2, 0.07, Ls - 0.5, M.lidP, -lw / 2 + 0.3 + i * ((lw - 0.6) / 5), 0.08, Ls / 2 + 0.05));
        piv.add(box(lw, 0.14, 0.08, M.lidP, 0, -0.08, Ls - 0.04));
        return piv;
      });
    }

    // fill-line guide
    const hy = fy + Hi * 0.97, x = Li / 2 - 0.1, z = Wi / 2 - 0.1;
    const rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-x, hy, -z], [x, hy, -z], [x, hy, z], [-x, hy, z]].map((p) => new THREE.Vector3(...p))), new THREE.LineDashedMaterial({ color: 0x1fa84f, dashSize: 0.5, gapSize: 0.3, transparent: true, opacity: 0 }));
    rim.computeLineDistances(); g.add(rim);
    g.userData = { walls, mov, rim, fy, Li, Wi, Hi, sp };
    return g;
  }

  // dirt height-field mesh for the low-boy
  function makeDirt(Li, Wi, rg) {
    const nx = 56, nz = 26, geo = new THREE.PlaneGeometry(Li - 0.1, Wi - 0.1, nx, nz); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, base = new Float32Array(p.count), ph = rg() * 9;
    for (let i = 0; i < p.count; i++) base[i] = Math.sin(p.getX(i) * 0.9 + ph) * Math.cos(p.getZ(i) * 1.3) * 0.5 + (rg() - 0.5) * 0.5;
    const m = sh(new THREE.Mesh(geo, M.dirt)); m.userData = { base, Li, Wi };
    m.setLevel = (fill, heap, Hi, Hmax) => {
      const arr = geo.attributes.position, b = m.userData.base;
      for (let i = 0; i < arr.count; i++) {
        const x = arr.getX(i) / (Li / 2), z = arr.getZ(i) / (Wi / 2);
        const mound = Math.exp(-(x * x * 6 + z * z * 5)) * Hmax;
        const lvl = fill * Hi + b[i] * 0.07;
        arr.setY(i, Math.max(0.05, lerp(lvl, Math.max(lvl * 0.15, mound), heap)));
      }
      arr.needsUpdate = true; geo.computeVertexNormals();
    };
    return m;
  }

  // ---------------------------------------------------------------- backgrounds (built in code: driveway, job site, business lot)
  const envs = {}; let envCur = null, envPick = null;
  const ENV_DEFAULT = { 3: "biz", 6: "biz", 10: "site", 25: "home", 40: "site" };
  function envMats() {
    if (M.env) return M.env;
    const mat = (o) => new THREE.MeshStandardMaterial(o);
    const tx = (base, n, a, rx, ry, extra) => ctex(mkCanvas(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, n, a); if (extra) extra(g, w, h); }), rx, ry);
    const rows = (g, w, h, n, c, lw = 2) => { g.strokeStyle = c; g.lineWidth = lw; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, (i * h) / n); g.lineTo(w, (i * h) / n); g.stroke(); } };
    const cols = (g, w, h, n, c, lw = 2) => { g.strokeStyle = c; g.lineWidth = lw; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo((i * w) / n, 0); g.lineTo((i * w) / n, h); g.stroke(); } };
    const fade = new THREE.CanvasTexture(mkCanvas(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, "#fff"); gr.addColorStop(0.66, "#fff"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    const gnd = (t) => mat({ map: t, alphaMap: fade, transparent: true, roughness: 1 });
    const brick = (g, w, h, nr, nc, c) => { rows(g, w, h, nr, c, 2); g.strokeStyle = c; for (let r = 0; r < nr; r++) for (let k = 0; k <= nc; k++) { const x = ((k + (r % 2) * 0.5) * w) / nc; g.beginPath(); g.moveTo(x, (r * h) / nr); g.lineTo(x, ((r + 1) * h) / nr); g.stroke(); } };
    M.env = {
      grass: gnd(tx("#5d8a3a", 7000, 0.2, 34, 34, (g, w, h) => { for (let i = 0; i < 60; i++) { g.fillStyle = R0() > 0.5 ? "rgba(120,160,70,.25)" : "rgba(40,80,30,.25)"; g.beginPath(); g.arc(R0() * w, R0() * h, 6 + R0() * 22, 0, 7); g.fill(); } })),
      dirtG: gnd(tx("#a08560", 6000, 0.16, 12, 12, (g, w, h) => { for (let i = 0; i < 50; i++) { g.fillStyle = R0() > 0.5 ? "rgba(150,125,90,.3)" : "rgba(95,75,50,.3)"; g.beginPath(); g.arc(R0() * w, R0() * h, 8 + R0() * 26, 0, 7); g.fill(); } g.strokeStyle = "rgba(70,55,38,.35)"; g.lineWidth = 7; g.setLineDash([5, 4]); [70, 96].forEach((y) => { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(90, y - 30, 170, y + 34, 256, y); g.stroke(); }); })),
      asphG: gnd(M.tAsph),
      conc: mat({ map: tx("#bdbab2", 3000, 0.08, 6, 2, (g, w, h) => { g.strokeStyle = "rgba(80,80,75,.55)"; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }), roughness: 0.95 }),
      walk: mat({ map: tx("#c4c1ba", 3000, 0.08, 1, 18, (g, w, h) => { g.strokeStyle = "rgba(80,80,75,.55)"; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }), roughness: 0.95 }),
      road: mat({ map: M.tAsph, roughness: 1 }),
      siding: mat({ map: tx("#dcd5c5", 800, 0.04, 2, 2, (g, w, h) => rows(g, w, h, 12, "rgba(90,80,60,.35)", 2)), roughness: 0.9 }),
      roof: mat({ map: tx("#4b4743", 3000, 0.15, 4, 3, (g, w, h) => brick(g, w, h, 12, 8, "rgba(0,0,0,.35)")), roughness: 1 }),
      fence: mat({ map: tx("#a47a4d", 1500, 0.1, 12, 1, (g, w, h) => cols(g, w, h, 5, "rgba(50,30,10,.55)", 3)), roughness: 0.9 }),
      garage: mat({ map: tx("#f1efe9", 300, 0.03, 1, 1, (g, w, h) => { rows(g, w, h, 4, "rgba(90,90,90,.5)", 3); g.strokeStyle = "rgba(120,120,120,.4)"; g.lineWidth = 2; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) g.strokeRect(c * 64 + 9, r * 64 + 10, 46, 44); }), roughness: 0.7 }),
      stucco: mat({ map: tx("#cfc6b3", 5000, 0.07, 6, 2), roughness: 1 }),
      cmu: mat({ map: tx("#a9a8a3", 2500, 0.12, 2, 2, (g, w, h) => brick(g, w, h, 8, 4, "rgba(60,60,58,.6)")), roughness: 1 }),
      rollup: mat({ map: tx("#8f979c", 300, 0.04, 1, 1, (g, w, h) => rows(g, w, h, 26, "rgba(40,45,50,.5)", 2)), roughness: 0.5, metalness: 0.5 }),
      osb: mat({ map: tx("#c9a66b", 4000, 0.16, 2, 2), roughness: 0.95 }),
      glass: mat({ color: 0x31465a, roughness: 0.12, metalness: 0.7 }),
      trim: mat({ color: 0xf4f2ec, roughness: 0.7 }), door: mat({ color: 0x072048, roughness: 0.6 }),
      lumber: mat({ color: 0xdcb982, roughness: 0.9 }), cone: mat({ color: 0xf26a1b, roughness: 0.6 }), white: mat({ color: 0xf5f5f5, roughness: 0.6 }),
      potty: mat({ color: 0x2c7fa0, roughness: 0.55 }), yellow: mat({ color: 0xf2c417, roughness: 0.5 }), black: mat({ color: 0x1d1f21, roughness: 0.7 }),
      leaf1: mat({ color: 0x4d8438, roughness: 1, flatShading: true }), leaf2: mat({ color: 0x3c6f30, roughness: 1, flatShading: true }), trunk: mat({ color: 0x5b4028, roughness: 1 }),
      link: new THREE.MeshStandardMaterial({ map: ctex(mkCanvas(64, 64, (g, w, h) => { g.strokeStyle = "rgba(205,210,215,.95)"; g.lineWidth = 2.2; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } }), 10, 6), transparent: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, alphaTest: 0.3 }),
      dirtPile: mat({ color: 0x8a6c47, roughness: 1, flatShading: true }),
    };
    return M.env;
  }
  function buildEnv(kind) {
    const E = envMats(), g = new THREE.Group(), rg = rngf(kind.length * 97);
    const sec = { back: [0, -1], left: [-1, 0], right: [1, 0] }, secs = [];
    const S = {}; Object.keys(sec).forEach((k) => { const sg = new THREE.Group(); g.add(sg); S[k] = sg; secs.push({ g: sg, dir: sec[k] }); });
    const far = (m) => { m.castShadow = false; return m; };
    const ground = (m) => { const c = new THREE.Mesh(new THREE.CircleGeometry(85, 72), m); c.rotation.x = -Math.PI / 2; c.receiveShadow = true; g.add(c); };
    const cylY = (r0, r1, h, m, x, y, z, seg = 14) => { const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m)); c.position.set(x, y + h / 2, z); return c; };
    const tree = (p, x, z, s = 1) => { p.add(far(cylY(0.45 * s, 0.6 * s, 7 * s, E.trunk, x, 0, z, 8))); [[0, 10, 0, 5], [2.4, 8.4, 1, 3.6], [-2.2, 8.8, -1.2, 3.8], [0.4, 12.6, 0.6, 3.2]].forEach(([dx, y, dz, r], i) => { const f = far(sh(new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), i % 2 ? E.leaf2 : E.leaf1))); f.position.set(x + dx * s, y * s, z + dz * s); f.rotation.y = rg() * 6; p.add(f); }); };
    const shrub = (p, x, z, r = 1.4) => { const f = sh(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), rg() > 0.5 ? E.leaf1 : E.leaf2)); f.position.set(x, r * 0.7, z); f.scale.y = 0.8; p.add(f); };
    const gable = (base, h, len, capM, sideM) => { const s = new THREE.Shape(); s.moveTo(-base / 2, 0); s.lineTo(base / 2, 0); s.lineTo(0, h); s.closePath(); return far(sh(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }), [capM, sideM]))); };
    const cone = (p, x, z) => { p.add(box(1.1, 0.1, 1.1, E.cone, x, 0, z)); p.add(cylY(0.08, 0.42, 2.1, E.cone, x, 0.1, z, 14)); p.add(cylY(0.2, 0.28, 0.45, E.white, x, 1.0, z, 14)); };

    if (kind === "home") {
      ground(E.grass);
      g.add(box(47, 0.05, 18, E.conc, 4.5, 0, 0));                         // driveway, garage to street
      g.add(box(5, 0.07, 110, E.walk, 30.5, 0, 0)); g.add(box(0.6, 0.35, 110, E.conc, 33.3, 0, 0)); g.add(box(60, 0.03, 130, E.road, 63.6, 0, 0));
      const H = S.left;                                                     // the house, beyond the front of the dumpster
      H.add(far(box(22, 10, 24, E.siding, -30, 0, 0))); H.add(far(box(0.2, 7.6, 16, E.garage, -18.9, 0, 0))); H.add(far(box(0.3, 8.1, 17, E.trim, -19.02, 0, 0)));
      const r1 = gable(27, 6.5, 23.5, E.siding, E.roof); r1.rotation.y = Math.PI / 2; r1.position.set(-42, 10, 0); H.add(r1);
      H.add(far(box(24, 10, 32, E.siding, -35, 0, -28)));
      const r2 = gable(27, 6.5, 33.5, E.siding, E.roof); r2.position.set(-35, 10, -44.7); H.add(r2);
      H.add(far(box(0.2, 7, 3.4, E.door, -22.9, 0.4, -15.5))); H.add(far(box(0.3, 7.5, 4.2, E.trim, -22.98, 0.4, -15.5))); H.add(box(3, 0.4, 5, E.conc, -21.5, 0, -15.5));
      [-23.5, -34].forEach((z) => { H.add(far(box(0.2, 4.2, 6, E.glass, -22.9, 3.4, z))); H.add(far(box(0.3, 4.8, 6.6, E.trim, -22.98, 3.1, z))); });
      [-19.5, -27, -30.5, -38].forEach((z) => shrub(H, -21, z, 1.3 + rg() * 0.4));
      [[-18, 11.2, E.black], [-18, 13.4, E.leaf2]].forEach(([x, z, m]) => { H.add(box(2, 3.4, 2, m, x, 0, z)); });
      const Bk = S.back;                                                    // side-yard fence and the neighbour's trees
      Bk.add(box(63, 6, 0.25, E.fence, 8.5, 0, -14)); for (let x = -23; x <= 40; x += 8) Bk.add(box(0.45, 6.4, 0.45, E.fence, x, 0, -13.8));
      tree(Bk, -6, -22, 1); tree(Bk, 14, -25, 1.2); tree(Bk, 31, -21, 0.9);
      [-12, 2, 22].forEach((x) => shrub(Bk, x, -12, 1.2));
      S.right.add(box(0.35, 3.6, 0.35, E.trunk, 28.5, 0, 11.5)); S.right.add(box(0.9, 0.8, 1.6, E.black, 28.5, 3.6, 11.5));
    } else if (kind === "site") {
      ground(E.dirtG);
      [[-6, 0, 9, 0.2], [4, 0, -9.5, -0.1]].forEach(([x, y, z, r]) => { const p = box(8, 0.08, 4, E.osb, x, y, z); p.rotation.y = r; g.add(p); });
      const Bk = S.back, z0 = -17, z1 = -37, y0 = 0.5, sh9 = 9;                // a house being framed
      Bk.add(box(48, y0, 22, E.conc, 0, 0, -27));
      const studs = []; for (let x = -23; x <= 23.01; x += 1.33) { if (!(x > -4 && x < -0.5) && !(x > 9 && x < 15)) studs.push([x, z0]); studs.push([x, z1]); } for (let z = z0 - 1.33; z > z1; z -= 1.33) { studs.push([-23, z]); studs.push([23, z]); if (z < -24) studs.push([4, z]); }
      const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, sh9, 0.3), E.lumber, studs.length), o = new THREE.Object3D();
      studs.forEach((p, i) => { o.position.set(p[0], y0 + sh9 / 2, p[1]); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); }); sm.receiveShadow = true; Bk.add(sm);
      [z0, z1].forEach((z) => { Bk.add(far(box(46.3, 0.3, 0.32, E.lumber, 0, y0 + sh9, z))); Bk.add(far(box(46.3, 0.15, 0.32, E.lumber, 0, y0, z))); });
      [-23, 23].forEach((x) => Bk.add(far(box(0.32, 0.3, 20, E.lumber, x, y0 + sh9, -27))));
      Bk.add(far(box(3.8, 0.8, 0.32, E.lumber, -2.25, y0 + 7, z0))); Bk.add(far(box(6.3, 0.8, 0.32, E.lumber, 12, y0 + 6.4, z0))); Bk.add(far(box(6.3, 0.2, 0.32, E.lumber, 12, y0 + 2.8, z0)));
      [[-21, 4], [-17, 4], [-13, 4], [19, 4]].forEach(([x]) => Bk.add(far(box(4, 8, 0.12, E.osb, x, y0 + 0.5, z0 + 0.2))));
      const raf = []; for (let x = -23; x <= 23.01; x += 3.83) raf.push(x);
      const rm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.32, 11.6), E.lumber, raf.length * 2), cm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.3, 20.4), E.lumber, raf.length);
      raf.forEach((x, i) => { [1, -1].forEach((s, k) => { o.position.set(x, y0 + sh9 + 2.75, -27 + s * 5); o.rotation.set(s * 0.4636, 0, 0); o.updateMatrix(); rm.setMatrixAt(i * 2 + k, o.matrix); }); o.rotation.set(0, 0, 0); o.position.set(x, y0 + sh9 + 0.3, -27); o.updateMatrix(); cm.setMatrixAt(i, o.matrix); }); Bk.add(rm, cm);
      const Lf = S.left;                                                    // temporary fence, portable toilet, spoil pile
      for (let z = -12; z < 28; z += 8) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 6), E.link); pl.rotation.y = Math.PI / 2; pl.position.set(-27, 3.1, z + 4); Lf.add(pl); Lf.add(cylY(0.08, 0.08, 6.4, M.steelLt, -27, 0, z, 8)); Lf.add(box(0.8, 0.25, 2, E.conc, -27, 0, z)); const tb = cylY(0.06, 0.06, 7.6, M.steelLt, -27, 0, z + 4, 6); tb.rotation.x = Math.PI / 2; tb.position.y = 6.1; Lf.add(tb); }
      Lf.add(box(4, 7.4, 4, E.potty, -21, 0, -10)); Lf.add(box(4.3, 0.5, 4.3, E.white, -21, 7.4, -10)); Lf.add(box(0.1, 6, 2.6, E.white, -18.95, 0.6, -10));
      const pile = sh(new THREE.Mesh(lump(new THREE.ConeGeometry(7, 4.5, 14, 4), 0.22, rg), E.dirtPile)); pile.position.set(-17, 2.2, 15); Lf.add(pile);
      const Rt = S.right;                                                   // lumber and block deliveries
      Rt.add(box(10, 0.35, 0.35, E.lumber, 24, 0, -12)); Rt.add(box(10, 0.35, 0.35, E.lumber, 24, 0, -9)); Rt.add(box(10, 2.2, 4, M.ply, 24, 0.35, -10.5)); Rt.add(box(10, 0.9, 3.6, E.lumber, 24, 2.55, -10.5));
      Rt.add(box(4, 0.4, 4, E.lumber, 26, 0, 11)); Rt.add(box(3.8, 3, 3.8, E.cmu, 26, 0.4, 11));
      [[-15, 9.5], [16.5, 9.5], [16.5, -9.5]].forEach(([x, z]) => cone(g, x, z));
    } else {
      ground(E.asphG);
      for (let x = -27; x <= 27; x += 9) g.add(box(0.35, 0.02, 17, E.white, x, 0, 19));
      const Bk = S.back, zw = -7.2;                                            // back wall of the building
      Bk.add(far(box(90, 17, 1, E.stucco, 0, 0, zw - 0.5))); Bk.add(far(box(90.4, 0.8, 1.4, E.door, 0, 17, zw - 0.5))); Bk.add(far(box(90, 2.2, 0.1, E.cmu, 0, 0, zw + 0.04)));
      Bk.add(far(box(12, 11, 0.2, E.rollup, -17, 0, zw + 0.1))); Bk.add(far(box(12.8, 0.6, 0.4, E.trim, -17, 11, zw + 0.1)));
      [-23.6, -10.4].forEach((x) => Bk.add(cylY(0.28, 0.28, 3.6, E.yellow, x, 0, zw + 1.6)));
      Bk.add(far(box(3.4, 7.2, 0.2, E.door, 13, 0, zw + 0.1))); Bk.add(far(box(4, 7.6, 0.12, E.trim, 13, 0, zw + 0.06))); Bk.add(far(box(1.2, 0.5, 0.7, E.black, 13, 8.4, zw + 0.35)));
      Bk.add(far(box(0.4, 17, 0.4, E.trim, 25, 0, zw + 0.2)));
      [1, -1].forEach((s) => { Bk.add(box(0.7, 6, 4.2, E.cmu, s * 6.2, 0, zw + 2.1)); });
      const Lf = S.left; for (let i = 0; i < 5; i++) { const p = box(4, 0.45, 3.4, E.lumber, -13, i * 0.5, -3.4); p.rotation.y = (rg() - 0.5) * 0.15; Lf.add(p); }
    }
    g.userData.secs = secs; g.visible = false; scene.add(g);
    return g;
  }
  function setEnv(kind, picked) {
    if (picked) envPick = kind;
    if (!envs[kind]) envs[kind] = buildEnv(kind);
    Object.values(envs).forEach((e) => (e.visible = false));
    envCur = envs[kind]; envCur.visible = true;
    root.querySelectorAll(".ls-view [data-scene]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.scene === kind)));
    kick();
  }
  // big backdrop pieces step aside when the camera swings round to their side
  function updateEnv() {
    if (!envCur) return;
    const cam = camera.position, len = Math.hypot(cam.x, cam.z) || 1;
    envCur.userData.secs.forEach((s) => (s.g.visible = (cam.x * s.dir[0] + cam.z * s.dir[1]) / len < 0.5));
  }

  // ---------------------------------------------------------------- state
  const state = { size: 25, mode: "right", step: -1, playing: false, timer: 0 };
  const cache = {};   // size -> {bin, cargo:{right,wrong}, plan}
  let cur = null;     // currently shown {bin, cargo, plan, group}
  const root3 = new THREE.Group(); scene.add(root3);
  const anims = [];   // {obj, t0, dur, fn}
  let labels = [], cutaway = true;

  const now = () => performance.now() / 1000;

  async function ensure(size) {
    if (cache[size]) return cache[size];
    const sp = SPEC[size], bin = buildBin(sp), D = dims(sp);
    const mk = (plan) => {
      const cg = new THREE.Group(); cg.position.y = D.fy;
      plan.steps.forEach((s, si) => s.items.forEach((it) => { it.obj.visible = false; it.step = si; cg.add(it.obj); }));
      bin.add(cg); return cg;
    };
    const right = planRight(sp), wrong = planWrong(sp);
    const c = { sp, D, bin, right, wrong, cgR: mk(right), cgW: mk(wrong), dirt: null };
    if (sp.kind === "low") {
      const rg = rngf(3); const d = makeDirt(D.Li, D.Wi, rg); d.position.y = D.fy; d.visible = false; bin.add(d); c.dirt = d;
    }
    bin.visible = false; root3.add(bin);
    cache[size] = c; return c;
  }

  // ---------------------------------------------------------------- camera
  const view = { az: 0.5, el: 0.52, dist: 40, tx: 0, ty: 2, tz: 0 };
  const goal = { ...view };
  const PRESET = { three: [0.52, 0.5, 1], side: [0.04, 0.16, 1.15], top: [0.3, 1.17, 1.05] };
  let presetMul = 1;
  function fit() {
    if (!cur) return;
    const { sp } = cur, w = stage.clientWidth || 800, h = stage.clientHeight || 500, asp = w / h;
    camera.aspect = asp; camera.updateProjectionMatrix();
    const r = 0.5 * Math.hypot(sp.L, sp.W, sp.H * 2.0) + (sp.kind === "fl" ? 2.8 : 2.0);
    const vf = (camera.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * asp);
    goal.dist = (r / Math.sin(Math.min(vf, hf) / 2)) * 0.55 * presetMul * (state.mode === "wrong" ? 1.18 : 1);
    goal.ty = sp.H * 0.55 + 0.4; goal.tx = 0; goal.tz = 0;
  }
  function setPreset(k) { const p = PRESET[k]; goal.az = p[0]; goal.el = p[1]; presetMul = p[2]; fit(); root.querySelectorAll(".ls-view [data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === k))); kick(); }
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); fit(); kick(); }

  // ---------------------------------------------------------------- show / animate
  function clearAnims() { anims.length = 0; }
  function addAnim(a) { a.t0 = now() + (a.delay || 0); anims.push(a); kick(); }

  function setItems(c, planKey, upTo, animateStep, delayBase = 0) {
    const plan = c[planKey], cg = planKey === "right" ? c.cgR : c.cgW;
    c.cgR.visible = planKey === "right"; c.cgW.visible = planKey === "wrong";
    let n = 0;
    plan.steps.forEach((s, si) => { if (si === animateStep) n = s.items.length; });
    const stagger = Math.min(0.09, 2.3 / Math.max(1, n));
    plan.steps.forEach((s, si) => {
      s.items.forEach((it, k) => {
        if (si > upTo) { it.obj.visible = false; return; }
        it.obj.visible = true;
        if (si === animateStep && !reduce) {
          const y0 = it.y + Math.max(5, c.D.Hi * 1.1), dly = delayBase + k * stagger, rz = (Math.random() - 0.5) * 0.5, rx0 = it.obj.rotation.x, rz0 = it.obj.rotation.z;
          it.obj.position.y = y0; it.obj.visible = false;
          addAnim({ delay: dly, dur: 0.55, fn: (u, first) => { if (first) it.obj.visible = true; const e = u < 1 ? u * u : 1; const bounce = u > 0.82 ? Math.sin((u - 0.82) / 0.18 * Math.PI) * 0.05 : 0; it.obj.position.y = lerp(y0, it.y, e) + bounce; it.obj.rotation.z = rz0 + rz * (1 - e); } });
        } else it.obj.position.y = it.y;
      });
    });
    return reduce ? 0 : delayBase + n * stagger + 0.6;
  }

  function setDirt(c, from, to, animate) {
    const d = c.dirt; if (!d) return; d.visible = true;
    const Hi = c.D.Hi, Hmax = Hi * 1.9;
    const apply = (f, heap) => d.setLevel(f, heap, Hi, Hmax);
    if (!animate || reduce) { apply(to, 0); return; }
    if (from === "heap") { apply(0.55, 1); addAnim({ delay: 0.3, dur: 0.9, fn: (u) => { d.scale.y = 1; }, }); addAnim({ delay: 1.6, dur: 1.4, fn: (u) => apply(0.55, 1 - easeIO(u)) }); }
    else addAnim({ delay: 0.2, dur: 1.3, fn: (u) => apply(lerp(from, to, easeIO(u)), 0) });
  }

  function setLids(c, open01, animate, dur = 0.9) {
    const m = c.bin.userData.mov, target = open01;
    const apply = (v) => {
      if (m.lids) m.lids.forEach((p) => { p.rotation.x = p.userData.rx0 - v * 1.95; });
      if (m.doors) m.doors.forEach((d) => { d.piv.rotation.y = -d.s * v * 1.75; });
    };
    const from = c.openVal ?? target;
    c.openVal = target;
    if (!animate || reduce) apply(target); else addAnim({ dur, fn: (u) => apply(lerp(from, target, easeIO(u))) });
  }
  function setLidStuck(c) { const m = c.bin.userData.mov; if (m.lids) m.lids.forEach((p) => (p.rotation.x = p.userData.rx0 - 0.55)); c.openVal = 0.26; }

  function clearLabels() { labels.forEach((l) => l.el.remove()); labels = []; }
  function addLabel(c, p, text, bad, delay = 0, fixed = false) {
    const el = document.createElement("div"); el.className = "ls3d-note" + (bad ? " bad" : "") + (fixed ? " fixed" : ""); el.textContent = (bad ? "✕ " : "✓ ") + text; el.style.opacity = 0;
    labelsEl.appendChild(el);
    const l = { el, v: new THREE.Vector3(p[0], p[1] + c.D.fy, p[2]), c, fixed }; labels.push(l);
    setTimeout(() => { el.style.opacity = 1; kick(); }, reduce ? 0 : delay * 1000);
  }

  function showSize(c) {
    Object.values(cache).forEach((x) => (x.bin.visible = x === c));
    cur = c; fit(); Object.assign(view, { dist: goal.dist, ty: goal.ty }); // snap framing
    setEnv(envPick || ENV_DEFAULT[state.size]);
    document.dispatchEvent(new Event("ls3d-size"));
  }

  function showRight(c, idx, animate) {
    clearAnims(); clearLabels(); fit();
    const plan = c.right, last = plan.steps.length - 1;
    c.cgR.visible = true; c.cgW.visible = false;
    const wait = setItems(c, "right", idx, animate ? idx : -1);
    if (c.dirt) { c.dirt.visible = false; if (idx >= 1) { const st = plan.steps[idx]; c.dirt.visible = true; setDirt(c, st.dirt.from, st.dirt.to, animate); } }
    const closing = plan.steps[idx] && plan.steps[idx].done;
    const lidOpen = idx >= 0 && !(closing && true) ? 1 : (closing ? 0 : 1);
    if (idx < 0) setLids(c, 1, false);
    else if (closing) { setLids(c, 1, false); setLids(c, 0, animate, 1.1); c.openVal = 0; if (animate && !reduce) { anims[anims.length - 1].delay = wait + 0.1; anims[anims.length - 1].t0 = now() + wait + 0.1; } }
    else setLids(c, 1, false);
    const rim = c.bin.userData.rim; rim.material.opacity = idx >= 2 || (c.sp.kind === "low" && idx >= 1) ? 0.95 : 0;
    capEl.innerHTML = idx < 0 ? `<b>${c.sp.label}.</b> Press play to watch the right way to load it. Drag the model to look around.` : `<span class="ls-stepn">Step ${idx + 1} of ${plan.steps.length}</span> ${plan.steps[idx].t}`;
    if (closing) { addLabel(c, [0, c.sp.H + (c.sp.kind === "fl" ? 1.4 : 0.9), 0], WT[c.sp.label.split(" ")[0]] ? `Level, below the rim — ready to haul. ${WT[c.sp.label.split(" ")[0]]}.` : "Level, below the rim — ready to haul", false, wait + 1.1, true); }
    if (idx >= 2 && !closing) addLabel(c, [-c.D.Li / 2 + 1.5, c.sp.H + 0.7, c.D.Wi / 2], "Stay below the green line", false, 0.3);
    return wait;
  }

  function showWrong(c) {
    clearAnims(); clearLabels(); fit();
    c.cgR.visible = false; c.cgW.visible = true;
    c.bin.userData.rim.material.opacity = 0.95;
    let wait = 0;
    if (c.dirt) { c.dirt.visible = true; setDirt(c, 0, 0, false); c.dirt.setLevel(0.5, 1, c.D.Hi, c.D.Hi * 2.4); }
    wait = setItems(c, "wrong", 0, 0);
    if (c.wrong.doorOpen) setLids(c, 1, false); else if (c.wrong.lidStuck) { setLids(c, 1, false); setLidStuck(c); } else setLids(c, 1, false);
    if (c.wrong.lidStuck && !reduce) { const m = c.bin.userData.mov; m.lids.forEach((p) => (p.rotation.x = p.userData.rx0 - 1.95)); addAnim({ delay: wait + 0.1, dur: 0.8, fn: (u) => m.lids.forEach((p) => (p.rotation.x = p.userData.rx0 + lerp(-1.95, -0.55, easeIO(u)))) }); }
    capEl.innerHTML = `<span class="ls-stepn bad">Wrong way</span> These are the mistakes that lead to extra fees, an unloaded dumpster or a refused pickup.`;
    c.wrong.notes.forEach((n, i) => addLabel(c, n.p, n.t, true, wait + 0.4 + i * 0.7));
    return wait;
  }

  // ---------------------------------------------------------------- UI plumbing
  function steps() { return cur.right.steps.length; }
  function renderDots() {
    const n = cur ? steps() : 4;
    dotsEl.innerHTML = state.mode === "wrong" ? "" : Array.from({ length: n }, (_, i) => `<button type="button" class="ls-dot" aria-label="Step ${i + 1}" aria-current="${i === state.step}" data-step="${i}"></button>`).join("");
    root.querySelector(".ls-prev").disabled = state.mode === "wrong" || state.step <= 0;
    root.querySelector(".ls-next").disabled = state.mode === "wrong" || state.step >= n - 1;
    root.querySelector(".ls-play").textContent = state.playing ? "Pause" : (state.step >= n - 1 || state.mode === "wrong" ? "Replay" : "Play");
    if (wtEl && cur) { const k = String(cur.sp.label.split(" ")[0]); wtEl.textContent = WT[k] ? `${cur.sp.label}: ${WT[k]}. Heavier loads are billed per ton over that.` : ""; }
  }
  function stop() { state.playing = false; clearTimeout(state.timer); renderDots(); }
  function go(i, animate) { i = Math.min(i, steps() - 1); state.step = i; const w = showRight(cur, i, animate); renderDots(); return w; }
  function play() {
    if (state.mode === "wrong") { showWrong(cur); renderDots(); return; }
    const n = steps();
    if (state.step >= n - 1) state.step = -1;
    state.playing = true;
    const tick = () => {
      if (!state.playing) return;
      if (state.step >= n - 1) { stop(); return; }
      const wait = go(state.step + 1, true);
      state.timer = setTimeout(tick, Math.max(wait * 1000 + 1500, 2800));
    };
    tick();
  }
  async function setSize(y, autoplay) {
    stop(); state.size = y; state.step = -1;
    root.querySelectorAll(".ls-tab").forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.size === y)));
    stage.classList.add("loading");
    const c = await ensure(y); showSize(c);
    stage.classList.remove("loading"); stage.classList.add("ready");
    if (state.mode === "wrong") showWrong(c); else { go(-1, false); if (autoplay) play(); }
    renderDots(); kick();
  }
  function setMode(m) {
    stop(); state.mode = m; state.step = -1;
    root.querySelectorAll(".ls-mode button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
    if (m === "wrong") showWrong(cur); else { go(-1, false); play(); }
    renderDots();
  }

  root.querySelectorAll(".ls-tab").forEach((b) => b.addEventListener("click", () => setSize(+b.dataset.size, true)));
  root.querySelectorAll(".ls-mode button").forEach((b) => b.addEventListener("click", () => cur && setMode(b.dataset.mode)));
  root.querySelector(".ls-play").addEventListener("click", () => { if (!cur) return; if (state.playing) stop(); else if (state.mode === "wrong") play(); else play(); });
  root.querySelector(".ls-prev").addEventListener("click", () => { stop(); go(Math.max(0, state.step - 1), false); });
  root.querySelector(".ls-next").addEventListener("click", () => { stop(); go(Math.min(steps() - 1, state.step + 1), true); });
  dotsEl.addEventListener("click", (e) => { const b = e.target.closest(".ls-dot"); if (b) { stop(); go(+b.dataset.step, false); } });
  root.querySelectorAll(".ls-view [data-view]").forEach((b) => b.addEventListener("click", () => setPreset(b.dataset.view)));
  root.querySelectorAll(".ls-view [data-scene]").forEach((b) => b.addEventListener("click", () => cur && setEnv(b.dataset.scene, true)));
  const cutBtn = root.querySelector(".ls-cut");
  cutBtn.addEventListener("click", () => { cutaway = !cutaway; cutBtn.setAttribute("aria-pressed", String(cutaway)); kick(); });

  // drag to orbit
  let drag = null;
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" }; canvas.setPointerCapture(e.pointerId); if (hint) hint.classList.add("gone"); });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; goal.az -= dx * 0.008; if (!drag.touch) goal.el = clamp(goal.el + dy * 0.006, 0.08, 1.45); view.az = goal.az; view.el = goal.el; kick(); });
  const endDrag = () => { drag = null; };
  canvas.addEventListener("pointerup", endDrag); canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") goal.az += 0.15; else if (e.key === "ArrowRight") goal.az -= 0.15; else return; kick(); });
  canvas.tabIndex = 0;

  // ---------------------------------------------------------------- render loop
  let raf = 0, visible = true, lastT = now();
  function updateWalls(dt) {
    if (!cur) return;
    const cam = camera.position, len = Math.hypot(cam.x, cam.z) || 1, cx = cam.x / len, cz = cam.z / len;
    let moving = false;
    cur.bin.userData.walls.forEach((w) => {
      const n = { "+z": cz, "-z": -cz, "+x": cx, "-x": -cx }[w.side];
      const thr = w.side[1] === "z" ? 0.3 : 0.8;
      const target = cutaway && n > thr ? 0.1 : 1;
      const o = w.o + (target - w.o) * Math.min(1, dt * 9);
      if (Math.abs(o - w.o) > 0.002) moving = true;
      w.o = Math.abs(o - target) < 0.01 ? target : o;
      const ghosted = w.o < 0.99;
      w.ms.forEach((m) => { const tr = ghosted || !!m.userData.dec; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = w.o; m.depthWrite = !tr; });
      const cast = w.o > 0.5; w.grp.traverse((o) => { if (o.isMesh) o.castShadow = cast && !o.userData.noShadow; });
      w.edgeM.opacity = (1 - w.o) * 0.55;
    });
    return moving;
  }
  function placeLabels() {
    const W = stage.clientWidth, H = stage.clientHeight, v = new THREE.Vector3();
    labels.forEach((l) => {
      if (l.fixed) return;
      l.c.bin.updateWorldMatrix(true, false);
      v.copy(l.v).applyMatrix4(l.c.bin.matrixWorld).project(camera);
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H, w = l.el.offsetWidth || 160;
      l.el.style.transform = `translate(${clamp(x, w / 2 + 6, W - w / 2 - 6)}px, ${clamp(y, 30, H - 8)}px) translate(-50%,-100%)`;
      l.el.style.display = v.z > 1 ? "none" : "";
    });
  }
  function frame() {
    raf = 0;
    const t = now(), dt = Math.min(0.1, t - lastT); lastT = t;
    let busy = false;
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i], u = (t - a.t0) / a.dur;
      if (u < 0) { busy = true; continue; }
      a.fn(Math.min(1, u), !a.started); a.started = true;
      if (u >= 1) anims.splice(i, 1); else busy = true;
    }
    ["az", "el", "dist", "tx", "ty", "tz"].forEach((k) => { const d = goal[k] - view[k]; if (Math.abs(d) > 1e-3) { view[k] += d * Math.min(1, dt * 7); busy = true; } else view[k] = goal[k]; });
    const ce = Math.cos(view.el);
    camera.position.set(view.tx + view.dist * Math.sin(view.az) * ce, view.ty + view.dist * Math.sin(view.el), view.tz + view.dist * Math.cos(view.az) * ce);
    camera.lookAt(view.tx, view.ty, view.tz);
    if (updateWalls(dt)) busy = true;
    updateEnv();
    renderer.render(scene, camera);
    placeLabels();
    if (!stage.classList.contains("shown")) stage.classList.add("shown");
    if ((busy || drag || labels.some((l) => l.el.style.opacity === "0")) && visible) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible) { lastT = now(); raf = requestAnimationFrame(frame); } }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); }, { threshold: 0.05 }).observe(stage);
  new ResizeObserver(resize).observe(stage);

  // ---------------------------------------------------------------- start (once the section scrolls near the screen)
  let started = false;
  async function start() {
    if (started) return; started = true;
    stage.classList.add("loading");
    try { await loadAssets(); } catch (e) { stage.classList.add("nogl"); return; }
    resize();
    await setSize(25, false);
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && state.step < 0 && state.mode === "right" && !state.playing) { play(); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(stage);
    window.__ls = { state, view, goal, setSize, setMode, go, play, stop, showWrong: () => showWrong(cur), skip: () => { anims.splice(0).forEach((a) => { a.fn(1, !a.started); }); kick(); }, setPreset, setEnv, kick, THREE, camera, scene, cache, get cur() { return cur; } };
  }
  const so = new IntersectionObserver((es) => { if (es[0].isIntersecting) { so.disconnect(); start(); } }, { rootMargin: "400px" });
  so.observe(stage);
  document.addEventListener("ls3d-start", start);
}
