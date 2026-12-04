import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ===== EDITA AQUÍ ===== */
const N = 2000;                     // debe coincidir con config.total en Supabase
const MUSIC_URL = 'assets/gaita.mp3';
const MUSIC_VOL = 0.6;
const DS = 0.26;                    // tamaño de las decoraciones
const NIEVE = true;                 // nieve que cae sobre el fondo (false = sin nieve)
/* ======================= */

const $ = (s) => document.querySelector(s);
const TYPES = ['bola_roja', 'bola_oro', 'bola_verde', 'bola_azul', 'regalo', 'baston', 'campana', 'estrella', 'bambalina', 'copo']; // mismo orden que api.mjs
const NAMES = [['🔴', 'Esfera roja'], ['🟡', 'Esfera dorada'], ['🟢', 'Esfera verde'], ['🔵', 'Esfera azul'], ['🎁', 'Regalo'], ['🍬', 'Bastón'], ['🔔', 'Campana'], ['⭐', 'Estrella'], ['🎀', 'Bambalina'], ['❄️', 'Copo']];
const ERR = {
  INVALID: 'Revisa tus datos: nombre, teléfono, correo y, si los llenas, modelo, IMEI (15 dígitos válidos) y fecha juntos.', IMEI_DUP: 'Ese IMEI ya fue registrado por otra persona.', CLOSED: 'La dinámica está cerrada por ahora.',
  FULL: 'Ya se completaron todos los lugares. ¡Gracias por acompañarnos!', OVERLAP: 'Ahí ya hay una decoración. Toca otro punto del árbol.',
  ALREADY: 'Ya decoraste el árbol.', NOT_FOUND: 'No encontramos tu registro.', SERVER: 'Algo falló. Intenta de nuevo en un momento.',
  FILE_REQ: 'Sube la foto o el PDF de tu factura.', FILE_BIG: 'La factura pesa más de 3 MB. Sube una más liviana.', FILE_TYPE: 'La factura debe ser una imagen (JPG, PNG, WEBP) o un PDF.',
};
const luhn = (s) => { let t = 0; for (let i = 0; i < s.length; i++) { let d = +s[s.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } t += d; } return t % 10 === 0; };
const api = async (p, body) => {
  const r = await fetch('/api/' + p, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({ error: 'SERVER' }));
  if (!r.ok) throw j;
  return j;
};
let cfg = { total: N, minDist: 0.09, msg: '', prizeFrom: '2026-12-01', ig: '', tiktok: '', wa: '', tags: '#Infinix #InfinixVenezuela' };
const lnk = (k, v) => /^https?:/i.test(v) ? v : k === 'wa' ? 'https://wa.me/' + v.replace(/\D/g, '') : (k === 'ig' ? 'https://instagram.com/' : 'https://tiktok.com/@') + v.replace('@', '');
// Iconos de las redes (24x24, solo trazo): se usan en los enlaces de la página y se dibujan igual en la imagen para compartir
const ICONS = {
  ig: ['M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z', 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z', 'M17.4 6.6h.01'],
  tiktok: ['M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5', 'M14 3c.3 2.6 2.1 4.4 5 4.6'],
  wa: ['M7.9 20A9 9 0 1 0 4 16.1L2.5 21.5z', 'M9.2 8.6c-.5 1.4.3 3.3 1.9 4.9s3.5 2.4 4.9 1.9l.5-1.4-2-1-.9.8c-.9-.4-1.7-1.2-2.1-2.1l.8-.9-1-2z'],
};
const SOCIAL = [['ig', 'Instagram'], ['tiktok', 'TikTok'], ['wa', 'WhatsApp']];
const svgIc = (k) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k].map((d) => `<path d="${d}"/>`).join('')}</svg>`;
function renderSocial() {
  const h = SOCIAL.filter(([k]) => cfg[k]).map(([k, n]) => `<a href="${lnk(k, cfg[k])}" target="_blank" rel="noopener" aria-label="${n}">${svgIc(k)}<span>${n}</span></a>`).join('');
  document.querySelectorAll('.soc').forEach((e) => (e.innerHTML = h));
}
// Imagen para compartir: fila centrada con icono + usuario de cada red (en vez del texto "Infinix Venezuela")
function drawSocial(g, y) {
  const user = (k, v) => k === 'wa' ? 'WhatsApp' : '@' + (/^https?:/i.test(v) ? v.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop() : v).replace('@', '');
  const items = SOCIAL.filter(([k]) => cfg[k]).map(([k, n]) => ({ k, t: user(k, cfg[k]) })); if (!items.length) return;
  let px = 40, gap = 56, ic = 52, sp = 14, w;
  for (;; px -= 2) { g.font = `500 ${px}px ${FONT}`; ic = Math.round(px * 1.3); w = items.reduce((s, i) => s + ic + sp + g.measureText(i.t).width, 0) + gap * (items.length - 1); if (w <= 700 || px <= 22) break; }
  let x = 540 - w / 2; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = '#fff';
  for (const i of items) {
    g.save(); g.translate(x, y - ic / 2); g.scale(ic / 24, ic / 24); g.lineWidth = 2; ICONS[i.k].forEach((d) => g.stroke(new Path2D(d))); g.restore();
    g.fillText(i.t, x + ic + sp, y + 2); x += ic + sp + g.measureText(i.t).width + gap;
  }
  g.restore();
}

/* ---------- Música (gaita) ---------- */
const bgm = new Audio(MUSIC_URL); bgm.loop = true; bgm.volume = MUSIC_VOL; bgm.preload = 'auto';
let muted = false; try { muted = localStorage.getItem('mute') === '1'; } catch {}
function syncMute() { $('#mute').textContent = muted ? '🔇' : '🔊'; $('#mute').setAttribute('aria-label', muted ? 'Activar música' : 'Silenciar música'); }
function tryPlay() { if (!muted) bgm.play().then(() => ($('#musichint').hidden = true)).catch(() => ($('#musichint').hidden = muted)); }
$('#mute').onclick = () => { muted = !muted; try { localStorage.setItem('mute', muted ? '1' : '0'); } catch {} syncMute(); if (muted) { bgm.pause(); $('#musichint').hidden = true; } else tryPlay(); };
bgm.onerror = () => { $('#mute').hidden = $('#musichint').hidden = true; };
['pointerup', 'click', 'touchend', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (!muted && bgm.paused) tryPlay(); }, { passive: true }));
document.addEventListener('visibilitychange', () => (document.hidden ? bgm.pause() : !muted && bgm.paused && bgm.play().catch(() => {})));
syncMute(); tryPlay();

/* ---------- Escena ---------- */
const cv = $('#c');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
R.toneMapping = THREE.ACESFilmicToneMapping;
const S = new THREE.Scene();
S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
cam.position.set(0, 3.6, innerWidth < innerHeight ? 13 : 9.5);
const ctl = new OrbitControls(cam, cv);
Object.assign(ctl, { enablePan: true, screenSpacePanning: true, enableDamping: true, minDistance: 1.4, maxDistance: 16, maxPolarAngle: 1.6, autoRotate: true, autoRotateSpeed: 0.8 });
ctl.target.set(0, 2.7, 0);
ctl.addEventListener('change', () => { const c = THREE.MathUtils.clamp; ctl.target.set(c(ctl.target.x, -2.5, 2.5), c(ctl.target.y, 0.8, 5.6), c(ctl.target.z, -2.5, 2.5)); });
S.add(new THREE.HemisphereLight(0x9bb4ff, 0x1a2a1a, 0.6));
const sun = new THREE.DirectionalLight(0xfff0d8, 1.4); sun.position.set(4, 8, 5); S.add(sun);

/* Árbol: 6 pisos de cono con bordes ondulados, nieve en las puntas y tronco */
const TIERS = [[0.7, 1.9, 2.1], [1.45, 1.8, 1.8], [2.2, 1.7, 1.5], [2.9, 1.6, 1.2], [3.6, 1.5, 0.9], [4.3, 1.3, 0.6]]; // y base, alto, radio
const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const cA = new THREE.Color(0x0a4a2c), cB = new THREE.Color(0x1f8f50), cW = new THREE.Color(0xe6f1ff), cc = new THREE.Color();
function tierGeo(r, h) {
  const g = new THREE.ConeGeometry(r, h, 48, 5, true), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), t = (p.getY(i) + h / 2) / h;
    const k = t < 0.99 ? 1 + 0.07 * Math.sin(a * 11 + t * 4) : 1;
    p.setX(i, x * k); p.setZ(i, z * k);
    if (t < 0.01) p.setY(i, p.getY(i) - 0.14 * (0.5 + 0.5 * Math.cos(a * 14)));
    cc.copy(cA).lerp(cB, t).lerp(cW, Math.max(0, 0.9 - t * 4) * (t < 0.01 ? 0.75 : 0.35)); c.set([cc.r, cc.g, cc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const core = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4.9, 24), new THREE.MeshStandardMaterial({ color: 0x07301d, roughness: 1 })); core.position.y = 3.05; S.add(core);
const treeMeshes = TIERS.map(([y, h, r]) => { const m = new THREE.Mesh(tierGeo(r, h), leaf); m.position.y = y + h / 2; S.add(m); return m; });
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 16), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 })); trunk.position.y = 0.35; S.add(trunk);
const surfR = (y) => Math.max(0, ...TIERS.map(([b, h, r]) => (y >= b && y <= b + h ? r * (1 - (y - b) / h) : 0)));
// Base del árbol: un parche suave de nieve con sombra de contacto (el suelo lo pone tu imagen de fondo)
const softDisc = (rgb, a0) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${rgb},${a0})`); gr.addColorStop(0.55, `rgba(${rgb},${a0 * 0.8})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
[[3.4, softDisc('232,240,255', 0.95), -0.09, 1], [2.7, softDisc('8,16,40', 0.45), -0.075, 2]].forEach(([r, map, y, ro]) => {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = ro; S.add(m);
});
const pickables = treeMeshes;

/* Focos: 1 por persona, repartidos al azar (siempre en el mismo orden) por toda la superficie */
const PAL = [0xffe9a8, 0xffd27a, 0xfff4cf, 0xffc65c];
const m4 = new THREE.Matrix4(), bulbPos = [...Array(N)].map(() => new THREE.Vector3());
const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ toneMapped: false }), N); bulbs.frustumCulled = false; S.add(bulbs);
const gc = document.createElement('canvas'); gc.width = gc.height = 64;
{ const g = gc.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
const glowTex = new THREE.CanvasTexture(gc);
const gGeo = new THREE.BufferGeometry();
gGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); gGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
const glow = new THREE.Points(gGeo, new THREE.PointsMaterial({ size: 0.22, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.frustumCulled = false; S.add(glow);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const perm = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
{ // espiral de focos repartida por todo el árbol (cada persona = un foco, siempre en el mismo sitio)
  const gp = gGeo.attributes.position, y0 = 1.0, y1 = 5.2;
  perm.forEach((k, i) => {
    const t = (k + 0.5) / N, y = y1 - (y1 - y0) * Math.sqrt(1 - t), a = k * 2.399963, r = surfR(y) + 0.035;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    bulbPos[i].set(x, y, z); bulbs.setMatrixAt(i, m4.setPosition(x, y, z)); gp.setXYZ(i, x, y, z);
  });
  bulbs.instanceMatrix.needsUpdate = true; gp.needsUpdate = true;
}

const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.2 : 0.45; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
const starM = new THREE.MeshStandardMaterial({ color: 0x55503a, emissive: 0xffcf4a, emissiveIntensity: 0, metalness: 0.6, roughness: 0.3 });
const star = new THREE.Mesh(starGeo, starM); star.position.set(0, 5.78, -0.06); S.add(star);
// Halo dorado: solo existe cuando la estrella está encendida (decoración #2000)
const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd25a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
starGlow.scale.set(2.6, 2.6, 1); starGlow.position.set(0, 5.8, 0.05); starGlow.visible = false; S.add(starGlow);

const col = new THREE.Color();
function setLights(n) {
  for (let i = 0; i < N; i++) {
    const lit = i < n;
    bulbs.setColorAt(i, col.set(lit ? PAL[i % 4] : 0x1d2433));
    col.set(lit ? PAL[i % 4] : 0x000000); gGeo.attributes.color.setXYZ(i, col.r, col.g, col.b);
  }
  bulbs.instanceColor.needsUpdate = true; gGeo.attributes.color.needsUpdate = true;
  starM.emissiveIntensity = n >= N ? 1.8 : 0; starM.color.set(n >= N ? 0xffd25a : 0x55503a);
  starGlow.visible = n >= N;
}
setLights(0);

/* Nieve: dos capas de copos redondos (cerca y media) que caen con un leve vaivén */
const snowLayers = (NIEVE ? [[260, 16, 9, 0.075, 0.9, 0.013], [260, 46, 17, 0.17, 0.7, 0.017]] : []).map(([n, w, h, size, op, v], k) => {
  const p = new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? -0.5 + Math.random() * h : (Math.random() - 0.5) * w));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size, map: glowTex, color: 0xffffff, transparent: true, opacity: op, depthWrite: false })); pts.frustumCulled = false; S.add(pts);
  return { pts, p, n, w, h, v, k };
});

/* ---------- Decoraciones (una malla instanciada por tipo: soporta 2.000) ---------- */
const tc = new THREE.Color();
function mk(parts) {
  return mergeGeometries(parts.map(([g, c, fn]) => {
    const x = g.clone(); fn && fn(x);
    const n = x.attributes.position.count, cl = new Float32Array(n * 3);
    if (typeof c === 'function') c(cl); else { tc.set(c); for (let i = 0; i < n; i++) cl.set([tc.r, tc.g, tc.b], i * 3); }
    x.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    return x.index ? x.toNonIndexed() : x;
  }));
}
const RED = 0xc8142c, GOLD = 0xf5c451, GREEN = 0x1f9d57, BLUE = 0x2a63e0, ICE = 0xdff0ff;
const hook = new THREE.CatmullRomCurve3([[0, -0.2, 0], [0, 0.1, 0], [0.04, 0.19, 0], [0.12, 0.21, 0], [0.18, 0.15, 0], [0.17, 0.08, 0]].map((p) => new THREE.Vector3(...p)));
const G = {
  ball: new THREE.SphereGeometry(0.17, 14, 10), cap: new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), ring: new THREE.TorusGeometry(0.035, 0.009, 5, 10),
  box: new THREE.BoxGeometry(0.28, 0.24, 0.28), r1: new THREE.BoxGeometry(0.06, 0.25, 0.29), r2: new THREE.BoxGeometry(0.29, 0.25, 0.06), bow: new THREE.SphereGeometry(0.06, 8, 6),
  cane: new THREE.TubeGeometry(hook, 30, 0.03, 6), cone: new THREE.ConeGeometry(0.12, 0.32, 10), pom: new THREE.SphereGeometry(0.07, 8, 6), arm: new THREE.BoxGeometry(0.3, 0.03, 0.03),
  bell: new THREE.LatheGeometry([[0.001, 0.16], [0.06, 0.15], [0.1, 0.08], [0.14, -0.02], [0.17, -0.12], [0.19, -0.14], [0.001, -0.14]].map((p) => new THREE.Vector2(...p)), 14),
};
const ballOf = (c) => [[G.ball, c], [G.cap, GOLD, (g) => g.translate(0, 0.18, 0)], [G.ring, GOLD, (g) => g.translate(0, 0.235, 0)]];
const stripes = (cl) => { for (let i = 0; i < cl.length / 3; i++) cl.set(Math.floor(i / 7 / 3) % 2 ? [0.5, 0.02, 0.05] : [0.9, 0.9, 0.9], i * 3); };
const GEOS = {
  bola_roja: mk(ballOf(RED)), bola_oro: mk(ballOf(GOLD)), bola_verde: mk(ballOf(GREEN)), bola_azul: mk(ballOf(BLUE)),
  regalo: mk([[G.box, BLUE], [G.r1, GOLD], [G.r2, GOLD], [G.bow, GOLD, (g) => g.scale(1, 0.6, 0.6).translate(-0.06, 0.15, 0)], [G.bow, GOLD, (g) => g.scale(1, 0.6, 0.6).translate(0.06, 0.15, 0)]]),
  baston: mk([[G.cane, stripes]]),
  campana: mk([[G.bell, GOLD], [G.pom, GOLD, (g) => g.translate(0, -0.15, 0)]]),
  estrella: mk([[starGeo, GOLD, (g) => g.scale(0.5, 0.5, 0.5).translate(0, 0, -0.03)]]),
  bambalina: mk([[G.cone, GOLD, (g) => g.rotateX(Math.PI).translate(0, -0.05, 0)], [G.pom, RED, (g) => g.translate(0, 0.16, 0)]]),
  copo: mk([0, 1, 2].map((k) => [G.arm, ICE, (g) => g.rotateZ((k * Math.PI) / 3)])),
};
const decoMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.28, side: THREE.DoubleSide });
const IM = {};
TYPES.forEach((k) => { const m = new THREE.InstancedMesh(GEOS[k], decoMat, N); m.count = 0; m.frustumCulled = false; S.add(m); IM[k] = m; });
const dummy = new THREE.Object3D(), decos = new Map(); // turno -> decoración
function rebuild(upTo) {
  const cnt = Object.fromEntries(TYPES.map((k) => [k, 0]));
  decos.forEach((d) => {
    if (d.turn > upTo || !IM[d.type]) return;
    dummy.position.set(d.x, d.y, d.z); dummy.rotation.set(0, d.ry || 0, 0); dummy.scale.setScalar(DS); dummy.updateMatrix();
    IM[d.type].setMatrixAt(cnt[d.type]++, dummy.matrix);
  });
  TYPES.forEach((k) => { IM[k].count = cnt[k]; IM[k].instanceMatrix.needsUpdate = true; });
}
function view(upTo) { setLights(upTo); rebuild(upTo); }
const marker = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffe9a8, toneMapped: false })); marker.visible = false; S.add(marker);
function showMarker(d) { marker.position.set(d.x, d.y, d.z); marker.rotation.y = d.ry || 0; marker.visible = true; }

/* ---------- Estado y flujo ---------- */
let state = { count: 0, open: true }, seen = 0, me = null, email = '', mode = 'gate', type = null, ghost = null, ghostPos = null;
const fmtDay = (s) => new Date(s + 'T12:00:00').toLocaleDateString('es-VE', { day: 'numeric', month: 'long' });
// Nota opcional del formulario: se edita en el panel. {desde} y {hasta} se reemplazan por las fechas de premios grandes
const NOTE0 = 'Opcional: completa tu modelo, el IMEI y la fecha de compra y participa por premios grandes (compras del {desde} hasta el {hasta}).';
const escH = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function paintNote() {
  const t = cfg.note === undefined ? NOTE0 : String(cfg.note ?? '').trim(), el = $('#formnote'); el.hidden = !t;
  el.innerHTML = escH(t).replace(/\{desde\}/gi, `<b>${fmtDay(cfg.prizeFrom)}</b>`).replace(/\{hasta\}/gi, `<b>${fmtDay(cfg.prizeTo)}</b>`);
}
// Casilla extra del formulario: se activa, se apaga y se edita desde el panel
function paintCheck() {
  const t = String(cfg.checkText ?? '').trim(), on = !!cfg.checkOn && !!t, el = $('#chk2'); if (!el) return;
  el.hidden = !on; el.querySelector('span').textContent = t;
  const c = el.querySelector('input'); c.required = on && cfg.checkReq !== false; if (!on) c.checked = false;
}
async function loadState() {
  try {
    const s = await api('state?since=' + seen);
    s.d.forEach(([turn, t, x, y, z, ry]) => { decos.set(turn, { turn, type: TYPES[t], x, y, z, ry }); seen = Math.max(seen, turn); });
    state = s; cfg = { ...cfg, total: s.total, minDist: s.minDist, msg: s.msg, prizeFrom: s.prizeFrom, prizeTo: s.prizeTo, ig: s.ig, tiktok: s.tiktok, wa: s.wa, tags: s.tags, note: s.note, checkOn: s.checkOn, checkText: s.checkText, checkReq: s.checkReq };
    view(me?.turn ? Math.max(s.count, me.turn) : s.count);
    $('#count').textContent = `${s.count} / ${s.total} luces`; $('#closed').hidden = s.open;
    paintMsg(); paintNote(); paintCheck(); renderSocial();
  } catch { $('#count').textContent = 'Sin conexión'; }
}
loadState(); setInterval(() => !document.hidden && loadState(), 20000);
try { const s = JSON.parse(localStorage.getItem('xmas') || '{}'); $('#name').value = s.name || ''; $('#email').value = s.email || ''; $('#phone').value = s.phone || ''; } catch {}

$('#gate').onsubmit = async (e) => {
  e.preventDefault(); const b = $('#gate .btn'); $('#err').textContent = '';
  b.disabled = true;
  try {
    email = $('#email').value.trim().toLowerCase();
    me = await api('register', { name: $('#name').value, phone: $('#phone').value, email, check: !$('#chk2').hidden && $('#chk2 input').checked });
    try { localStorage.setItem('xmas', JSON.stringify({ name: me.name, email, phone: $('#phone').value })); } catch {}
    $('#gate').hidden = true; me.turn ? done() : startDecorating();
  } catch (x) { $('#err').textContent = ERR[x.error] || ERR.SERVER; }
  b.disabled = false;
};

function startDecorating() {
  mode = 'decorate'; ctl.autoRotate = false; $('#tray').hidden = false; $('#act').hidden = false;
  $('#tray').innerHTML = NAMES.map(([i, n], k) => `<button data-k="${TYPES[k]}"><span>${i}</span>${n}</button>`).join('');
  $('#tray').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#tray button').forEach((x) => x.classList.toggle('on', x === b));
    type = b.dataset.k; if (ghost) S.remove(ghost); ghostPos = null; $('#hang').disabled = true;
    ghost = new THREE.Mesh(GEOS[type], new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    ghost.scale.setScalar(DS * 1.3); ghost.visible = false; S.add(ghost);
    $('#hint').textContent = 'Haz zoom y toca el árbol donde quieras colgarla.';
  };
}

const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
cv.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
cv.addEventListener('pointerup', (e) => { if (down && mode === 'decorate' && type && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) pickAt(e); });
function pickAt(e) {
  v2.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v2, cam);
  const h = ray.intersectObjects(pickables, false)[0]; if (!h || !h.face) return;
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.y < -0.2) return;
  const p = h.point.clone().addScaledVector(n, 0.035);
  ghostPos = { x: p.x, y: p.y, z: p.z, ry: Math.atan2(n.x, n.z) };
  ghost.position.copy(p); ghost.rotation.y = ghostPos.ry; ghost.visible = true;
  const ok = [...decos.values()].every((d) => Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) >= cfg.minDist + 0.004);
  ghost.material.emissive.set(ok ? 0x000000 : 0xff0000); ghost.material.emissiveIntensity = ok ? 0 : 0.9;
  $('#hang').disabled = !ok; $('#hint').textContent = ok ? 'Se ve bien. Toca "Colgar aquí" para confirmar.' : 'Ahí ya hay una decoración. Toca otro punto.';
}

$('#hang').onclick = async () => {
  if (!ghostPos) return; $('#hang').disabled = true;
  try {
    me = await api('decorate', { email, type, ...ghostPos });
    decos.set(me.turn, { turn: me.turn, ...me.deco }); state.count = Math.max(state.count, me.turn); view(state.count);
    S.remove(ghost); ghost = null; mode = 'done'; $('#tray').hidden = $('#act').hidden = true; $('#count').textContent = `${state.count} / ${cfg.total} luces`;
    showMarker(me.deco); xboyDelivers(); loadState();
  } catch (x) {
    $('#hint').textContent = ERR[x.error] || ERR.SERVER;
    if (x.error === 'ALREADY') { me = await api('register', { name: me.name, phone: $('#phone').value, email }); done(); }
  }
};

function xboyDelivers() {
  const xb = $('#xboy'), box = $('#box');
  const dx = box.getBoundingClientRect().left - xb.getBoundingClientRect().left - 20;
  xb.classList.add('run'); xb.style.transform = `translateX(${dx}px)`;
  setTimeout(() => { xb.classList.remove('run'); box.classList.add('open'); $('#flyc').classList.add('fly'); }, 1700);
  setTimeout(() => { done(true); box.classList.remove('open'); $('#flyc').classList.remove('fly'); xb.style.transform = ''; }, 3100);
}
function faceDeco(d) {
  const l = Math.hypot(d.x, d.z) || 1, ux = d.x / l, uz = d.z / l;
  cam.position.set(d.x + ux * 2.8, d.y + 0.4, d.z + uz * 2.8); ctl.target.set(d.x * 0.7, d.y, d.z * 0.7); ctl.autoRotate = false;
}
// Mensaje editable desde el panel: aparece después del texto de la carta
function paintMsg() { const t = (cfg.msg || '').trim(); $('#cmsg').textContent = t; $('#cmsg').hidden = !t; }
// "Feliz Navidad" de la carta usa Foremost Italic; si la letra es más ancha que el espacio, se achica sola para que nunca se corte
function fitBig() {
  const b = $('#card .big'); if (!b || $('#card').hidden) return;
  b.style.fontSize = ''; let px = parseFloat(getComputedStyle(b).fontSize);
  while (b.scrollWidth > b.clientWidth + 1 && px > 20) { px -= 1; b.style.fontSize = `${px}px`; }
}
function showCard() {
  $('#cn').textContent = `Una carta para ${me.name}`; $('#ctn').textContent = `#${me.turn}`; $('#ct').textContent = me.card.text; paintMsg();
  const ok = !!$('#xboy img')?.naturalWidth; $('#stimg').style.display = ok ? '' : 'none'; $('#stfb').style.display = ok ? 'none' : ''; // sello: XBOY si ya está subido, si no un arbolito
  $('#card').hidden = false; fitBig(); document.fonts.load('40px "Foremost Italic"').then(fitBig, () => {}); // se vuelve a ajustar cuando termina de cargar la letra
}
function done(fresh) {
  mode = 'done'; $('#gate').hidden = $('#tray').hidden = $('#act').hidden = true; $('#bar').hidden = false;
  view(Math.max(state.count, me.turn)); showMarker(me.deco); if (!fresh) faceDeco(me.deco); showCard();
}
$('#cx').onclick = () => ($('#card').hidden = true);
$('#again').onclick = showCard; $('#px').onclick = () => ($('#prev').hidden = true);
$('#dl').onclick = $('#cdl').onclick = makeImage;

/* ---------- Imagen para compartir: el árbol como quedó en su turno ---------- */
function lines(g, t, w, max = 6) {
  const out = []; let l = '';
  for (const word of t.split(' ')) { if (g.measureText(l + word).width > w && l) { out.push(l.trim()); l = ''; } l += word + ' '; }
  out.push(l.trim());
  if (out.length > max) { const k = out.slice(0, max); k[max - 1] = k[max - 1].replace(/[\s,.;:]+$/, '') + '…'; return k; }
  return out;
}
const FONT = '"Aktiv Grotesk","Helvetica Neue",Helvetica,Arial,sans-serif';
const NEON = '#64ff00', LUZ = [NEON, '#ffffff', '#ff3b4a', '#ffd36b'];
function star4(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); }
function garland(g, x0, x1, y, sag, n) { // guirnalda de luces: arcos colgantes con focos de colores
  const seg = 4, w = (x1 - x0) / seg; g.strokeStyle = '#2b0a08'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y);
  for (let k = 0; k < seg; k++) g.quadraticCurveTo(x0 + w * (k + 0.5), y + sag * 2, x0 + w * (k + 1), y); g.stroke();
  let i = 0;
  for (let k = 0; k < seg; k++) for (let j = 1; j <= n; j++) {
    const t = j / (n + 1), ax = x0 + w * k, bx = ax + w, cx = ax + w / 2, px = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx, py = (1 - t) ** 2 * y + 2 * (1 - t) * t * (y + sag * 2) + t * t * y, c = LUZ[i++ % 4];
    g.save(); g.shadowColor = c; g.shadowBlur = 16; g.fillStyle = c; g.beginPath(); g.ellipse(px, py + 12, 7, 10, 0, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#3a3a3a'; g.fillRect(px - 4, py - 1, 8, 8);
  }
}
/* ---------- La carta como sobre rojo (misma idea que la carta de la pantalla) ---------- */
const ROJO = '#8a1e19', INK = '#6b1510', EX = 80, EW = 920;
function spaced(g, px) { g.font = `500 ${px}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = `${Math.round(px / 6)}px`; }
function plain(g) { if ('letterSpacing' in g) g.letterSpacing = '0px'; }
function arcText(g, t, cx, cy, r, px) { // texto en círculo, hacia la derecha, empezando a la izquierda
  g.font = `600 ${px}px ${FONT}`; g.textAlign = 'center'; const n = t.length;
  for (let i = 0; i < n; i++) { const a = -Math.PI + (2 * Math.PI * (i + 0.5)) / n; g.save(); g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.rotate(a + Math.PI / 2); g.fillText(t[i], 0, 0); g.restore(); }
}
function flake(g, x, y, r) {
  g.save(); g.translate(x, y); g.strokeStyle = 'rgba(196,140,140,.26)'; g.lineWidth = 4; g.lineCap = 'round';
  for (let k = 0; k < 3; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.moveTo(-r * 0.28, -r * 0.7); g.lineTo(0, -r * 0.45); g.lineTo(r * 0.28, -r * 0.7); g.moveTo(-r * 0.28, r * 0.7); g.lineTo(0, r * 0.45); g.lineTo(r * 0.28, r * 0.7); g.stroke(); }
  g.restore();
}
function letterLayout(g, name, text) {
  spaced(g, 24); const lab = lines(g, `UNA CARTA PARA ${name}`.toUpperCase(), 470, 2); plain(g);
  // El texto de la carta se muestra completo: la letra baja de 38 a 26 px hasta que quepa en 5 líneas (solo si es larguísimo se corta en 7)
  let px = 38, L = [];
  for (; px >= 26; px -= 2) { g.font = `500 ${px}px ${FONT}`; L = lines(g, text, 760, 99); if (L.length <= 5) break; }
  if (px < 26) { px = 26; g.font = `500 26px ${FONT}`; L = lines(g, text, 760, 7); }
  const lh = Math.round(px * 1.32), labEnd = 54 + (lab.length - 1) * 34, ty0 = Math.max(labEnd + 64, 140), paperH = ty0 + (L.length - 1) * lh + 30 + 64;
  return { lab, L, px, lh, ty0, paperH, pocketH: 160, h: 56 + paperH - 64 + 160 };
}
function drawLetter(g, lay, y0, turn) {
  const { lab, L, px: tpx, lh, ty0, paperH, pocketH } = lay, px = EX + 28, pw = EW - 56, pT = y0 + 56, pocketT = pT + paperH - 64, bottom = pocketT + pocketH, apex = pocketT + 36, mid = EX + EW / 2;
  // solapa de atrás (arco)
  const gr = g.createLinearGradient(0, y0, 0, pT + 40); gr.addColorStop(0, '#7a1713'); gr.addColorStop(1, '#5e100c'); g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 16; g.fillStyle = gr; g.beginPath(); g.roundRect(EX + EW * 0.27, y0, EW * 0.46, 120, [64, 64, 0, 0]); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.beginPath(); g.roundRect(EX + EW * 0.27, y0, EW * 0.46, 120, [64, 64, 0, 0]); g.stroke();
  // papel
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 22; g.fillStyle = '#f7f4f0'; g.fillRect(px, pT, pw, paperH); g.restore();
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,95,90,${0.03 + (i % 5) * 0.012})`; g.fillRect(px + ((i * 797) % pw), pT + ((i * 389) % paperH), 2, 2); }
  flake(g, px + 40, pT + ty0 + 56, 28); flake(g, px + pw - 40, pT + ty0 + 2, 30); flake(g, px + pw - 120, pT + paperH - 92, 26); flake(g, px + 130, pT + paperH - 90, 22);
  // etiqueta de arriba a la izquierda
  g.textAlign = 'left'; g.fillStyle = ROJO; spaced(g, 24); lab.forEach((s, i) => g.fillText(s, px + 40, pT + 54 + i * 34)); plain(g);
  // texto de la carta
  g.textAlign = 'center'; g.fillStyle = INK; g.font = `500 ${tpx}px ${FONT}`; L.forEach((s, i) => g.fillText(s, mid, pT + ty0 + i * lh));
  // nota inclinada con clip: "TU LUZ #N"
  g.save(); g.translate(px + pw - 118, pT + 24); g.rotate((-17 * Math.PI) / 180);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = '#f5f0e4'; g.fillRect(-100, -50, 200, 100); g.shadowColor = 'transparent';
  g.fillStyle = '#c5bba9'; for (let x = -90; x <= 90; x += 20) { g.beginPath(); g.arc(x, -39, 4, 0, 7); g.fill(); }
  g.strokeStyle = '#9aa0a6'; g.lineWidth = 5; g.beginPath(); g.roundRect(-84, -66, 18, 56, 9); g.stroke();
  g.fillStyle = ROJO; g.textAlign = 'center'; spaced(g, 22); g.fillText('TU LUZ', 0, -6); plain(g); g.font = `500 44px ${FONT}`; g.fillText(`#${turn}`, 0, 36); g.restore();
  // bolsillo del sobre (solapas laterales oscuras + solapa inferior clara)
  const pocket = () => { g.beginPath(); g.moveTo(EX, pocketT); g.lineTo(mid, apex); g.lineTo(EX + EW, pocketT); g.lineTo(EX + EW, bottom - 26); g.arcTo(EX + EW, bottom, EX + EW - 26, bottom, 26); g.lineTo(EX + 26, bottom); g.arcTo(EX, bottom, EX, bottom - 26, 26); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 16; g.shadowOffsetY = -4; g.fillStyle = '#6a1410'; pocket(); g.fill(); g.restore();
  g.save(); pocket(); g.clip();
  g.fillStyle = '#6a1410'; g.beginPath(); g.moveTo(EX, pocketT); g.lineTo(mid, apex); g.lineTo(EX, bottom); g.fill();
  g.fillStyle = '#771611'; g.beginPath(); g.moveTo(EX + EW, pocketT); g.lineTo(mid, apex); g.lineTo(EX + EW, bottom); g.fill();
  g.fillStyle = '#ad2b23'; g.beginPath(); g.moveTo(EX, bottom); g.lineTo(mid, apex); g.lineTo(EX + EW, bottom); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(EX, pocketT); g.lineTo(mid, apex); g.lineTo(EX + EW, pocketT); g.moveTo(EX, bottom); g.lineTo(mid, apex); g.lineTo(EX + EW, bottom); g.stroke();
  g.restore();
  g.save(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; pocket(); g.stroke(); g.restore();
  // sello "hecho con amor" (izquierda) y líneas onduladas (derecha)
  g.save(); g.fillStyle = g.strokeStyle = 'rgba(244,222,218,.85)'; g.lineWidth = 3; const sx = EX + 92, sy = pocketT + 106;
  g.beginPath(); g.arc(sx, sy, 44, 0, 7); g.stroke(); g.beginPath(); g.arc(sx, sy, 25, 0, 7); g.stroke(); arcText(g, 'HECHO CON AMOR · INFINIX · ', sx, sy, 34.5, 9);
  g.beginPath(); g.moveTo(sx, sy + 13); g.bezierCurveTo(sx - 20, sy - 2, sx - 14, sy - 18, sx - 5, sy - 15); g.bezierCurveTo(sx - 2, sy - 14, sx, sy - 12, sx, sy - 9); g.bezierCurveTo(sx, sy - 12, sx + 2, sy - 14, sx + 5, sy - 15); g.bezierCurveTo(sx + 14, sy - 18, sx + 20, sy - 2, sx, sy + 13); g.fill();
  g.lineWidth = 4; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const wx = EX + EW - 170, wy = pocketT + 70 + k * 26; g.beginPath(); g.moveTo(wx, wy); for (let i = 0; i < 4; i++) g.quadraticCurveTo(wx + i * 30 + 8, wy - 9 * (i % 2 ? -1 : 1) * -1 - 9, wx + i * 30 + 15, wy); g.stroke(); }
  g.restore();
  // sello postal con XBOY
  g.save(); g.translate(mid, pocketT + 98); g.rotate((-9 * Math.PI) / 180); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12; g.shadowOffsetY = 5; g.fillStyle = '#f8f4ee'; g.fillRect(-66, -56, 132, 112); g.shadowColor = 'transparent';
  g.strokeStyle = '#8f211b'; g.lineWidth = 8; g.lineCap = 'round'; g.setLineDash([0, 14]); g.strokeRect(-63, -53, 126, 106); g.setLineDash([]);
  g.fillStyle = '#e6f2d3'; g.fillRect(-52, -44, 104, 88);
  const xi = $('#xboy img');
  if (xi?.naturalWidth) { const h = Math.min(84, (92 * xi.naturalHeight) / xi.naturalWidth), w = (h * xi.naturalWidth) / xi.naturalHeight; g.drawImage(xi, -w / 2, 42 - h, w, h); }
  else { g.fillStyle = '#b1241d'; g.beginPath(); g.moveTo(0, -34); g.lineTo(26, 6); g.lineTo(-26, 6); g.fill(); g.beginPath(); g.moveTo(0, -12); g.lineTo(34, 30); g.lineTo(-34, 30); g.fill(); }
  g.restore();
  // moño rojo en la esquina del sello
  g.save(); g.translate(mid + 50, pocketT + 56); g.rotate((10 * Math.PI) / 180); g.scale(1.25, 1.25); g.translate(-30, -30); g.strokeStyle = '#e23b33'; g.lineWidth = 3.2; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(30, 30); g.bezierCurveTo(20, 10, 4, 14, 10, 24); g.bezierCurveTo(14, 30, 24, 31, 30, 30); g.moveTo(30, 30); g.bezierCurveTo(40, 10, 56, 14, 50, 24); g.bezierCurveTo(46, 30, 36, 31, 30, 30); g.moveTo(30, 30); g.bezierCurveTo(28, 42, 22, 48, 14, 58); g.moveTo(30, 30); g.bezierCurveTo(34, 42, 42, 46, 50, 58); g.stroke(); g.restore();
  return bottom;
}
let bgPromise;
function loadBg() { // el mismo fondo de la página; si no existe ninguno, la imagen usa el degradado rojo
  return (bgPromise ||= (async () => {
    for (const f of ['fondo-vertical.jpg', 'fondo-vertical.png', 'fondo-horizontal.jpg', 'fondo-horizontal.png']) {
      const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `assets/${f}`; });
      if (im?.naturalWidth) return im;
    }
    return null;
  })());
}
async function makeImage() {
  // Si el archivo de la tipografía aún no está subido, la carga falla: se ignora y el canvas usa la tipografía de respaldo (la imagen igual se genera)
  await Promise.all([document.fonts.ready.catch(() => {}), document.fonts.load(`500 40px ${FONT}`).catch(() => {})]);
  const bg = await loadBg();
  const keep = { p: cam.position.clone(), a: cam.aspect, ms: marker.scale.x, mv: marker.visible }, d = me.deco;
  snowLayers.forEach((l) => (l.pts.visible = l.k === 0)); // la imagen para compartir lleva su propio fondo
  const az = Math.atan2(d.x, d.z), ty = THREE.MathUtils.clamp(d.y, 2.2, 3.6);
  R.setPixelRatio(1); R.setSize(1080, 1080, false); cam.aspect = 1; cam.updateProjectionMatrix();
  cam.position.set(Math.sin(az) * 8, ty + 0.8, Math.cos(az) * 8); cam.lookAt(0, ty, 0);
  view(me.turn); showMarker(d); marker.scale.setScalar(2.4); R.render(S, cam);
  const out = document.createElement('canvas'); out.width = 1080; out.height = 1920; const g = out.getContext('2d');
  if (bg) { // fondo de la página, a tamaño completo, con velos suaves arriba y abajo para que los textos se lean
    const k = Math.max(1080 / bg.naturalWidth, 1920 / bg.naturalHeight), w = bg.naturalWidth * k, h = bg.naturalHeight * k; g.drawImage(bg, (1080 - w) / 2, (1920 - h) / 2, w, h);
    const v1 = g.createLinearGradient(0, 0, 0, 340); v1.addColorStop(0, 'rgba(0,0,0,.5)'); v1.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v1; g.fillRect(0, 0, 1080, 340);
    const v2 = g.createLinearGradient(0, 1480, 0, 1920); v2.addColorStop(0, 'rgba(0,0,0,0)'); v2.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = v2; g.fillRect(0, 1480, 1080, 440);
  } else {
    const bgR = g.createRadialGradient(540, 800, 60, 540, 960, 1250); bgR.addColorStop(0, '#9c241d'); bgR.addColorStop(0.5, '#8a1e19'); bgR.addColorStop(1, '#6b1410'); g.fillStyle = bgR; g.fillRect(0, 0, 1080, 1920); // sin fondo subido: rojo del sobre
  }
  if (!bg) for (let i = 0; i < 150; i++) { g.fillStyle = i % 9 === 0 ? 'rgba(100,255,0,.55)' : `rgba(255,255,255,${0.15 + ((i * 37) % 60) / 100})`; g.fillRect(70 + ((i * 733) % 940), 100 + ((i * 389) % 1700), i % 5 ? 2 : 4, i % 5 ? 2 : 4); }
  (bg ? [] : [[130, 330, 14, '#ffd36b'], [955, 250, 11, '#fff'], [90, 760, 10, NEON], [985, 690, 15, '#ffd36b'], [140, 1180, 12, '#fff'], [960, 1130, 10, NEON], [100, 1500, 13, '#ffd36b'], [975, 1420, 11, '#fff']]).forEach(([x, y, r, c]) => star4(g, x, y, r, c));
  // Medidas: el aviso va justo encima de las redes; si hace falta, el árbol se achica un poco para que todo quepa
  const T0 = 130, msgT = (cfg.msg || '').trim(); // T0 = donde empieza el árbol (debajo del título)
   g.font = `500 34px ${FONT}`;
  // El mensaje del panel se muestra COMPLETO: se achica la letra (34 → 22 px) hasta que quepa en 3 líneas; solo si es larguísimo se corta en 4
  let npx = 34, NL = [];
  if (msgT) { for (; npx >= 22; npx -= 2) { g.font = `500 ${npx}px ${FONT}`; NL = lines(g, msgT, 720, 99); if (NL.length <= 3) break; } if (npx < 22) { npx = 22; g.font = `500 22px ${FONT}`; NL = lines(g, msgT, 720, 4); } }
  const nlh = Math.round(npx * 1.36), nh = NL.length * nlh;
  const lay = letterLayout(g, me.name, me.card.text);
  const noticeTop = 1745 - nh, treeH = Math.round(THREE.MathUtils.clamp(noticeTop - (nh ? 46 : 0) - (T0 + 24) - lay.h, 640, 1080)), tb = T0 + treeH;
  const tc = document.createElement('canvas'); tc.width = tc.height = treeH; const tg = tc.getContext('2d'); tg.drawImage(cv, 0, 0, treeH, treeH);
  tg.globalCompositeOperation = 'destination-out'; const fade = tg.createLinearGradient(0, treeH - 130, 0, treeH); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000'); tg.fillStyle = fade; tg.fillRect(0, treeH - 130, treeH, 131); // el pie del árbol se funde con el fondo
  g.drawImage(tc, (1080 - treeH) / 2, T0);
  snowLayers.forEach((l) => (l.pts.visible = true));
  cam.aspect = keep.a; cam.position.copy(keep.p); marker.scale.setScalar(keep.ms); marker.visible = keep.mv; resize(); view(Math.max(state.count, me.turn));
  garland(g, 90, 990, 58, 13, 4);
  const fit = (t, px, max) => { g.font = `500 ${px}px ${FONT}`; while (g.measureText(t).width > max && px > 24) g.font = `500 ${--px}px ${FONT}`; };
  const shade = (on) => { g.shadowColor = on ? 'rgba(0,0,0,.75)' : 'transparent'; g.shadowBlur = on ? 12 : 0; g.shadowOffsetY = on ? 2 : 0; };
  g.textAlign = 'center'; g.fillStyle = '#fff';
  g.textAlign = 'center'; drawLetter(g, lay, tb + 24, me.turn); // la carta, como sobre rojo
  shade(bg);
  if (NL.length) { // mensaje del panel: después de la carta y encima de las redes
    g.fillStyle = '#ffd36b'; g.fillRect(500, noticeTop - 18, 80, 3);
    g.fillStyle = '#fff1ee'; g.font = `500 ${npx}px ${FONT}`; NL.forEach((t, i) => g.fillText(t, 540, noticeTop + Math.round(npx * 0.9) + i * nlh));
  }
  const xi = $('#xboy img'); if (xi?.naturalWidth) { const h = Math.min(180, (150 * xi.naturalHeight) / xi.naturalWidth), w = (h * xi.naturalWidth) / xi.naturalHeight; g.drawImage(xi, 1030 - w, 1876 - h, w, h); }
  drawSocial(g, 1808);
  g.fillStyle = NEON; g.font = `500 36px ${FONT}`; g.fillText(cfg.tags, 540, 1862); shade(false);
  out.toBlob((b) => { const u = URL.createObjectURL(b); $('#pimg').src = u; $('#plink').href = u; $('#prev').hidden = false; });
}

/* ---------- Loop ---------- */
function resize() { R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
R.setAnimationLoop((t) => {
  ctl.update(); glow.material.size = 0.22 + 0.03 * Math.sin(t / 300); if (marker.visible) marker.scale.setScalar(1 + 0.18 * Math.sin(t / 250));
  for (const l of snowLayers) {
    const { p, n, w, h, v } = l, hw = w / 2;
    for (let i = 0; i < n; i++) {
      const j = i * 3; p[j + 1] -= v * (0.7 + 0.6 * ((i * 37) % 10) / 10); p[j] += 0.004 + 0.006 * Math.sin(t / 1300 + i);
      if (p[j + 1] < -0.5) p[j + 1] = h - 0.5; if (p[j] > hw) p[j] -= w;
    }
    l.pts.geometry.attributes.position.needsUpdate = true;
  }
  R.render(S, cam);
});
