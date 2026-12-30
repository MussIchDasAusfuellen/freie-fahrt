// Fahrgäste am Bahnsteig: warten, steigen ein und aus. Gezählt wird genau, gezeigt wird eine Auswahl.
import { clamp } from './util.js';
import { personen, anzug, stelle } from './leben.js';
import { steige } from './bahnbau.js';

const o = {}, r = Math.random;
// Türen eines Zuges als Wege in Fahrtrichtung, Zugspitze bei u
export const tuerWege = (z, F, u) => { const L = []; for (const c of z.wagen) { const T = F[z.F].T[c.p]; if (T.tuer) for (const x of T.tuer.x) L.push(u - c.o + x * (c.um ? -1 : 1)); } return L; };
export class Fahrgaeste {
  constructor(Z, scene, q) { this.Z = Z; this.n = q.hi ? 46 : 16; this.o = personen(scene, q, this.n); this.o.visible = false; this.L = []; this.halt = null; }
  leer() { this.L.length = 0; this.halt = null; this.o.visible = false; }
  versatz(du) { for (const p of this.L) { p.u -= du; if (p.tu !== undefined) p.tu -= du; if (p.zu !== undefined) p.zu -= du; } }
  // Bahnsteig vorbereiten: h {S, d, p: Weg der Zugspitze am Haltepunkt, hs: halbe Länge, u: Mitte}, w Wartende
  halten(z, h, w) {
    const S = z.str, tram = !!S.tram, W = this.Z.w; this.halt = h; if (!tram) { const G = steige(W, h.h), sd = S.e === h.h.r ? z.d : 1, g = G.find(q => q.sd === sd) || G[0]; h.k0 = g.o0 - S.off; h.k1 = (g.insel ? (g.o0 + g.o1) / 2 + 1.5 : g.o1 - 0.7) - S.off; h.yo = 0.571; } else { S.roh(h.h.s, o); if (o.bett) { h.k0 = 1.30; h.k1 = 2.5; h.yo = 0.175; h.bett = 1; } else { const e = W.roadAt(o.x, o.z, undefined, 0.5); h.k0 = 1.45; h.str = e ? e.e.T.hw + 0.9 - S.off : 6; h.k1 = h.str + 1.6; h.yo = 0.0; } }
    const T = tuerWege(z, this.Z.F, h.p), n = Math.min(w, Math.round(this.n * 0.62)); this.L = this.L.filter(p => p.z !== 'warten'); for (let i = 0; i < n; i++) { const t = T[r() * T.length | 0], b = h.str !== undefined; this.L.push({ ...anzug(), z: 'warten', u: clamp(t + (r() - 0.5) * (tram ? 5 : 11), h.u - h.hs + 1.5, h.u + h.hs - 1.5), k: b ? h.str + r() * 1.3 : h.k0 + 1.5 + r() * Math.max(0.3, h.k1 - h.k0 - 1.7), f: undefined, dreh: (r() - 0.5) * 1.6, v: 0 }); }
  }
  // Türen sind offen: a steigen aus, e steigen ein (Anteile werden gezeigt)
  los(z, a, e) { const T = tuerWege(z, this.Z.F, z.u), n = Math.min(a, Math.round(this.n * 0.38), this.n - this.L.length); for (let i = 0; i < n; i++) { const t = T[i % T.length]; this.L.push({ ...anzug(), z: 'aus', u: t + (r() - 0.5) * 0.5, k: this.halt.k0 - 0.9, t: 0.2 + Math.floor(i / T.length) * 1.1 + r() * 0.8, zu: t + (r() - 0.5) * 4, zk: this.halt.k0 + 1 + r() * Math.max(0.6, (this.halt.k1 - this.halt.k0 - 1.4)), v: 0, weg: r() < 0.5 ? 1 : -1 }); } const w = this.L.filter(p => p.z === 'warten'), m = Math.max(1, w.length), dauer = 1.5 + a / T.length * 0.9; w.forEach((p, i) => { if (i >= e) return; p.z = 'ein'; let b = T[0]; for (const t of T) if (Math.abs(t - p.u) < Math.abs(b - p.u)) b = t; p.tu = b; p.t = dauer + (i / m) * Math.max(1, e / T.length * 1.0) + r() * 0.8; }); }
  zu() { for (const p of this.L) if (p.z === 'ein') { p.z = 'warten'; if (p.k < this.halt.k0 + 0.4) p.k = this.halt.k0 + 0.8; } this.L = this.L.filter(p => !(p.z === 'aus' && p.t > 0)); }
  update(dt, z, cam) {
    const h = this.halt, M = this.o.dat; if (!h) return; const S = z.str, d = z.d; let n = 0;
    for (let i = this.L.length - 1; i >= 0; i--) { const p = this.L[i]; let zu = null, zk = null, v = 0; if (p.t > 0) p.t -= dt; if (p.z === 'ein' && p.t <= 0) { zu = p.tu; zk = Math.abs(p.u - p.tu) > 0.35 && p.k > h.k0 + 0.5 ? h.k0 + 0.6 : h.k0 - 1.0; if (p.k < h.k0 - 0.8) { this.L.splice(i, 1); continue; } v = 1.5; } else if (p.z === 'aus' && p.t <= 0) { if (!p.fort) { if (p.k < h.k0 + 0.4) { zu = p.u; zk = h.k0 + 0.5; } else { zu = p.zu; zk = h.str !== undefined ? h.str + 0.4 : p.zk; } v = 1.4; if (p.k > h.k0 + 0.4 && Math.abs(p.u - p.zu) < 0.4 && Math.abs(p.k - zk) < 0.4) { p.fort = 1; } } else { zu = p.u + p.weg * 5; zk = p.k; v = 1.35; if (Math.abs(p.u - h.u) > h.hs + 6) { this.L.splice(i, 1); continue; } } }
      let fu = 0, fk = -1; if (v) { const du = zu - p.u, dk = zk - p.k, l = Math.hypot(du, dk) || 1, w = Math.min(l, v * dt); p.u += du / l * w; p.k += dk / l * w; fu = du / l; fk = dk / l; p.ph += v * dt * 4.4; } else if (p.z === 'aus') continue; else { const g = p.dreh || 0; fu = Math.sin(g); fk = -Math.cos(g); }
      p.v += (v - p.v) * Math.min(1, dt * 8); S.ort(d, p.u, o, p.k); const X = o.dx * fu - o.dz * fk, Z = o.dz * fu + o.dx * fk, f = Math.atan2(Z, X); if (p.f === undefined) p.f = f; let e = f - p.f; e = Math.atan2(Math.sin(e), Math.cos(e)); p.f += clamp(e, -dt * 7, dt * 7); if (n >= this.n || Math.hypot(o.x - cam.x, o.z - cam.z) > 420) continue; const innen = p.k < h.k0 - 0.15; stelle(M, n++, p, o.x, o.y + (innen && !S.tram ? 0.70 : innen ? 0.30 : h.yo), o.z, p.v > 0.2 ? p.v : 0); }
    this.o.count = n; this.o.visible = n > 0;
  }
}
