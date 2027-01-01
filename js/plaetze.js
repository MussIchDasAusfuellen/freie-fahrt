// Orte für Aufträge in Falkenstadt: Ladehöfe, Baustellen, Kliniken, Landeplätze, Steinbruch, Crossstrecke. Nur Daten und Geländeform, ohne Grafik (läuft auch im Hintergrundprogramm).
import { clamp, lerp, smooth, noise, TAU } from './util.js';
import { S as M } from './vehicles.js';

// art: hof Ladehof, bau Baustelle, klinik, heli Landeplatz, lager Fahrerlager; bei: Stelle an der Straße, zu: Richtung, in die der Platz liegt; hx/hz halbe Länge entlang der Straße, halbe Tiefe
export const HOEFE = [
  { id: 'nord', art: 'hof', n: 'Industriepark Nord', was: 'Maschinenteile', bei: [1815, -560], zu: [1950, -560], hx: 50, hz: 32 },
  { id: 'west', art: 'hof', n: 'Gewerbepark Auenheim', was: 'Paletten', bei: [-3330, 880], zu: [-3480, 880], hx: 50, hz: 32 },
  { id: 'sued', art: 'hof', n: 'Großmarkt Süd', was: 'Obst und Gemüse', bei: [70, 2480], zu: [220, 2480], hx: 50, hz: 32 },
  { id: 'ost', art: 'hof', n: 'Sägewerk Birkenau', was: 'Bauholz', bei: [3642, 760], zu: [3780, 760], hx: 50, hz: 32 },
  { id: 'werft', art: 'hof', n: 'Werft Seedorf', was: 'Bootsteile', bei: [2200, 3135], zu: [2170, 3300], hx: 50, hz: 32 },
  { id: 'molkerei', art: 'hof', n: 'Molkerei Talheim', was: 'Milch und Käse', bei: [-3530, -1400], zu: [-3380, -1400], hx: 50, hz: 32 },
  { id: 'bSteinach', art: 'bau', n: 'Baustelle Steinach', ort: 'Steinach', bei: [2960, -2380], zu: [2850, -2320], hx: 34, hz: 26 },
  { id: 'bWald', art: 'bau', n: 'Baustelle Waldhausen', ort: 'Waldhausen', bei: [-60, -2840], zu: [-60, -2700], hx: 34, hz: 26 },
  { id: 'bBirken', art: 'bau', n: 'Baustelle Birkenau', ort: 'Birkenau', bei: [3450, -130], zu: [3600, -130], hx: 34, hz: 26 },
  { id: 'bTal', art: 'bau', n: 'Baustelle Talheim', ort: 'Talheim', bei: [-3090, -2330], zu: [-2980, -2250], hx: 34, hz: 26 },
  { id: 'bSee', art: 'bau', n: 'Baustelle Seedorf', ort: 'Seedorf', bei: [2330, 3172], zu: [2350, 3040], hx: 34, hz: 26 },
  { id: 'bAuen', art: 'bau', n: 'Baustelle Auenheim', ort: 'Auenheim', bei: [-3640, -140], zu: [-3800, -140], hx: 34, hz: 26 },
  { id: 'bFisch', art: 'bau', n: 'Baustelle Fischbach', ort: 'Fischbach', bei: [-2170, 3240], zu: [-2170, 3100], hx: 34, hz: 26 },
  { id: 'kNord', art: 'klinik', n: 'Klinikum Falkenstadt', bei: [-900, -1500], zu: [-900, -1680], hx: 58, hz: 38, pad: 1 },
  { id: 'kSued', art: 'klinik', n: 'Klinik Seeheim', bei: [-520, 3498], zu: [-520, 3300], hx: 58, hz: 38, pad: 1 },
  { id: 'kOst', art: 'klinik', n: 'Klinik Birkenau', bei: [3622, 640], zu: [3450, 640], hx: 58, hz: 38, pad: 1 },
  { id: 'hHafen', art: 'heli', n: 'Heliport Falkenstadt', bei: [1560, 600], zu: [1700, 640], hx: 46, hz: 32, basis: 1 },
  { id: 'hBerg', art: 'heli', n: 'Bergstation Falkenhorn', bei: [1130, -4060], zu: [1130, -4200], hx: 22, hz: 18 },
  { id: 'hSee', art: 'heli', n: 'Landeplatz Stausee', bei: [-2000, -2925], zu: [-2000, -2800], hx: 22, hz: 18 },
  { id: 'hStrand', art: 'heli', n: 'Landeplatz Seeheim', bei: [640, 3355], zu: [680, 3500], hx: 22, hz: 18 },
  { id: 'hFisch', art: 'heli', n: 'Landeplatz Fischbach', bei: [-2790, 2350], zu: [-2650, 2350], hx: 22, hz: 18 },
  { id: 'fahrer', art: 'lager', n: 'Fahrerlager Motodrom', bei: [2240, 1495], zu: [2220, 1380], hx: 50, hz: 30, pad: 1 },
  { id: 'cross', art: 'lager', n: 'Crossgelände', bei: [2428, 1850], zu: [2560, 1850], hx: 34, hz: 26, kies: 1 },
  { id: 'pBad', art: 'parken', n: 'Parkplatz Strandbad', bei: [880, 3793], zu: [880, 3700], hx: 62, hz: 18 },
  { id: 'pHafen', art: 'parken', n: 'Parkplatz Bootssteg', bei: [1290, 3793], zu: [1290, 3700], hx: 50, hz: 18 },
  { id: 'pSki', art: 'parken', n: 'Parkplatz Skigebiet', bei: [-2590, -3034], zu: [-2590, -2960], hx: 72, hz: 18 },
];
// Steinbruch: Mitte, Halbmesser, Zufahrt von der K 7001
export const STEIN = { x: 1960, z: -2540, r: 150, bei: [2335, -2135], tor: [2118, -2452], n: 'Steinbruch Falkenstein', lade: { x: 1985, z: -2552, a: 0.5, len: 26 } }; // lade: Gleis des Portalbaggers; Halde links (v < 0), Ladespur rechts (v > 0)
export const HALDEN = [[-17, -15.5, 8.5, 5.2], [-3, -16.5, 9.2, 5.9], [12, -15.5, 8.6, 5.3], [24, -17, 7.5, 4.4]]; // im Raster der Ladespur: u, v, Halbmesser, Höhe
// Crossstrecke: geschlossene Mittellinie; Hindernisse bei Anteil der Runde: [Anteil, Art]
export const CROSS = { hw: 6.2, pts: [[2640, 1960], [2660, 2090], [2690, 2230], [2760, 2300], [2850, 2275], [2870, 2180], [2800, 2090], [2850, 1995], [2950, 2030], [2965, 2150], [2960, 2265], [3040, 2325], [3130, 2260], [3140, 2120], [3120, 1985], [3040, 1915], [2900, 1905], [2740, 1895]],
  teile: [[0.045, 'schanze'], [0.105, 'wellen'], [0.225, 'kuppe'], [0.335, 'schanze'], [0.405, 'tisch'], [0.545, 'wellen'], [0.640, 'tisch'], [0.735, 'kuppe'], [0.845, 'schanze'], [0.925, 'tisch']] };
const HOCH = { schanze: [34, t => t < 15 ? 1.75 * Math.pow(t / 15, 1.75) : t < 17 ? 1.75 - (t - 15) * 0.65 : t < 21 ? 0.45 * (1 - (t - 17) / 4) : 0], tisch: [46, t => t < 13 ? 1.7 * Math.pow(t / 13, 1.55) : t < 27 ? 1.7 : t < 44 ? 1.7 * (0.5 + 0.5 * Math.cos((t - 27) / 17 * Math.PI)) : 0], kuppe: [30, t => 1.55 * (0.5 - 0.5 * Math.cos(t / 30 * TAU))], wellen: [48, t => 0.62 * (0.5 - 0.5 * Math.cos(t / 8 * TAU)) * smooth(0, 6, t) * smooth(48, 42, t)] };

// Die Strecke liegt eingelassen im Gelände: Böschung ab SCHULTER bis zur Oberkante, dahinter ein gemähter Streifen. Das 8-m-Geländeraster wird darunter um GRABEN abgesenkt
export const SCHULTER = 1.0, SAUM = 26; const GRABEN = 5, TIEF = 1.95, EIN = [2634, 1935];
// Geländestrecke als eigenes Höhenband: Schanzen und überhöhte Kurven in Meterauflösung (das Geländeraster hat nur 8 m)
export class Band {
  constructor(w, D, spline) {
    this.hw = D.hw; this.w = w; const P = spline(D.pts, 1, true); P.pop(); const n = this.n = P.length; this.len = n; const X = this.x = new Float64Array(n), Z = this.z = new Float64Array(n), DX = this.dx = new Float64Array(n), DZ = this.dz = new Float64Array(n), Y = this.y = new Float64Array(n), Q = this.q = new Float64Array(n), K = this.k = new Float64Array(n);
    const m = i => (i % n + n) % n; for (let i = 0; i < n; i++) { X[i] = P[i][0]; Z[i] = P[i][1]; } for (let i = 0; i < n; i++) { const a = m(i - 1), b = m(i + 1), l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1; DX[i] = (X[b] - X[a]) / l; DZ[i] = (Z[b] - Z[a]) / l; }
    for (let i = 0; i < n; i++) { const a = m(i - 5), b = m(i + 5); K[i] = Math.asin(clamp(DX[a] * DZ[b] - DZ[a] * DX[b], -1, 1)) / 10; } // Krümmung, + nach rechts
    const glatt = (A, r) => { const B = new Float64Array(n); let s = 0; for (let j = -r; j <= r; j++) s += A[m(j)]; for (let i = 0; i < n; i++) { B[i] = s / (2 * r + 1); s += A[m(i + r + 1)] - A[m(i - r)]; } return B; };
    let q = K.map(k => Math.abs(k) < 0.012 ? 0 : Math.sign(k) * clamp((Math.abs(k) - 0.010) * 9, 0, 0.17)); q = glatt(glatt(q, 7), 5); Q.set(q);
    const g = glatt(glatt(X.map((x, i) => w.S(x, Z[i])), 12), 12); // Oberkante der Böschung links und rechts, an der Zufahrt eine flache Rampe
    this.s0 = 0; { let b = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(X[i] - EIN[0], Z[i] - EIN[1]); if (d < b) { b = d; this.s0 = i; } } } const s0 = this.s0, sE = this.sE = -(EIN[0] - X[s0]) * DZ[s0] + (EIN[1] - Z[s0]) * DX[s0] > 0 ? 1 : -1, vom = i => { const d = Math.abs(i - s0); return Math.min(d, n - d); };
    const rand = sd => ({ r: Float64Array.from({ length: n }, (_, i) => sd === sE ? lerp(10.4, 4.4, smooth(9, 24, vom(i))) : 4.4), y: glatt(Float64Array.from({ length: n }, (_, i) => w.S(X[i] - DZ[i] * sd * (D.hw + 11), Z[i] + DX[i] * sd * (D.hw + 11)) + (sd === sE ? lerp(-0.05, 0.09, smooth(9, 24, vom(i))) : 0.09)), 4) }); this.rand = { [-1]: rand(-1), 1: rand(1) };
    const T = glatt(glatt(Float64Array.from({ length: n }, (_, i) => Math.max(lerp(1.3, TIEF, smooth(22, 60, vom(i))), Math.abs(Q[i]) * 2 * D.hw + 0.4)), 10), 8); Y.set(g.map((v, i) => v - T[i])); this.teile = [];
    for (const [t, art] of D.teile) { const i0 = Math.round(t * n), [L, f] = HOCH[art]; this.teile.push([i0, L, art]); for (let j = 0; j <= L; j++) { const i = m(i0 + j), k = 1 - smooth(0.02, 0.2, Math.abs(Q[i])); Y[i] += f(j) * k; } }
    this.zu = new Map(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); const a = Math.floor(X[i] / 16), b = Math.floor(Z[i] / 16); for (let v = b - 2; v <= b + 2; v++) for (let u = a - 2; u <= a + 2; u++) { const k = v * 4096 + u; let L = this.zu.get(k); if (!L) this.zu.set(k, L = []); L.push(i); } } this.b = [x0 - 60, x1 + 60, z0 - 60, z1 + 60];
  }
  // nächste Stelle: [Weg, Abstand quer (+ rechts)]
  nah(x, z, weit) {
    const B = this.b; if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) return null; let L = this.zu.get(Math.floor(z / 16) * 4096 + Math.floor(x / 16)), bi = -1, bd = 1e9, st = 1; if (!L) { if (!weit) return null; L = null; st = 4; }
    if (L) for (const i of L) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } else for (let i = 0; i < this.n; i += st) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const n = this.n, px = x - this.x[bi], pz = z - this.z[bi], l = px * this.dx[bi] + pz * this.dz[bi]; return [((bi + l) % n + n) % n, -px * this.dz[bi] + pz * this.dx[bi]];
  }
  hoehe(s, o) { // Höhe bei Weg s, Querlage o; außerhalb der Fahrbahn Böschung
    const n = this.n, i = Math.floor(s) % n, j = (i + 1) % n, t = s - Math.floor(s), y = lerp(this.y[i], this.y[j], t), q = lerp(this.q[i], this.q[j], t), hw = this.hw, a = clamp(o, -hw, hw), u = (hw - Math.sign(q) * a) / (2 * hw); let h = y + Math.abs(q) * 2 * hw * Math.pow(u, 1.7); const r = Math.abs(o) - hw; if (r <= SCHULTER) return h;
    const R = this.rand[o > 0 ? 1 : -1], ro = lerp(R.r[i], R.r[j], t), yo = lerp(R.y[i], R.y[j], t); if (r < ro) { const e = (r - SCHULTER) / (ro - SCHULTER); return lerp(h, yo, lerp(e, e * e * (3 - 2 * e), 0.5)); } return yo - (r < 12 ? 0 : r < 20 ? 0.38 * ((r - 12) / 8) ** 1.5 : 0.38 + (r - 20) * 0.22);
  }
  flaeche(x, z, y, o) { // trägt die Strecke diesen Punkt? setzt o wie World.surface
    const q = this.nah(x, z); if (!q) return false; const r = Math.abs(q[1]) - this.hw; if (r > SAUM) return false; const h = this.hoehe(q[0], q[1]); if (h > y || r > 6 && h < this.w.ground(x, z)) return false;
    const e = 0.45, hs = (this.hoehe((q[0] + e) % this.n, q[1]) - this.hoehe((q[0] - e + this.n) % this.n, q[1])) / (2 * e), ho = (this.hoehe(q[0], q[1] + e) - this.hoehe(q[0], q[1] - e)) / (2 * e), i = Math.round(q[0]) % this.n, dx = this.dx[i], dz = this.dz[i], gx = hs * dx - ho * dz, gz = hs * dz + ho * dx, l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    o.h = h; o.nx = -gx * l; o.ny = l; o.nz = -gz * l; o.mat = r < SCHULTER ? M.dirt : M.grass; return true;
  }
}

// Plätze anlegen: Zufahrt an die Straße hängen, Lage aus der Straßenrichtung
export function plaetzeBau(w, spline) {
  w.plaetze = []; w.pZell = new Map(); const nah = (n, e) => { const v = w.edges[n.e[n.e.length - 1]], P = v.p, a = v.a === n.id ? P[0] : P[P.length - 1], b = v.a === n.id ? P[1] : P[P.length - 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; void e; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (const H of HOEFE) {
    const A = w.splitAt(...H.bei); let [dx, dz] = nah(A); if ((H.zu[0] - A.x) * -dz + (H.zu[1] - A.z) * dx < 0) { dx = -dx; dz = -dz; } // rechte Normale zeigt zum Platz
    const T = w.edges[A.e[0]].T, d = T.hw + 13 + H.hz, p = { ...H, x: A.x - dz * d, z: A.z + dx * d, a: Math.atan2(dz, dx), c: dx, s: dz, k: A }, B = w.node(A.x - dz * (T.hw + 15), A.z + dx * (T.hw + 15), { end: 1, pad: 1 });
    p.e = w.edge(A, B, 'zone', spline([[A.x, A.z], [B.x, B.z]], 5), { name: H.n, hof: 1 }); p.tor = B; w.plaetze.push(p);
  }
  { const A = w.splitAt(...STEIN.bei), t = STEIN.tor, B = w.node(t[0], t[1], { end: 1, pad: 1 }), e = w.edge(A, B, 'kreis', spline([[A.x, A.z], [2255, -2190], [2215, -2300], [2195, -2400], [t[0], t[1]]], 10), { name: 'Steinbruchstraße', hof: 1 }); w.stein = { ...STEIN, art: 'stein', id: 'stein', e, k: B, y0: w.S(t[0], t[1]) - 0.1, ga: Math.atan2(t[1] - STEIN.z, t[0] - STEIN.x) }; }
  { const L = w.plaetze.find(p => p.id === 'cross'), A = w.node(L.x + (2618 - L.x) * 0.0 - L.s * (L.hz - 3), L.z + L.c * (L.hz - 3), { end: 1, pad: 1 }), B = w.node(2634, 1935, { end: 1, pad: 1 }); w.edge(A, B, 'feld', spline([[A.x, A.z], [(A.x + B.x) / 2 + 6, (A.z + B.z) / 2 - 8], [B.x, B.z]], 6), { name: 'Crossgelände', hof: 1 }); }
  w.band = new Band(w, CROSS, spline);
  for (const p of w.plaetze) { const R = Math.hypot(p.hx, p.hz) + 64; for (let b = Math.floor((p.z - R) / 128); b <= Math.floor((p.z + R) / 128); b++) for (let a = Math.floor((p.x - R) / 128); a <= Math.floor((p.x + R) / 128); a++) { const k = b * 4096 + a; let L = w.pZell.get(k); if (!L) w.pZell.set(k, L = []); L.push(p); } }
}
export const lokal = (p, x, z) => { const dx = x - p.x, dz = z - p.z; return [dx * p.c + dz * p.s, -dx * p.s + dz * p.c]; }; // u entlang der Straße, v von der Straße weg
export const punkt = (p, u, v) => [p.x + p.c * u - p.s * v, p.z + p.s * u + p.c * v];
// Platz an dieser Stelle (rand: Zuschlag)
export function platzAn(w, x, z, rand = 0) { const L = w.pZell && w.pZell.get(Math.floor(z / 128) * 4096 + Math.floor(x / 128)); if (!L) return null; for (const p of L) { const [u, v] = lokal(p, x, z); if (Math.abs(u) < p.hx + rand && Math.abs(v) < p.hz + rand) return p; } return null; }
// Rampe rund um befestigte Flächen: Höhe über w.S am Punkt außerhalb der Fläche, null ohne Rampe
export const SAUMB = 3;
const saumD = (u, v, hx, hz) => { const a = Math.max(0, Math.abs(u) - hx), b = Math.max(0, Math.abs(v) - hz); return a > SAUMB || b > SAUMB ? 99 : Math.hypot(a, b); };
export function saumHoehe(w, x, z, fest) {
  let d = 99; for (const p of fest) d = Math.min(d, saumD(x - p.x, z - p.z, p.hx, p.hz)); const L = w.pZell && w.pZell.get(Math.floor(z / 128) * 4096 + Math.floor(x / 128)); if (L) for (const p of L) { const [u, v] = lokal(p, x, z); d = Math.min(d, saumD(u, v, p.hx, p.hz)); }
  return d < SAUMB ? -0.01 - 0.34 * d / SAUMB : null;
}
// Rampe zeichnen: Rechteck mit Mitte x,z, Richtung c,s; hier(x,z) entscheidet über das Kartenstück
export function saumBau(w, G, p, L, tint, hier, N = [0, 1, 0]) {
  const P = (u, v, y) => { const X = p.x + p.c * u - p.s * v, Z = p.z + p.s * u + p.c * v; return [X, w.S(X, Z) + y, Z]; }, k = 1 / 4.2, Q = (a, b, c, d) => { const m = [(a[0] + c[0]) / 2, (a[2] + c[2]) / 2]; if (!hier(m[0], m[1])) return; const uv = q => [q[0] * k, q[2] * k], f = (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) < 0; f ? G.quad(a, b, c, d, N, [...uv(a), ...uv(b), ...uv(c), ...uv(d)], L, tint) : G.quad(d, c, b, a, N, [...uv(d), ...uv(c), ...uv(b), ...uv(a)], L, tint); }, o = -0.012, t = -0.37, B = SAUMB;
  for (const s of [-1, 1]) { const nu = Math.max(1, Math.round(2 * p.hx / 8)), nv = Math.max(1, Math.round(2 * p.hz / 8)); for (let i = 0; i < nu; i++) { const a = -p.hx + 2 * p.hx * i / nu, b = -p.hx + 2 * p.hx * (i + 1) / nu; if (!p.ohne || !p.ohne(0, s)) Q(P(a, s * p.hz, o), P(b, s * p.hz, o), P(b, s * (p.hz + B), t), P(a, s * (p.hz + B), t)); } for (let i = 0; i < nv; i++) { const a = -p.hz + 2 * p.hz * i / nv, b = -p.hz + 2 * p.hz * (i + 1) / nv; Q(P(s * p.hx, a, o), P(s * p.hx, b, o), P(s * (p.hx + B), b, t), P(s * (p.hx + B), a, t)); } for (const q of [-1, 1]) if (!p.ohne || !p.ohne(0, q)) Q(P(s * p.hx, q * p.hz, o), P(s * (p.hx + B), q * p.hz, t), P(s * (p.hx + B * 0.72), q * (p.hz + B * 0.72), t), P(s * p.hx, q * (p.hz + B), t)); }
}
const rS = (w, a) => STEIN.r * (1 + 0.13 * noise(Math.cos(a) * 1.7 + 4, Math.sin(a) * 1.7) + 0.05 * noise(Math.cos(a) * 6, Math.sin(a) * 6 + 9));
export function steinAbstand(w, x, z) { const dx = x - STEIN.x, dz = z - STEIN.z, d = Math.hypot(dx, dz); if (d > 420) return 1e3; return d - rS(w, Math.atan2(dz, dx)); }
// Geländehöhe an die Plätze anpassen
export function platzHoehe(w, x, z, h, s) {
  const L = w.pZell.get(Math.floor(z / 128) * 4096 + Math.floor(x / 128)); if (L) for (const p of L) { const [u, v] = lokal(p, x, z), d = Math.max(Math.abs(u) - p.hx, Math.abs(v) - p.hz); if (d < 56) h = lerp(s - 0.35, h, smooth(9, 56, d)); }
  const d = steinAbstand(w, x, z); if (d < 210) { const q = w.stein, a = Math.atan2(z - STEIN.z, x - STEIN.x), f = Math.abs(Math.atan2(Math.sin(a - q.ga), Math.cos(a - q.ga))), wand = smooth(0.30, 0.75, f), gd = Math.hypot(x - q.tor[0], z - q.tor[1]), boden = lerp(s - 0.12, q.y0, smooth(6, 70, gd)) + 0.10 * noise(x / 23, z / 23);
    if (d < 0) h = boden + 0.5 * smooth(-10, 0, d) * wand; else { let t = 0; for (let k = 0; k < 3; k++) t += 10.5 * smooth(k * 21, k * 21 + 7.5, d); t += 0.9 * noise(x / 17, z / 17) * smooth(8, 14, d); const lip = lerp(q.y0 + t * wand, h, smooth(56, 200, d)); h = wand > 0 ? lerp(lerp(boden, h, smooth(4, 60, d)), lip, wand) : lerp(boden, h, smooth(4, 60, d)); } }
  const b = w.band.nah(x, z, true); if (b) { const r = Math.max(0, Math.abs(b[1]) - w.band.hw); h = lerp(s, h, smooth(23, 62, r)) - GRABEN * clamp(1 - r / 13, 0, 1); } return h;
}
// 0..1: blanker Boden (Steinbruch, Umfeld der Crossstrecke)
export function kahl(w, x, z) { const d = steinAbstand(w, x, z); if (d < 70) return smooth(66, 52, d); if (w.band) { const b = w.band.nah(x, z); if (b && Math.abs(b[1]) < w.band.hw + 21) return Math.max(0.01, 0.75 * smooth(w.band.hw + 1, w.band.hw - 1, Math.abs(b[1]))); } return 0; }
// Gebäude auf den Plätzen; stehen als normale Grundstücke in der Welt (Kollision, Karte, Fernsicht)
export function platzHaeuser(p) {
  const L = [], h = (u, v, w, d, hh, st, o = {}) => { const [x, z] = punkt(p, u, v); L.push({ x, z, a: p.a + Math.PI, w, d, h: hh, st, roof: 'flach', seed: 777 + L.length * 31, base: 0, hof: 1, ...o }); };
  if (p.art === 'hof') { h(4, p.hz - 12, 80, 21, 9.5, 'halle'); h(-p.hx + 9, -p.hz + 12, 15, 11, 6.6, 'buero'); }
  if (p.art === 'klinik') { h(-6, p.hz - 10, 88, 17, 17.5, 'buero'); h(-p.hx + 11, -2, 17, 30, 10.5, 'wohn'); }
  if (p.basis) { h(0, p.hz - 10, 38, 18, 8.5, 'halle'); h(-p.hx + 9, p.hz - 9, 13, 12, 6.6, 'buero'); }
  if (p.art === 'heli' && !p.basis) h(-p.hx + 5, p.hz - 4, 7, 5, 3.2, 'haus');
  if (p.art === 'lager') { h(p.kies ? -6 : -8, p.hz - 7, p.kies ? 34 : 66, 11, 6, 'halle'); }
  return L;
}
// Landeflächen für Hubschrauber: [u, v]
export const landeplaetze = p => p.art === 'klinik' ? [[p.hx - 17, -p.hz + 18]] : p.basis ? [[-28, -9], [0, -9], [28, -9]] : p.art === 'heli' ? [[2, -2]] : p.id === 'fahrer' ? [[p.hx - 15, -p.hz + 15]] : [];
// Hochhausdach mit Landeplatz: das freieste Dach mittlerer Höhe; in jedem Rechenfaden dasselbe Haus
export function dachWahl(w) { if (w.dachH !== undefined) return w.dachH; let b = null, bs = -1e9; const T = []; for (const L of w.lotCh.values()) for (const q of L) if (q.h > 24 && Math.hypot(q.x, q.z) < 1300) T.push(q); for (const q of T) { if (q.h < 38 || q.h > 95 || q.w < 25.5 || q.d < 25 || !['glas', 'glas2', 'buero'].includes(q.st)) continue; let s = 0; for (const r of T) if (r !== q) { const d = Math.hypot(r.x - q.x, r.z - q.z); if (d < 90) s -= Math.max(0, r.h - q.h + 4) * (90 - d) / 90; } if (s > bs) { bs = s; b = q; } } return w.dachH = b; }
