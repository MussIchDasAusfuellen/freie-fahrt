// Fahrerprofile: Konto, Buchungen, Bestenlisten und Auftragsstände. Liegt im Browser und, sobald abgleich.js verbunden ist, zusätzlich im zentralen Speicher.
// Damit zwei Geräte gleichzeitig fahren können, zählt jedes Gerät für sich: g = { Gerät: [Summe, Zähler] }, z = { Gerät: Fahrten }. Kontostand und Anzahl sind die Summe daraus.
const KEY = 'freie-fahrt-spieler', FARBEN = ['#f2c500', '#4f9fe8', '#e0559a', '#5fbf6a', '#e8762c', '#a77be0', '#39b8b0', '#c9ced1'];
export const euro = v => Math.round(v).toLocaleString('de') + ' €';
export const zeit = t => t === undefined || t === null || !isFinite(t) ? '–' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const zufall = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join(''), klein = s => String(s).toLowerCase(), zahl = v => +v || 0;
const eins = (L, k, n, ord) => { const m = new Map(); for (const q of L) m.set(k(q), q); return [...m.values()].sort(ord).slice(0, n); };
const schnell = L => eins(L, q => q.t + '|' + q.d, 10, (a, b) => a.t - b.t || zahl(a.d) - zahl(b.d)), buchen = L => eins(L, q => q.t + '|' + q.b + '|' + q.g, 60, (a, b) => b.t - a.t || (a.g < b.g ? -1 : a.g > b.g ? 1 : a.b - b.b));
const rechne = p => { p.geld = Object.values(p.g).reduce((s, q) => s + q[0], 0); for (const f of Object.values(p.fertig)) f.n = Object.values(f.z).reduce((s, q) => s + q, 0); return p; };
// alte Profile (vor 7.4) und fremde Daten auf die gemeinsame Form bringen
export function form(p, dev) {
  const k = `${dev}.${p.id}`; p.name = String(p.name || 'Fahrer').slice(0, 24); p.farbe = /^#[0-9a-f]{6}$/i.test(p.farbe) ? p.farbe : FARBEN[0]; p.buch = p.buch || []; p.best = p.best || {}; p.fertig = p.fertig || {}; p.zug = p.zug || {};
  if (!p.g) p.g = p.geld ? { [k]: [zahl(p.geld), 1] } : {}; for (const f of Object.values(p.fertig)) if (!f.z) f.z = { [k]: zahl(f.n) }; return rechne(p);
}
// b in a einarbeiten. Mehrfach ausgeführt ändert es nichts mehr, die Reihenfolge ist gleichgültig.
export function misch(a, b) {
  for (const [k, q] of Object.entries(b.g)) if (!a.g[k] || a.g[k][1] < q[1]) a.g[k] = [zahl(q[0]), zahl(q[1])];
  for (const [id, f] of Object.entries(b.fertig)) { const e = a.fertig[id] || (a.fertig[id] = { n: 0, best: 0, z: {} }); e.best = Math.max(e.best, zahl(f.best)); for (const [k, n] of Object.entries(f.z)) e.z[k] = Math.max(e.z[k] || 0, zahl(n)); }
  for (const [id, r] of Object.entries(b.best)) { const e = a.best[id] || (a.best[id] = { fahrt: [], runde: [] }); for (const art of ['fahrt', 'runde']) e[art] = schnell([...e[art], ...(r[art] || [])]); }
  for (const [id, v] of Object.entries(b.zug)) a.zug[id] = Math.max(a.zug[id] || 0, zahl(v)); a.buch = buchen([...a.buch, ...b.buch]); return rechne(a);
}
export class Spieler {
  constructor(cfg) {
    this.L = []; this.akt = null; this.weg = {}; this.dev = ''; try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { this.L = d.L || []; this.akt = d.akt || null; this.weg = d.weg || {}; this.dev = d.dev || ''; } } catch (e) { /* ohne Speicher */ }
    this.dev = this.dev || zufall(8); for (const p of this.L) form(p, this.dev); this.alt = cfg && cfg.zugB; if (!this.p && this.L.length) this.akt = this.L[0].id;
  }
  get p() { return this.L.find(q => q.id === this.akt) || null; }
  k(p) { return `${this.dev}.${p.id}`; }
  ablegen() { try { localStorage.setItem(KEY, JSON.stringify({ akt: this.akt, dev: this.dev, weg: this.weg, L: this.L })); } catch (e) { /* ohne Speicher */ } }
  sichern() { this.ablegen(); if (this.neues) this.neues(); }
  name(roh) { const n = String(roh || '').replace(/\s+/g, ' ').trim().slice(0, 18); if (n && !this.L.some(p => klein(p.name) === klein(n))) return n; let i = 1; const b = n || 'Fahrer'; while (this.L.some(p => p.name === (n ? `${b} ${i + 1}` : `${b} ${i}`))) i++; return n ? `${b} ${i + 1}` : `${b} ${i}`; }
  neu(roh) { const p = form({ id: 'p' + Date.now().toString(36) + zufall(4), name: this.name(roh), farbe: FARBEN[this.L.length % FARBEN.length] }, this.dev); if (!this.L.length && this.alt) p.zug = { ...this.alt }; this.L.push(p); this.akt = p.id; this.sichern(); return p; }
  waehle(id) { if (this.L.some(p => p.id === id)) { this.akt = id; this.ablegen(); if (this.wechsel) this.wechsel(); } }
  loesche(id) { this.weg[id] = { t: Date.now() }; this.L = this.L.filter(p => p.id !== id); if (this.akt === id) this.akt = this.L.length ? this.L[0].id : null; this.sichern(); if (this.wechsel) this.wechsel(); }
  sicher() { return this.p || this.neu(''); } // spätestens beim Losfahren gibt es ein Profil
  zahle(b, g) { const p = this.sicher(), k = this.k(p), q = p.g[k] || (p.g[k] = [0, 0]); b = Math.round(b); q[0] += b; q[1]++; rechne(p); p.buch.unshift({ b, g, t: Date.now() }); p.buch.length = Math.min(p.buch.length, 60); this.sichern(); if (this.onGeld) this.onGeld(p.geld, b); return b; }
  erledigt(id, pkt) { const p = this.sicher(), k = this.k(p), f = p.fertig[id] || (p.fertig[id] = { n: 0, best: 0, z: {} }), neu = pkt > f.best && f.n > 0; f.z[k] = (f.z[k] || 0) + 1; f.best = Math.max(f.best, pkt); rechne(p); this.sichern(); return neu; }
  // Bestenliste je Rennen: schnellste zehn Fahrten und Runden dieses Profils
  rennen(id, art, t, auto) { const p = this.sicher(), k = p.best[id] || (p.best[id] = { fahrt: [], runde: [] }), alt = k[art].length ? k[art][0].t : Infinity; k[art] = schnell([...k[art], { t, auto, d: Date.now() }]); this.sichern(); return t < alt; }
  // Stand für den Abgleich und Einarbeiten eines fremden Standes
  stand() { return { weg: this.weg, L: this.L.map(({ geld, ...p }) => p).sort((a, b) => a.id < b.id ? -1 : 1) }; }
  einarbeiten(d) {
    for (const [id, w] of Object.entries(d.weg || {})) { const e = this.weg[id], g = [e, w].filter(Boolean), z = g.map(q => q.zu).filter(Boolean).sort()[0]; this.weg[id] = { t: Math.min(...g.map(q => zahl(q.t))), ...(z ? { zu: z } : {}) }; }
    for (const roh of d.L || []) { const b = form(roh, 'x'), a = this.L.find(p => p.id === b.id); if (a) misch(a, b); else this.L.push(b); }
    // Gleicher Name auf zwei Geräten: derselbe Spieler, die Stände werden zusammengelegt
    this.L.sort((a, b) => a.id < b.id ? -1 : 1); const N = new Map(); for (const p of this.L) { if (this.weg[p.id]) continue; const n = klein(p.name), a = N.get(n); if (a) this.weg[p.id] = { t: Date.now(), zu: a.id }; else N.set(n, p); }
    const zu = id => { let n = 0; while (this.weg[id] && n++ < 20) id = this.weg[id].zu; return this.L.find(p => p.id === id); };
    for (const p of this.L) if (this.weg[p.id]) { const z = zu(p.id); if (z) misch(z, p); if (this.akt === p.id) this.akt = z ? z.id : null; } this.L = this.L.filter(p => !this.weg[p.id]);
    if (!this.p) this.akt = this.L.length ? this.L[0].id : null; this.ablegen();
  }
}
