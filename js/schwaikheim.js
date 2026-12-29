// Zweite Welt: Schwaikheim (Rems-Murr-Kreis) aus amtlichen Geodaten des LGL Baden-Württemberg.
// Gelände DGM1, Häuser LoD2, Straßenachsen Basis-DLM, Straßenflächen und Nutzung ALKIS, Baumhöhen nDOM1.
// 4,1 × 4,1 km, x = Ost, z = Süd, Mitte bei E 526040 / N 5413540 (EPSG:25832), Höhen in m über NN.
import { uebergaenge } from './gleise.js';
import { clamp, lerp, smooth } from './util.js';
import { World, RT, HALF, XR, WB, CH, PLACES } from './world.js';
import { load } from './daten.js';

const ALT = [[3225, -228, 165, 175], [-505, -330, 105, 105], [2665, -1585, 120, 120]], altort = (x, z, n = 3) => ALT.slice(0, n).some(([a, b, r, s]) => ((x - a) / r) ** 2 + ((z - b) / s) ** 2 < 1); // Altstadt Winnenden, Ortskerne Schwaikheim und Leutenbach
const GRAS = 0, ACKER = 1, SAAT = 2, WALD = 3, HOF = 4;
// amtliche Klassen: 0 Gras 1 Acker 2 Saat 3 Wald 4 Hof 5 Garten 6 Wasser 7 Gleis 8 Sportrasen 9 Sand 10 Kunststoff 11 Straßenraum
const LUT = new Uint8Array([GRAS, ACKER, SAAT, WALD, HOF, GRAS, GRAS, HOF, GRAS, HOF, HOF, HOF, 0, 0, 0, 0]);
const paare = L => { const p = []; for (let i = 0; i < L.length; i += 2) p.push([L[i] / 10, L[i + 1] / 10]); return p; };
export class Schwaikheim extends World {
  constructor() { super(); this.river = []; this.waterLevel = -1e4; this.ort = 1; this.sd = 4; }
  async laden(pg = () => {}) {
    const [d, h, t, c, H] = await Promise.all([load('schwaikheim/welt.json', 'json'), load('schwaikheim/hoehe.bin', 'buf'), load('schwaikheim/baeume.bin', 'buf'), load('schwaikheim/boden.png', 'px'), load('schwaikheim/haus.json', 'json')]); pg(1);
    this.d = d; this.hr = new Uint16Array(h); this.tr = new Uint8Array(t); this.cl = c.data; this.cn = c.width; this.cm = c.height; this.hs = H;
  }
  *generate() {
    this.schilderNr(); this.baseField(); yield 0.1; this.strassen(); yield 0.3; this.finishNodes(); this.kreisel(); this.index(); this.halteSetzen(); uebergaenge(this); yield 0.5; this.distField(); yield 0.7; this.vill = PLACES; this.haeuser(); yield 0.85; this.hausRaster(); this.baumliste(); this.engstellen(); yield 1;
  }
  baseField() { const n = this.sn = WB / 4 + 3, m = this.sm = 2 * HALF / 4 + 3; this.so = -HALF - 4; this.sg = new Float32Array(n * m); for (let i = 0; i < n * m; i++) this.sg[i] = this.hr[i] / 400 + this.d.h0; this.hr = null; }
  // Bodenklasse im 2-m-Raster; Bit 16: Ortslage
  raw(x, z) { const n = this.cn, i = clamp((x + HALF) / 2 | 0, 0, n - 1), j = clamp((z + HALF) / 2 | 0, 0, this.cm - 1); return this.cl[j * n + i]; }
  roh(x, z) { return this.raw(x, z) & 15; }
  cls(x, z) { return LUT[this.raw(x, z) & 15]; }
  inOrt(x, z) { return (this.raw(x, z) & 16) > 0; }
  nass(x, z) { return (this.raw(x, z) & 15) === 6; }
  strassen() {
    this.b14Weiten(); const d = this.d, K = d.knoten, N = [], h0 = d.h0, V = p => this.b14Schub(p[0], p[1]), deck = (e, L) => { if (!L) return; e.deck = Float32Array.from(L, v => v === null ? NaN : v + h0); }; for (let i = 0; i < K.length; i += 2) N.push(this.node(...V([K[i] / 10, K[i + 1] / 10])));
    for (const [a, b, cl, nm, fl, hw, gl, gr, q, dk] of d.kanten) {
      const p = paare(q).map(V); if (p.length < 2) continue; const t = ['ort', 'kreis', 'wohn', 'gasse', 'weg', 'feld', 'ramp'][cl], m = p[p.length >> 1], inn = (fl & 4) > 0, type = t === 'ort' ? 'stadt' : t === 'wohn' || t === 'gasse' ? 'zone' : t === 'kreis' ? 'kreis' : t === 'ramp' ? 'ramp' : 'feld';
      const name = nm >= 0 ? d.namen[nm] : t === 'weg' || t === 'feld' ? (this.cls(m[0], m[1]) === WALD ? 'Waldweg' : 'Feldweg') : t === 'kreis' ? 'Kreisstraße' : t === 'ramp' ? 'Rampe B 14' : 'Anliegerstraße', e = this.edge(N[a], N[b], type, p, { name, main: fl & 1, rural: t !== 'feld' && t !== 'weg' && t !== 'ramp' ? 1 : 0, art: t, zu: fl & 2 ? 1 : 0 }); deck(e, dk);
      const pf = (t === 'wohn' || t === 'gasse') && altort(m[0], m[1], 1) && !/^(Ring|Wall)str/.test(name), B = pf ? { ...RT[t], tex: RT.alt.tex, rep: RT.alt.rep, mat: RT.alt.mat } : RT[t], h = hw / 100, G = [gl / 100, gr / 100]; e.T = { ...B, hw: h, lw: B.one ? B.lw : h * 0.93, gl: G[0], gr: G[1], walk: Math.max(...G), side: undefined };
      if (t === 'kreis') { if (!inn) e.rural = 0; e.limit = inn ? 50 : name === 'Anschluss B 14' ? 60 : this.inOrt(p[0][0], p[0][1]) || this.inOrt(p[p.length - 1][0], p[p.length - 1][1]) ? 70 : 100; } else e.limit = t === 'ort' ? 50 : t === 'wohn' ? inn ? 30 : 50 : t === 'gasse' ? 20 : t === 'ramp' ? 60 : 30;
    }
    this.kreisD = d.kreise.map(([i, r, a]) => [N[i], r / 10, a]);
    // Bundesstraße 14: beide Richtungsfahrbahnen in amtlicher Lage und Höhe
    this.ab = d.auto.map(([, dk, tu], i) => { const p = this.b14[i].neu, A = this.node(p[0][0], p[0][1], { auto: 1 }), B = this.node(p[p.length - 1][0], p[p.length - 1][1], { auto: 1 }), e = this.edge(A, B, 'auto', p, { name: 'B 14', outer: 0, limit: 120 }); deck(e, dk); if (tu && tu.length) { e.tu = tu; e.tuB = tu.map(([a, b]) => { const q = p.slice(a, b + 1), X = q.map(v => v[0]), Z = q.map(v => v[1]); return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; }); } return e; }); this.abMid = this.ab[0].p;
    const nah = (x, z) => this.ab.some(e => e.p.some((p, i) => { const q = e.p[i + 1]; if (!q || Math.abs(p[0] - x) > 20 || Math.abs(p[1] - z) > 20) return false; const dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z) < 4; }));
    for (const e of this.edges) if (e.type === 'ramp') { const A = this.nodes[e.a], B = this.nodes[e.b], as = A.z < -200 ? 'Winnenden/Leutenbach' : A.z < 900 ? 'Winnenden-West' : 'Schwaikheim-Korb'; if (nah(A.x, A.z)) { e.exit = 1; A.merge = 1; e.name = 'Ausfahrt ' + as; } else if (nah(B.x, B.z)) { e.entry = 1; B.merge = 1; e.name = 'Auffahrt B 14'; } }
    // Bahnstrecke Waiblingen–Backnang mit Brücke und Tunnel
    const [q, dk, tun] = d.bahn, mid = this.bahn = paare(q), A = this.node(mid[0][0], mid[0][1], { auto: 1 }), B = this.node(mid[mid.length - 1][0], mid[mid.length - 1][1], { auto: 1 }), be = this.bahnE = this.edge(A, B, 'bahn', mid, { name: 'Bahnstrecke', outer: 1 }); deck(be, dk); be.tun = tun; this.portale = tun.flatMap(([a, b]) => [[a, 1], [b, -1]]);
    this.wasser = d.wasser.map(([w, nm, L, y]) => ({ w: w / 10, nm, p: paare(L), y: y.map(v => v + h0) })); this.teiche = d.teich.map(([y, L]) => ({ y: y + h0, p: paare(L) }));
  }
  // Die amtlichen Achsen der B 14 liegen teils nur 7 m auseinander, die Fahrbahnen sind samt Randstreifen 10,8 m breit.
  // Beide rücken so weit nach außen, dass eine doppelte Mittelplanke dazwischen Platz hat; Rampen, Querstraßen und Gelände wandern mit.
  b14Weiten() {
    const SOLL = 12.5, P = this.d.auto.map(([q]) => paare(q)), Z = this.b14Z = new Map(), nah = (x, z, L) => { let b = 1e9; for (let i = 0; i < L.length - 1; i++) { const a = L[i], dx = L[i + 1][0] - a[0], dz = L[i + 1][1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); b = Math.min(b, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return b; };
    this.b14 = P.map((p, k) => {
      const n = p.length, roh = p.map(q => { const D = nah(q[0], q[1], P[1 - k]); return D < 40 ? Math.max(0, (SOLL - D) / 2) : 0; }), at = (L, i) => L[clamp(i, 0, n - 1)], hoch = roh.map((_, i) => { let m = 0; for (let j = -5; j <= 5; j++) m = Math.max(m, at(roh, i + j)); return m; }), weg = hoch.map((_, i) => { let s = 0; for (let j = -5; j <= 5; j++) s += at(hoch, i + j); return s / 11; });
      const re = p.map((_, i) => { const a = at(p, i - 1), b = at(p, i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), neu = p.map((q, i) => [q[0] + re[i][0] * weg[i], q[1] + re[i][1] * weg[i]]);
      for (let i = 0; i < n - 1; i++) { const s = [p[i][0], p[i][1], p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1], weg[i], weg[i + 1], re[i], re[i + 1]]; for (let a = Math.floor((Math.min(p[i][0], p[i + 1][0]) - 32) / 32); a <= Math.floor((Math.max(p[i][0], p[i + 1][0]) + 32) / 32); a++) for (let b = Math.floor((Math.min(p[i][1], p[i + 1][1]) - 32) / 32); b <= Math.floor((Math.max(p[i][1], p[i + 1][1]) + 32) / 32); b++) { const key = b * 4096 + a; let c = Z.get(key); if (!c) Z.set(key, c = []); c.push(s); } }
      return { alt: p, neu, weg };
    });
    // Gelände mitnehmen: neue Rasterhöhe = alte Höhe an der Stelle, die hierher gewandert ist
    const n = this.sn, nz = this.sm, g = this.sg, alt = g.slice(), o = this.so, S = (x, z) => { const u = clamp((x - o) / 4, 0, n - 1.01), v = clamp((z - o) / 4, 0, nz - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return lerp(lerp(alt[k], alt[k + 1], a), lerp(alt[k + n], alt[k + n + 1], a), b); };
    for (const key of Z.keys()) { const b = Math.floor((key + 2048) / 4096), a = key - b * 4096; for (let j = Math.max(0, Math.ceil((b * 32 - o) / 4)); j < Math.min(nz, ((b + 1) * 32 - o) / 4); j++) for (let i = Math.max(0, Math.ceil((a * 32 - o) / 4)); i < Math.min(n, ((a + 1) * 32 - o) / 4); i++) { const x = o + i * 4, z = o + j * 4; let q = [x, z]; for (let k = 0; k < 3; k++) { const v = this.b14Schub(q[0], q[1]); q = [x - (v[0] - q[0]), z - (v[1] - q[1])]; } if (Math.abs(q[0] - x) + Math.abs(q[1] - z) > 0.01) g[j * n + i] = S(q[0], q[1]); } }
  }
  b14Schub(x, z) { // wohin der Punkt (x, z) der amtlichen Karte gewandert ist: rechts der Achse voll, bis 30 m auslaufend, zur Mitte hin null
    const c = this.b14Z.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (!c) return [x, z]; let b = 34, B = null, T = 0; for (const s of c) { const t = clamp(((x - s[0]) * s[2] + (z - s[1]) * s[3]) / (s[2] * s[2] + s[3] * s[3] || 1), 0, 1), d = Math.hypot(s[0] + s[2] * t - x, s[1] + s[3] * t - z); if (d < b) { b = d; B = s; T = t; } } if (!B) return [x, z];
    const rx = lerp(B[6][0], B[7][0], T), rz = lerp(B[6][1], B[7][1], T), q = (x - B[0] - B[2] * T) * rx + (z - B[1] - B[3] * T) * rz, w = lerp(B[4], B[5], T) * (q < 0 ? smooth(-3.6, 0, q) : smooth(30, 14, q)); return [x + rx * w, z + rz * w];
  }
  halteSetzen() { const e = this.bahnE, q = {}; this.halte = [['Schwaikheim', -40, 655, 84], ['Winnenden', 2713, -601, 84]].map(([n, x, z, h]) => { let b = 1e9, s0 = 0; for (let s = 0; s < e.len; s += 5) { this.at(e, s, q); const d = Math.hypot(q.x - x, q.z - z); if (d < b) { b = d; s0 = s; } } return { r: e, k: 'S', n, s: s0, h, gross: 0 }; }); }
  finishNodes() { super.finishNodes(); for (const n of this.nodes) { if (!n.arms) continue; if (n.ctl === 'signal') n.ctl = 'prio'; } }
  riverDist() { return 1e3; }
  lakeDist() { return 1e3; }
  inCity() { return false; }
  distField() { // Abstand zum Rand der befestigten Straße, 4-m-Raster
    const n = this.dn = WB / 4 + 1, m = this.dm = HALF / 2 + 1, o = -HALF, g = this.dg = new Float32Array(n * m).fill(60);
    for (const e of this.edges) { const R = 24; for (let i = 0; i < e.p.length - 1; i++) { const a = e.p[i], b = e.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, hw = e.T.hw, x0 = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - R - o) / 4)), x1 = Math.min(n - 1, Math.floor((Math.max(a[0], b[0]) + R - o) / 4)), z0 = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - R - o) / 4)), z1 = Math.min(m - 1, Math.floor((Math.max(a[1], b[1]) + R - o) / 4)); for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) { const px = o + k * 4 - a[0], pz = o + j * 4 - a[1], t = clamp((px * dx + pz * dz) / L2, 0, 1), d = Math.max(0, Math.hypot(px - dx * t, pz - dz * t) - hw); if (d < g[j * n + k]) g[j * n + k] = d; } } }
  }
  roadDist(x, z) { const n = this.dn, u = clamp((x + HALF) / 4, 0, n - 1.01), v = clamp((z + HALF) / 4, 0, this.dm - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, g = this.dg, k = j * n + i; return lerp(lerp(g[k], g[k + 1], a), lerp(g[k + n], g[k + n + 1], a), b); }
  forest(x, z) { let s = 0; for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) s += this.cls(x + a, z + b) === WALD ? 0.2 : 0; return s; }
  field(x, z) { const c = this.cls(x, z); return { k: c === ACKER ? 1 : c === SAAT ? 2 : 0, h: 0.5 }; }
  isField(x, z) { const c = this.cls(x, z); return (c === ACKER || c === SAAT) && this.roadDist(x, z) > 3; }
  T(x, z) { const s = this.S(x, z), o = this.inOrt(clamp(x, 18 - HALF, XR - 18), clamp(z, -2030, 2030)), dR = this.roadDist(x, z); return s - lerp(0.30, o ? 0.05 : 0.10, smooth(1.2, 4.6, dR)); }
  placeAt(x, z) { if (!this.inOrt(x, z)) return null; let b = null, bd = 1e9; for (const p of PLACES) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < bd) { bd = d; b = p; } } return bd < 420 ? b : null; }
  schilderNr() { // Feldnummer jedes Straßennamens im gemeinsamen Schilderbild, auch in den Rechenkernen gebraucht
    const orte = new Set(); for (const k of this.d.kanten) if ([0, 2, 3].includes(k[2]) && k[3] >= 0) orte.add(this.d.namen[k[3]]); this.schild = new Map(['Tunnel Leutenbach', ...this.d.namen.filter(n => orte.has(n) && !/^[KLB] ?\d|^Anschluss/.test(n))].slice(0, 512).map((n, i) => [n, i]));
  }
  schilder(THREE, hi) { // blaue Straßennamenschilder in einem gemeinsamen Bild (8 × 64 Felder)
    const S = hi ? 3072 : 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), w = S / 8, h = S / 64; g.fillStyle = '#1b3f8f'; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle'; 
    this.schild.forEach((i, n) => { const x = (i % 8) * w, y = Math.floor(i / 8) * h; g.strokeStyle = '#f4f4f0'; g.lineWidth = S / 1024; g.strokeRect(x + S / 600, y + S / 600, w - S / 300, h - S / 300); g.fillStyle = '#f8f8f4'; let f = h * 0.62; do { g.font = `600 ${f}px "DIN 1451","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif`; f *= 0.95; } while (g.measureText(n).width > w * 0.9 && f > 6); g.fillText(n, x + w / 2, y + h * 0.54); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.schildTex = new THREE.MeshLambertMaterial({ map: t });
  }
  kreisel() { // Kreisverkehre und Wendeplatten mit amtlichem Radius der Kreisfahrbahn
    this.kreise = []; for (const [b, r, arme] of this.kreisD) { if (!b.arms) continue; if (arme < 3) { b.wende = r + 2.6; if (b.arms.length < 2) continue; } b.kr = r + 3.1; if (arme < 3) b.kr = r + 2.4; b.ctl = 'prio'; for (const A of b.arms) { A.yield = true; A.stop = false; const t = Math.min(b.kr + 3.5, A.e.len * 0.45); A.t = t; if (A.end) A.e.tb = t; else A.e.ta = t; } this.kreise.push(b); }
  }
  junction(n) { const P = super.junction(n); if (!n.kr) return P; // Kreisfahrbahn: Umriss mindestens Außenradius
    const R = n.kr + 1.6, out = []; for (const p of P) { const dx = p[0] - n.x, dz = p[1] - n.z, d = Math.hypot(dx, dz), arm = n.arms.some(A => Math.hypot(p[0] - A.px, p[1] - A.pz) < A.e.T.hw + 0.3); out.push(arm || d > R ? p : [n.x + dx / d * R, n.z + dz / d * R]); } return out; }
  haeuser() { // LoD2: Dachflächen mit Höhen über Boden, Art aus der Gebäudefunktion
    const L = this.lotCh = new Map(); this.nLots = 0; const hs = this.hs; this.hs = null;
    for (let i = 0; i < hs.length; i++) {
      const [f, dt, zg, col, df, x10, z10, F] = hs[i], x = x10 / 10, z = z10 / 10; if (x < 8 - HALF || x > XR - 8 || Math.abs(z) > 2040) continue;
      const D = F.map(([q, k, c, au]) => { const p = []; for (let j = 0; j < q.length; j += 3) p.push([q[j] / 20, q[j + 1] / 20, q[j + 2] / 20]); let ar = 0; for (let j = 0; j < p.length; j++) { const a = p[j], b = p[(j + 1) % p.length]; ar += a[0] * b[1] - b[0] * a[1]; } return { p, k, c, au: au && au.length ? au : null, ar: Math.abs(ar) / 2 }; });
      let ar = 0, hm = 0, he = 1e9, flach = 0, lang = 0, wa = 0; for (const d of D) { ar += d.ar; let lo = 1e9, hi = 0; for (const p of d.p) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); } if (hi - lo < 0.35) flach += d.ar; hm = Math.max(hm, hi); if (d.ar > 4) he = Math.min(he, lo); for (let j = 0; j < d.p.length; j++) { const a = d.p[j], b = d.p[(j + 1) % d.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d.k[j] !== '0' && l > lang) { lang = l; wa = Math.atan2(b[1] - a[1], b[0] - a[0]); } } } if (he > 1e8) he = hm;
      const C = Math.cos(wa), S = Math.sin(wa); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const d of D) for (const [a, b] of d.p) { const u = a * C + b * S, v = -a * S + b * C; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, w = u1 - u0, d = v1 - v0, fl = flach > ar * 0.7;
      let st; if (f === 1610) st = 'dach'; else if (f === 2463) st = 'garage'; else if (f === 3041) st = hm > 6 ? 'kirche' : 'saal'; else if (f === 1002 || f === 1008) st = 'turm'; else if ([2723, 1313, 1312, 2612, 2055, 3281].includes(f)) st = 'huette'; else if ([2721, 2724, 2726, 2729].includes(f)) st = 'scheune'; else if (f === 2740) st = 'glashaus'; else if (f === 1201 || f === 2513) st = 'silo'; else if ([2111, 2112, 2120, 2140, 2130, 2143].includes(f)) st = ar < 60 ? 'garage' : 'halle'; else if (f >= 3000) st = ar < 40 ? 'garage' : 'saal'; else if (f === 2523 || f === 2501) st = 'huette'; else if (f >= 1000 && f < 1400 || [2020, 2050, 2081, 2090].includes(f)) st = ar > 330 || he > 8.4 && ar > 170 ? 'block' : ar < 28 ? 'garage' : 'haus'; else st = ar < 45 ? (hm < 4.2 ? this.inOrt(x, z) ? 'garage' : 'huette' : 'haus') : ar < 330 ? (hm < 3.6 && fl ? 'garage' : 'haus') : fl ? 'halle' : this.inOrt(x, z) ? 'block' : 'scheune';
      const b = { x, z, a: wa, w, d, ox: uc * C - vc * S, oz: uc * S + vc * C, h: hm, he, st, f, fl, seed: i + 11, D, zg: zg / 20, col, ar, fill: ar / Math.max(1, w * d), df, row: D.some(q => /2/.test(q.k)) ? 1 : 0, alt: altort(x, z) ? 1 : 0 }; b.x += b.ox; b.z += b.oz; for (const q of D) { for (const p of q.p) { p[0] -= b.ox; p[1] -= b.oz; } if (q.au) for (let j = 0; j < q.au.length; j += 6) { q.au[j + 1] -= b.ox * 20; q.au[j + 2] -= b.oz * 20; } }
      const k = Math.floor((b.z + HALF) / CH) * 64 + Math.floor((b.x + HALF) / CH); let A = L.get(k); if (!A) L.set(k, A = []); A.push(b); this.nLots++;
    }
  }
  amB14(x, z, rand) { const c = this.cells.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (c) for (const g of c.s) { if (g.e.type !== 'auto' && g.e.type !== 'ramp' || g.tu === 1) continue; const px = x - g.ax, pz = z - g.az, t = clamp((px * g.dx + pz * g.dz) / g.L2, 0, 1); if (Math.hypot(px - g.dx * t, pz - g.dz * t) < g.e.T.hw + rand) return true; } return false; } // Krone hinge in die Fahrbahn
  baumliste() { // Baumspitzen aus dem Oberflächenmodell: Ort, Höhe, Nadelbaum; nach Kartenstück sortiert
    const M = this.baum = new Map(), t = this.tr; for (let i = 0; i < t.length; i += 6) { const [x, z] = this.b14Schub((t[i] | t[i + 1] << 8) / 8 - 2048, (t[i + 2] | t[i + 3] << 8) / 8 - 2048); if (this.imHaus(x, z) || this.amB14(x, z, Math.min(3.4, t[i + 4] / 5 * 0.3))) continue; const k = Math.floor((z + HALF) / CH) * 64 + Math.floor((x + HALF) / CH); let a = M.get(k); if (!a) M.set(k, a = []); a.push(x, z, t[i + 4] / 5, t[i + 5]); } this.tr = null;
  }
}
