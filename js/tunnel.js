// Straßentunnel der B 14 (Tunnel Leutenbach): zwei Röhren mit Wand, Decke, Beleuchtung, Strahlventilatoren und Portalen.
// Die Fahrbahn liegt als Deck mit fester Höhe unter dem Gelände; e.tu = [[Punkt am Portal, Punkt am Portal], …], g.tu: 1 Röhre, 2 offene Zufahrt davor.
import { LI } from './textures.js';
import { clamp, lerp } from './util.js';

// lichter Querschnitt rechts der Achse (Querabstand, Höhe über Fahrbahn), links gespiegelt
const P0 = [[5.4, 0], [5.45, 0.16], [6.02, 0.16], [6.02, 3.3], [5.35, 4.9], [3.6, 5.95], [1.8, 6.35], [0, 6.5]];
const RING = [...P0.map(([o, h]) => [-o, h]), ...P0.slice(0, -1).reverse()], FARBE = [0xb9b7b0, 0xc9c6be, 0xe6e4da, 0x8b8982, 0x77756f, 0x6c6a65, 0x66645f];
const EIN = [0, 0, 1, 0, 1, 1, 0, 1], WACH = 9, LAMPE = 10; // eigene Helligkeit, immer an
export const HOCH = 7; // Höhe der Tunneldecke über der Fahrbahn

export function tunnelVorbereiten(ch, put) {
  const w = ch.w; ch.cTun = new Map(); for (const e of w.ab || []) for (const [i0, i1] of e.tu || []) {
    for (let i = i0; i < i1; i++) { const m = w.at(e, (e.s[i] + e.s[i + 1]) / 2, {}); put(ch.cTun, ch.key(m.x, m.z), { e, i, i0, i1 }); }
    for (const [i, v] of [[i0, 1], [i1, -1]]) { const m = w.at(e, e.s[i], {}); put(ch.cTun, ch.key(m.x, m.z), { e, i, v, portal: 1 }); }
  }
}
const st = (w, e, s) => { const q = w.at(e, s, {}), y = q.dk + 0.03; return { q, s, y, p: (o, h) => [q.x - q.dz * o, y + h, q.z + q.dx * o] }; };
export function tunnelTeile(ch, G, c) {
  const w = ch.w; for (const o of ch.cTun.get(c.k) || []) for (const [B, fern] of [[G.B, 0], [c.gW, 1]]) if (B) o.portal ? portal(w, B, o, c, fern) : roehre(w, B, o, c, fern); // auch in die Fernstufe, sonst fehlt dort Decke und Schatten
}
function roehre(w, B, o, c, fern) {
  const { e, i, i0 } = o, a = st(w, e, e.s[i] + 1e-3), b = st(w, e, e.s[i + 1] - 1e-3), L = b.s - a.s, u0 = a.s / 2.4, u1 = b.s / 2.4; let v = 0;
  for (let k = 0; k < RING.length - 1; k++) {
    const p = RING[k], q = RING[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), no = -(q[1] - p[1]) / l, nh = (q[0] - p[0]) / l, li = k < P0.length - 1, f = li ? k : RING.length - 2 - k, wand = f === 2, N = [-a.q.dz * -no, -nh, a.q.dx * -no]; // Normale zeigt in die Röhre
    B.quad(a.p(q[0], q[1]), a.p(p[0], p[1]), b.p(p[0], p[1]), b.p(q[0], q[1]), N, [(v + l) / 2.4, u0, v / 2.4, u0, v / 2.4, u1, (v + l) / 2.4, u1], wand ? LI.platten : LI.beton, FARBE[f], 0, WACH); v += l;
  }
  const an = Math.atan2(a.q.dz, a.q.dx), kasten = (s, q, h, l, hh, b_, tint, L_, fl) => { const t = (s - a.s) / L, m = a.p(q, h), n = b.p(q, h), x = lerp(m[0], n[0], t), y = lerp(m[1], n[1], t), z = lerp(m[2], n[2], t); B.box(x, y, z, l, hh, b_, an, L_, tint, { flag: fl, bottom: 1 }); };
  for (const t of [0.25, 0.75]) for (const q of [-2.5, 2.5]) kasten(lerp(a.s, b.s, t), q, 5.98, 2.6, 0.12, 0.36, 0xfff4de, LI.plain, LAMPE);
  if (fern) return; const nr = i - i0; if (nr % 9 === 4) for (const q of [-1.15, 1.15]) { const m = a.p(q, 5.35), R = 0.42; for (let k = 0; k < 8; k++) { const f = k / 8 * Math.PI * 2, g = (k + 1) / 8 * Math.PI * 2, P = (z, r) => [m[0] + a.q.dx * z - a.q.dz * Math.cos(r) * R, m[1] + Math.sin(r) * R, m[2] + a.q.dz * z + a.q.dx * Math.cos(r) * R], h = (f + g) / 2; B.quad(P(0, g), P(0, f), P(3, f), P(3, g), [-a.q.dz * Math.cos(h), Math.sin(h), a.q.dx * Math.cos(h)], EIN, LI.metall, 0x9aa2a4, 0, WACH); for (const [z, n] of [[0, -1], [3, 1]]) { const z0 = P(z, f), z1 = P(z, g), M = [m[0] + a.q.dx * z, m[1], m[2] + a.q.dz * z], N = [a.q.dx * n, 0, a.q.dz * n]; n > 0 ? B.tri(M, z1, z0, N, [0.5, 0.5, 0, 0, 1, 0], LI.metall, 0x2a2c2d) : B.tri(M, z0, z1, N, [0.5, 0.5, 0, 0, 1, 0], LI.metall, 0x2a2c2d); } } }
  if (nr % 12 === 7) { kasten((a.s + b.s) / 2, 5.94, 0.16, 1.5, 2.3, 0.12, 0x2f8f57, LI.metall, WACH); kasten((a.s + b.s) / 2, 5.9, 2.7, 1.1, 0.5, 0.14, 0x38d07a, LI.plain, WACH); } // Notausgang
  else if (nr % 12 === 1) { kasten((a.s + b.s) / 2, 5.94, 0.16, 1.1, 2.1, 0.14, 0xe07a1e, LI.plain, WACH); } // Notrufnische
  // Wände als Anprallkörper
  for (const sd of [-1, 1]) { const m = a.p(6.35 * sd, 0), n = b.p(6.35 * sd, 0), x = (m[0] + n[0]) / 2, z = (m[2] + n[2]) / 2, g = { x, z, fx: a.q.dx, fz: a.q.dz, hx: L / 2 + 0.1, hz: 0.36, y0: Math.min(a.y, b.y) - 0.5, y1: Math.max(a.y, b.y) + 6.2, rail: 1, mauer: 1 }; const d = Math.hypot(n[0] - m[0], n[2] - m[2]); g.fx = (n[0] - m[0]) / d; g.fz = (n[2] - m[2]) / d; w.addCol(g); c.cols.push(g); }
}
function portal(w, B, o, c, fern) { // Stirnwand mit Röhrenöffnung, Brüstung, Flügelmauer und Deckel bis unter das Gelände
  const { e, i, v } = o, a = st(w, e, e.s[i]), q = a.q, dx = q.dx * v, dz = q.dz * v, P = (l, h, t = 0) => { const p = a.p(l, h); return [p[0] + dx * t, p[1], p[2] + dz * t]; }, nv = [-dx, 0, -dz]; // t: Tiefe in den Tunnel hinein; l > 0 außen (rechts der Fahrtrichtung)
  const AUS = [[-6.6, -1.2], [-6.6, 4.5], [-6.6, 8.3], [-3, 8.3], [0, 8.3], [4, 8.3], [8.2, 8.3], [12, 5.6], [17, 2.2], [17, -1.2]];
  const I = [[-5.4, -1.2], ...RING, [5.4, -1.2]], AU = [[-6.6, -1.2], [-6.6, 0], [-6.6, 0.1], [-6.6, 0.3], [-6.6, 4.5], [-6.6, 8.3], [-3.6, 8.3], [-1.8, 8.3], [0, 8.3], [1.8, 8.3], [4.2, 8.3], [8.2, 8.3], [12, 5.6], [17, 2.2], [17, 0.8], [17, 0], [17, -1.2]]; // zu jedem Punkt der Öffnung ein Punkt am Außenrand
  for (let k = 0; k < I.length - 1; k++) { const p = I[k], r = I[k + 1], A = AU[k], D = AU[k + 1], uv = [p[0] / 3, p[1] / 3, r[0] / 3, r[1] / 3, D[0] / 3, D[1] / 3, A[0] / 3, A[1] / 3], Q = [P(p[0], p[1]), P(r[0], r[1]), P(D[0], D[1]), P(A[0], A[1])]; v > 0 ? B.quad(Q[0], Q[1], Q[2], Q[3], nv, uv, LI.beton, 0xd9d5ca) : B.quad(Q[3], Q[2], Q[1], Q[0], nv, [...uv.slice(6), ...uv.slice(4, 6), ...uv.slice(2, 4), ...uv.slice(0, 2)], LI.beton, 0xd9d5ca); }
  for (let k = 0; k < RING.length - 1; k++) { const p = RING[k], r = RING[k + 1], A = P(p[0], p[1], -0.5), D = P(r[0], r[1], -0.5), H = P(r[0], r[1], 0), E = P(p[0], p[1], 0), l = Math.hypot(r[0] - p[0], r[1] - p[1]), no = -(r[1] - p[1]) / l, nh = (r[0] - p[0]) / l, N = [q.dz * no, -nh, -q.dx * no], M = 0.35, f = (x, m) => { const g = Math.hypot(x[0], x[1] - 3) || 1; return [x[0] + x[0] / g * m, x[1] + (x[1] - 3) / g * m]; }, p2 = f(p, M), r2 = f(r, M); // vorspringender Kragen
    const F = [P(p2[0], p2[1], -0.5), P(r2[0], r2[1], -0.5), P(r2[0], r2[1], 0), P(p2[0], p2[1], 0)]; if (v > 0) { B.quad(E, H, D, A, N, EIN, LI.beton, 0xa8a59b); B.quad(A, D, F[1], F[0], nv, EIN, LI.beton, 0xe4e0d5); B.quad(F[0], F[1], F[2], F[3], [-N[0], -N[1], -N[2]], EIN, LI.beton, 0xc8c4b9); } else { B.quad(A, D, H, E, N, EIN, LI.beton, 0xa8a59b); B.quad(F[0], F[1], D, A, nv, EIN, LI.beton, 0xe4e0d5); B.quad(F[3], F[2], F[1], F[0], [-N[0], -N[1], -N[2]], EIN, LI.beton, 0xc8c4b9); } }
  // Brüstung entlang der Oberkante
  const an = Math.atan2(dz, dx); for (let k = 1; k < AUS.length - 1; k++) { const p = AUS[k], r = AUS[k + 1]; if (k < 2 || k > 7) continue; const m = P((p[0] + r[0]) / 2, 0, 0.2), l = Math.abs(r[0] - p[0]); if (p[1] === r[1]) B.box(m[0], a.y + p[1] - 0.05, m[2], 0.7, 0.4, l + 0.1, an, LI.beton, 0xe2ded2); else { const A = P(p[0], p[1] + 0.35, -0.15), D = P(r[0], r[1] + 0.35, -0.15), H = P(r[0], r[1] + 0.35, 0.55), E = P(p[0], p[1] + 0.35, 0.55), A0 = P(p[0], p[1] - 0.05, -0.15), D0 = P(r[0], r[1] - 0.05, -0.15); v > 0 ? (B.quad(A, D, H, E, [0, 1, 0], EIN, LI.beton, 0xe2ded2), B.quad(A0, D0, D, A, nv, EIN, LI.beton, 0xe2ded2)) : (B.quad(E, H, D, A, [0, 1, 0], EIN, LI.beton, 0xe2ded2), B.quad(A, D, D0, A0, nv, EIN, LI.beton, 0xe2ded2)); } }
  // Deckel hinter der Stirnwand: Oberkante der Röhre, weiter hinten knapp unter dem Gelände; füllt die Lücken der ausgeschnittenen Dreiecke
  { const Q = [-6.4, -3.2, 0, 3.2, 6.4, 8.8, 11.2], F = (m, l) => { const p = m.p(l, HOCH + 0.2), g = w.ground(p[0], p[2]) - 0.05; if (l > 9) p[1] = Math.min(p[1], g); else p[1] = Math.max(p[1], g); return p; }; for (let t = 0; t < 46; t += 2) { const m = st(w, e, clamp(e.s[i] + v * t, 0, e.len)), n = st(w, e, clamp(e.s[i] + v * (t + 2), 0, e.len)); for (let k = 0; k < Q.length - 1; k++) { const A = F(m, Q[k]), D = F(m, Q[k + 1]), H = F(n, Q[k + 1]), E = F(n, Q[k]), ax = D[0] - A[0], ay = D[1] - A[1], az = D[2] - A[2], bx = E[0] - A[0], by = E[1] - A[1], bz = E[2] - A[2]; let N = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; const l = Math.hypot(...N) || 1; N = N.map(x => x / l * (N[1] < 0 ? -1 : 1)); const uv = [Q[k] / 2.4, t / 2.4, Q[k + 1] / 2.4, t / 2.4, Q[k + 1] / 2.4, (t + 2) / 2.4, Q[k] / 2.4, (t + 2) / 2.4]; v > 0 ? B.quad(A, D, H, E, N, uv, LI.gras, 0xd8dcc4) : B.quad(E, H, D, A, N, uv, LI.gras, 0xd8dcc4); } } }
  const T = [0, 4, 8, 12, 16, 20, 24]; for (let k = 0; k < T.length - 1; k++) { const s0 = clamp(e.s[i] + v * T[k], 0, e.len), s1 = clamp(e.s[i] + v * T[k + 1], 0, e.len), m = st(w, e, s0), n = st(w, e, s1), hk = HOCH + 0.2, uv = [0, 0, 6, 0, 6, 2, 0, 2];
    for (const l of [-6.4, 8.2]) { const f = [m.p(l, -1), n.p(l, -1), n.p(l, hk), m.p(l, hk)], N = [-q.dz * Math.sign(l), 0, q.dx * Math.sign(l)]; (l > 0) === (v > 0) ? B.quad(f[1], f[0], f[3], f[2], N, uv, LI.beton, 0xc9c5ba) : B.quad(f[0], f[1], f[2], f[3], N, uv, LI.beton, 0xc9c5ba); } }
  if (fern) return; for (const l of [-6.3, 11.5]) { const m = P(l, 0, 0.3), b = l < 0 ? 0.35 : 5.4, g = { x: m[0], z: m[2], fx: dx, fz: dz, hx: 0.45, hz: b, y0: a.y - 1, y1: a.y + 6 }; w.addCol(g); c.cols.push(g); }
  { const id = w.schild && w.schild.get('Tunnel Leutenbach'), m = P(0, 7.35, -0.3); if (id !== undefined) (c.tafeln = c.tafeln || []).push([m[0], m[1], m[2], an + Math.PI / 2, id, 5]); }
}
export const ueberTunnel = (w, x, z) => { const c = w.cells.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (c) for (const g of c.s) if (g.tu === 1) { const t = clamp(((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.L2, 0, 1); if (Math.hypot(g.ax + g.dx * t - x, g.az + g.dz * t - z) < 10) return true; } return false; };
// Löcher im Gelände: Dreiecke, die in den Röhrenmund ragen. H Höhenraster des Kartenstücks, gibt je Zelle Bits zurück (1: 00-01-10, 2: 10-01-11)
export function tunnelLoch(w, k, H, x0, z0, n, CELL) {
  let I = null; const o = {}; for (const e of w.ab || []) for (const [i0, i1] of e.tu || []) for (const [i, v] of [[i0, 1], [i1, -1]]) {
    const m = w.at(e, e.s[i], {}), W = (n - 1) * CELL; if (m.x < x0 - 45 || m.z < z0 - 45 || m.x > x0 + W + 45 || m.z > z0 + W + 45) continue; const S = []; for (let t = -1; t <= 40; t += 2) { const q = w.at(e, clamp(e.s[i] + v * t, 0, e.len), {}); S.push([q.x, q.z, q.dk, q.dx, q.dz]); }
    const Q = (x, z) => { let b = null, bd = 1e9; for (const s of S) { const d = Math.hypot(x - s[0], z - s[1]); if (d < bd) { bd = d; b = s; } } const l = (x - b[0]) * b[3] + (z - b[1]) * b[4], q = -(x - b[0]) * b[4] + (z - b[1]) * b[3]; return b === S[0] && l * v < -0.3 || b === S[S.length - 1] && l * v > 1.5 ? null : [q, b[2]]; };
    I = I || new Uint8Array((n - 1) * (n - 1)); for (let j = 0; j < n - 1; j++) for (let a = 0; a < n - 1; a++) { const x = x0 + a * CELL, z = z0 + j * CELL; if (Math.hypot(x - m.x, z - m.z) > 52) continue; const E = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([p, q]) => [x + p * CELL, z + q * CELL, H[(j + q) * n + a + p]]);
      for (const [bit, T] of [[1, [0, 1, 2]], [2, [2, 1, 3]]]) { let weg = false; for (let u = 0; u <= 6 && !weg; u++) for (let r = 0; r <= 6 - u; r++) { const f = u / 6, g = r / 6, h = 1 - f - g, A = E[T[0]], B = E[T[1]], C = E[T[2]], X = A[0] * h + B[0] * f + C[0] * g, Z = A[1] * h + B[1] * f + C[1] * g, Y = A[2] * h + B[2] * f + C[2] * g, q = Q(X, Z); if (q && Math.abs(q[0]) < 6.15 && Y > q[1] + 0.04 && Y < q[1] + 6.9) { weg = true; break; } } if (weg) I[j * (n - 1) + a] |= bit; } }
  } void o; return I && I.some(q => q) ? I : null;
}
