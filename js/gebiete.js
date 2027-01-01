// Besondere Gebiete der Welt Falkenstadt: Strandbad im Süden, Skigebiet im Norden, Berge über den Straßentunneln. Nur Rechnung, kein Zeichnen.
import { clamp, lerp, smooth, noise } from './util.js';
import { spline } from './kurve.js';

// ---- Strand
export const STRAND = { x0: 430, x1: 1620, pz: 3818, prom: 3806 }; // Promenade entlang z = prom, Sand bis zum Wasser
export const ufer = x => 3928 + 9 * noise(x / 170, 3.1) + 4 * noise(x / 60, 7.7);
export const imStrand = (x, z) => x > STRAND.x0 - 40 && x < STRAND.x1 + 40 && z > STRAND.pz - 30 && z < 4000;
export function strandHoehe(w, x, z, h) {
  if (z > 4130 && Math.abs(x - INSEL.x) < 260) { const d = Math.hypot(x - INSEL.x, (z - INSEL.z) * 1.25) + 16 * noise(x / 46, z / 46); if (d < 240) h = Math.max(h, lerp(-9, 7.5 + 3 * noise(x / 40, z / 40), smooth(190, 40, d))); }
  if (z < 3700 || x < STRAND.x0 - 190 || x > STRAND.x1 + 190) return h; const f = smooth(STRAND.x0 - 190, STRAND.x0, x) * smooth(STRAND.x1 + 190, STRAND.x1, x) * smooth(3720, 3785, z); if (!f) return h;
  const u = ufer(x), s0 = w.S(x, STRAND.pz) - 0.3; let p; if (z <= STRAND.pz) p = w.S(x, z) - 0.32; else if (z < u) { const t = (z - STRAND.pz) / (u - STRAND.pz); p = lerp(s0, 0, t * (1.18 - 0.18 * t)) + 0.22 * noise(x / 15, z / 11) * smooth(0, 0.15, t) * smooth(1, 0.7, t); } else p = Math.max(-14, z < u + 70 ? -(z - u) * 0.026 : -1.82 - (z - u - 70) * 0.085);
  return lerp(h, p, f);
}
export const PROMENADE = { x: 1082, z: 3807.2, hx: 442, hz: 6.0, c: 1, s: 0, ohne: () => true };
export const INSEL = { x: -1500, z: 4340, n: 'Möweninsel' };
export const sandAn = (x, z, y) => z > 3700 && y < (x > STRAND.x0 - 120 && x < STRAND.x1 + 120 ? 30 : 1.9) && (y < 1.9 || z > STRAND.pz - 4);
// Stege: [x am Ufer, Länge ab Promenade, halbe Breite, Querstück am Ende]
export const STEGE = [{ id: 'nord', x: 700, l: 330, hw: 3.1, kopf: 16, n: 'Seebrücke' }, { id: 'hafen', x: 1130, l: 235, hw: 2.7, kopf: 34, n: 'Bootssteg' }, { id: 'ost', x: 1430, l: 205, hw: 2.5, kopf: 10, n: 'Jetskisteg' }];
export const STEGH = 1.55; // Höhe der Planken über dem Meer
for (const s of STEGE) { s.z0 = STRAND.pz - 6; s.z1 = s.z0 + s.l; }
// Liegt (x,z) auf einem Steg? Höhe der Planken (am Ufer steigt der Steg bis zur Promenade)
export function steg(w, x, z, rand = 0) { for (const s of STEGE) { const a = Math.abs(x - s.x); if (z < s.z0 - rand || z > s.z1 + rand) continue; if (a < s.hw + rand || z > s.z1 - 7 - rand && a < s.kopf / 2 + rand) { const hs = s.hs ?? (s.hs = w.S(s.x, s.z0) + 0.06); const u = ufer(s.x), t = clamp((z - STRAND.pz) / (u - STRAND.pz), 0, 1), v = (hs - 0.36) * (1 - t * (1.18 - 0.18 * t)) + 0.52, e = v - STEGH, m = (v + STEGH + Math.sqrt(e * e + 0.12)) / 2; return lerp(hs, m, smooth(2, 16, z - s.z0)); } } return null; }

// ---- Skigebiet
export const SKI = { x: -2600, z0: -3080, z1: -4330, h: 372, n: 'Skigebiet Falkenhorn' };
export const PISTEN = [
  { id: 'blau', n: 'Familienabfahrt', farbe: 0x2a6fd0, hw: 21, P: [[-2620, -4300], [-2880, -4240], [-3130, -4070], [-3220, -3860], [-3060, -3700], [-2790, -3640], [-2700, -3510], [-2860, -3380], [-2850, -3240], [-2660, -3115]] },
  { id: 'rot', n: 'Falkenhornabfahrt', farbe: 0xd02a2a, hw: 18, P: [[-2620, -4300], [-2540, -4190], [-2370, -4070], [-2320, -3900], [-2460, -3760], [-2490, -3600], [-2370, -3450], [-2410, -3300], [-2550, -3190], [-2640, -3112]] },
  { id: 'schwarz', n: 'Teufelsrinne', farbe: 0x1a1a1c, hw: 15, P: [[-2620, -4300], [-2400, -4290], [-2180, -4170], [-2070, -3990], [-2050, -3780], [-2110, -3580], [-2190, -3420], [-2310, -3290], [-2470, -3180], [-2625, -3112]] },
  { id: 'park', n: 'Funpark', farbe: 0xe08a1a, hw: 16, P: [[-3060, -3700], [-2990, -3560], [-3010, -3420], [-2950, -3270], [-2800, -3160], [-2665, -3110]] },
];
export const LIFTE = [
  { id: 'gondel', n: 'Falkenhornbahn', art: 'gondel', a: [-2572, -3086], b: [-2600, -4298], v: 9, ab: 62, hoch: 11 },
  { id: 'sessel', n: 'Sonnenlift', art: 'sessel', a: [-2700, -3094], b: [-3040, -3722], v: 6, ab: 26, hoch: 7.5 },
  { id: 'rinne', n: 'Rinnenlift', art: 'sessel', a: [-2352, -3262], b: [-2192, -4196], v: 6.5, ab: 28, hoch: 7.5 },
];
const skiMaske = (x, z) => smooth(1060, 760, Math.abs(x - SKI.x)) * smooth(-2975, -3110, z);
function berg(w, x, z) { const u = clamp((SKI.z0 - z) / (SKI.z0 - SKI.z1), 0, 1), hb = w.skiH ?? (w.skiH = w.S(SKI.x, SKI.z0) - 0.2); let h = hb + SKI.h * (0.36 * u + 0.64 * Math.pow(u, 1.55)); const a = (x - SKI.x) / 760, g = smooth(0.02, 0.3, u); h -= a * a * 78 * u; h += g * (17 * noise(x / 205 + 2, z / 400) + 8 * noise(x / 92, z / 128 + 4) + 2.2 * noise(x / 37, z / 41)); if (z < SKI.z1) h -= (SKI.z1 - z) * 0.55; return h; }
function pistenBau(w) { // Stützpunkte alle 6 m mit geglätteter, stets fallender Höhe; Zellen zu 32 m
  const Z = new Map(); for (const p of PISTEN) { const S = spline(p.P, 6), n = S.length, H = S.map(q => berg(w, q[0], q[1])); let L = 0; const s = S.map((q, i) => i ? (L += Math.hypot(q[0] - S[i - 1][0], q[1] - S[i - 1][1])) : 0); for (let k = 0; k < 2; k++) { const T = H.slice(); for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = -7; j <= 7; j++) { const q = clamp(i + j, 0, n - 1); a += T[q]; c++; } H[i] = a / c; } } for (let i = 1; i < n; i++) H[i] = Math.min(H[i], H[i - 1] - 0.095 * (s[i] - s[i - 1])); { const o = H[0], f = (o - (w.skiH + 1.0)) / (o - H[n - 1]); if (p.id !== 'park') for (let i = 0; i < n; i++) H[i] = o - (o - H[i]) * lerp(1, f, smooth(0.25, 1, s[i] / L)); } if (p.id === 'park') { const o = H[0], e = w.skiH + 0.9, l = L - 120; for (let i = 0; i < n; i++) { const t = clamp(s[i] / l, 0, 1); H[i] = lerp(H[i], lerp(o, e, t < 0.85 ? t * 1.08 : 1 - (1 - t) * (1 - t) / 0.15 * 0.547), 0.88); } } else { const o = H[0] = w.gipfel ??= H[0]; for (let i = 1; i < n; i++) { const t = smooth(30, 190, s[i]); H[i] = lerp(o - 0.125 * s[i], H[i], t); } for (let i = 1; i < n; i++) H[i] = Math.max(H[i], H[i - 1] - 0.46 * (s[i] - s[i - 1])); for (let i = 1; i < n; i++) H[i] = Math.min(H[i], H[i - 1] - 0.05 * (s[i] - s[i - 1])); } p.S = S; p.H = H; p.s = s; p.len = L;
    for (let i = 0; i < n - 1; i++) { const R = p.hw + 46; for (let b = Math.floor((S[i][1] - R) / 32); b <= Math.floor((S[i][1] + R) / 32); b++) for (let a = Math.floor((S[i][0] - R) / 32); a <= Math.floor((S[i][0] + R) / 32); a++) { const k = b * 4096 + a; let l = Z.get(k); if (!l) Z.set(k, l = []); l.push([p, i]); } } }
  w.pistenZ = Z;
}
// nächste Piste: d Abstand vom Rand (negativ: auf der Piste), h geplante Höhe, p Piste, s Weg
export function piste(w, x, z) {
  if (!w.pistenZ) pistenBau(w); const l = w.pistenZ.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (!l) return null; const M = new Map(); for (const [p, i] of l) { const a = p.S[i], b = p.S[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) - p.hw, m = M.get(p); if (!m || d < m.d) M.set(p, { d, h: lerp(p.H[i], p.H[i + 1], t), p, s: p.s[i] + (p.s[i + 1] - p.s[i]) * t }); }
  let b = null, W = 0, H = 0; for (const m of M.values()) { if (!b || m.d < b.d) b = m; const g = 1 / (0.6 + Math.max(0, m.d + 6)) ** 2; W += g; H += g * m.h; } b.h = H / W; return b;
}
export function skiHoehe(w, x, z, h) { if (z > -2975 || Math.abs(x - SKI.x) > 1060) return h; const m = skiMaske(x, z); if (!m) return h; let b = berg(w, x, z); const p = piste(w, x, z); if (p) b = lerp(p.h, b, smooth(-1, 30, p.d)); const plan = smooth(-3165, -3120, z) * smooth(300, 210, Math.abs(x - SKI.x)); if (plan) b = lerp(b, w.skiH + 0.4, plan); return lerp(h, b, m); }
export const SCHNEEH = 150; // Schneegrenze außerhalb des Skigebiets
export const schneeAn = (x, z, y) => z > -2700 ? 0 : Math.max(smooth(1030, 860, Math.abs(x - SKI.x)) * smooth(-2960, -3070, z), smooth(SCHNEEH - 12, SCHNEEH + 16, y + 14 * noise(x / 90, z / 90)) * smooth(-2700, -3050, z));
export const SCHNEE_GLSL = `float bergS(vec3 P){ if(P.z>-2700.) return 0.; float a=smoothstep(1030.,860.,abs(P.x+2600.))*smoothstep(-2960.,-3070.,P.z+10.*(vns(P.xz*.03)-.5)); float b=smoothstep(${SCHNEEH - 12}.,${SCHNEEH + 16}.,P.y+26.*(vns(P.xz*.018)-.5)+8.*(vns(P.xz*.09)-.5))*smoothstep(-2700.,-3050.,P.z); return max(a,b); }\n`;
// Sand wie sandAn(), dazu feuchter Saum
export const SAND_GLSL = `vec2 sandS(vec3 P){ if(P.z<3700.||P.y>12.) return vec2(0.); float str=smoothstep(${STRAND.x0 - 150}.,${STRAND.x0 - 60}.,P.x)*smoothstep(${STRAND.x1 + 150}.,${STRAND.x1 + 60}.,P.x)*smoothstep(${STRAND.pz - 7}.,${STRAND.pz - 3}.,P.z+2.*(vns(P.xz*.2)-.5)); float s=max(str,smoothstep(2.5,1.5,P.y+.9*(vns(P.xz*.13)-.5))); return vec2(s,smoothstep(.75,.15,P.y+.3*(vns(P.xz*.25)-.5))); }\n`;
export const skiWald = (w, x, z) => { if (z > -2940 || Math.abs(x - SKI.x) > 1060) return 0; if (z > -3175 && Math.abs(x - SKI.x) < 330) return -2; const p = piste(w, x, z); if (p && p.d < 7) return -2; for (const l of LIFTE) { const dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], t = clamp(((x - l.a[0]) * dx + (z - l.a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(l.a[0] + dx * t - x, l.a[1] + dz * t - z) < 11) return -2; } return -smooth(-3950, -4150, z) * 1.4; };

// ---- Berge über den Tunneln: das Gelände deckt jede Röhre zu
export function tunnelBau(w) { const Z = new Map(); w.tuE = w.edges.filter(e => e.tu && !e.dead); for (const e of w.tuE) for (const [i0, i1] of e.tu) for (let i = i0; i < i1; i++) { const a = e.p[i], b = e.p[i + 1], R = 62, g = { ax: a[0], az: a[1], dx: b[0] - a[0], dz: b[1] - a[1], h0: e.deck[i], h1: e.deck[i + 1], s: e.s[i], l: e.s[i + 1] - e.s[i], a: e.s[i0], b: e.s[i1] }; for (let v = Math.floor((a[1] - R) / 32); v <= Math.floor((a[1] + R) / 32); v++) for (let u = Math.floor((a[0] - R) / 32); u <= Math.floor((a[0] + R) / 32); u++) { const k = v * 4096 + u; let L = Z.get(k); if (!L) Z.set(k, L = []); L.push(g); } } w.tuZ = Z; const zu = []; for (const e of w.tuE) for (const [a, b] of e.tu) for (const [i, r] of [[a, -1], [b, 1]]) { const P = []; for (let j = i; j >= 0 && j < e.p.length; j += r) { const t = Math.abs(e.s[j] - e.s[i]); P.push([e.p[j][0], e.p[j][1], t]); if (t > 76) break; } const L = P[P.length - 1]; if (L[2] < 70) { const v = P.length > 1 ? P[P.length - 2] : [...e.p[i - r], 0], l = Math.hypot(L[0] - v[0], L[1] - v[1]) || 1; P.push([L[0] + (L[0] - v[0]) / l * 28, L[1] + (L[1] - v[1]) / l * 28, 80]); } const X = P.map(p => p[0]), Y = P.map(p => p[1]); zu.push({ P, x0: Math.min(...X) - 15, x1: Math.max(...X) + 15, z0: Math.min(...Y) - 15, z1: Math.max(...Y) + 15 }); } w.zufahrt = zu; w.portale = w.tuE.flatMap(e => e.tu.flatMap(([a, b]) => [[...e.p[a], e.p[a + 1][0] - e.p[a][0], e.p[a + 1][1] - e.p[a][1]], [...e.p[b], e.p[b - 1][0] - e.p[b][0], e.p[b - 1][1] - e.p[b][1]]])); }
export const vorPortal = (w, x, z) => { if (w.portale) for (const p of w.portale) { const X = x - p[0], Z = z - p[1]; if (X * X + Z * Z > 1600) continue; const l = Math.hypot(p[2], p[3]), t = (X * p[2] + Z * p[3]) / l, q = Math.abs(X * p[3] - Z * p[2]) / l; if (t > -30 && t < 5 && q < 17 + (t < -12 ? -6 : 0)) return true; } return false; };
// Böschungen neben der Fahrbahn kurz vor dem Portal abflachen, damit niemand aus der Röhre heraus die Wand hochfährt
function zufahrtFrei(w, x, z, h) {
  for (const Z of w.zufahrt || []) { if (x < Z.x0 || x > Z.x1 || z < Z.z0 || z > Z.z1) continue; const P = Z.P; let d = 99, t = 0, ax = 0, az = 0, v = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], ex = P[i][0] - a[0], ez = P[i][1] - a[1], u0 = ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), u = clamp(u0, 0, 1), X = a[0] + ex * u, Y = a[1] + ez * u, q = Math.hypot(x - X, z - Y); if (q < d) { d = q; ax = X; az = Y; t = lerp(a[2], P[i][2], u); v = i === 1 && u0 < 0 ? 1 : 0; } }
    if (v || t < 2 || t > 44) continue; const H = w.S(ax, az) - 0.3 + Math.max(0, d - 9) * 0.55, k = smooth(2, 5, t) * smooth(44, 28, t); if (H < h) h = lerp(h, H, k); } return h;
}
export function tunnelBerg(w, x, z, h) { const L = w.tuZ && w.tuZ.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (!L) return h; h = zufahrtFrei(w, x, z, h); for (const g of L) { const t = ((x - g.ax) * g.dx + (z - g.az) * g.dz) / (g.l * g.l); if (t < -0.15 || t > 1.15) continue; const u = clamp(t, 0, 1), q = Math.hypot(g.ax + g.dx * u - x, g.az + g.dz * u - z), s = g.s + u * g.l, tief = Math.min(s - g.a, g.b - s), D = lerp(g.h0, g.h1, u) + 7.9 + 17 * smooth(0, 75, tief) * Math.min(1, (g.b - g.a) / 160) - Math.max(0, q - lerp(8.2, 13, smooth(4, 40, tief))) * 0.75; if (D > h) h = D; } return h; }
// Pisten, Lifte und Stege auf der Karte; g zeichnet in Weltmetern, m = Bildpunkte je Meter
export function gebietKarte(g, w, m) {
  piste(w, 0, 0); g.lineCap = g.lineJoin = 'round'; const linie = (P, f, b, d) => { g.strokeStyle = f; g.lineWidth = b; g.setLineDash(d || []); g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.setLineDash([]); };
  for (const p of PISTEN) linie(p.S, '#' + p.farbe.toString(16).padStart(6, '0'), Math.max(12, 2.2 / m)); for (const l of LIFTE) linie([l.a, l.b], '#3a3f44', Math.max(6, 1.4 / m), [26, 14]); linie([[640, 3809], [1524, 3809]], '#d8ccb2', Math.max(14, 1.5 / m)); for (const s of STEGE) { linie([[s.x, s.z0], [s.x, s.z1]], '#a87a4a', Math.max(s.hw * 2, 1.6 / m)); linie([[s.x - s.kopf / 2, s.z1 - 3], [s.x + s.kopf / 2, s.z1 - 3]], '#a87a4a', Math.max(6, 1.6 / m)); }
}
export const GEBIETE = [{ n: 'Strandbad Seeheim', x: 1080, z: 3880 }, { n: SKI.n, x: SKI.x, z: -3240 }, { n: INSEL.n, x: INSEL.x, z: INSEL.z }];
