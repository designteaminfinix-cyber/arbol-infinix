import cartas from './cartas.json';

const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, 'Content-Type': 'application/json', ...(K?.startsWith('eyJ') ? { Authorization: `Bearer ${K}` } : {}) }; // las claves nuevas sb_secret_ solo van en apikey
const NOTE = '🎁 ¡Tienes un regalo sorpresa! Te escribiremos a tu correo para entregártelo.';
const TYPES = ['bola_roja', 'bola_oro', 'bola_neon', 'regalo', 'baston', 'campana', 'estrella', 'bambalina'];
const json = (d, s = 200, c = 'no-store') =>
  new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': c } });
const db = async (p, o = {}) => {
  const r = await fetch(`${U}/rest/v1/${p}`, { ...o, headers: H });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || 'DB');
  return j;
};
const view = (r) => {
  const c = r.card_idx ? cartas[r.card_idx - 1] : null;
  return {
    name: r.name, turn: r.turn,
    deco: r.turn ? { type: r.deco_type, x: r.x, y: r.y, z: r.z, ry: r.ry } : null,
    card: c ? { text: c.texto, gift: !!c.regalo, note: c.regalo ? NOTE : null } : null,
  };
};

export default async (req) => {
  const path = new URL(req.url).pathname.replace(/^\/api\//, '');
  try {
    if (path === 'state') {
      const [decos, regs, [cfg]] = await Promise.all([
        db('participants?select=turn,deco_type,x,y,z,ry&turn=not.is.null&order=turn'),
        db('participants?select=id'),
        db('config?select=*'),
      ]);
      const now = Date.now();
      const open = !cfg.paused && regs.length < cfg.total &&
        now >= (cfg.starts_at ? Date.parse(cfg.starts_at) : 0) && now <= (cfg.ends_at ? Date.parse(cfg.ends_at) : Infinity);
      return json({
        total: cfg.total, count: decos.length, registered: regs.length, open, minDist: cfg.min_dist,
        decos: decos.map((r) => ({ turn: r.turn, type: r.deco_type, x: r.x, y: r.y, z: r.z, ry: r.ry })),
      }, 200, 'public, max-age=5');
    }
    if (req.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
    const b = await req.json();
    const email = String(b.email || '').trim().toLowerCase();
    if (path === 'register') {
      const name = String(b.name || '').trim().slice(0, 60);
      if (name.length < 2 || email.length > 120 || !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email))
        return json({ error: 'INVALID' }, 400);
      const r = await db('rpc/register_user', { method: 'POST', body: JSON.stringify({ p_name: name, p_email: email }) });
      return json(view(r));
    }
    if (path === 'decorate') {
      const [x, y, z, ry] = ['x', 'y', 'z', 'ry'].map((k) => Number(b[k]));
      if (!TYPES.includes(b.type) || [x, y, z, ry].some((v) => !Number.isFinite(v)) || y < 0.3 || y > 5.6 || Math.hypot(x, z) > 2.5)
        return json({ error: 'INVALID' }, 400);
      const r = await db('rpc/decorate_tree', {
        method: 'POST', body: JSON.stringify({ p_email: email, p_type: b.type, p_x: x, p_y: y, p_z: z, p_ry: ry }),
      });
      return json(view(r));
    }
    return json({ error: 'NOT_FOUND' }, 404);
  } catch (e) {
    const code = ['CLOSED', 'FULL', 'OVERLAP', 'ALREADY', 'NOT_FOUND'].find((c) => String(e.message).includes(c));
    return code ? json({ error: code }, 409) : json({ error: 'SERVER' }, 500);
  }
};
export const config = { path: '/api/*' };
