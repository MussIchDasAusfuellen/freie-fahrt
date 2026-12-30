// Fahrerprofile: Konto, Buchungen, Bestenlisten und Auftragsstände. Liegt im Browser dieses Geräts.
const KEY = 'freie-fahrt-spieler', FARBEN = ['#f2c500', '#4f9fe8', '#e0559a', '#5fbf6a', '#e8762c', '#a77be0', '#39b8b0', '#c9ced1'];
export const euro = v => Math.round(v).toLocaleString('de') + ' €';
export const zeit = t => t === undefined || t === null || !isFinite(t) ? '–' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
export class Spieler {
  constructor(cfg) {
    this.L = []; this.akt = null; try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { this.L = d.L || []; this.akt = d.akt || null; } } catch (e) { /* ohne Speicher */ }
    for (const p of this.L) { p.geld = p.geld || 0; p.buch = p.buch || []; p.best = p.best || {}; p.fertig = p.fertig || {}; p.zug = p.zug || {}; } this.alt = cfg && cfg.zugB; if (!this.p && this.L.length) this.akt = this.L[0].id;
  }
  get p() { return this.L.find(q => q.id === this.akt) || null; }
  sichern() { try { localStorage.setItem(KEY, JSON.stringify({ akt: this.akt, L: this.L })); } catch (e) { /* ohne Speicher */ } }
  name(roh) { const n = String(roh || '').replace(/\s+/g, ' ').trim().slice(0, 18); if (n && !this.L.some(p => p.name.toLowerCase() === n.toLowerCase())) return n; let i = 1; const b = n || 'Fahrer'; while (this.L.some(p => p.name === (n ? `${b} ${i + 1}` : `${b} ${i}`))) i++; return n ? `${b} ${i + 1}` : `${b} ${i}`; }
  neu(roh) { const p = { id: 'p' + Date.now().toString(36) + (Math.random() * 1e4 | 0), name: this.name(roh), farbe: FARBEN[this.L.length % FARBEN.length], geld: 0, buch: [], best: {}, fertig: {}, zug: {} }; if (!this.L.length && this.alt) p.zug = { ...this.alt }; this.L.push(p); this.akt = p.id; this.sichern(); return p; }
  waehle(id) { if (this.L.some(p => p.id === id)) { this.akt = id; this.sichern(); if (this.wechsel) this.wechsel(); } }
  loesche(id) { this.L = this.L.filter(p => p.id !== id); if (this.akt === id) this.akt = this.L.length ? this.L[0].id : null; this.sichern(); if (this.wechsel) this.wechsel(); }
  sicher() { return this.p || this.neu(''); } // spätestens beim Losfahren gibt es ein Profil
  zahle(b, g) { const p = this.sicher(); b = Math.round(b); p.geld += b; p.buch.unshift({ b, g, t: Date.now() }); p.buch.length = Math.min(p.buch.length, 60); this.sichern(); if (this.onGeld) this.onGeld(p.geld, b); return b; }
  erledigt(id, pkt) { const p = this.sicher(), f = p.fertig[id] || (p.fertig[id] = { n: 0, best: 0 }), neu = pkt > f.best && f.n > 0; f.n++; f.best = Math.max(f.best, pkt); this.sichern(); return neu; }
  // Bestenliste je Rennen: schnellste zehn Fahrten und Runden dieses Profils
  rennen(id, art, t, auto) { const p = this.sicher(), k = p.best[id] || (p.best[id] = { fahrt: [], runde: [] }), L = k[art], alt = L.length ? L[0].t : Infinity; L.push({ t, auto, d: Date.now() }); L.sort((a, b) => a.t - b.t); L.length = Math.min(L.length, 10); this.sichern(); return t < alt; }
}
