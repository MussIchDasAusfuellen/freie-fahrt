// Zentraler Speicher für „Freie Fahrt“ (Cloudflare Worker mit D1-Datenbank, Bindung DB).
// Je Gruppe eine Zeile: Kennung (aus dem Code abgeleitet), Versionszähler, verschlüsselte Daten. Der Server kann sie nicht lesen.
const GRENZE = 400000, ZEILEN = 20000, ERLAUBT = /^(https:\/\/mussichdasausfuellen\.github\.io|http:\/\/localhost(:\d+)?)$/;
export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '', kopf = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(ERLAUBT.test(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, PUT, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } : {}) };
    const raus = (s, d) => new Response(s === 204 ? null : JSON.stringify(d), { status: s, headers: kopf }); if (req.method === 'OPTIONS') return raus(204);
    const u = new URL(req.url), m = /^\/g\/([0-9a-f]{64})$/.exec(u.pathname); if (!m) return raus(400, { fehler: 'Adresse' }); const id = m[1], hole = () => env.DB.prepare('SELECT v, d FROM gruppe WHERE id = ?').bind(id).first();
    if (req.method === 'GET') { const z = await hole(); if (!z) return raus(404, { v: 0 }); return raus(200, +u.searchParams.get('v') === z.v ? { v: z.v } : z); }
    if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM gruppe WHERE id = ?').bind(id).run(); return raus(200, { v: 0 }); }
    if (req.method !== 'PUT') return raus(405, { fehler: 'Methode' });
    if (+(req.headers.get('Content-Length') || 0) > GRENZE) return raus(413, { fehler: 'zu groß' }); const t = await req.text(); if (t.length > GRENZE) return raus(413, { fehler: 'zu groß' });
    let b; try { b = JSON.parse(t); } catch (e) { return raus(400, { fehler: 'Daten' }); } if (!Number.isInteger(b.v) || b.v < 0 || typeof b.d !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(b.d)) return raus(400, { fehler: 'Daten' });
    const r = b.v ? await env.DB.prepare('UPDATE gruppe SET d = ?, v = v + 1, t = ? WHERE id = ? AND v = ?').bind(b.d, Date.now(), id, b.v).run() : await env.DB.prepare('INSERT OR IGNORE INTO gruppe (id, v, d, t) SELECT ?, 1, ?, ? WHERE (SELECT COUNT(*) FROM gruppe) < ?').bind(id, b.d, Date.now(), ZEILEN).run();
    if (r.meta.changes) return raus(200, { v: b.v + 1 }); const z = await hole(); return z ? raus(409, z) : b.v ? raus(404, { v: 0 }) : raus(507, { fehler: 'voll' });
  }
};
