// Zweite Welt: Schwaikheim (Rems-Murr-Kreis) aus amtlichen Geodaten des LGL Baden-Württemberg.
// 4,1 × 4,1 km, x = Ost, z = Süd, Mitte bei E 526040 / N 5413540 (EPSG:25832).
import { clamp, lerp, smooth, noise, rng, hash2, TAU } from './util.js';
import { World, RT, HALF, CH, PLACES, spline } from './world.js';
import { load } from './daten.js';

const GRAS = 0, ACKER = 1, SAAT = 2, WALD = 3, HOF = 4;
export class Schwaikheim extends World {
  constructor() { super(); this.river = []; this.waterLevel = -1e4; this.ort = 1; }
  async laden(pg = () => {}) {
    const [d, h, t, c] = await Promise.all([load('schwaikheim/welt.json', 'json'), load('schwaikheim/hoehe.bin', 'buf'), load('schwaikheim/baeume.bin', 'buf'), load('schwaikheim/boden.png', 'px')]); pg(1);
    this.d = d; this.hr = new Uint16Array(h); this.tr = new Uint8Array(t); this.cl = c.data; this.cn = c.width;
  }
  *generate() {
    this.baseField(); yield 0.1; this.strassen(); yield 0.3; this.finishNodes(); this.kreisel(); this.index(); yield 0.5; this.distField(); yield 0.7; this.vill = PLACES; this.haeuser(); this.baumliste(); yield 1;
  }
  baseField() { const n = this.sn = 2 * HALF / 32 + 3; this.so = -HALF - 32; this.sg = new Float32Array(n * n); for (let i = 0; i < n * n; i++) this.sg[i] = this.hr[i] / 50 + this.d.h0; }
  // Bodenklasse 4-m-Raster; Bit 16: Ortslage
  raw(x, z) { const n = this.cn, i = clamp((x + 2040) / 4 | 0, 0, n - 1), j = clamp((z + 2040) / 4 | 0, 0, n - 1); return this.cl[j * n + i]; }
  cls(x, z) { return this.raw(x, z) & 15; }
  inOrt(x, z) { return (this.raw(x, z) & 16) > 0; }
  strassen() {
    const d = this.d, K = d.knoten, N = []; for (let i = 0; i < K.length; i += 2) N.push(this.node(K[i] / 10, K[i + 1] / 10));
    const L = d.bahn, bp = []; for (let i = 0; i < L.length; i += 2) bp.push([L[i] / 10, L[i + 1] / 10]); if (bp[0][0] > -2042) bp.unshift([-2044, bp[0][1] + (bp[0][1] - bp[1][1]) * 0.1]); bp.push([2046, bp[bp.length - 1][1] - 1]);
    for (const [a, b, c, nm, main, q] of d.kanten) {
      const p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i] / 10, q[i + 1] / 10]); let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (len < 5 || a === b) continue;
      const m = p[p.length >> 1], inn = this.inOrt(m[0], m[1]), t = ['ort', 'kreis', 'wohn', 'gasse', 'weg', 'feld'][c];
      const type = t === 'ort' ? 'stadt' : t === 'wohn' || t === 'gasse' ? 'zone' : t === 'kreis' ? 'kreis' : 'feld';
      const name = nm >= 0 ? d.namen[nm] : t === 'weg' || t === 'feld' ? (this.cls(m[0], m[1]) === WALD ? 'Waldweg' : 'Feldweg') : t === 'kreis' ? 'Kreisstraße' : 'Anliegerstraße';
      const e = this.edge(N[a], N[b], type, p, { name, main, rural: t !== 'feld' && t !== 'weg' ? 1 : 0, art: t }); e.T = RT[t]; if (t === 'kreis') { e.T = RT.kreis; if (!inn) e.rural = 0; e.limit = inn ? 50 : name === 'Dammstraße' ? 70 : 80; } else if (t === 'ort') e.limit = 50; else if (t === 'wohn') e.limit = 30; else if (t === 'gasse') e.limit = 20; else e.limit = 30;
    }
    // Bahnlinie: auf Damm, wo Straßen kreuzen, Straße unten durch
    const mid = this.bahn = spline(bp, 12), n = mid.length, dy = new Float32Array(n), cr = [];
    const bm = []; for (let i = 0; i < d.b14.length; i += 2) bm.push([d.b14[i] / 10, d.b14[i + 1] / 10]); this.b14 = spline(bm, 12);
    let bx = null; for (let k = 0; k < n; k++) for (const q of this.b14) if (Math.hypot(mid[k][0] - q[0], mid[k][1] - q[1]) < 8) bx = k;
    const hit = []; for (const e of this.edges) for (let i = 1; i < e.p.length; i++) { const a = e.p[i - 1], b = e.p[i]; for (let k = 0; k < n - 1; k++) { const c = mid[k], q = mid[k + 1]; if (Math.abs(c[0] - a[0]) + Math.abs(c[1] - a[1]) > 40) continue; const den = (b[0] - a[0]) * (q[1] - c[1]) - (b[1] - a[1]) * (q[0] - c[0]); if (Math.abs(den) < 1e-6) continue; const t = ((c[0] - a[0]) * (q[1] - c[1]) - (c[1] - a[1]) * (q[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den; if (t >= 0 && t < 1 && u >= 0 && u < 1) hit.push({ e, k, u, x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t) }); } }
    for (const c of hit) for (let i = 0; i < n; i++) dy[i] = Math.max(dy[i], 5.7 * smooth(230, 26, Math.abs(i - c.k - c.u) * 12)); for (let i = 0; i < n; i++) dy[i] = Math.max(dy[i], 0.9); if (bx !== null) for (let i = 0; i < n; i++) dy[i] *= smooth(20, 200, Math.abs(i - bx) * 12) * 0.95 + 0.05;
    const A = this.node(mid[0][0], mid[0][1], { auto: 1 }), B = this.node(mid[n - 1][0], mid[n - 1][1], { auto: 1 }), be = this.bahnE = this.edge(A, B, 'bahn', mid, { name: 'Bahnstrecke', outer: 1 }); be.dy.set(dy);
    for (const c of hit) this.crossings.push({ x: c.x, z: c.z, i: c.k + c.u, hw: c.e.T.hw + (c.e.T.walk || 0), e: c.e.id, mid, wd: 10.6, h: 4.6 });
    // Bundesstraße 14 mit Anschlussstelle Schwaikheim/Korb
    const m = this.b14, mn = m.length, off = o => m.map((p, i) => { const a = m[Math.max(0, i - 1)], b = m[Math.min(mn - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [p[0] - dz / l * o, p[1] + dx / l * o]; });
    this.abMid = m; this.dual(m, off, false, 'B 14', c => c.e.type === 'kreis' && !(c.e.used = c.e.used ? 0 : 0) && this.nurEinmal(c), ['Schwaikheim-Korb', 'Winnenden-West', '', ''], 6.6);
  }
  nurEinmal(c) { const S = this.asS = this.asS || []; if (S.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 300)) return false; if (S.length > 1) return false; S.push(c); return true; }
  riverDist() { return 1e3; }
  lakeDist() { return 1e3; }
  inCity() { return false; }
  forest(x, z) { let s = 0; for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) s += this.cls(x + a, z + b) === WALD ? 0.2 : 0; return s; }
  field(x, z) { const c = this.cls(x, z); return { k: c === ACKER ? 1 : c === SAAT ? 2 : 0, h: 0.5 }; }
  isField(x, z) { const c = this.cls(x, z); return (c === ACKER || c === SAAT) && this.roadDist(x, z) > 3; }
  ortK(x, z) { let s = 0; for (const [a, b] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) s += this.inOrt(x + a, z + b) ? 0.2 : 0; return s; }
  T(x, z) { const s = this.S(x, z), o = this.ortK(clamp(x, -2030, 2030), clamp(z, -2030, 2030)), dR = this.roadDist(x, z), m = smooth(8, 90, dR) * (1 - o); return s - lerp(0.32, 0.07, o) + m * (1.1 * noise(x / 70, z / 70) + 0.35 * noise(x / 23, z / 23)); }
  placeAt(x, z) { if (!this.inOrt(x, z)) return null; let b = null, bd = 1e9; for (const p of PLACES) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < bd) { bd = d; b = p; } } return bd < 420 ? b : null; }
  schilder(THREE, hi) { // blaue Straßennamenschilder in einem gemeinsamen Bild (4 × 32 Felder)
    const S = hi ? 2048 : 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), w = S / 4, h = S / 32; this.schild = new Map(); g.fillStyle = '#1b3f8f'; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
    this.d.namen.filter(n => !/^[KLB] ?\d/.test(n)).forEach((n, i) => { if (i > 127) return; const x = (i % 4) * w, y = Math.floor(i / 4) * h; this.schild.set(n, i); g.strokeStyle = '#f4f4f0'; g.lineWidth = S / 512; g.strokeRect(x + S / 300, y + S / 300, w - S / 150, h - S / 150); g.fillStyle = '#f8f8f4'; let f = h * 0.62; do { g.font = `600 ${f}px "DIN 1451","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif`; f *= 0.95; } while (g.measureText(n).width > w * 0.9 && f > 6); g.fillText(n, x + w / 2, y + h * 0.54); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.schildTex = new THREE.MeshLambertMaterial({ map: t });
  }
  kreisel() { // drei Kreisverkehre: Knoten bekommt Radius, Mittelinsel und „Vorfahrt gewähren“ an allen Armen
    this.kreise = [];
    for (const [x, z, r] of [[-262, -53, 13], [334, 350, 14], [-358, -696, 13]]) { let b = null, bd = 40; for (const n of this.nodes) if (n.arms && n.arms.length > 2 && !n.kr) { const d = Math.hypot(n.x - x, n.z - z) - n.arms.length * 3; if (d < bd) { bd = d; b = n; } } if (!b) continue; b.kr = r; b.ctl = 'prio'; for (const A of b.arms) { A.yield = true; A.stop = false; const t = Math.min(r + 3.5, A.e.len * 0.45); A.t = t; if (A.end) A.e.tb = t; else A.e.ta = t; } this.kreise.push(b); }
  }
  junction(n) { const P = super.junction(n); if (!n.kr) return P; // Kreisfahrbahn: Umriss mindestens Außenradius
    const R = n.kr + 1.6, out = []; for (const p of P) { const dx = p[0] - n.x, dz = p[1] - n.z, d = Math.hypot(dx, dz), arm = n.arms.some(A => Math.hypot(p[0] - A.px, p[1] - A.pz) < A.e.T.hw + 0.3); out.push(arm || d > R ? p : [n.x + dx / d * R, n.z + dz / d * R]); } return out; }
  haeuser() {
    const GP = []; for (const e of this.edges) if (/Schefenacker|Dammstr|Max-Eyth|Robert-Bosch|Siemens|Zeppelin|Klingwiesen|Karl-Müller/.test(e.name)) for (const p of e.p) GP.push(p); const gew = (x, z) => GP.some(p => Math.abs(p[0] - x) < 95 && Math.abs(p[1] - z) < 95 && Math.hypot(p[0] - x, p[1] - z) < 95); // Gewerbegebiete behalten Hallenfassaden
    const L = this.lotCh = new Map(), r = rng(71), B = this.d.haus; this.nLots = 0;
    for (let i = 0; i < B.length; i++) {
      const [ra, l, t, col, row, q] = B[i], p = []; let ar = 0, cx = 0, cz = 0; for (let k = 0; k < q.length; k += 2) p.push([q[k] / 10, q[k + 1] / 10]); for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) { p.reverse(); ar = -ar; } ar /= 2;
      const a = ra / 1000, C = Math.cos(a), S = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of p) { const u = x * C + z * S, v = -x * S + z * C; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2; cx = uc * C - vc * S; cz = uc * S + vc * C; if (Math.abs(cx) > 2040 || Math.abs(cz) > 2040) continue;
      const w = u1 - u0, d = v1 - v0, R = col >> 16 & 255, G = col >> 8 & 255, Bl = col & 255, lum = (R + G + Bl) / 3, red = R - Bl, fill = ar / (w * d), v = r(), inn = this.inOrt(cx, cz);
      let st, h, roof; if (ar < 46) { st = 'garage'; h = 2.6 + v * 0.3; roof = 'flach'; if (!inn) { st = 'huette'; h = 2.2; roof = 'sattel'; } } else if (ar < 78 && !row) { st = 'garage'; h = 2.9; roof = red > 22 ? 'sattel' : 'flach'; } else if (ar < 270) { st = 'haus'; h = row ? 5.6 : v < 0.62 ? 5.5 : v < 0.85 ? 3.2 : 6.2; roof = lum > 150 && red < 18 ? 'flach' : 'sattel'; } else if (ar < 900) { const flat = red < 20 && lum > 118; st = flat && Math.min(w, d) > 17 ? 'halle' : 'block'; h = st === 'halle' ? 6.5 : 8.4 + (v < 0.35 ? 2.8 : 0); roof = red > 16 && fill > 0.55 ? 'sattel' : 'flach'; } else { st = red > 25 && fill > 0.8 ? 'scheune' : 'halle'; h = 7.5 + v * 2.5; roof = 'flach'; }
      if (st === 'halle' && inn && !gew(cx, cz)) { st = 'saal'; h = Math.min(h, 7); } if (st === 'scheune' && Math.min(w, d) < 26) { roof = 'sattel'; h = 5; } else if (st === 'scheune') st = 'halle';
      if (!inn && ar >= 78 && ar < 900 && red > 18) { st = ar > 200 ? 'scheune' : st; roof = 'sattel'; h = Math.min(h, 5); }
      const b = { x: cx, z: cz, a, w, d, h, st, roof, seed: i + 11, poly: p, col, ar, row, fill };
      if (Math.hypot(cx + 397, cz + 370) < 16 && ar > 120) { b.st = 'dorfkirche'; b.h = 8.5; b.roof = 'sattel'; }
      const k = Math.floor((cz + HALF) / CH) * 64 + Math.floor((cx + HALF) / CH); let A = L.get(k); if (!A) L.set(k, A = []); A.push(b); this.nLots++;
    }
  }
  baumliste() { // Baumstandorte aus dem Luftbild, nach Kartenstück sortiert
    const M = this.baum = new Map(), t = this.tr; for (let i = 0; i < t.length; i += 5) { const x = (t[i] | t[i + 1] << 8) / 16 - 2040, z = (t[i + 2] | t[i + 3] << 8) / 16 - 2040, k = Math.floor((z + HALF) / CH) * 64 + Math.floor((x + HALF) / CH); let a = M.get(k); if (!a) M.set(k, a = []); a.push(x, z, (t[i + 4] & 127) / 20, t[i + 4] >> 7); } this.tr = null;
  }
}
