import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ===== EDITA AQUÍ ===== */
const SOCIAL = { Instagram: '#', TikTok: '#', Facebook: '#' }; // enlaces de Infinix
const HASHTAGS = '#Infinix #NavidadInfinix';
const N = 250; // debe coincidir con config.total en Supabase
const DS = 0.62; // tamaño de las decoraciones (más chico = caben más)
/* ======================= */

const $ = (s) => document.querySelector(s);
const ERR = {
  INVALID: 'Revisa tu nombre y tu correo.', CLOSED: 'La dinámica está cerrada por ahora.',
  FULL: 'Ya se completaron los 250 lugares. ¡Gracias por acompañarnos!', OVERLAP: 'Ahí ya hay una decoración. Toca otro punto del árbol.',
  ALREADY: 'Ya decoraste el árbol.', NOT_FOUND: 'No encontramos tu registro.', SERVER: 'Algo falló. Intenta de nuevo en un momento.',
};
const api = async (p, body) => {
  const r = await fetch('/api/' + p, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({ error: 'SERVER' }));
  if (!r.ok) throw j;
  return j;
};
document.querySelectorAll('.soc').forEach((el) => (el.innerHTML = Object.entries(SOCIAL).map(([k, u]) => `<a href="${u}" target="_blank" rel="noopener">${k}</a>`).join('')));

/* ---------- Escena ---------- */
const cv = $('#c');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
R.toneMapping = THREE.ACESFilmicToneMapping;
const S = new THREE.Scene();
S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
cam.position.set(0, 3.6, innerWidth < innerHeight ? 13 : 9.5);
const ctl = new OrbitControls(cam, cv);
Object.assign(ctl, { enablePan: false, enableDamping: true, minDistance: 5, maxDistance: 15, maxPolarAngle: 1.6, autoRotate: true, autoRotateSpeed: 0.8 });
ctl.target.set(0, 2.7, 0);
S.add(new THREE.HemisphereLight(0x9bb4ff, 0x1a2a1a, 0.6));
const sun = new THREE.DirectionalLight(0xfff0d8, 1.4); sun.position.set(4, 8, 5); S.add(sun);

const TIERS = [[0.7, 1.9, 2.1], [1.45, 1.8, 1.8], [2.2, 1.7, 1.5], [2.9, 1.6, 1.2], [3.6, 1.5, 0.9], [4.3, 1.3, 0.6]]; // y base, alto, radio
const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const cA = new THREE.Color(0x0a4a2c), cB = new THREE.Color(0x1f8f50), cW = new THREE.Color(0xe6f1ff), cc = new THREE.Color();
function tierGeo(r, h) {
  const g = new THREE.ConeGeometry(r, h, 48, 5, true), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), t = (p.getY(i) + h / 2) / h; // 0 base, 1 punta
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
const ground = new THREE.Mesh(new THREE.SphereGeometry(5.5, 48, 20), new THREE.MeshStandardMaterial({ color: 0xeaf2ff, roughness: 0.95, emissive: 0x0b1a3a })); ground.scale.y = 0.1; ground.position.y = -0.45; S.add(ground);
const surfR = (y) => Math.max(0, ...TIERS.map(([b, h, r]) => (y >= b && y <= b + h ? r * (1 - (y - b) / h) : 0)));

/* Focos: 1 por persona, en espiral; el foco i se enciende con el turno i+1 */
const PAL = [0xffe9a8, 0xffd27a, 0xfff4cf, 0xffc65c]; // luces doradas
const bulbPos = [...Array(N)].map((_, i) => { const t = i / (N - 1), y = 1.0 + t * 4.1, a = t * Math.PI * 18, r = surfR(y) + 0.12; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
const m4 = new THREE.Matrix4(); bulbPos.forEach((p, i) => bulbs.setMatrixAt(i, m4.setPosition(p))); S.add(bulbs);
const gc = document.createElement('canvas'); gc.width = gc.height = 64;
{ const g = gc.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
const gGeo = new THREE.BufferGeometry().setFromPoints(bulbPos); gGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
const glow = new THREE.Points(gGeo, new THREE.PointsMaterial({ size: 0.5, map: new THREE.CanvasTexture(gc), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); S.add(glow);

const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.2 : 0.45; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
const starM = new THREE.MeshStandardMaterial({ color: 0x55503a, emissive: 0xffcf4a, emissiveIntensity: 0, metalness: 0.6, roughness: 0.3 });
const star = new THREE.Mesh(starGeo, starM); star.position.set(0, 5.75, -0.06); S.add(star);

const col = new THREE.Color();
function setLights(n) {
  for (let i = 0; i < N; i++) {
    const lit = i < n;
    bulbs.setColorAt(i, col.set(lit ? PAL[i % 4] : 0x1d2433));
    col.set(lit ? PAL[i % 4] : 0x000000); glow.geometry.attributes.color.setXYZ(i, col.r, col.g, col.b);
  }
  bulbs.instanceColor.needsUpdate = true; glow.geometry.attributes.color.needsUpdate = true;
  starM.emissiveIntensity = n >= N ? 1.8 : 0; starM.color.set(n >= N ? 0xffd25a : 0x55503a);
}
setLights(0);

/* Nieve */
const SN = 220, sp = new Float32Array(SN * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 9 : (Math.random() - 0.5) * 14));
const snowG = new THREE.BufferGeometry(); snowG.setAttribute('position', new THREE.BufferAttribute(sp, 3));
S.add(new THREE.Points(snowG, new THREE.PointsMaterial({ size: 0.06, color: 0xffffff, transparent: true, opacity: 0.8 })));

/* ---------- Decoraciones ---------- */
const MT = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, ...o });
const mats = { roja: MT(0xc8142c), oro: MT(0xf5c451, { metalness: 0.9, roughness: 0.18 }), neon: MT(0x39d98a, { metalness: 0.35, emissive: 0x0a4d2c }), azul: MT(0x2a63e0, { metalness: 0.2, roughness: 0.4 }) };
const sc = document.createElement('canvas'); sc.width = 64; sc.height = 4;
{ const g = sc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 4); g.fillStyle = '#d8202f'; g.fillRect(32, 0, 32, 4); }
const stripe = new THREE.CanvasTexture(sc); stripe.wrapS = THREE.RepeatWrapping; stripe.repeat.set(7, 1);
const hook = new THREE.CatmullRomCurve3([[0, -0.2, 0], [0, 0.1, 0], [0.04, 0.19, 0], [0.12, 0.21, 0], [0.18, 0.15, 0], [0.17, 0.08, 0]].map((p) => new THREE.Vector3(...p)));
const geo = {
  ball: new THREE.SphereGeometry(0.17, 24, 18), ring: new THREE.TorusGeometry(0.035, 0.008, 6, 14), bowp: new THREE.SphereGeometry(0.06, 10, 8), cap: new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8),
  box: new THREE.BoxGeometry(0.28, 0.24, 0.28), r1: new THREE.BoxGeometry(0.06, 0.25, 0.29), r2: new THREE.BoxGeometry(0.29, 0.25, 0.06),
  cane: new THREE.TubeGeometry(hook, 24, 0.03, 8), cone: new THREE.ConeGeometry(0.12, 0.32, 12), pom: new THREE.SphereGeometry(0.07, 10, 8),
  bell: new THREE.LatheGeometry([[0.001, 0.16], [0.06, 0.15], [0.1, 0.08], [0.14, -0.02], [0.17, -0.12], [0.19, -0.14], [0.001, -0.14]].map((p) => new THREE.Vector2(...p)), 18),
};
const mesh = (g, m) => new THREE.Mesh(g, m);
const grp = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
const ball = (m) => { const cap = mesh(geo.cap, mats.oro); cap.position.y = 0.18; const ring = mesh(geo.ring, mats.oro); ring.position.y = 0.235; return grp(mesh(geo.ball, m), cap, ring); };
const B = {
  bola_roja: () => ball(mats.roja), bola_oro: () => ball(mats.oro), bola_neon: () => ball(mats.neon),
  regalo: () => { const b1 = mesh(geo.bowp, mats.oro), b2 = mesh(geo.bowp, mats.oro); b1.scale.set(1, 0.6, 0.6); b2.scale.set(1, 0.6, 0.6); b1.position.set(-0.06, 0.15, 0); b2.position.set(0.06, 0.15, 0); return grp(mesh(geo.box, mats.azul), mesh(geo.r1, mats.oro), mesh(geo.r2, mats.oro), b1, b2); },
  baston: () => grp(mesh(geo.cane, new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.35 }))),
  campana: () => { const b = mesh(geo.bell, mats.oro); b.material = mats.oro.clone(); b.material.side = THREE.DoubleSide; const k = mesh(geo.pom, mats.oro); k.position.y = -0.15; return grp(b, k); },
  estrella: () => { const s = mesh(starGeo, MT(0xffd25a, { metalness: 0.8, emissive: 0x8a5a00 })); s.scale.setScalar(0.5); s.position.z = -0.03; return grp(s); },
  bambalina: () => { const c = mesh(geo.cone, mats.oro); c.rotation.x = Math.PI; c.position.y = -0.05; const p = mesh(geo.pom, mats.roja); p.position.y = 0.16; return grp(c, p); },
};
const decos = new Map(); // turno -> { mesh, d }
function addDeco(d) {
  if (decos.has(d.turn)) return;
  const m = B[d.type](); m.scale.setScalar(DS); m.position.set(d.x, d.y, d.z); m.rotation.y = d.ry || 0; S.add(m); decos.set(d.turn, { mesh: m, d });
}
function view(upTo) { decos.forEach(({ mesh: m, d }) => (m.visible = d.turn <= upTo)); setLights(upTo); }

/* ---------- Estado y flujo ---------- */
let state = { total: N, count: 0, registered: 0, open: true, minDist: 0.27, decos: [] };
let me = null, email = '', mode = 'gate', type = null, ghost = null, ghostPos = null;

async function loadState() {
  try { state = await api('state?t=' + Date.now()); state.decos.forEach(addDeco); view(me?.turn ? Math.max(state.count, me.turn) : state.count); $('#count').textContent = `${state.count} / ${state.total} luces`; $('#closed').hidden = state.open; }
  catch { $('#count').textContent = 'Sin conexión'; }
}
loadState(); setInterval(() => !document.hidden && loadState(), 15000);

try { const s = JSON.parse(localStorage.getItem('xmas') || '{}'); $('#name').value = s.name || ''; $('#email').value = s.email || ''; } catch {}

$('#gate').onsubmit = async (e) => {
  e.preventDefault(); const b = $('#gate .btn'); b.disabled = true; $('#err').textContent = '';
  try {
    email = $('#email').value.trim().toLowerCase();
    me = await api('register', { name: $('#name').value, email });
    localStorage.setItem('xmas', JSON.stringify({ name: me.name, email }));
    $('#gate').hidden = true; me.turn ? done() : startDecorating();
  } catch (x) { $('#err').textContent = ERR[x.error] || ERR.SERVER; }
  b.disabled = false;
};

function startDecorating() {
  mode = 'decorate'; ctl.autoRotate = false; $('#tray').hidden = false; $('#act').hidden = false;
  $('#tray').innerHTML = [['bola_roja', '🔴', 'Esfera roja'], ['bola_oro', '🟡', 'Esfera dorada'], ['bola_neon', '🟢', 'Esfera verde'], ['regalo', '🎁', 'Regalo'], ['baston', '🍬', 'Bastón'], ['campana', '🔔', 'Campana'], ['estrella', '⭐', 'Estrella'], ['bambalina', '🎀', 'Bambalina']]
    .map(([k, i, n]) => `<button data-k="${k}"><span>${i}</span>${n}</button>`).join('');
  $('#tray').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#tray button').forEach((x) => x.classList.toggle('on', x === b));
    type = b.dataset.k; if (ghost) S.remove(ghost); ghostPos = null; $('#hang').disabled = true;
    ghost = B[type](); ghost.scale.setScalar(DS); ghost.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.65; } }); ghost.visible = false; S.add(ghost);
    $('#hint').textContent = 'Toca el árbol donde quieras colgarla.';
  };
}

const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
cv.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
cv.addEventListener('pointerup', (e) => { if (down && mode === 'decorate' && type && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) pick(e); });
function pick(e) {
  v2.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v2, cam);
  const h = ray.intersectObjects(treeMeshes)[0]; if (!h || h.face.normal.y < -0.2) return;
  const n = h.face.normal, p = h.point.clone().addScaledVector(n, 0.1);
  ghostPos = { x: p.x, y: p.y, z: p.z, ry: Math.atan2(n.x, n.z) };
  ghost.position.copy(p); ghost.rotation.y = ghostPos.ry; ghost.visible = true;
  const ok = [...decos.values()].every(({ d }) => Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) >= state.minDist);
  ghost.traverse((o) => { if (o.isMesh) { o.material.emissive = new THREE.Color(ok ? 0x000000 : 0xff0000); o.material.emissiveIntensity = ok ? 0 : 0.8; } });
  $('#hang').disabled = !ok; $('#hint').textContent = ok ? 'Se ve bien. Toca "Colgar aquí" para confirmar.' : 'Ahí ya hay una decoración. Toca otro punto.';
}

$('#hang').onclick = async () => {
  if (!ghostPos) return; $('#hang').disabled = true;
  try {
    me = await api('decorate', { email, type, ...ghostPos });
    addDeco({ turn: me.turn, ...me.deco }); state.count = Math.max(state.count, me.turn); view(state.count);
    S.remove(ghost); ghost = null; mode = 'done'; $('#tray').hidden = $('#act').hidden = true; $('#count').textContent = `${state.count} / ${state.total} luces`;
    xboyDelivers(); loadState();
  } catch (x) {
    $('#hint').textContent = ERR[x.error] || ERR.SERVER;
    if (x.error === 'ALREADY') { me = await api('register', { name: me.name, email }); done(); }
  }
};

function xboyDelivers() {
  const xb = $('#xboy'), box = $('#box');
  const dx = box.getBoundingClientRect().left - xb.getBoundingClientRect().left - 20;
  xb.classList.add('run'); xb.style.transform = `translateX(${dx}px)`;
  setTimeout(() => { xb.classList.remove('run'); box.classList.add('open'); $('#flyc').classList.add('fly'); }, 1700);
  setTimeout(() => { done(true); box.classList.remove('open'); $('#flyc').classList.remove('fly'); xb.style.transform = ''; }, 3100);
}

function faceDeco(d) { const a = Math.atan2(d.x, d.z), r = innerWidth < innerHeight ? 13 : 9.5; cam.position.set(Math.sin(a) * r, 3.6, Math.cos(a) * r); ctl.autoRotate = false; }
function showCard() {
  const c = me.card; $('#cn').textContent = `Una carta para ${me.name}`; $('#ct').textContent = c.text;
  $('#cg').hidden = !c.gift; $('#cg').textContent = c.note || ''; $('#card').hidden = false;
}
function done(fresh) {
  mode = 'done'; $('#gate').hidden = $('#tray').hidden = $('#act').hidden = true; $('#bar').hidden = false;
  if (!fresh) faceDeco(me.deco); view(Math.max(state.count, me.turn)); showCard();
}
$('#cx').onclick = () => ($('#card').hidden = true);
$('#again').onclick = showCard; $('#px').onclick = () => ($('#prev').hidden = true);
$('#dl').onclick = $('#cdl').onclick = makeImage;

/* ---------- Imagen para compartir: el árbol tal como quedó en su turno ---------- */
function lines(g, t, w) {
  const out = []; let l = '';
  for (const word of t.split(' ')) { if (g.measureText(l + word).width > w && l) { out.push(l.trim()); l = ''; } l += word + ' '; }
  return [...out, l.trim()];
}
async function makeImage() {
  await Promise.all([document.fonts.ready, document.fonts.load('500 46px Caveat'), document.fonts.load('600 40px Fredoka')]);
  const keep = { p: cam.position.clone(), a: cam.aspect }, d = me.deco, a = Math.atan2(d.x, d.z);
  R.setPixelRatio(1); R.setSize(1080, 1080, false); cam.aspect = 1; cam.updateProjectionMatrix();
  cam.position.set(Math.sin(a) * 9.8, 3.6, Math.cos(a) * 9.8); cam.lookAt(0, 2.7, 0);
  view(me.turn); R.render(S, cam);
  const out = document.createElement('canvas'); out.width = 1080; out.height = 1920; const g = out.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 1920); bg.addColorStop(0, '#0a1022'); bg.addColorStop(1, '#16264f'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + ((i * 37) % 80) / 100})`; g.fillRect((i * 733) % 1080, (i * 389) % 1500, i % 5 ? 2 : 3, i % 5 ? 2 : 3); }
  g.drawImage(cv, 0, 150, 1080, 1080);
  Object.assign(cam, { aspect: keep.a }); cam.position.copy(keep.p); resize(); view(Math.max(state.count, me.turn));
  g.textAlign = 'center'; g.fillStyle = '#f3f7ff'; g.font = '600 64px Fredoka, sans-serif'; g.fillText('El árbol de la esperanza', 540, 110);
  g.font = '500 44px Fredoka, sans-serif'; g.fillStyle = '#ffd36b'; g.fillText(`${me.name} encendió la luz #${me.turn}`, 540, 1290);
  g.font = '500 46px Caveat, cursive'; const L = lines(g, me.card.text, 780), bh = L.length * 56 + 80 + (me.card.gift ? 70 : 0);
  const pg = g.createLinearGradient(0, 1330, 0, 1330 + bh); pg.addColorStop(0, '#fffaf0'); pg.addColorStop(1, '#f6e9cc'); g.fillStyle = pg; g.beginPath(); g.roundRect(80, 1330, 920, bh, 28); g.fill();
  g.strokeStyle = '#d9b25f'; g.lineWidth = 4; g.beginPath(); g.roundRect(98, 1348, 884, bh - 36, 18); g.stroke();
  g.fillStyle = '#1b2340'; L.forEach((t, i) => g.fillText(t, 540, 1415 + i * 56));
  if (me.card.gift) { g.font = '600 34px Fredoka, sans-serif'; g.fillStyle = '#8a5a00'; g.fillText('🎁 ¡Tengo un regalo sorpresa!', 540, 1330 + bh - 40); }
  const xi = $('#xboy img'); if (xi?.naturalWidth) g.drawImage(xi, 780, 1330 + bh - 20 > 1700 ? 1560 : 1330 + bh + 10, 260, (260 * xi.naturalHeight) / xi.naturalWidth);
  g.fillStyle = '#ffd36b'; g.font = '500 38px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText(HASHTAGS, 540, 1860);
  out.toBlob((b) => { const u = URL.createObjectURL(b); $('#pimg').src = u; $('#plink').href = u; $('#prev').hidden = false; });
}

/* ---------- Loop ---------- */
function resize() { R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
R.setAnimationLoop((t) => {
  ctl.update(); glow.material.size = 0.5 + 0.07 * Math.sin(t / 300);
  for (let i = 1; i < SN * 3; i += 3) { sp[i] -= 0.012; if (sp[i] < 0) sp[i] = 9; }
  snowG.attributes.position.needsUpdate = true; R.render(S, cam);
});
