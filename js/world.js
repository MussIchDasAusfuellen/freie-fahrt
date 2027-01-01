// Weltdaten: 9,2 × 9,2 km, Höhenfelder, Straßennetz, Grundstücke, Abfragen für Physik und Verkehr. Ohne Grafik.
import { clamp, lerp, smooth, noise, fbm, rng, hash2, TAU } from './util.js';
import { S as M } from './vehicles.js';

import { bauStadt, bauDorf, flaechenBau, umriss, viertel, PARKS, KAI, MAUER } from './stadt.js';
import { platzHaeuser, plaetzeBau, platzAn, saumHoehe, platzHoehe, kahl, steinAbstand } from './plaetze.js';
import { spline } from './kurve.js';
import { vorplatz } from './tunnel.js';
import { strandHoehe, skiHoehe, skiWald, tunnelBau, tunnelBerg, steg, sandAn, schneeAn, piste, STRAND, INSEL, imStrand, PROMENADE } from './gebiete.js';
import { gleisBau, strassenbahn, uebergaenge, bueHoehe, PLATZ, achse, breit, TG } from './gleise.js';
export const WELT = (() => { try { const q = new URLSearchParams(globalThis.location.search).get('welt'); if (q) return q; return JSON.parse(localStorage.getItem('freie-fahrt') || '{}').welt || 'falkenstadt'; } catch (e) { return globalThis.WELT0 || 'falkenstadt'; } })();
export const ORT = WELT === 'schwaikheim'; // zweite Welt aus amtlichen Geodaten
export const HALF = ORT ? 2048 : 4608, XR = ORT ? 4352 : 4608, WB = HALF + XR, CH = 256, NC = 2 * HALF / CH, NX = WB / CH, CELL = ORT ? 4 : 8, GN = CH / CELL; // Gelände: 8-m-Raster, Schwaikheim 4 m
const SEG = 32; // Zellgröße Straßensuche

export const gehweg = (T, sd) => T.gl === undefined ? T.walk || 0 : sd > 0 ? T.gr : T.gl; // Gehwegbreite rechts (+1) oder links (-1)
export const RT = { // Straßentypen: halbe Breite, Spuren je Richtung, Spurbreite, Mittelabstand, Limit, Rang, Texturebene, Wiederholung, Belag
  auto: { hw: 5.4, lanes: 2, lw: 3.75, limit: 0, prio: 9, tex: 'auto', rep: 18, mat: M.asphalt, one: 1 },
  ramp: { hw: 2.9, lanes: 1, lw: 4, limit: 60, prio: 2, tex: 'ramp', rep: 12, mat: M.asphalt, one: 1 },
  haupt: { hw: 6.9, lanes: 2, lw: 3.25, limit: 50, prio: 7, tex: 'haupt', rep: 9, mat: M.asphalt, side: 3.6, city: 1 },
  stadt: { hw: 3.9, lanes: 1, lw: 3.4, limit: 50, prio: 6, tex: 'stadt', rep: 9, mat: M.asphalt, side: 3.0, city: 1 },
  zone: { hw: 3.1, lanes: 1, lw: 2.9, limit: 30, prio: 3, tex: 'zone', rep: 8, mat: M.asphalt, side: 2.4, city: 1 },
  alt: { hw: 3.2, lanes: 1, lw: 2.9, limit: 20, prio: 3, tex: 'cobble', rep: 6.4, mat: M.cobble, side: 2.4, city: 1 },
  brH: { hw: 6.9, lanes: 2, lw: 3.25, limit: 50, prio: 7, tex: 'haupt', rep: 9, mat: M.asphalt, side: 3.0, city: 1 },
  brS: { hw: 3.9, lanes: 1, lw: 3.4, limit: 50, prio: 6, tex: 'stadt', rep: 9, mat: M.asphalt, side: 2.6, city: 1 },
  brA: { hw: 3.2, lanes: 1, lw: 2.9, limit: 20, prio: 3, tex: 'cobble', rep: 6.4, mat: M.cobble, side: 1.9, city: 1 },
  land: { hw: 3.85, lanes: 1, lw: 3.5, limit: 100, prio: 6, tex: 'land', rep: 12, mat: M.asphalt },
  kreis: { hw: 3.1, lanes: 1, lw: 2.9, limit: 80, prio: 4, tex: 'kreis', rep: 12, mat: M.asphalt },
  feld: { hw: 1.7, lanes: 1, lw: 1.6, limit: 0, prio: 1, tex: 'feld', rep: 6, mat: M.dirt },
  ort: { hw: 3.35, lanes: 1, lw: 3.1, limit: 50, prio: 6, tex: 'stadt', rep: 9, mat: M.asphalt, walk: 1.9 },
  wohn: { hw: 2.65, lanes: 1, lw: 2.45, limit: 30, prio: 3, tex: 'zone', rep: 8, mat: M.asphalt, walk: 1.5 },
  gasse: { hw: 1.95, lanes: 1, lw: 1.8, limit: 20, prio: 2, tex: 'zone', rep: 8, mat: M.asphalt },
  weg: { hw: 1.65, lanes: 1, lw: 1.5, limit: 0, prio: 1, tex: 'weg', rep: 6, mat: M.asphalt },
  bahn: { hw: 4.7, lanes: 1, lw: 4, limit: 0, prio: 9, tex: 'gleis', rep: 4.8, mat: M.gravel, one: 1 },
  tramg: { hw: 3.1, lanes: 1, lw: 3, limit: 0, prio: 0, tex: 'gras', rep: 4, mat: M.grass, one: 1 },
  race: { hw: 6.0, lanes: 1, lw: 6, limit: 0, prio: 1, tex: 'race', rep: 12, mat: M.asphalt, one: 1 },
};

export const PLACES = ORT ? [
  { n: 'Schwaikheim', x: -220, z: 120, r: 780 }, { n: 'Winnenden', x: 3200, z: -60, r: 1150 }, { n: 'Winnenden-Schelmenholz', x: 2080, z: 1130, r: 520 }, { n: 'Leutenbach', x: 2620, z: -1560, r: 520 }, { n: 'Waiblingen-Neustadt', x: -1740, z: 1840, r: 300 }, { n: 'Hohenacker', x: -1910, z: 360, r: 170 },
] : [ // Orte: Name, x, z, Radius
  { n: 'Falkenstadt', x: 0, z: 0, r: 1450, city: 1 },
  { n: 'Waldhausen', x: 330, z: -2800, r: 260 }, { n: 'Steinach', x: 2750, z: -2650, r: 260 },
  { n: 'Birkenau', x: 3500, z: 250, r: 290 }, { n: 'Seedorf', x: 2650, z: 3250, r: 260 },
  { n: 'Seeheim', x: 120, z: 3420, r: 300 }, { n: 'Fischbach', x: -2500, z: 3150, r: 250 },
  { n: 'Auenheim', x: -3500, z: 150, r: 270 }, { n: 'Talheim', x: -3300, z: -2050, r: 230 },
];
// weitere Namenstafeln
const TAFELN = ['Strandbad Seeheim', 'Strandbar', 'Bootsverleih', 'Jetskiverleih', 'Seebrücke', 'Badeaufsicht', 'Umkleiden', 'Skiverleih', 'Falkenhornbahn', 'Sonnenlift', 'Rinnenlift', 'Skihütte', 'Gipfelstube', 'Familienabfahrt', 'Falkenhornabfahrt', 'Teufelsrinne', 'Funpark', 'Skischule', 'Eisdiele', 'Start', 'Ziel'];
// Tunnel: Name, Anfang, Ende (Punkte an der Straße)
export const TUNNEL = [
  ['Falkenhorntunnel', 560, -4075, -600, -4078], ['Steinbocktunnel', -1000, -4030, -1345, -3745], ['Ahorntunnel', -1470, -3500, -1560, -3420], ['Kreuzbergtunnel', 1462, -3880, 1452, -3690], ['Rabentunnel', 3070, -2120, 3165, -1830],
];
export const TRAVEL = ORT ? [
  { n: 'Schwaikheim Ortsmitte', x: -505, z: -330 }, { n: 'Schwaikheim Bahnhof', x: 105, z: 560 }, { n: 'Kreisverkehr Bahnhofstraße', x: -262, z: -90 }, { n: 'Kreisverkehr Bismarckstraße', x: 335, z: 330 }, { n: 'Klingwiesen', x: -560, z: -690 }, { n: 'Weilerstraße Richtung Leutenbach', x: 120, z: -1300 }, { n: 'B 14', auto: 1 }, { n: 'Winnenden Marktstraße', x: 3225, z: -230 }, { n: 'Winnenden Bahnhof', x: 2745, z: -560 }, { n: 'Winnenden Schloss', x: 3100, z: 90 }, { n: 'Winnenden Klinikum', x: 2760, z: 520 }, { n: 'Schelmenholz', x: 2130, z: 1160 }, { n: 'Winnenden Gewerbegebiet', x: 2187, z: 195 }, { n: 'Leutenbach', x: 2640, z: -1600 }, { n: 'Tunnel Leutenbach (B 14)', x: 2222, z: -855, b14: 1 }, { n: 'Winnender Straße', x: 500, z: -620 }, { n: 'Dammstraße (Gewerbe)', x: 330, z: 900 }, { n: 'Kelterstraße', x: -740, z: 130 }, { n: 'Tunnelportal der Bahn', x: -500, z: 1010 }, { n: 'Feldwege Richtung Bittenfeld', x: -1200, z: -700 },
] : [ // Schnellreise
  { n: 'Marktplatz', x: 130, z: 330 }, { n: 'Alte Brücke', x: -62, z: -44 }, { n: 'Falkenufer', x: 640, z: -700 }, { n: 'Bankenviertel', x: 250, z: -560 }, { n: 'Dorfkern Waldhausen', x: 330, z: -2800 }, { n: 'Birkenau (Angerdorf)', x: 3500, z: 250 }, { n: 'Autobahn A 85', auto: 1 },
  { n: 'Bergstraße', x: 700, z: -3550 }, { n: 'Rennstrecke', race: 1 }, { n: 'Testgelände', x: 1580, z: 1180 },
  { n: 'Seeheim am See', x: 120, z: 3420 }, { n: 'Strandbad Seeheim', x: 880, z: 3796 }, { n: 'Skigebiet Falkenhorn', x: -2600, z: -3034 }, { n: 'Falkenhorntunnel', x: 760, z: -4085 }, { n: 'Feldwege Auenheim', x: -3150, z: 900 }, { n: 'Geländepark', x: 3050, z: -1250 },
];
const s0 = (w, x, z) => w.S(x, z), SAUMF = [];
export const PAD = { x: ORT ? 1e6 : 1600, z: 1180, hx: 170, hz: 70, yaw: 0 }; // Testgelände (Asphaltfläche)
SAUMF.push(PAD, PROMENADE);

// Fluss (Mittellinie) und Seen
const RIVER = [[-1750, -2050], [-1380, -1960], [-900, -1900], [-380, -1760], [180, -1560], [560, -1240], [690, -860], [560, -480], [230, -200], [-180, 20], [-530, 290], [-730, 660], [-690, 1040], [-520, 1400], [-480, 1760], [-680, 2130], [-930, 2500], [-900, 2950], [-800, 3400], [-700, 4000], [-700, 4600]]; // S-förmig durch die Stadtmitte

export { spline } from './kurve.js';

export class World {
  constructor() {
    this.waterLevel = 0; this.weather = { wet: 0, snow: 0, ice: 0 }; this.movers = [];
    this.nodes = []; this.edges = []; this.cells = new Map(); this.colCells = new Map(); this.hc = new Map();
    this.river = spline(RIVER, 20); this.crossings = [];
  }
  *generate() {
    this.baseField(); yield 0.15;
    this.buildCity(); yield 0.25;
    this.buildRural(); yield 0.4;
    this.finishNodes(); strassenbahn(this, spline); this.index(); uebergaenge(this); yield 0.6;
    this.distField(); yield 0.75;
    this.zones(); if (this.netz) flaechenBau(this); yield 0.85;
    this.lots(); this.hausRaster(); this.engstellen(); yield 1;
  }

  // ---- Grundhöhe S: sanftes Feld, dem alle Straßen exakt folgen (quadratischer B-Spline über 32-m-Raster)
  baseField() {
    const n = this.sn = this.sm = 2 * HALF / 32 + 3, d = 32, o = this.so = -HALF - 32; this.sg = new Float32Array(n * n); this.rg = new Float32Array(n * n).fill(1e4);
    for (const p of this.river) { // Flussabstand auf demselben Raster
      const ci = Math.round((p[0] - o) / d), cj = Math.round((p[1] - o) / d);
      for (let j = Math.max(0, cj - 14); j <= Math.min(n - 1, cj + 14); j++) for (let i = Math.max(0, ci - 14); i <= Math.min(n - 1, ci + 14); i++) { const q = Math.hypot(o + i * d - p[0], o + j * d - p[1]); if (q < this.rg[j * n + i]) this.rg[j * n + i] = q; }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = o + i * d, z = o + j * d; let h = 15 + 9 * noise(x / 1300 + 3, z / 1300) + 4 * noise(x / 620, z / 620 + 9);
      const mN = smooth(-2300, -4300, z); h += 165 * Math.pow(mN, 1.15) + 28 * mN * noise(x / 800, z / 900);
      const mE = smooth(1900, 3700, x) * smooth(2600, 900, Math.abs(z + 900)); h += 34 * mE;
      h = lerp(h, 9, smooth(1200, 200, this.rg[j * n + i]) * smooth(-2600, -1800, z) * 0.85);
      h = lerp(h, 6, smooth(420, 90, this.rg[j * n + i]) * smooth(-2700, -2100, z));
      h = lerp(h, 6, smooth(3000, 3750, z)); h = lerp(h, -14, smooth(3850, 4200, z));
      h = lerp(h, 7, smooth(900, 260, umriss(x, z)));
      const px = Math.max(0, Math.abs(x - PAD.x) - PAD.hx), pz = Math.max(0, Math.abs(z - PAD.z) - PAD.hz); h = lerp(h, 9, smooth(260, 50, Math.hypot(px, pz)));
      this.sg[j * n + i] = h;
    }
    const t = new Float32Array(n * n); // glätten: begrenzt Steigungen
    for (let k = 0; k < 7; k++) for (const [a, b] of [[1, n], [n, 1]]) { t.set(this.sg); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i; this.sg[q] = 0.25 * t[q - a] + 0.5 * t[q] + 0.25 * t[q + a]; } }
  }
  // Straßenhöhe; vor Bergtunneln ohne Querneigung, damit die Fahrbahn eben in die Röhre übergeht
  S(x, z, o) {
    let h = this.S0(x, z, o); if (!this.zufahrt || z > -1500) return h;
    for (const Z of this.zufahrt) { if (x < Z.x0 || x > Z.x1 || z < Z.z0 || z > Z.z1) continue; const P = Z.P; let d = 15, ax, az, t = 0, dx, dz; for (let i = 1; i < P.length; i++) { const a = P[i - 1], ex = P[i][0] - a[0], ez = P[i][1] - a[1], u = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), X = a[0] + ex * u, Y = a[1] + ez * u, q = Math.hypot(x - X, z - Y); if (q < d) { d = q; ax = X; az = Y; t = lerp(a[2], P[i][2], u); dx = ex; dz = ez; } } if (d >= 15) continue; const k = smooth(74, 46, t) * smooth(15, 7.5, d); if (k <= 0) continue;
      h = lerp(h, this.S0(ax, az), k); if (o) { const l = Math.hypot(dx, dz), gx = -o.nx / o.ny, gz = -o.nz / o.ny, c = (-gx * dz + gz * dx) / l * k, a = gx + c * dz / l, b = gz - c * dx / l, m = 1 / Math.sqrt(1 + a * a + b * b); o.nx = -a * m; o.ny = m; o.nz = -b * m; } }
    return h;
  }
  S0(x, z, o) {
    const n = this.sn, g = this.sg, D = this.sd || 32, u = (x - this.so) / D, v = (z - this.so) / D;
    const i = clamp(Math.round(u), 1, n - 2), j = clamp(Math.round(v), 1, this.sm - 2), a = clamp(u - i, -0.5, 0.5), b = clamp(v - j, -0.5, 0.5);
    const a0 = 0.5 * (0.5 - a) * (0.5 - a), a1 = 0.75 - a * a, a2 = 0.5 * (0.5 + a) * (0.5 + a), b0 = 0.5 * (0.5 - b) * (0.5 - b), b1 = 0.75 - b * b, b2 = 0.5 * (0.5 + b) * (0.5 + b);
    const k = j * n + i, r0 = a0 * g[k - n - 1] + a1 * g[k - n] + a2 * g[k - n + 1], r1 = a0 * g[k - 1] + a1 * g[k] + a2 * g[k + 1], r2 = a0 * g[k + n - 1] + a1 * g[k + n] + a2 * g[k + n + 1];
    if (o) {
      const d0 = a - 0.5, d1 = -2 * a, d2 = a + 0.5;
      const e0 = d0 * g[k - n - 1] + d1 * g[k - n] + d2 * g[k - n + 1], e1 = d0 * g[k - 1] + d1 * g[k] + d2 * g[k + 1], e2 = d0 * g[k + n - 1] + d1 * g[k + n] + d2 * g[k + n + 1];
      const gx = (b0 * e0 + b1 * e1 + b2 * e2) / D, gz = ((b - 0.5) * r0 - 2 * b * r1 + (b + 0.5) * r2) / D, l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      o.nx = -gx * l; o.ny = l; o.nz = -gz * l;
    }
    return b0 * r0 + b1 * r1 + b2 * r2;
  }
  riverDist(x, z) {
    const n = this.sn, u = (x - this.so) / 32, v = (z - this.so) / 32, i = clamp(Math.floor(u), 0, n - 2), j = clamp(Math.floor(v), 0, n - 2), g = this.rg, k = j * n + i;
    if (g[k] > 300) return 1e3;
    let b = 1e9; const R = this.river; // genau, nur in Flussnähe
    for (let q = 1; q < R.length; q++) { const p = R[q - 1], e = R[q]; if (Math.abs(p[1] - z) > 340) continue; const dx = e[0] - p[0], dz = e[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (d < b) b = d; }
    return b;
  }
  lakeDist(x, z) { return (Math.hypot((x + 1950) / 1.5, z + 2350) - 330) + 40 * noise(x / 160, z / 160); } // Stausee im Nordwesten

  // ---- Straßennetz
  node(x, z, o = {}) { const n = { id: this.nodes.length, x, z, e: [], ...o }; this.nodes.push(n); return n; }
  edge(a, b, type, pts, o = {}) {
    const T = RT[type], e = { id: this.edges.length, a: a.id, b: b.id, type, T, p: pts, dy: new Float32Array(pts.length), ...o };
    let L = 0; e.s = pts.map((p, i) => i ? (L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0); e.len = L; e.ta = e.tb = 0;
    this.edges.push(e); a.e.push(e.id); if (b !== a) b.e.push(e.id); return e;
  }
  buildCity() { bauStadt(this); }
  buildRural() {
    const N = {}, P = (k, x, z, o) => N[k] = this.node(x, z, o);
    const A0 = { 24: [18, -1400], 0: [1420, -28], 8: [113, 1420], 16: [-1410, 28], 28: [1210, -715], 4: [985, 1035], 12: [-1088, 1060], 20: [-990, -1035] }, out = j => { let b = null, bd = 1e9; for (const n of this.nodes) if (n.city && n.e.length && n.e.some(i => this.edges[i].aussen)) { const d = Math.hypot(n.x - A0[j][0], n.z - A0[j][1]) - n.e.length * 12; if (d < bd) { bd = d; b = n; } } return b; }; // Ausfallstraßen: 0 Ost, 8 Süd, 16 West, 24 Nord
    for (const p of PLACES) if (!p.city) P(p.n, p.x, p.z, { village: p });
    P('N0', 25, -1500); P('N1', 50, -1830); P('E1', 1720, -40); P('S1', 110, 1700); P('W1', -1700, 60);
    P('NE', 1350, -1180); P('SE', 1230, 1080); P('SW', -1150, 1420); P('NW', -1130, -1420);
    P('pass', 980, -3980); P('kreuz', 2150, -3350); P('berg', 3350, -1450); P('see', -2150, -2900); P('sued', 1500, 2650); P('west', -3000, 1600); P('ried', -1950, 1750);
    P('race', 2350, 1520); P('gew1', 1750, -900); P('gew2', 1900, -1480);
    const E = (a, b, t, mid, name, o) => { const A = typeof a === 'string' ? N[a] : a, B = typeof b === 'string' ? N[b] : b; return this.edge(A, B, t, spline([[A.x, A.z], ...mid, [B.x, B.z]], 11), { name, ...o }); };
    E(out(24), 'N0', 'land', [], 'B 27'); E('N0', 'N1', 'land', [[36, -1640]], 'B 27'); E(out(0), 'E1', 'land', [[1560, -30]], 'B 10'); E(out(8), 'S1', 'land', [[112, 1550]], 'B 27'); E(out(16), 'W1', 'land', [[-1550, 45]], 'B 10');
    E('N1', 'Waldhausen', 'land', [[45, -2100], [130, -2430]], 'B 27', { main: 1 });
    E('E1', 'Birkenau', 'land', [[1950, 10], [2450, 60], [3000, 150]], 'B 10', { main: 1 });
    E('S1', 'Seeheim', 'land', [[95, 1950], [60, 2350], [160, 2900]], 'B 27', { main: 1 });
    E('W1', 'Auenheim', 'land', [[-2050, 90], [-2450, 40], [-3000, 60]], 'B 10', { main: 1 });
    // Bergstraße mit Serpentinen
    E('Waldhausen', 'pass', 'land', [[470, -3040], [300, -3230], [560, -3330], [830, -3290], [900, -3430], [620, -3520], [390, -3600], [450, -3750], [760, -3770], [900, -3860]], 'L 1080 Bergstraße', { serp: 1 });
    E('pass', 'kreuz', 'land', [[1250, -4080], [1480, -3930], [1430, -3700], [1700, -3560], [1950, -3580]], 'L 1080 Bergstraße', { serp: 1 });
    E('kreuz', 'Steinach', 'land', [[2420, -3150], [2600, -2900]], 'L 1080');
    E('Steinach', 'berg', 'land', [[3000, -2300], [3150, -1900]], 'L 1150'); E('berg', 'Birkenau', 'land', [[3550, -1000], [3420, -500]], 'L 1150');
    E('Birkenau', 'Seedorf', 'land', [[3650, 800], [3350, 1500], [3250, 2200], [2850, 2750]], 'L 1150');
    E('Seedorf', 'sued', 'land', [[2250, 3150], [1850, 2850]], 'Uferstraße'); E('sued', 'Seeheim', 'land', [[1150, 2850], [900, 3250], [500, 3400]], 'Uferstraße');
    E('Seeheim', 'Fischbach', 'land', [[-300, 3500], [-900, 3480], [-1500, 3300], [-2050, 3250]], 'Uferstraße');
    E('Fischbach', 'west', 'land', [[-2850, 2700], [-2750, 2150]], 'L 1200'); E('west', 'Auenheim', 'land', [[-3350, 1150], [-3300, 600]], 'L 1200');
    E('Auenheim', 'Talheim', 'land', [[-3700, -400], [-3450, -1000], [-3550, -1550]], 'L 1200');
    E('Talheim', 'see', 'land', [[-2950, -2500], [-2650, -2800]], 'Seestraße'); E('see', 'Waldhausen', 'land', [[-1550, -3030], [-950, -2900], [-500, -3000], [0, -2820]], 'Seestraße');
    // Kreisstraßen und Stadtrand
    E(out(28), 'NE', 'stadt', [[1300, -950]], 'Industriestraße', { rural: 1 }); E('NE', 'gew1', 'stadt', [[1560, -1050]], 'Industriestraße', { rural: 1, ind: 1 }); E('gew1', 'gew2', 'stadt', [[1890, -1180]], 'Hafenstraße', { rural: 1, ind: 1 }); E('gew2', 'NE', 'stadt', [[1812, -1548], [1716, -1590], [1660, -1552], [1604, -1462], [1530, -1360], [1430, -1262]], 'Werkstraße', { rural: 1, ind: 1 });
    E('gew2', 'Steinach', 'kreis', [[2150, -1800], [2400, -2250]], 'K 7001'); E('E1', 'gew1', 'kreis', [[1800, -320], [1820, -640]], 'K 7002');
    E(out(4), 'SE', 'stadt', [[1110, 1070]], 'Südostallee', { rural: 1 }); E('SE', 'race', 'kreis', [[1500, 1330], [1850, 1400]], 'Am Motodrom'); E('SE', 'S1', 'kreis', [[1080, 1400], [620, 1630]], 'K 7003'); E('race', 'sued', 'kreis', [[2420, 1900], [2000, 2350]], 'K 7004'); E('SE', 'E1', 'kreis', [[1450, 820], [1640, 400]], 'K 7005');
    E(out(12), 'SW', 'stadt', [[-1110, 1240]], 'Flussstraße', { rural: 1 }); E('SW', 'S1', 'kreis', [[-800, 1640], [-350, 1665]], 'K 7006'); E('SW', 'ried', 'kreis', [[-1550, 1610]], 'K 7006'); E('ried', 'Fischbach', 'kreis', [[-2100, 2200], [-2450, 2700]], 'K 7006'); E('ried', 'W1', 'kreis', [[-2000, 1640], [-1980, 1535], [-1884, 1462], [-1852, 1350], [-1862, 1190], [-1825, 1060], [-1720, 950], [-1678, 820], [-1715, 640], [-1745, 420]], 'K 7007');
    E(out(20), 'NW', 'stadt', [[-1075, -1220]], 'Klinikstraße', { rural: 1 }); E('NW', 'N0', 'kreis', [[-700, -1560], [-300, -1540]], 'K 7008'); E('NW', 'W1', 'kreis', [[-1480, -1200], [-1700, -800], [-1790, -350]], 'K 7009');
    // Feldwege: hängen an Landstraßen, enden im Feld oder verbinden Orte
    const F = (a, b, mid) => { const A = this.splitAt(...a), B = b.length === 2 ? this.splitAt(...b) : this.node(b[0], b[1], { end: 1 }); this.edge(A, B, 'feld', spline([[A.x, A.z], ...mid, [B.x, B.z]], 10), { name: 'Feldweg' }); };
    F([-3350, 1150], [-2800, 45], [[-3150, 850], [-2850, 950], [-2680, 640], [-2740, 330]]);
    F([-2750, 2150], [-1950, 1750], [[-2500, 1900], [-2250, 1950]]);
    F([-2850, 2700], [-3900, 2350, 1], [[-3200, 2850], [-3500, 2500]]);
    F([-3700, -400], [-2700, 45], [[-3250, -500], [-2950, -300], [-2780, -420], [-2690, -200]]);
    F([3350, 1500], [2900, 130], [[3260, 1200], [3180, 780], [2980, 430]]);
    F([3250, 2200], [3900, 1300, 1], [[3600, 2100], [3950, 1750]]);
    F([3150, -1900], [2300, -2050], [[2900, -1700], [2600, -1850]]);
    F([3350, -1450], [3000, -900, 1], [[3150, -1350], [2900, -1250], [3050, -1080]]);
    F([900, 1530], [1290, 1690, 1], [[985, 1640], [1130, 1712]]);
    F([-300, 3500], [110, 2650], [[-350, 3150], [-150, 2830]]);
    F([-1550, -3030], [-600, -3900, 1], [[-1400, -3350], [-1050, -3400], [-900, -3700]]);
    F([830, -3290], [1700, -3560], [[1050, -3100], [1350, -3200], [1500, -3400]]);
    F([1850, 2850], [2850, 2750], [[2050, 2500], [2360, 2490], [2600, 2440], [2760, 2560]]);
    // Strand, Skigebiet, Panoramastraße mit Tunneln
    { const A = this.splitAt(560, 3385), B = this.splitAt(1150, 2850); P('bad', 620, 3796); P('bad2', 1540, 3796); E(A, 'bad', 'land', [[640, 3520], [560, 3680]], 'Strandallee'); E('bad', 'bad2', 'stadt', [[900, 3793], [1250, 3793]], 'Strandpromenade', { rural: 1 }); E('bad2', B, 'land', [[1650, 3640], [1590, 3330], [1350, 3050]], 'Strandallee'); }
    { const A = this.splitAt(-2790, -2660), B = this.splitAt(-2330, -2885); E(A, B, 'land', [[-2790, -2850], [-2700, -3005], [-2590, -3034], [-2440, -3020], [-2345, -2960]], 'Skistraße'); }
    { const B = this.splitAt(-1650, -3010); E('pass', B, 'land', [[760, -4085], [420, -4060], [120, -3950], [-180, -3960], [-480, -4070], [-820, -4080], [-1130, -3960], [-1330, -3780], [-1420, -3570], [-1600, -3390], [-1690, -3200]], 'L 1085 Panoramastraße', { serp: 1 }); }
    // Dorfstraßen
    PLACES.filter(p => !p.city).forEach((p, i) => bauDorf(this, p, i));
    // Rennstrecke
    const rs = this.nodes.find(n => n.x === 2350 && n.z === 1520), ra = this.node(2540, 1490), rp = [[2540, 1490], [2570, 1280], [2620, 950], [2750, 800], [2950, 860], [2970, 1060], [2830, 1180], [2850, 1330], [3050, 1390], [3230, 1520], [3170, 1740], [2910, 1800], [2790, 1680], [2670, 1740], [2570, 1700]];
    this.edge(ra, ra, 'race', spline(rp, 9, true), { name: 'Motodrom' }); this.edge(rs, ra, 'zone', spline([[rs.x, rs.z], [2440, 1515], [ra.x, ra.z]], 9), { name: 'Einfahrt Motodrom', rural: 1 });
    // Zufahrt Testgelände
    { const A = this.splitAt(1500, 1330), B = this.node(PAD.x - 60, PAD.z + PAD.hz - 2, { end: 1, pad: 1 }); this.edge(A, B, 'zone', spline([[A.x, A.z], [B.x, B.z]], 9), { name: 'Testgelände', rural: 1 }); }
    { const A = this.splitAt(620, 1630), B = this.node(622, 1772, { end: 1, platz: 1 }); this.edge(A, B, 'stadt', spline([[A.x, A.z], [628, 1700], [B.x, B.z]], 9), { name: 'Bahnhofsallee', rural: 1 }); }
    plaetzeBau(this, spline); gleisBau(this, spline); this.autobahn(); this.tunnelSetzen();
  }
  // Abschnitte zwischen zwei Stellen einer Straße als Tunnel: feste Deckhöhe entlang der Grundhöhe, darüber bleibt der Berg stehen
  tunnelSetzen() {
    for (const [n, x0, z0, x1, z1] of TUNNEL) { let b = null; for (const e of this.edges) { if (e.dead || e.city || e.type !== 'land') continue; const f = (x, z) => { let i = 0, d = 1e9; e.p.forEach((p, k) => { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; i = k; } }); return [d, i]; }, a = f(x0, z0), c = f(x1, z1), d = a[0] + c[0]; if (!b || d < b.d) b = { d, e, i: Math.min(a[1], c[1]), j: Math.max(a[1], c[1]) }; } if (!b || b.d > 90 || b.j - b.i < 4) { console.warn('Tunnel fehlt', n, b && b.d); continue; } const e = b.e; (e.tu = e.tu || []).push([b.i, b.j]); (e.tuN = e.tuN || []).push(`${n}  ${Math.round((e.s[b.j] - e.s[b.i]) / 10) * 10} m`); e.deck = e.deck || e.p.map(() => NaN); for (let i = Math.max(0, b.i - 3); i <= Math.min(e.p.length - 1, b.j + 3); i++) e.deck[i] = this.S(e.p[i][0], e.p[i][1]); } tunnelBau(this); const N = []; for (const e of this.tuE) N.push(...e.tuN); this.schild = new Map([...N, ...TAFELN].map((n, i) => [n, i]));
  }
  schilder(THREE, hi) { // Namenstafeln in einem gemeinsamen Bild (8 × 64 Felder)
    const S = hi ? 3072 : 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), w = S / 8, h = S / 64; g.fillStyle = '#1b3f8f'; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
    this.schild.forEach((i, n) => { const x = (i % 8) * w, y = Math.floor(i / 8) * h; g.strokeStyle = '#f4f4f0'; g.lineWidth = S / 1024; g.strokeRect(x + S / 600, y + S / 600, w - S / 300, h - S / 300); g.fillStyle = '#f8f8f4'; let f = h * 0.62; do { g.font = `600 ${f}px "DIN 1451","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif`; f *= 0.95; } while (g.measureText(n).width > w * 0.9 && f > 6); g.fillText(n, x + w / 2, y + h * 0.54); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.schildTex = new THREE.MeshLambertMaterial({ map: t });
  }
  // Straße an der Stelle nahe (x,z) teilen und Knoten einsetzen
  splitAt(x, z) {
    let be = null, bi = 0, bd = 1e9;
    for (const e of this.edges) if (!e.city && !e.dead && e.type !== 'auto' && e.type !== 'race' && e.type !== 'feld' && e.type !== 'bahn' && e.type !== 'tramg') for (let i = 0; i < e.p.length; i++) { const d = Math.hypot(e.p[i][0] - x, e.p[i][1] - z); if (d < bd) { bd = d; be = e; bi = i; } }
    const e = be, last = e.p.length - 1;
    if (bi < 5) return this.nodes[e.a]; if (bi > last - 5) return this.nodes[e.b];
    const n = this.node(e.p[bi][0], e.p[bi][1]), { name, main, serp, rural, dorf, ind } = e, o = { name, main, serp, rural, dorf, ind }, A = this.nodes[e.a], B = this.nodes[e.b];
    e.dead = 1; A.e.splice(A.e.indexOf(e.id), 1); B.e.splice(B.e.indexOf(e.id), 1);
    this.edge(A, n, e.type, e.p.slice(0, bi + 1), o); this.edge(n, B, e.type, e.p.slice(bi), o); return n;
  }
  autobahn() {
    const C = []; for (let i = 0; i < 28; i++) { const a = i * TAU / 28, c = Math.cos(a), s = Math.sin(a), rx = 2330, rz = s < 0 ? 2020 : 2230, k = 1 + 0.035 * Math.sin(3 * a + 1) + 0.02 * Math.sin(7 * a); C.push([60 + rx * k * Math.sign(c) * Math.pow(Math.abs(c), 0.8), 40 + rz * k * Math.sign(s) * Math.pow(Math.abs(s), 0.8)]); }
    const mid = spline(C, 12, true); mid.pop(); const n = mid.length, off = (d) => mid.map((p, i) => { const a = mid[(i + n - 1) % n], b = mid[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [p[0] - dz / l * d, p[1] + dx / l * d]; });
    this.abMid = mid;
    this.dual(mid, off, true, 'A 85', c => c.e.main && ['B 27', 'B 10'].includes(c.e.name), ['Falkenstadt-Nord', 'Falkenstadt-Ost', 'Falkenstadt-Süd', 'Falkenstadt-West']);
  }
  // zweibahnige Straße mit Überführungen und Anschlussstellen
  dual(mid, off, ring, name, isAS, names, up = 6.5) {
    const n = mid.length;
    // Kreuzungen mit anderen Straßen → Autobahn als Überführung
    const cross = [];
    for (const e of this.edges) if (!e.dead && !e.city) for (let i = 1; i < e.p.length; i++) {
      const a = e.p[i - 1], b = e.p[i];
      for (let k = 0; k < (ring ? n : n - 1); k++) { const c = mid[k], d = mid[(k + 1) % n]; if (Math.abs(c[0] - a[0]) + Math.abs(c[1] - a[1]) > 40) continue; const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-6) continue; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den; if (t >= 0 && t < 1 && u >= 0 && u < 1) cross.push({ e, k, u, x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t) }); }
    }
    const step = 12, dyA = new Float32Array(n);
    for (let i = 0; i < n; i++) for (const c of cross) { let d = Math.abs(i - c.k - c.u); if (ring) d = Math.min(d, n - d); d *= step; dyA[i] = Math.max(dyA[i], (c.e.type === 'bahn' ? up + 0.9 : up) * smooth(ring ? 335 : 260, 32, d)); }
    this.cross = (this.cross || []).concat(cross); for (const c of cross) { c.mid = mid; c.i = c.k + c.u; }
    const mk = (d, rev) => { let p = off(d), dy = Array.from(dyA); if (rev) { p.reverse(); dy.reverse(); } if (ring) { p.push(p[0].slice()); dy.push(dy[0]); } const nd = this.node(p[0][0], p[0][1], { auto: 1 }), ne = ring ? nd : this.node(p[n - 1][0], p[n - 1][1], { auto: 1 }), e = this.edge(nd, ne, 'auto', p, { name, outer: ring ? d > 0 : 1 }); if (!ring) e.limit = 120; e.dy.set(dy); return e; };
    // Rechtsverkehr: Fahrbahn liegt rechts der Mittellinie in Fahrtrichtung
    const A = mk(7.6, false), B = mk(-7.6, true); this.ab = [A, B];
    // Anschlussstellen
    let k = 0;
    for (const c of cross.filter(isAS)) {
      c.as = names[k++];
      const ms = (i, o) => { const m = Math.floor(i), p = mid[((m % n) + n) % n], q = mid[(((m + 1) % n) + n) % n], f = i - m, a = mid[(((m - 1) % n) + n) % n], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz); return [lerp(p[0], q[0], f) - dz / l * o, lerp(p[1], q[1], f) + dx / l * o]; };
      const i0 = c.k + c.u, st = v => v / step;
      for (const sd of [1, -1]) { // sd = 1: Fahrbahn A (rechts der Mittellinie), Fahrtrichtung +i
        const target = ms(i0, sd * 62), nd = this.splitAt(target[0], target[1]); nd.ramp = 1; nd.as = c.as;
        const F = (v, o) => ms(i0 + sd * st(v), sd * o);
        const inP = spline([F(-420, 14.2), F(-340, 16.2), F(-250, 22), F(-150, 36), F(-60, 54), [nd.x, nd.z]], 10), outP = spline([[nd.x, nd.z], F(60, 54), F(150, 36), F(250, 22), F(340, 16.2), F(420, 14.2)], 10);
        const a = this.node(inP[0][0], inP[0][1], { merge: 1 }), b = this.node(outP[outP.length - 1][0], outP[outP.length - 1][1], { merge: 1 });
        this.edge(a, nd, 'ramp', inP, { name: 'Ausfahrt ' + c.as, exit: 1 }); this.edge(nd, b, 'ramp', outP, { name: 'Auffahrt ' + name, entry: 1 });
      }
    }
    for (const c of cross) this.crossings.push({ x: c.x, z: c.z, i: c.k + c.u, hw: c.e.T.hw, w: Math.max(c.e.T.hw + 2.7, breit(c.e)), pl: achse(c.e, c.x, c.z), mid, up: c.e.type === 'bahn' ? up + 0.9 : up, halb: 14.3 }); // pl: Achse der unterführten Straße, w: halbe lichte Weite
  }

  // ---- Kreuzungen: Fahrbahnränder verschneiden, Vorrang festlegen
  finishNodes() {
    this.edges = this.edges.filter(e => !e.dead); this.edges.forEach((e, i) => { e.id = i; });
    for (const n of this.nodes) n.e = []; for (const e of this.edges) { this.nodes[e.a].e.push(e.id); if (e.a !== e.b) this.nodes[e.b].e.push(e.id); }
    for (const n of this.nodes) {
      if (!n.e.length || n.auto) continue;
      n.arms = []; for (const id of n.e) { const e = this.edges[id]; for (const end of e.a === e.b ? [0, 1] : [e.a === n.id ? 0 : 1]) { const q = this.at(e, end ? e.len - 9 : 9); n.arms.push({ e, end, a: Math.atan2(q.z - n.z, q.x - n.x) }); } }
      n.arms.sort((p, q) => p.a - q.a); const k = n.arms.length;
      if (k > 1 && !n.merge) for (let i = 0; i < k; i++) {
        const A = n.arms[i]; let t = 2.5;
        for (const B of [n.arms[(i + 1) % k], n.arms[(i + k - 1) % k]]) { let f = Math.abs(A.a - B.a); if (f > Math.PI) f = TAU - f; const s = Math.max(0.35, Math.sin(Math.min(f, Math.PI - 0.01))); if (f < 2.7) t = Math.max(t, (B.e.T.hw + A.e.T.hw * Math.cos(f)) / s + (A.e.city ? 3.5 : 6)); }
        t = Math.min(t, A.e.len * 0.42, 34); A.t = t; if (A.end) A.e.tb = t; else A.e.ta = t;
      }
      // Regelung
      const act = n.arms.filter(a => a.e.type !== 'feld' && a.e.type !== 'race'), pr = act.map(a => a.e.T.prio), mx = Math.max(...pr), big = act.filter(a => a.e.T.prio >= 6).length;
      if (act.length < 3 || n.merge) n.ctl = 'none';
      else if (n.city && big >= 3 && act.some(a => a.e.type === 'haupt') || (!n.city && n.ramp)) n.ctl = 'signal';
      else if (n.city && big >= 4) n.ctl = 'signal';
      else if (Math.min(...pr) === mx && (n.city || n.village)) n.ctl = 'rvl'; // rechts vor links
      else n.ctl = 'prio';
      for (const a of n.arms) { a.yield = n.ctl === 'prio' && a.e.T.prio < mx || a.e.type === 'feld' || a.e.type === 'race'; }
      if (n.ctl === 'prio' && !n.arms.some(a => a.yield && a.e.type !== 'feld')) { const b = act.slice().sort((p, q) => (q.e.main ? 1 : 0) - (p.e.main ? 1 : 0)); // gleicher Rang: durchgehende Straße hat Vorfahrt
        let best = null; for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { let f = Math.abs(act[i].a - act[j].a); if (f > Math.PI) f = TAU - f; const s = f + (act[i].e.name === act[j].e.name ? 1 : 0); if (!best || s > best.s) best = { s, i, j }; } act.forEach((a, i) => { if (i !== best.i && i !== best.j) a.yield = true; }); }
      if (n.ctl === 'signal') { // zwei Phasengruppen nach Richtung
        const a0 = act[0].a; for (const a of n.arms) { let f = Math.abs(Math.atan2(Math.sin(a.a - a0), Math.cos(a.a - a0))); a.g = f < 0.8 || f > 2.35 ? 0 : 1; } n.off = hash2(n.id, 5) * 40;
      }
    }
  }
  // Punkt auf Kante bei Bogenlänge s
  at(e, s, o = {}) {
    s = clamp(s, 0, e.len); let i = Math.min(e.p.length - 2, Math.floor(s / e.len * (e.p.length - 1))); while (i > 0 && e.s[i] > s) i--; while (i < e.p.length - 2 && e.s[i + 1] < s) i++;
    const a = e.p[i], b = e.p[i + 1], L = e.s[i + 1] - e.s[i] || 1, t = (s - e.s[i]) / L; o.x = lerp(a[0], b[0], t); o.z = lerp(a[1], b[1], t); o.dx = (b[0] - a[0]) / L; o.dz = (b[1] - a[1]) / L; o.dy = lerp(e.dy[i], e.dy[i + 1], t); o.i = i; o.dk = undefined; if (e.deck && e.deck[i] === e.deck[i] && e.deck[i + 1] === e.deck[i + 1]) { o.dk = lerp(e.deck[i], e.deck[i + 1], t); o.dy = o.dk - this.S(o.x, o.z); }
    // Richtung zwischen den Stücken überblenden
    const q = t < 0.5 ? e.p[Math.max(0, i - 1)] : e.p[Math.min(e.p.length - 1, i + 2)], w = Math.abs(t - 0.5); if (w > 0) { let ex = t < 0.5 ? a[0] - q[0] : q[0] - b[0], ez = t < 0.5 ? a[1] - q[1] : q[1] - b[1]; const l = Math.hypot(ex, ez); if (l > 0.1) { o.dx = lerp(o.dx, ex / l, w); o.dz = lerp(o.dz, ez / l, w); const m = Math.hypot(o.dx, o.dz); o.dx /= m; o.dz /= m; } }
    return o;
  }
  laneOff(e, dir, k) { const T = e.T; if (e.type === 'auto') return k ? -2.75 : 1.0; if (T.one) return 0; return (T.lanes === 2 ? 0.25 : 0.05) + T.lw * (T.lanes - k - 0.5); } // k = 0: rechte Spur

  index() {
    const add = (k, v) => { let c = this.cells.get(k); if (!c) this.cells.set(k, c = { s: [], j: [] }); return v === undefined ? c : c; };
    this.segs = [];
    for (const e of this.edges) for (let i = 0; i < e.p.length - 1; i++) {
      const a = e.p[i], b = e.p[i + 1], pad = e.T.hw + (ORT ? 6 : 14) + Math.max(e.dy[i], e.dy[i + 1]) * 1.6, id = this.segs.length, K = e.deck && e.deck[i] === e.deck[i] && e.deck[i + 1] === e.deck[i + 1]; this.segs.push({ e, i, tu: e.tu ? e.tu.some(t => i >= t[0] && i < t[1]) ? 1 : K ? e.tu.some(t => i >= t[0] - 6 && i < t[1] + 6) ? 2 : 0 : 0 : 0, k0: K ? e.deck[i] : undefined, k1: K ? e.deck[i + 1] : 0, tun: e.tun && e.tun.some(t => i >= t[0] && i < t[1]) ? 1 : 0, ax: a[0], az: a[1], dx: b[0] - a[0], dz: b[1] - a[1], L2: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, y0: e.dy[i], y1: e.dy[i + 1], m0: 0, m1: 0 }); if (e.type === 'auto' || e.type === 'bahn') { const g = this.segs[id], D = e.dy, m = D.length - 1, w = e.a === e.b ? k => D[(k + m) % m] : k => D[clamp(k, 0, m)]; g.m0 = (w(i + 1) - w(i - 1)) / 2; g.m1 = (w(i + 2) - w(i)) / 2; }
      const x0 = Math.floor((Math.min(a[0], b[0]) - pad) / SEG), x1 = Math.floor((Math.max(a[0], b[0]) + pad) / SEG), z0 = Math.floor((Math.min(a[1], b[1]) - pad) / SEG), z1 = Math.floor((Math.max(a[1], b[1]) + pad) / SEG);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) add(z * 4096 + x).s.push(this.segs[id]);
    }
    for (const n of this.nodes) if (n.arms && n.arms.length > 1 && !n.merge) {
      n.poly = this.junction(n); let R = 0; for (const p of n.poly) R = Math.max(R, Math.hypot(p[0] - n.x, p[1] - n.z)); n.R = R; n.mat = n.arms.every(a => a.e.T.mat === M.cobble) ? M.cobble : n.arms.every(a => a.e.T.mat === M.dirt) ? M.dirt : M.asphalt;
      for (let z = Math.floor((n.z - R - 2) / SEG); z <= Math.floor((n.z + R + 2) / SEG); z++) for (let x = Math.floor((n.x - R - 2) / SEG); x <= Math.floor((n.x + R + 2) / SEG); x++) add(z * 4096 + x).j.push(n);
    }
  }
  // Umriss der Kreuzungsfläche mit ausgerundeten Ecken
  junction(n) {
    const pts = [], k = n.arms.length, c = n.arms.map(A => { const q = this.at(A.e, A.end ? A.e.len - A.t : A.t), s = A.end ? -1 : 1, dx = q.dx * s, dz = q.dz * s, h = A.e.T.hw; A.px = q.x; A.pz = q.z; A.dx = dx; A.dz = dz; return { r: [q.x - dz * h, q.z + dx * h], l: [q.x + dz * h, q.z - dx * h], dx, dz }; }); // r: in Fahrtrichtung vom Knoten weg gesehen im Uhrzeigersinn
    for (let i = 0; i < k; i++) {
      const A = c[i], B = c[(i + 1) % k]; pts.push([A.l[0], A.l[1]]); pts.push([A.r[0], A.r[1]]);
      // Ecke zwischen A (rechte Seite) und B (linke Seite)
      const den = A.dx * B.dz - A.dz * B.dx, x = B.l[0] - A.r[0], z = B.l[1] - A.r[1]; let q; if (Math.abs(den) > 0.25) { const t = (x * B.dz - z * B.dx) / den, u = (x * A.dz - z * A.dx) / den; if (t < 1 && u < 1 && t > -60 && u > -60) q = [A.r[0] + A.dx * t, A.r[1] + A.dz * t]; } if (!q) q = [(A.r[0] + B.l[0]) / 2, (A.r[1] + B.l[1]) / 2];
      n.arms[i].cs = pts.length; for (const t of [0.2, 0.4, 0.6, 0.8]) pts.push([lerp(lerp(A.r[0], q[0], t), lerp(q[0], B.l[0], t), t), lerp(lerp(A.r[1], q[1], t), lerp(q[1], B.l[1], t), t)]);
    }
    return pts;
  }
  inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

  distField() { // grober Abstand zu Straßen (16 m), steuert die Einebnung des Geländes
    const n = this.dn = 2 * HALF / 16 + 1, d = 16, o = -HALF; this.dg = new Float32Array(n * n).fill(400);
    for (const e of this.edges) { const k = e.type === 'feld' ? 2.4 : e.type === 'race' ? 1 : e.serp ? 1.7 : 1; for (let i = 0; i < e.p.length; i++) { if (e.tuE === undefined) e.tuE = !ORT && e.tu ? 1 : 0; if (e.tuE && e.tu.some(t => i > t[0] + 1 && i < t[1] - 1)) continue; const [x, z] = e.p[i], ci = Math.round((x - o) / d), cj = Math.round((z - o) / d); for (let b = Math.max(0, cj - 9); b <= Math.min(n - 1, cj + 9); b++) for (let a = Math.max(0, ci - 9); a <= Math.min(n - 1, ci + 9); a++) { const q = Math.max(0, (Math.hypot(o + a * d - x, o + b * d - z) - e.T.hw - 2)) * k; if (q < this.dg[b * n + a]) this.dg[b * n + a] = q; } } }
  }
  roadDist(x, z) { const n = this.dn, u = clamp((x + HALF) / 16, 0, n - 1.01), v = clamp((z + HALF) / 16, 0, n - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, g = this.dg, k = j * n + i; return lerp(lerp(g[k], g[k + 1], a), lerp(g[k + n], g[k + n + 1], a), b); }

  // ---- Bodennutzung
  zones() { this.vill = PLACES.filter(p => !p.city); }
  inCity(x, z) { return this.grund ? this.grund.an(x, z) > 0 : false; }
  block(x, z) { const k = this.grund ? this.grund.an(x, z) : 0; return k && k < 65535 ? this.fl[k - 1] : null; } // Häuserblock an dieser Stelle
  forest(x, z) { // 0..1 Walddichte
    const mN = smooth(-2500, -3300, z), e = smooth(1700, 3000, x) * smooth(-300, -900, z); let f = fbm(x / 620 + 40, z / 620, 3) * 1.5 + mN * 0.75 + e * 0.35 - 0.12 - smooth(3400, 3900, z);
    { const u = umriss(x, z); if (u < 120) f -= 1; } for (const p of this.vill) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 90) f -= 1; }
    if (this.pZell) { if (platzAn(this, x, z, 14) || steinAbstand(this, x, z) < 78) f -= 2; const b = this.band.nah(x, z); if (b && Math.abs(b[1]) < 31) f -= 2; }
    if (z < -2940) f += skiWald(this, x, z); else if (z > 3600) { if (Math.abs(x - INSEL.x) < 120 && z > 4200) f = 1.1 - Math.hypot(x - INSEL.x, z - INSEL.z) / 70; else if (x > STRAND.x0 - 120 && x < STRAND.x1 + 120 && z > 3740) f = -1; }
    f -= smooth(760, 420, Math.hypot(x - 2880, z - 1300)); f -= 2 * smooth(330, 230, Math.hypot(x - PAD.x, z - PAD.z)); f -= smooth(620, 380, Math.hypot(x - 1650, z + 1200));
    return clamp(f * 3.2, 0, 1);
  }
  // Höhe des freien Geländes (ohne Straße)
  T(x, z) {
    const dR = this.roadDist(x, z), s = this.S(x, z), m = smooth(9, 150, dR); let h = s - 0.32;
    if (m > 0) {
      const mN = smooth(-2300, -3900, z), mE = smooth(2300, 3700, x) * smooth(600, -500, z);
      let d = 5 * noise(x / 210 + 7, z / 210) + 2.2 * noise(x / 83, z / 83) + 0.7 * noise(x / 31, z / 31);
      d *= 0.75 + mE + mN;
      const pk = smooth(420, 80, Math.hypot(x - 2900, z + 1050)); // Geländepark: Kuppen und Mulden
      d += pk * (3.4 * noise(x / 26, z / 26) + 5 * noise(x / 60, z / 60) + 1.2 * noise(x / 13, z / 13));
      if (mN > 0) { const r = 1 - Math.abs(noise(x / 520 + 11, z / 520)), r2 = 1 - Math.abs(noise(x / 210, z / 210 + 5)); d += mN * (150 * r * r * r + 45 * r2 * r2 - 40); }
      if (mE > 0) d += mE * 38 * Math.max(0, noise(x / 420, z / 420) + 0.35);
      h += d * m;
    }
    const rd = this.riverDist(x, z); if (rd < 300) { const w = 34 + 8 * noise(x / 90, z / 90), h0 = h; h = Math.min(h, lerp(-4.2, h, smooth(w - 16, w + 34, rd))); if (rd < 120 && this.netz) { const u = smooth(34, 4, umriss(x, z)); if (u > 0) h = lerp(h, rd < MAUER + 9 ? -4.2 : Math.min(h0, s - 0.32), u); } }
    if (z < -1500 && x < -900) { const l = this.lakeDist(x, z); if (l < 90) h = Math.min(h, lerp(-9, h, smooth(-60, 60, l))); }
    if (!ORT) { if (z > 3700) h = strandHoehe(this, x, z, h); else if (z < -1700) { if (z < -2975) { const k = skiHoehe(this, x, z, h); h = k === h ? h : lerp(Math.min(h, s - 0.32), k, smooth(5, 42, dR)); } h = tunnelBerg(this, x, z, h); } }
    const px = Math.abs(x - PAD.x) - PAD.hx, pz = Math.abs(z - PAD.z) - PAD.hz, pd = Math.max(px, pz); if (pd < 40) h = lerp(s - 0.3, h, smooth(8, 40, pd)); if (!ORT) for (const p of PLATZ) { const d = Math.max(Math.abs(x - p.x) - p.hx, Math.abs(z - p.z) - p.hz); if (d < 60) h = lerp(s - 0.3, h, smooth(12, 60, d)); }
    if (h < s - 1 && rd > MAUER + 9 && this.inCity(x, z)) h = s - 0.32; if (this.pZell) h = platzHoehe(this, x, z, h, s);
    return h;
  }
  // Höhenraster eines Kartenstücks (wird von Physik und Grafik gemeinsam benutzt)
  heights(ci, cj) {
    const k = cj * 64 + ci; let g = this.hc.get(k); if (g) return g;
    if (this.hc.size > 260) { let i = 0; for (const q of this.hc.keys()) { this.hc.delete(q); if (++i > 60) break; } }
    g = new Float32Array((GN + 1) * (GN + 1)); const x0 = -HALF + ci * CH, z0 = -HALF + cj * CH; for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) g[j * (GN + 1) + i] = this.T(x0 + i * CELL, z0 + j * CELL); if (this.segs) this.senke(g, 1, this.proben(ci, cj), 0.05); this.hc.set(k, g); return g;
  }
  // Fahrbahnen, Gehwege und Kreuzungsflächen eines Kartenstücks als Punkte (x, z, Höhe); das Gelände muss überall darunter bleiben
  proben(ci, cj) {
    const K = cj * 64 + ci; if (this.pbK === K) return this.pb; const R = 4 * CELL, x0 = -HALF + ci * CH, z0 = -HALF + cj * CH, L = [], st = this.pbS = (this.pbS || 0) + 1, dl = CELL * 0.45, J = new Set(), rein = (x, z) => x > x0 - R && z > z0 - R && x < x0 + CH + R && z < z0 + CH + R;
    for (let b = Math.floor((z0 - R) / SEG); b <= Math.floor((z0 + CH + R) / SEG); b++) for (let a = Math.floor((x0 - R) / SEG); a <= Math.floor((x0 + CH + R) / SEG); a++) { const c = this.cells.get(b * 4096 + a); if (!c) continue; for (const n of c.j) J.add(n);
      for (const g of c.s) { if (g.pb === st || g.tun || g.tu === 1) continue; g.pb = st; const T = g.e.T, l = Math.sqrt(g.L2), n = Math.max(1, Math.ceil(l / dl)), ux = g.dx / l, uz = g.dz / l, wr = T.hw + (g.e.city ? 0 : gehweg(T, 1)) + 0.4, wl = T.hw + (g.e.city ? 0 : gehweg(T, -1)) + 0.4, m = Math.max(2, Math.ceil((wr + wl) / (CELL * 0.35)));
        for (let i = 0; i <= n; i++) { const t = i / n, X = g.ax + g.dx * t, Z = g.az + g.dz * t; if (!rein(X, Z)) continue; for (let j = 0; j <= m; j++) { const o = -wl + (wl + wr) * j / m, x = X - uz * o, z = Z + ux * o; L.push(x, z, g.k0 !== undefined ? g.k0 + (g.k1 - g.k0) * t : this.S(x, z) + Math.max(0, g.y0 + (g.y1 - g.y0) * t)); } } } }
    for (const n of J) { if (!n.poly || !rein(n.x, n.z)) continue; const e = CELL * 0.4; for (let z = n.z - n.R; z <= n.z + n.R; z += e) for (let x = n.x - n.R; x <= n.x + n.R; x += e) if (this.inPoly(n.poly, x, z)) L.push(x, z, this.S(x, z)); }
    this.pbK = K; return this.pb = Float32Array.from(L, (v, i) => i % 3 === 0 ? (v - x0) / CELL : i % 3 === 1 ? (v - z0) / CELL : v);
  }
  // Geländeraster (Schrittweite st Zellen) so absenken, dass kein Dreieck über eine Fahrbahn ragt
  senke(g, st, P, luft) {
    const N = GN / st, n = N + 1; let offen = true; for (let r = 0; r < 7 && offen; r++) { offen = false; const ende = r === 6;
      for (let q = 0; q < P.length; q += 3) { const u = P[q] / st, v = P[q + 1] / st, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N || j >= N) continue; const a = u - i, b = v - j, k = j * n + i, o = a + b < 1, k0 = o ? k : k + n + 1, k1 = o ? k + 1 : k + n, k2 = o ? k + n : k + 1, w1 = o ? a : 1 - a, w2 = o ? b : 1 - b, w0 = 1 - w1 - w2, d = w0 * g[k0] + w1 * g[k1] + w2 * g[k2] - P[q + 2] + luft; if (d <= 0) continue;
        if (ende) { g[k0] -= d; g[k1] -= d; g[k2] -= d; continue; } if (d > 0.01) offen = true; const f = d / (w0 * w0 + w1 * w1 + w2 * w2); g[k0] -= f * w0; g[k1] -= f * w1; g[k2] -= f * w2; } }
    return g;
  }
  ground(x, z, o) {
    const u = clamp((x + HALF) / CELL, 0, NX * GN - 0.001), v = clamp((z + HALF) / CELL, 0, NC * GN - 0.001), ii = u | 0, jj = v | 0, ci = ii / GN | 0, cj = jj / GN | 0, i = ii - ci * GN, j = jj - cj * GN, a = u - ii, b = v - jj, g = this.heights(ci, cj), k = j * (GN + 1) + i;
    const h00 = g[k], h10 = g[k + 1], h01 = g[k + GN + 1], h11 = g[k + GN + 2]; let gx, gz, h; // Diagonale von 10 nach 01
    if (a + b < 1) { gx = h10 - h00; gz = h01 - h00; h = h00 + gx * a + gz * b; } else { gx = h11 - h01; gz = h11 - h10; h = h11 - gx * (1 - a) - gz * (1 - b); }
    if (o) { gx /= CELL; gz /= CELL; const l = 1 / Math.sqrt(1 + gx * gx + gz * gz); o.nx = -gx * l; o.ny = l; o.nz = -gz * l; } return h;
  }
  // Fahrbahnoberfläche unter Punkt (x, z), höchstens in Höhe y
  surface(x, z, y, o) {
    o.soft = 1; o.tu = 0; if (!ORT && z > 3780 && x > 690 - 30 && x < 1500) { const h = steg(this, x, z); if (h !== null && h <= y - 0.75) { const g = this.ground(x, z); if (h > g) { const a = steg(this, x, z - 0.5) ?? h, b = steg(this, x, z + 0.5) ?? h, k = b - a, l = 1 / Math.sqrt(1 + k * k); o.h = h; o.nx = 0; o.ny = l; o.nz = -k * l; o.mat = M.pave; return o; } } } if (!ORT && z > 3800.6 && z < STRAND.pz - 0.4 && x > 640 && x < 1524) { o.h = this.S(x, z, o) + 0.06; o.mat = M.pave; return o; } if (this.band && this.band.flaeche(x, z, y, o)) return o; const c = this.cells.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); let best = -1e9, mat = -1, ed = 0, bg = null, bs = 0, dk = null, ex = null, exD = 99, exH = 0;
    if (c) {
      const s = this.S(x, z);
      for (const g of c.s) {
        const px = x - g.ax, pz = z - g.az; const tr = (px * g.dx + pz * g.dz) / g.L2; if (tr < -0.35 || tr > 1.35) continue; const t = clamp(tr, 0, 1);
        const d = Math.hypot(px - g.dx * t, pz - g.dz * t), T = g.e.T, over = d - T.hw; let h, m, dy = 0, sl = 0; if (g.tun || g.tu && y > g.k0 + (g.k1 - g.k0) * t + 7) continue; // im Tunnel zählt die Röhre, auf dem Berg das Gelände
        const wk = T.gl === undefined ? T.walk : -px * g.dz + pz * g.dx > 0 ? T.gr : T.gl;
        if (g.k0 !== undefined) { if (over > (wk || 0) + 0.7) { if (g.tu !== 1 || d > 9 || (d > 6.9 || tr < -0.12 || tr > 1.12) && this.ground(x, z) < g.k0 + 7) continue; if (d < exD) { exD = d; ex = g; exH = g.k0 + (g.k1 - g.k0) * tr + 0.1; } continue; /* hinter der Tunnelwand gilt der Boden der Röhre, nicht der Berg darüber */ } h = g.k0 + (g.k1 - g.k0) * tr + (over > 0 ? 0.1 : 0); if (h <= y && (h > best && !(over > 0 && dk && ed <= 0 && h < best + 0.25) || over <= 0 && ed > 0 && h > best - 0.25)) { best = h; mat = over > 0 ? M.pave : T.mat; ed = over; bg = null; dk = g; } continue; }
        if (0) { /* */ } if (g.m0 || g.m1 || g.y0 || g.y1) { const t2 = t * t, t3 = t2 * t; dy = (2 * t3 - 3 * t2 + 1) * g.y0 + (t3 - 2 * t2 + t) * g.m0 + (3 * t2 - 2 * t3) * g.y1 + (t3 - t2) * g.m1; sl = (6 * t2 - 6 * t) * (g.y0 - g.y1) + (3 * t2 - 4 * t + 1) * g.m0 + (3 * t2 - 2 * t) * g.m1; dy += (tr - t) * sl; }
        if (over <= 0) { h = s + dy; m = T.mat; if (T.mat === M.dirt && Math.abs(d - 0.8) > 0.45) m = M.grass; }
        else if (wk && dy < 0.05 && over < wk + 0.5) { h = s + (over < wk ? 0.10 : 0.10 - (over - wk) * 0.4); m = M.pave; }
        else if (dy > 0.05) { if (this.underSpan(x, z)) { if (over > 0.95) continue; h = s + dy + 0.14 * Math.min(1, over / 0.6); if (h <= y && h > best) { best = h; mat = M.pave; ed = over; bg = sl ? g : null; bs = sl; dk = null; } continue; } const e = Math.max(0, over - 1.6) / 1.6; h = s + dy - e; if (h < s - 0.3) continue; m = M.grass; }
        else if (over < 1.5 && !g.e.city) { h = s + dy - 0.32 * over / 1.5; m = M.gravel; } else continue;
        if (h <= y && (h > best && !(over > 0 && mat >= 0 && ed <= 0 && h < best + 0.25) || over <= 0 && ed > 0 && h > best - 0.25)) { best = h; mat = m; ed = over; bg = sl ? g : null; bs = sl; dk = null; }
      }
      if (ex && !dk && exH <= y) { dk = ex; best = exH; mat = M.pave; ed = 1; }
      if (dk) { const l0 = Math.sqrt(dk.L2), k = (dk.k1 - dk.k0) / l0, l = 1 / Math.sqrt(1 + k * k); o.nx = -k * dk.dx / l0 * l; o.ny = l; o.nz = -k * dk.dz / l0 * l; if (best > s - 0.5 || dk.tu) { o.tu = dk.tu; o.h = best; o.mat = mat; return o; } mat = -1; best = -1e9; ed = 0; }
      if (mat < 0 || ed > 0) for (const n of c.j) if (Math.hypot(x - n.x, z - n.z) < n.R && this.inPoly(n.poly, x, z)) { if (s <= y && s >= best - 0.2) { best = s; mat = n.mat; ed = -1; } }
      if (!ORT && (mat < 0 || ed > 0)) for (const n of c.j) if (Math.hypot(x - n.x, z - n.z) < n.R + 1.8) { // Böschung um die Ecken der Kreuzung
        const P = n.poly; let d = 9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], e0 = P[i][0] - a[0], e1 = P[i][1] - a[1], t = clamp(((x - a[0]) * e0 + (z - a[1]) * e1) / (e0 * e0 + e1 * e1 || 1), 0, 1); d = Math.min(d, Math.hypot(a[0] + e0 * t - x, a[1] + e1 * t - z)); } if (d < 1.8 && s - 0.34 * d / 1.8 > best && s - 0.34 * d / 1.8 <= y) { best = s - 0.34 * d / 1.8; mat = M.gravel; ed = 1; bg = null; dk = null; } }
      if (mat >= 0 && ed <= 0) { this.S(x, z, o); const bc = this.bueC && this.bueC.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); if (bc) for (const b of bc) { const h = bueHoehe(b, x, z); if (h > 0) { const e = 0.3, gx = -o.nx / o.ny + (bueHoehe(b, x + e, z) - h) / e, gz = -o.nz / o.ny + (bueHoehe(b, x, z + e) - h) / e, l = 1 / Math.sqrt(1 + gx * gx + gz * gz); if (Math.abs(gx) < 0.25 && Math.abs(gz) < 0.25) { o.nx = -gx * l; o.ny = l; o.nz = -gz * l; } o.h = best + h; o.mat = M.asphalt; return o; } } if (bg) { const gx = -o.nx / o.ny + bs * bg.dx / bg.L2, gz = -o.nz / o.ny + bs * bg.dz / bg.L2, l = 1 / Math.sqrt(1 + gx * gx + gz * gz); o.nx = -gx * l; o.ny = l; o.nz = -gz * l; } o.h = best; o.mat = mat; return o; }
    }
    if (Math.abs(x - PAD.x) < PAD.hx && Math.abs(z - PAD.z) < PAD.hz) { o.h = this.S(x, z, o); o.mat = M.asphalt; return o; }
    if (!ORT) for (const p of PLATZ) if (Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz) { o.h = this.S(x, z, o) + 0.03; o.mat = M.pave; return o; }
    if (this.pZell) { const p = platzAn(this, x, z); if (p) { o.h = this.S(x, z, o) + 0.03; o.mat = p.art === 'bau' || p.kies ? M.gravel : M.asphalt; return o; } }
    if (!ORT && this.rd && y > 5.5) { const d = this.stadtRand(x, z); if (d !== null) { o.h = this.S(x, z, o) + 0.12 - 0.45 * d / 3; o.mat = d < 0.6 ? M.pave : M.gravel; return o; } }
    if (!ORT && this.inCity(x, z) && y > 5.5) { // Gehweg und Hof, Bordstein 12 cm mit kurzer Schräge
      o.h = this.S(x, z, o) + 0.12; o.mat = M.pave; return o;
    }
    let h = this.ground(x, z, o);
    if (!ORT && z < -1500 && this.zufahrt) { const v = vorplatz(this, x, z); if (v !== null && (v > h || this.vorT > -9)) { h = v; const e = 0.4, gx = ((vorplatz(this, x + e, z) ?? v) - (vorplatz(this, x - e, z) ?? v)) / (2 * e), gz = ((vorplatz(this, x, z + e) ?? v) - (vorplatz(this, x, z - e) ?? v)) / (2 * e), l = 1 / Math.sqrt(1 + gx * gx + gz * gz); o.nx = -gx * l; o.ny = l; o.nz = -gz * l; } }
    { const q = this.saum(x, z); if (q !== null && s0(this, x, z) + q > Math.max(h, mat >= 0 ? best : -1e9) && h > this.waterLevel) { best = s0(this, x, z) + q; mat = M.gravel; } }
    if (mat >= 0 && best > h) { this.S(x, z, o); o.h = best; o.mat = mat; return o; }
    o.h = h; o.mat = h < this.waterLevel - 0.15 ? M.water : o.ny < 0.80 ? M.rock : M.grass; if (ORT && this.cls(x, z) === 4) o.mat = M.asphalt; else if (ORT && this.nass && this.nass(x, z)) o.mat = M.water; else if (this.pZell && kahl(this, x, z) > 0.4) o.mat = o.ny < 0.8 ? M.rock : M.gravel; else if (!ORT && z > 3700 && h > -0.15 && sandAn(x, z, h)) o.mat = M.sand; else if (!ORT && z < -2700 && schneeAn(x, z, h) > 0.5 && o.ny > 0.66) o.mat = M.schnee; else if (this.isField(x, z)) o.mat = !ORT && h < 0 ? o.mat : M.dirt; return o;
  }
  // befestigte Flächen laufen mit einer Rampe ins Gelände aus, die Strandallee geht eben in die Promenade über
  saum(x, z) {
    if (ORT) return null; if (x > 640 && x < 1524 && z > 3792.5 && z < 3801) return z < 3799.4 ? -0.03 : -0.03 + 0.09 * (z - 3799.4) / 1.6;
    return saumHoehe(this, x, z, SAUMF);
  }
  // Abstand nach außen vom Gehwegrand des Außenrings, 0 bis 3 m, sonst null
  stadtRand(x, z) {
    if (!this.rdZ) { const Z = this.rdZ = new Map(); for (const r of this.rd) if (r.art === 'aussen') { const q = p => [p[0] + p[2] * p[4], p[1] + p[3] * p[4]], a = q(r.a), b = q(r.b), e = [a[0], a[1], b[0] - a[0], b[1] - a[1], r.a[2] + r.b[2], r.a[3] + r.b[3]]; for (let j = Math.floor((Math.min(a[1], b[1]) - 4) / 32); j <= Math.floor((Math.max(a[1], b[1]) + 4) / 32); j++) for (let i = Math.floor((Math.min(a[0], b[0]) - 4) / 32); i <= Math.floor((Math.max(a[0], b[0]) + 4) / 32); i++) { const k = j * 4096 + i, L = Z.get(k); L ? L.push(e) : Z.set(k, [e]); } } }
    const L = this.rdZ.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (!L) return null; let d = 3, g = 0; for (const e of L) { const px = x - e[0], pz = z - e[1], t = clamp((px * e[2] + pz * e[3]) / (e[2] * e[2] + e[3] * e[3] || 1), 0, 1), u = px - e[2] * t, v = pz - e[3] * t, l = Math.hypot(u, v); if (l < d) { d = l; g = u * e[4] + v * e[5]; } } return d >= 3 ? null : g > 0 ? d : this.inCity(x, z) ? null : 0;
  }
  underSpan(x, z) { return !!this.unter(x, z, 0); }
  // Unterführung an dieser Stelle: Abstand zur Achse der unteren Straße kleiner als die halbe lichte Weite
  unter(x, z, rand) { for (const c of this.crossings) if (Math.abs(x - c.x) + Math.abs(z - c.z) < 90 && this.achsAbstand(c, x, z) < c.w + rand) return c; return null; }
  achsAbstand(c, x, z) { let b = 1e9; const p = c.pl; for (let i = 1; i < p.length; i++) { const a = p[i - 1], dx = p[i][0] - a[0], dz = p[i][1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return b; }
  platzAn(x, z, rand) { return this.pZell ? platzAn(this, x, z, rand) : null; }
  kahl(x, z) { return this.pZell ? kahl(this, x, z) : 0; }
  pi(x, z) { if (Math.abs(x + 2600) > 1060) return 0; const p = piste(this, x, z); return p ? smooth(4, -4, p.d) : 0; }
  // Strand und Schnee: keine Äcker
  karg(x, z, y) { return !ORT && (z > 3700 ? sandAn(x, z, y) || x > STRAND.x0 - 120 && x < STRAND.x1 + 120 && z > 3745 : z < -2700 && schneeAn(x, z, y) > 0.3); }
  isField(x, z) { if (this.roadDist(x, z) < 6 || this.inCity(x, z)) return false; if (this.pZell && (platzAn(this, x, z, 12) || kahl(this, x, z) > 0)) return false; const f = this.field(x, z); return f.k === 1 && this.forest(x, z) < 0.2; }
  field(x, z) { // Flurstücke: verzerrtes Raster, k: 0 Wiese, 1 Acker, 2 Getreide, 3 Raps
    const u = x + 40 * noise(x / 300, z / 300), v = z + 40 * noise(x / 300 + 9, z / 300), a = 0.35, ca = Math.cos(a), sa = Math.sin(a), p = Math.floor((u * ca - v * sa) / 210), q = Math.floor((u * sa + v * ca) / 130), h = hash2(p, q); return { k: h < 0.50 ? 0 : h < 0.70 ? 1 : h < 0.91 ? 2 : 3, h: hash2(p + 91, q) };
  }

  // Gebäuderaster (1 m, ein Bit je Feld): Fußgänger, Autos und Pflanzen fragen damit ab, ob dort ein Haus steht
  hausRaster() {
    const n = 2 * HALF, nx = WB, B = this.hb = new Uint32Array(n * nx >> 5), poly = P => { let z0 = 1e9, z1 = -1e9; for (const p of P) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let j = Math.max(0, Math.floor(z0 + HALF)); j <= Math.min(n - 1, Math.floor(z1 + HALF)); j++) for (const f of [0.02, 0.34, 0.67, 0.98]) { const z = j + f - HALF, X = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] > z) !== (b[1] > z)) X.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.floor(X[q] + HALF)); i <= Math.min(nx - 1, Math.floor(X[q + 1] + HALF)); i++) { const k = j * nx + i; B[k >> 5] |= 1 << (k & 31); } } };
    for (const l of this.lotCh.values()) for (const b of l) { if (b.D) { if (b.st !== 'dach' && !b.df) for (const d of b.D) poly(d.p.map(q => [b.x + q[0], b.z + q[1]])); } else { const C = Math.cos(b.a), S = Math.sin(b.a), w = b.w / 2, d = b.d / 2; poly([[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [b.x + C * u - S * v, b.z + S * u + C * v])); } }
  }
  imHaus(x, z) { // Raster als Vorprüfung, danach der genaue Umriss
    const n = 2 * HALF, i = Math.floor(x + HALF), j = Math.floor(z + HALF); if (i < 0 || j < 0 || i >= WB || j >= n || !this.hb) return false; const k = j * WB + i; if (!(this.hb[k >> 5] >>> (k & 31) & 1)) return false;
    const ci = Math.floor(i / CH), cj = Math.floor(j / CH); for (let b = cj - 1; b <= cj + 1; b++) for (let a = ci - 1; a <= ci + 1; a++) for (const h of this.lotCh.get(b * 64 + a) || []) { const dx = x - h.x, dz = z - h.z, R = (h.w + h.d) * 0.5 + 0.5; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; if (h.D) { if (h.st === 'dach' || h.df) continue; for (const q of h.D) if (this.inPoly(q.p, dx, dz)) return true; } else { const C = Math.cos(h.a), S = Math.sin(h.a); if (Math.abs(dx * C + dz * S) < h.w / 2 && Math.abs(-dx * S + dz * C) < h.d / 2) return true; } } return false;
  }

  engstellen() { // Fahrspuren und Gehwege gegen das Gebäuderaster prüfen: gesperrte Stücke bekommen keinen Verkehr
    const q = {}; let n = 0; for (const e of this.edges) { if (e.type === 'bahn' || e.type === 'tramg' || e.type === 'auto' || e.type === 'race') continue; e.eng = e.zu || 0; e.gs = { 1: 0, [-1]: 0 }; const a = this.laneOff(e, 1, 0), W = { 1: e.city ? e.T.side : gehweg(e.T, 1), [-1]: e.city ? e.T.side : gehweg(e.T, -1) };
      for (let s = 0.5; s < e.len; s += 1.4) { this.at(e, s, q); if (!e.eng) for (const o of e.T.one ? [-1, 0, 1] : [-a - 1, -a, 0, a, a + 1]) if (this.imHaus(q.x - q.dz * o, q.z + q.dx * o)) { e.eng = 1; n++; break; } for (const sd of [1, -1]) if (W[sd] && !e.gs[sd]) for (const f of [0.3, 0.55, 0.8]) { const o = (e.T.hw + W[sd] * f) * sd; if (this.imHaus(q.x - q.dz * o, q.z + q.dx * o)) { e.gs[sd] = 1; break; } } } }
    this.nEng = n;
  }

  // nächste Straße für Anzeige und Regeln
  roadAt(x, z, y, maxd = 3) {
    const c = this.cells.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); if (!c) return null; let b = null, bs = maxd; const s = this.S(x, z);
    for (const g of c.s) { if (g.e.type === 'bahn' || g.e.type === 'tramg' || g.tu === 1 && y === undefined) continue; const px = x - g.ax, pz = z - g.az, t = clamp((px * g.dx + pz * g.dz) / g.L2, 0, 1), lx = px - g.dx * t, lz = pz - g.dz * t, d = Math.hypot(lx, lz) - g.e.T.hw, ho = g.k0 !== undefined ? g.k0 + (g.k1 - g.k0) * t : s + g.y0 + (g.y1 - g.y0) * t; if (y !== undefined && Math.abs(ho - y) > 3) continue; if (d < bs) { bs = d; const L = Math.sqrt(g.L2); b = { e: g.e, s: g.e.s[g.i] + t * L, lat: (-px * g.dz + pz * g.dx) / L, dx: g.dx / L, dz: g.dz / L, d }; } }
    return b;
  }
  // liegt (x, z) in Höhe y auf der Fahrbahn einer anderen Straße als e?
  // Liegt der Punkt im Lichtraum der Straßenbahn (beide Gleise mit Wagenbreite, dazu r)?
  imGleis(x, z, r = 0, nurSchleife = 0) {
    if (!this.tramS || !this.tramS.size) return false; const I = Math.floor(x / 8), J = Math.floor(z / 8);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const g of this.tramS.get((J + j) * 8192 + I + i) || []) { if (nurSchleife && !g.ein) continue; const a = g.a, b = g.b, dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < (g.ein ? 0 : TG) + 1.55 + r) return true; }
    return false;
  }
  andereBahn(x, z, y, e, rand = 0) {
    const c = this.cells.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); if (!c) return 0;
    for (const g of c.s) { if (g.e === e || g.e.type === 'bahn' || g.tun || e && e.type === 'auto' && g.e.type === 'feld') continue; const px = x - g.ax, pz = z - g.az, t = clamp((px * g.dx + pz * g.dz) / g.L2, 0, 1), d = Math.hypot(px - g.dx * t, pz - g.dz * t); if (d > g.e.T.hw + rand) continue; const h = g.k0 !== undefined ? g.k0 + (g.k1 - g.k0) * t : this.S(g.ax + g.dx * t, g.az + g.dz * t) + g.y0 + (g.y1 - g.y0) * t; if (Math.abs(h - y) < 1.7) return 1; }
    return 0;
  }
  amDamm(x, z) { const c = this.cells.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); if (c) for (const g of c.s) { const y = Math.max(g.y0, g.y1); if (y < 0.05) continue; const px = x - g.ax, pz = z - g.az, t = clamp((px * g.dx + pz * g.dz) / g.L2, 0, 1); if (Math.hypot(px - g.dx * t, pz - g.dz * t) < g.e.T.hw + 3 + 1.6 * y) return true; } return !!this.unter(x, z, 2.5); }
  unterBruecke(x, z) { const c = this.cells.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); if (c) for (const g of c.s) { const px = x - g.ax, pz = z - g.az, t = clamp((px * g.dx + pz * g.dz) / g.L2, 0, 1); if (Math.hypot(px - g.dx * t, pz - g.dz * t) < g.e.T.hw + 1.5 && (g.k0 !== undefined ? g.k0 + (g.k1 - g.k0) * t : this.S(x, z) + g.y0 + (g.y1 - g.y0) * t) > this.S(x, z) + 2.5) return true; } return false; }
  placeAt(x, z) { for (const p of PLACES) if (p.city ? umriss(x, z) < 25 : Math.hypot(x - p.x, z - p.z) < p.r) return p; return null; }
  limitAt(e, x, z) { // km/h, 0 = ohne Beschränkung
    if (e.tuB && e.tuB.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3])) return 80; if (e.limit !== undefined) return e.limit;
    if (e.type === 'auto' || e.type === 'race' || e.type === 'feld') return e.type === 'feld' ? 30 : 0;
    if (e.type === 'ramp') return 60; if (e.city) return e.T.limit;
    const p = this.placeAt(x, z); if (p) return e.type === 'zone' ? 30 : 50; if (e.rural) return e.type === 'zone' ? 30 : 50; if (e.serp) return 70; return e.T.limit;
  }

  // ---- Kollisionskörper
  addCol(c) { const r = c.r !== undefined ? c.r : Math.hypot(c.hx, c.hz), k = []; for (let z = Math.floor((c.z - r) / 64); z <= Math.floor((c.z + r) / 64); z++) for (let x = Math.floor((c.x - r) / 64); x <= Math.floor((c.x + r) / 64); x++) { const q = z * 4096 + x; let a = this.colCells.get(q); if (!a) this.colCells.set(q, a = []); a.push(c); k.push(q); } c.k = k; }
  delCol(c) { for (const q of c.k) { const a = this.colCells.get(q); if (!a) continue; const i = a.indexOf(c); if (i >= 0) { a[i] = a[a.length - 1]; a.pop(); } if (!a.length) this.colCells.delete(q); } }
  colliders(x, z, r, cb) { const x0 = Math.floor((x - r) / 64), x1 = Math.floor((x + r) / 64), z0 = Math.floor((z - r) / 64), z1 = Math.floor((z + r) / 64); for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) { const l = this.colCells.get(b * 4096 + a); if (l) for (let i = 0; i < l.length; i++) cb(l[i]); } }
  breakProp(c) { if (this.onBreak) this.onBreak(c); }

  // ---- Grundstücke und Gebäude (nur Daten; Grafik entsteht je Kartenstück)
  lots() {
    const L = this.lotCh = new Map(), occ = new Map(), put = b => { const k = Math.floor((b.z + HALF) / CH) * 64 + Math.floor((b.x + HALF) / CH); let a = L.get(k); if (!a) L.set(k, a = []); a.push(b); this.nLots = (this.nLots || 0) + 1; };
    const corners = b => { const c = Math.cos(b.a), s = Math.sin(b.a), w = b.w / 2, d = b.d / 2; return [[-w, -d], [w, -d], [w, d], [-w, d], [0, -d], [0, d], [-w, 0], [w, 0]].map(([u, v]) => [b.x + c * u - s * v, b.z + s * u + c * v]); };
    const free = (b, gap) => {
      const cs = corners(b); for (const [x, z] of cs) { const c = this.cells.get(Math.floor(z / SEG) * 4096 + Math.floor(x / SEG)); if (c) for (const g of c.s) { const t = clamp(((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.L2, 0, 1); if (Math.hypot(x - g.ax - g.dx * t, z - g.az - g.dz * t) < g.e.T.hw + gap) return false; } if (this.riverDist(x, z) < 62) return false; if (this.tramS) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) for (const g of this.tramS.get((Math.floor(z / 8) + b) * 8192 + Math.floor(x / 8) + a) || []) if (Math.hypot(g.mx - x, g.mz - z) < 5.5) return false; if (this.pZell && !b.hof && platzAn(this, x, z, 5)) return false; for (const p of PLATZ) if (!ORT && Math.abs(x - p.x) < p.hx + 3 && z > p.z - p.hz - 3 && z < p.z + p.hz + 70) return false; }
      const R = Math.hypot(b.w, b.d) / 2, k0 = Math.floor((b.x - 50) / 50), k1 = Math.floor((b.x + 50) / 50), m0 = Math.floor((b.z - 50) / 50), m1 = Math.floor((b.z + 50) / 50);
      for (let m = m0; m <= m1; m++) for (let k = k0; k <= k1; k++) for (const o of occ.get(m * 4096 + k) || []) { if (Math.hypot(o.x - b.x, o.z - b.z) > R + o.R) continue; const A = { x: b.x, z: b.z, fx: Math.cos(b.a), fz: Math.sin(b.a), hx: b.w / 2 - 0.15, hz: b.d / 2 - 0.15 }, B = { x: o.x, z: o.z, fx: Math.cos(o.a), fz: Math.sin(o.a), hx: o.w / 2 - 0.15, hz: o.d / 2 - 0.15 }; if (obb(A, B)) return false; }
      return true;
    };
    const place = (b, gap) => { if (!ORT && !b.fest && (b.z > 3770 && b.x > STRAND.x0 - 150 && b.x < STRAND.x1 + 150 || b.z < -2935 && b.x > -3700 && b.x < -1540) || !free(b, gap)) return false; b.R = Math.hypot(b.w, b.d) / 2; const k = Math.floor(b.z / 50) * 4096 + Math.floor(b.x / 50); let a = occ.get(k); if (!a) occ.set(k, a = []); a.push(b); put(b); return true; };
    this.place = place; const r = rng(4242);
    // Wahrzeichen
    for (const f of this.fl || []) if (f.bz === 'dom' || f.bz === 'platz') { let b = null; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI, c = Math.cos(a), t = Math.sin(a); let q = 1e9; for (const p of f.P) { const u = Math.abs((p[0] - f.cx) * c + (p[1] - f.cz) * t), v = Math.abs(-(p[0] - f.cx) * t + (p[1] - f.cz) * c); q = Math.min(q, Math.max(u / 1.9, v)); } if (!b || q > b.q) b = { q, a }; } for (const k of f.bz === 'dom' ? [1, 0.88, 0.76, 0.66] : [0.8, 0.68, 0.56]) if (place({ x: f.cx, z: f.cz, a: b.a, w: 62 * k, d: 24 * k, h: 17 * Math.sqrt(k), st: 'kirche', roof: 'sattel', seed: 1 }, 2)) break; }
    for (const p of this.vill) { const n = this.nodes.find(n => n.village === p), a0 = n.arms[0].a; for (let i = 0; i < 40; i++) { const a = a0 + i * 0.6, R = 32 + i * 1.6; if (place({ x: p.x + Math.cos(a) * R, z: p.z + Math.sin(a) * R, a: a, w: 24, d: 10, h: 8, st: 'dkirche', roof: 'sattel', seed: p.x }, 4)) break; } }
    place({ x: 1500, z: -2350 + 60, a: 0, w: 14, d: 14, h: 6, st: 'funk', roof: 'flach', seed: 5 }, 8);
    const walk = (e, side, f) => { const gap = e.T.side || 0; let s = e.ta + 2 + r() * 2; const end = e.len - e.tb - 2; while (s < end) { const w = f(s, side, e); if (!w) break; const q = this.at(e, Math.min(e.len, s + w.w / 2)); if (!w.skip && s + w.w <= end + 1.5) { const off = e.T.hw + gap + w.back + w.d / 2, nx = -q.dz * side, nz = q.dx * side; const b = { x: q.x + nx * off, z: q.z + nz * off, a: Math.atan2(q.dz, q.dx) + (side > 0 ? Math.PI : 0), w: w.w, d: w.d, h: w.h, st: w.st, roof: w.roof, seed: (r() * 1e6) | 0, base: w.base || 0 }; place(b, gap - 0.4); } s += w.w + (w.gap || 0); } };
    if (this.plaetze) for (const p of this.plaetze) for (const b of platzHaeuser(p)) place(b, 0.5);
    // Stadt: Bauweise nach Viertel des angrenzenden Blocks
    for (const e of this.edges) if (e.city && !e.br) for (const side of [1, -1]) walk(e, side, s => {
      const q = this.at(e, s), X = q.x - q.dz * side * (e.T.hw + 12), Z = q.z + q.dx * side * (e.T.hw + 12), f = this.block(X, Z), v = r(); if (!f && e.kai) return { w: 30, d: 1, h: 1, skip: 1, back: 0 }; const bz = f ? f.bz : 'rand', haupt = e.type === 'haupt';
      if (bz === 'park' || bz === 'dom' || bz === 'platz' || bz === 'markt') return { w: 30, d: 1, h: 1, skip: 1, back: 0 };
      if (bz === 'bank') { const tall = v < 0.5; return { w: 24 + r() * 12, d: 24 + r() * 6, h: tall ? 45 + Math.pow(r(), 1.6) * 125 : 20 + r() * 16, st: v < 0.36 ? 'glas' : v < 0.7 ? 'buero' : 'glas2', roof: 'flach', back: 1 + r() * 3, gap: 3 + r() * 6 }; }
      if (bz === 'alt') { const w = 7.5 + r() * 5; return { w, d: 9.5 + r() * 2.5, h: 3.2 * (r() < 0.6 ? 3 : 4), st: v < 0.55 ? 'fach' : 'altbau', roof: 'giebel', back: r() < 0.25 ? 0.5 : 0, gap: r() < 0.07 ? 3 : 0 }; }
      if (bz === 'city') return v < 0.2 ? { w: 20 + r() * 12, d: 15 + r() * 4, h: 3.5 * (5 + (r() * 3 | 0)), st: v < 0.1 ? 'buero' : 'glas2', roof: 'flach', back: 0, gap: 0 } : { w: 13 + r() * 9, d: 12.5, h: 3.4 * (4 + (r() * 2 | 0)), st: v < 0.7 ? 'gruender' : 'altbau', roof: v < 0.5 ? 'mansarde' : 'sattel', back: 0, gap: r() < 0.06 ? 4 : 0 };
      if (bz === 'gruender') return { w: 12 + r() * 8, d: 12.5, h: 3.3 * (haupt ? 5 : r() < 0.55 ? 4 : 5), st: v < 0.72 ? 'gruender' : 'altbau', roof: v < 0.5 ? 'mansarde' : 'sattel', back: v < 0.85 ? 0 : 2.5, gap: r() < 0.10 ? 4 : 0 };
      if (bz === 'platte') return { w: 34 + r() * 22, d: 12, h: 2.9 * (6 + (r() * 6 | 0)), st: 'platte', roof: 'flach', back: 4, gap: 10 + r() * 12 };
      if (bz === 'gewerbe') return v < 0.2 ? { w: 24 + r() * 14, d: 13, h: 3.4 * (3 + (r() * 2 | 0)), st: 'buero', roof: 'flach', back: 5, gap: 9 + r() * 9 } : { w: 32 + r() * 32, d: 22 + r() * 16, h: 7 + r() * 5, st: 'halle', roof: 'flach', back: 7, gap: 12 + r() * 14 };
      if (bz === 'haus' || bz === 'rand') return { w: 10 + r() * 4.5, d: 9.5, h: v < 0.6 ? 5.8 : 3.1, st: 'haus', roof: v < 0.12 ? 'flach' : 'sattel', back: 4 + r() * 3, gap: 5 + r() * 7 };
      return { w: 13 + r() * 9, d: 11.5, h: 2.9 * (3 + (r() * 3 | 0)), st: v < 0.55 ? 'wohn' : v < 0.8 ? 'balkon' : 'altbau', roof: v < 0.35 ? 'flach' : 'sattel', back: v < 0.5 ? 2.5 : 0, gap: r() < 0.35 ? 5 : 0 };
    });
    // Vorstadt, Dörfer, Gewerbe
    for (const e of this.edges) if (!e.city && ['land', 'kreis', 'stadt', 'zone', 'alt'].includes(e.type)) for (const side of [1, -1]) walk(e, side, s => {
      const q = this.at(e, s), p = this.placeAt(q.x, q.z); if (e.hof) return { w: 40, d: 1, h: 1, skip: 1, back: 0 };
      if (e.ind) return { w: 34 + r() * 34, d: 26 + r() * 20, h: 7 + r() * 5, st: 'halle', roof: 'flach', back: 9, gap: 16 + r() * 18 };
      if (p && !p.city) { const v = r(); return v < 0.12 ? { w: 18, d: 11, h: 6, st: 'scheune', roof: 'sattel', back: 5, gap: 6 } : { w: 10 + r() * 4, d: 9 + r() * 2, h: v < 0.6 ? 5.8 : 3.2, st: v < 0.3 ? 'fach' : 'haus', roof: 'sattel', back: 3 + r() * 4, gap: 5 + r() * 9 }; }
      if (umriss(q.x, q.z) < 90 && !e.dorf || e.rural && !e.ind && e.name !== 'Testgelände' && !e.name.startsWith('Einfahrt')) { const v = r(); return { w: 10 + r() * 4, d: 9.5, h: v < 0.55 ? 5.8 : 3.1, st: 'haus', roof: v < 0.12 ? 'flach' : 'sattel', back: 5 + r() * 3, gap: 6 + r() * 8 }; }
      return { w: 40, d: 1, h: 1, skip: 1, back: 0 };
    });
  }
}
function obb(A, B) { const dx = A.x - B.x, dz = A.z - B.z; for (const [x, z] of [[A.fx, A.fz], [-A.fz, A.fx], [B.fx, B.fz], [-B.fz, B.fx]]) { const ra = A.hx * Math.abs(A.fx * x + A.fz * z) + A.hz * Math.abs(-A.fz * x + A.fx * z), rb = B.hx * Math.abs(B.fx * x + B.fz * z) + B.hz * Math.abs(-B.fz * x + B.fx * z); if (Math.abs(dx * x + dz * z) >= ra + rb) return false; } return true; }
