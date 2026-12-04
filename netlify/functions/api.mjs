import { timingSafeEqual, randomInt, randomUUID } from 'node:crypto';
import cartas from './cartas.json';

const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_KEY, ADMIN = process.env.ADMIN_PASSWORD || '';
const H = { apikey: K, 'Content-Type': 'application/json', ...(K?.startsWith('eyJ') ? { Authorization: `Bearer ${K}` } : {}) };
// El orden debe coincidir con TYPES en public/app.js
const TYPES = ['bola_roja', 'bola_oro', 'bola_verde', 'bola_azul', 'regalo', 'baston', 'campana', 'estrella', 'bambalina', 'copo'];
const PRIZE_TO = '2026-12-23'; // si la base aún no tiene la columna prize_to, el sorteo termina este día
const MODELS = ['SERIE SMART', 'SERIE HOT', 'SERIE NOTE', 'SERIE GT', 'OTROS MODELOS'];

const MAX_INV = 3 * 1024 * 1024; // factura: máximo 3 MB
const SH = { apikey: K, ...(K?.startsWith('eyJ') ? { Authorization: `Bearer ${K}` } : {}) };
const stor = (p, o = {}) => fetch(`${U}/storage/v1/${p}`, { ...o, headers: { ...SH, ...(o.headers || {}) } });
// Tipo real del archivo según sus primeros bytes (no se confía en lo que diga el navegador)
const kind = (b) => b.length < 12 ? null
  : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? ['image/jpeg', 'jpg']
  : b.subarray(0, 4).toString('hex') === '89504e47' ? ['image/png', 'png']
  : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? ['image/webp', 'webp']
  : b.subarray(0, 4).toString() === '%PDF' ? ['application/pdf', 'pdf'] : null;
const rmInv = (name) => name && stor(`object/facturas/${name}`, { method: 'DELETE' }).catch(() => {});

const json = (d, s = 200, h = {}) =>
  new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
const db = async (p, o = {}) => {
  const r = await fetch(`${U}/rest/v1/${p}`, { ...o, headers: H });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || 'DB');
  return j;
};
// Supabase entrega máximo 1000 filas por consulta: se pide por páginas
const all = async (p) => {
  let out = [];
  for (let o = 0; ; o += 1000) {
    const r = await db(`${p}&limit=1000&offset=${o}`);
    out = out.concat(r);
    if (r.length < 1000) return out;
  }
};
const count = async (q) => {
  const r = await fetch(`${U}/rest/v1/participants?select=id${q}`, { method: 'HEAD', headers: { ...H, Prefer: 'count=exact' } });
  return Number((r.headers.get('content-range') || '*/0').split('/')[1]) || 0;
};
const view = (r) => ({
  name: r.name, turn: r.turn,
  deco: r.turn ? { type: r.deco_type, x: r.x, y: r.y, z: r.z, ry: r.ry } : null,
  card: r.card_idx ? { text: cartas[(r.card_idx - 1) % cartas.length].texto } : null,
});
const authed = (req) => {
  const a = Buffer.from(req.headers.get('x-admin-key') || ''), b = Buffer.from(ADMIN);
  return ADMIN.length >= 8 && a.length === b.length && timingSafeEqual(a, b);
};
const S = (v, n) => String(v ?? '').trim().slice(0, n);
const luhn = (s) => { let t = 0; for (let i = 0; i < s.length; i++) { let d = +s[s.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } t += d; } return t % 10 === 0; };

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\//, '');
  try {
    if (path === 'state') {
      const since = Math.max(0, parseInt(url.searchParams.get('since')) || 0);
      const [rows, done, regs, [c]] = await Promise.all([
        all(`participants?select=turn,deco_type,x,y,z,ry&turn=gt.${since}&order=turn`),
        count('&turn=not.is.null'), count(''), db('config?select=*'),
      ]);
      const now = Date.now();
      const open = !c.paused && regs < c.total &&
        now >= (c.starts_at ? Date.parse(c.starts_at) : 0) && now <= (c.ends_at ? Date.parse(c.ends_at) : Infinity);
      return json({
        total: c.total, count: done, registered: regs, open, minDist: c.min_dist, msg: c.message, prizeFrom: c.prize_from, prizeTo: c.prize_to || PRIZE_TO,
        ig: c.ig, tiktok: c.tiktok, wa: c.wa, tags: c.hashtags, note: c.form_note, checkOn: c.check_on, checkText: c.check_text, checkReq: c.check_req,
        d: rows.map((r) => [r.turn, TYPES.indexOf(r.deco_type), +r.x.toFixed(3), +r.y.toFixed(3), +r.z.toFixed(3), +r.ry.toFixed(2)]),
      }, 200, { 'Cache-Control': 'public, max-age=10', 'Netlify-CDN-Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30' });
    }
    if (req.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
    const b = await req.json().catch(() => ({}));

    /* ---------- Panel de control ---------- */
    if (path.startsWith('admin/')) {
      if (!authed(req)) return json({ error: 'AUTH' }, 401);
      if (path === 'admin/list') {
        const cols = 'id,turn,name,phone,email,model,imei,purchase_date,card_idx,created_at,contacted,winner';
        const [rows, [cfg]] = await Promise.all([
          all(`participants?select=${cols},invoice_path,check_at,check_label&order=id`) // si falta algún SQL nuevo, el panel igual abre con lo que haya
            .catch(() => all(`participants?select=${cols},invoice_path&order=id`)).catch(() => all(`participants?select=${cols}&order=id`)),
          db('config?select=*'),
        ]);
        return json({ rows, cfg });
      }
      if (path === 'admin/invoice') { // enlace temporal (5 min) para ver la factura de una persona
        const id = Number(b.id); if (!Number.isInteger(id)) return json({ error: 'INVALID' }, 400);
        const [r] = await db(`participants?select=invoice_path&id=eq.${id}`);
        if (!r?.invoice_path) return json({ error: 'NOT_FOUND' }, 404);
        const g = await stor(`object/sign/facturas/${r.invoice_path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 300 }) });
        const j = await g.json().catch(() => null);
        if (!g.ok || !j?.signedURL) return json({ error: 'SERVER' }, 500);
        return json({ url: `${U}/storage/v1${j.signedURL}` });
      }
      if (path === 'admin/update') {
        const id = Number(b.id), patch = {};
        for (const k of ['contacted', 'winner']) if (typeof b[k] === 'boolean') patch[k] = b[k];
        if (!Number.isInteger(id) || !Object.keys(patch).length) return json({ error: 'INVALID' }, 400);
        await db(`participants?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
        return json({ ok: true });
      }
      if (path === 'admin/config') {
        const p = {};
        if ('message' in b) p.message = S(b.message, 600);
        if ('form_note' in b) p.form_note = S(b.form_note, 400);
        if ('check_on' in b) p.check_on = !!b.check_on;
        if ('check_text' in b) p.check_text = S(b.check_text, 300);
        if ('check_req' in b) p.check_req = !!b.check_req;
        if ('paused' in b) p.paused = !!b.paused;
        if (/^\d{4}-\d{2}-\d{2}$/.test(b.prize_from || '')) p.prize_from = b.prize_from;
        if (/^\d{4}-\d{2}-\d{2}$/.test(b.prize_to || '')) p.prize_to = b.prize_to;
        for (const k of ['starts_at', 'ends_at']) if (k in b) p[k] = b[k] ? new Date(b[k]).toISOString() : null;
        if ('min_dist' in b) { const v = Number(b.min_dist); if (v >= 0.03 && v <= 0.6) p.min_dist = v; }
        for (const [k, n] of [['ig', 200], ['tiktok', 200], ['wa', 200], ['hashtags', 120]]) if (k in b) p[k] = S(b[k], n);
        if (!Object.keys(p).length) return json({ error: 'INVALID' }, 400);
        await db('config?id=eq.1', { method: 'PATCH', body: JSON.stringify(p) });
        return json({ ok: true });
      }
      if (path === 'admin/draw') {
        const [c] = await db('config?select=*');
        const pool = await all(`participants?select=id,name,email,phone,model,imei,purchase_date&model=not.is.null&imei=not.is.null&purchase_date=gte.${c.prize_from}&purchase_date=lte.${c.prize_to || PRIZE_TO}&winner=eq.false&order=id`);
        const n = Math.min(Math.max(parseInt(b.count) || 1, 1), 50, pool.length), w = [];
        while (w.length < n) w.push(pool.splice(randomInt(pool.length), 1)[0]);
        if (w.length) await db(`participants?id=in.(${w.map((x) => x.id).join(',')})`, { method: 'PATCH', body: JSON.stringify({ winner: true }) });
        return json({ winners: w, left: pool.length });
      }
      return json({ error: 'NOT_FOUND' }, 404);
    }

    /* ---------- Público ---------- */
    const email = S(b.email, 120).toLowerCase();
    if (path === 'register') {
      const name = S(b.name, 60);
      let phone = String(b.phone || '').replace(/\D/g, '');
      if (phone.length === 11 && phone[0] === '0') phone = '58' + phone.slice(1);
      else if (phone.length === 10 && phone[0] === '4') phone = '58' + phone;
      const model = S(b.model, 30) || null, date = S(b.date, 10) || null, imei = String(b.imei || '').replace(/\D/g, '') || null;
      const okDate = !date || (/^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(Date.parse(date)) && date >= '2020-01-01' && date <= '2027-12-31');
      if (name.length < 2 || phone.length < 10 || phone.length > 15 || !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
        (model && !MODELS.includes(model)) || !okDate || !!model !== !!date || !!model !== !!imei || (imei && (imei.length !== 15 || !luhn(imei)))) return json({ error: 'INVALID' }, 400);
      // Factura: obligatoria cuando se llenan modelo, IMEI y fecha. Máx. 3 MB; solo JPG, PNG, WEBP o PDF.
      let file = null, invName = null;
      if (model) {
        const d = b.invoice?.data;
        if (typeof d !== 'string' || !d) return json({ error: 'FILE_REQ' }, 400);
        if (d.length > MAX_INV * 1.4) return json({ error: 'FILE_BIG' }, 400);
        file = Buffer.from(d, 'base64');
        if (file.length > MAX_INV) return json({ error: 'FILE_BIG' }, 400);
        const k = kind(file); if (!k) return json({ error: 'FILE_TYPE' }, 400);
        invName = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${k[1]}`;
        const up = await stor(`object/facturas/${invName}`, { method: 'POST', headers: { 'Content-Type': k[0] }, body: file });
        if (!up.ok) throw new Error('STORAGE');
      }
      let r;
      try { r = await db('rpc/register_user', { method: 'POST', body: JSON.stringify({ p_name: name, p_phone: '+' + phone, p_email: email, p_model: model, p_imei: imei, p_date: date }) }); }
      catch (e) { await rmInv(invName); throw e; }
      if (invName) {
        if (r.invoice_path || !r.model) await rmInv(invName); // ya tenía factura guardada: se conserva la primera
        else try { await db(`participants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ invoice_path: invName }) }); } catch (e) { await rmInv(invName); throw e; }
      }
      if (b.check === true && !r.check_at) { // marcó la casilla extra: se guarda cuándo y qué texto veía (si falla, el registro igual queda)
        try {
          const [c] = await db('config?select=check_on,check_text');
          if (c?.check_on && c.check_text) await db(`participants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ check_at: new Date().toISOString(), check_label: c.check_text }) });
        } catch {}
      }
      return json(view(r));
    }
    if (path === 'decorate') {
      const [x, y, z, ry] = ['x', 'y', 'z', 'ry'].map((k) => Number(b[k]));
      if (!TYPES.includes(b.type) || [x, y, z, ry].some((v) => !Number.isFinite(v)) || y < 0 || y > 6.6 || Math.hypot(x, z) > 5)
        return json({ error: 'INVALID' }, 400);
      const r = await db('rpc/decorate_tree', { method: 'POST', body: JSON.stringify({ p_email: email, p_type: b.type, p_x: x, p_y: y, p_z: z, p_ry: ry }) });
      return json(view(r));
    }
    return json({ error: 'NOT_FOUND' }, 404);
  } catch (e) {
    const code = ['CLOSED', 'FULL', 'OVERLAP', 'ALREADY', 'NOT_FOUND', 'IMEI_DUP'].find((c) => String(e.message).includes(c));
    return code ? json({ error: code }, 409) : json({ error: 'SERVER' }, 500);
  }
};
export const config = { path: '/api/*' };
