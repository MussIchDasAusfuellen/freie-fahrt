// Gebäude: Fassaden, Dächer, Kirche, Hochhäuser. Vorderseite = +v-Seite (zur Straße).
import { rng, hash2 } from './util.js';
import { LI } from './textures.js';
import { dachWahl } from './plaetze.js';

const PLASTER = [0xf2ead8, 0xe9d9b8, 0xe8c9a0, 0xdcb48c, 0xf0e2c2, 0xcfd6d2, 0xd9c2b4, 0xc9d2c0, 0xe6e2da, 0xd8a890, 0xf3efe6, 0xb9c7cf];
const ROOF = [0xb5563a, 0xa84c34, 0x9c4a38, 0x8d4234, 0x7c4a40, 0x6b5a56, 0x5c5f66];
const STY = { // Ebene, Jochbreite, Geschosshöhe
  fach: ['fach', 2.9, 3.0], altbau: ['altbau', 2.7, 3.2], gruender: ['gruender', 2.8, 3.4], wohn: ['wohn', 3.3, 2.9], balkon: ['balkon', 4.2, 2.9], platte: ['platte', 3.4, 2.9], buero: ['buero', 3.2, 3.5],
  glas: ['glas', 3.0, 3.6], glas2: ['glas2', 3.6, 3.6], haus: ['haus', 3.3, 2.9], halle: ['halle', 6, 6], scheune: ['scheune', 4, 4], kirche: ['stein', 5, 5], dkirche: ['altbau', 4, 8], funk: ['beton', 5, 5],
};

export function building(G, b, y0, world, cols) {
  const r = rng(b.seed * 7 + 13), c = Math.cos(b.a), s = Math.sin(b.a), W = b.w / 2, D = b.d / 2, P = (u, v, y) => [b.x + c * u - s * v, y, b.z + s * u + c * v], N = (u, v, y = 0) => [c * u - s * v, y, s * u + c * v];
  const st = STY[b.st], L = LI[st[0]], sd = b.seed & 255, y1 = y0 + b.h, by = y0 - 1.6;
  const tint = b.st === 'glas' ? [0xffffff, 0xd4e6f2, 0xc8dce0][sd % 3] : b.st === 'glas2' || b.st === 'buero' ? [0xffffff, 0xe6dccb, 0xc9c9c9, 0xd8d2c4][sd % 4] : b.st === 'halle' ? [0xffffff, 0xb9c8d6, 0xd6d2c6, 0x9fb1a4][sd % 4] : b.st === 'kirche' || b.st === 'scheune' || b.st === 'funk' ? 0xffffff : b.st === 'platte' ? [0xffffff, 0xf0dcc0, 0xc8d8e0][sd % 3] : b.st === 'fach' ? [0xfbf6ea, 0xf3e4c4, 0xf2d9b8, 0xeef0ea][sd % 4] : PLASTER[(r() * PLASTER.length) | 0], bk = (b.st === 'gruender' || b.st === 'wohn' || b.st === 'altbau') && sd % 5 === 1, tb = bk ? [0xc9805e, 0xb56a4e, 0xc08c70, 0xa8604a][sd >> 3 & 3] : 0;
  cols.push({ x: b.x, z: b.z, fx: c, fz: s, hx: W, hz: D, y0: by, y1 });
  if (b.st === 'kirche') return church(G, b, y0, P, N, cols, c, s);
  if (b.st === 'funk') return tower(G, b, y0);
  const wall = (u0, v0, u1, v1, nu, nv, ya, yb, lay, bays, fl, t, seed = sd, flag = 0) => { if (bk && t === tint) { t = tb; flag = flag || 8; } G.quad(P(u0, v0, ya), P(u1, v1, ya), P(u1, v1, yb), P(u0, v0, yb), N(nu, nv), [0, fl, bays, fl, bays, 0, 0, 0], lay, t, seed, flag); };
  const nW = Math.max(1, Math.round(b.w / st[1])), nD = Math.max(1, Math.round(b.d / st[1])), nF = Math.max(1, Math.round(b.h / st[2])), fh = b.h / nF;
  let g0 = y0; // Erdgeschoss
  const shop = (b.st === 'altbau' || b.st === 'gruender' || b.st === 'fach') && b.d > 9 && nF > 2 && r() < (Math.hypot(b.x, b.z) < 660 ? 0.62 : 0.12), sockel = LI.plain, high = b.h > 40;
  const cov = u => { const p = P(u, 0, 0), k = Math.floor((p[2] + 4608) / 256) * 64 + Math.floor((p[0] + 4608) / 256); for (const o of world.lotCh.get(k) || []) { if (o === b || o.h < b.h - 3.5) continue; const x = p[0] - o.x, z = p[2] - o.z, C = Math.cos(o.a), S = Math.sin(o.a); if (Math.abs(x * C + z * S) < o.w / 2 && Math.abs(-x * S + z * C) < o.d / 2) return true; } return false; };
  const base = b.st === 'halle' ? 0x8f9498 : 0x8a857c;
  for (const [u0, v0, u1, v1, nu, nv, n] of [[-W, D, W, D, 0, 1, nW], [W, D, W, -D, 1, 0, nD], [W, -D, -W, -D, 0, -1, nW], [-W, -D, -W, D, -1, 0, nD]]) {
    wall(u0, v0, u1, v1, nu, nv, by, y0 + 0.35, sockel, 1, 1, base);
    if (shop && nv === 1) { const k = Math.max(1, Math.round(b.w / 4.2)); wall(u0, v0, u1, v1, nu, nv, y0 + 0.35, y0 + fh, LI.laden, k, 1, [0xffffff, 0xd8e4d0, 0xe8d0c0, 0xc8d4e4, 0xf0e0b0][sd % 5], sd, 3); wall(u0, v0, u1, v1, nu, nv, y0 + fh, y1, L, n, nF - 1, tint); const ns = Math.max(1, Math.round(b.w / 8.5)); for (let i = 0; i < ns; i++) { const m = -W + (i + 0.5) * b.w / ns, hw = Math.min(2.3, b.w / ns * 0.42), o = D + 0.07, q = (sd * 3 + i * 7) % 10, yy = y0 + fh * 0.875, hh = 0.23, A = [P(m - hw, o, yy - hh), P(m + hw, o, yy - hh), P(m + hw, o, yy + hh), P(m - hw, o, yy + hh)], v0 = q / 10 + 0.004, v1 = (q + 1) / 10 - 0.004; G.quad(...A, N(0, 1), [0, v1, 1, v1, 1, v0, 0, v0], LI.schilder, 0xffffff, sd, 2); const B = [P(m - hw, D, yy + hh), P(m + hw, D, yy + hh)]; G.quad(A[3], A[2], B[1], B[0], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.metall, 0x55585a); } }
    else if (b.st === 'halle' && nv === 1) { wall(u0, v0, u1, v1, nu, nv, y0 + 0.35, y0 + 4.6, LI.tor, Math.max(2, Math.round(b.w / 5.5)), 1, tint); wall(u0, v0, u1, v1, nu, nv, y0 + 4.6, y1, L, n, 0.5, tint); }
    else if (high) { // Sockel, Schaft
      wall(u0, v0, u1, v1, nu, nv, y0 + 0.35, y0 + 5.2, LI.laden, Math.round(n * 0.7) || 1, 1, 0xdadde0, sd, 3); wall(u0, v0, u1, v1, nu, nv, y0 + 5.2, y1, L, n, nF - 1, tint);
    } else if (nv === 0 && (b.st === 'fach' || b.st === 'altbau' || b.st === 'gruender' || b.st === 'haus')) { const w0 = b.st !== 'haus' && cov(nu * (W + 1.5)); wall(u0, v0, u1, v1, nu, nv, y0 + 0.35, y1, w0 ? LI.plain : L, w0 ? n : Math.max(1, n - 1), nF, tint); } // Brandwand oder Fensterseite
    else wall(u0, v0, u1, v1, nu, nv, y0 + 0.35, y1, L, n, nF, tint);
  }
  const rt = ROOF[(r() * (b.st === 'gruender' ? 7 : 5)) | 0], RL = LI.ziegel, ov = 0.45;
  if (b.roof === 'flach') {
    const pt = b.st === 'halle' ? 0x9a9fa3 : 0xa8a6a0; G.quad(P(-W, D, y1 - 0.1), P(W, D, y1 - 0.1), P(W, -D, y1 - 0.1), P(-W, -D, y1 - 0.1), [0, 1, 0], [0, 0, b.w / 6, 0, b.w / 6, b.d / 6, 0, b.d / 6], LI.bitumen, 0xffffff);
    for (const [u, v, w, d] of [[0, D, b.w + 0.3, 0.3], [0, -D, b.w + 0.3, 0.3], [W, 0, 0.3, b.d], [-W, 0, 0.3, b.d]]) { const p = P(u, v, 0); G.box(p[0], y1 - 0.35, p[2], w, 0.75, d, b.a, LI.plain, pt); }
    if (b.h > 24 && world && world.plaetze && dachWahl(world) === b) return;
    if (b.h > 14) { const p = P((r() - 0.5) * W, (r() - 0.5) * D * 0.5, 0); G.box(p[0], y1, p[2], b.w * 0.3, high ? 4.5 : 2.6, b.d * 0.35, b.a, LI.metall, 0xb0b4b6, { us: 0.2, vs: 0.2 }); }
    if (b.h > 90) { G.cyl(b.x, y1 + 4, b.z, 0.35, 0.08, 16, 5, LI.metall, 0xd0d0d0); const p = b; G.box(p.x, y1 + 20, p.z, 0.8, 0.8, 0.8, 0, LI.plain, 0xff2010, { flag: 2 }); }
    return;
  }
  const chim = () => { if (r() < 0.75) { const p = P((r() - 0.5) * W * 1.2, -D * 0.25, 0); G.box(p[0], y1 + 1, p[2], 0.8, b.d * 0.42, 0.7, b.a, LI.stein, 0xc0846c, { us: 0.3, vs: 0.3 }); } };
  if (b.roof === 'mansarde') {
    const h1 = 2.9, i1 = 1.0, h2 = 1.5, m = LI.ziegel, T = (y, i) => [P(-W + 0, D + 0.25 - i, y), P(W, D + 0.25 - i, y), P(W, -D - 0.25 + i, y), P(-W, -D - 0.25 + i, y)], a = T(y1, 0), q = T(y1 + h1, i1), rdg = [P(-W, 0, y1 + h1 + h2), P(W, 0, y1 + h1 + h2)];
    G.quad(a[0], a[1], q[1], q[0], N(0, 0.94, 0.33), [0, 2, b.w / 2.6, 2, b.w / 2.6, 0, 0, 0], m, rt); G.quad(a[2], a[3], q[3], q[2], N(0, -0.94, 0.33), [0, 2, b.w / 2.6, 2, b.w / 2.6, 0, 0, 0], m, rt);
    G.quad(q[0], q[1], rdg[1], rdg[0], N(0, 0.27, 0.96), [0, 3, b.w / 2.6, 3, b.w / 2.6, 0, 0, 0], m, rt); G.quad(q[2], q[3], rdg[0], rdg[1], N(0, -0.27, 0.96), [0, 3, b.w / 2.6, 3, b.w / 2.6, 0, 0, 0], m, rt);
    for (const sg of [1, -1]) { const e = sg > 0 ? [a[1], a[2], q[2], q[1]] : [a[3], a[0], q[0], q[3]]; G.quad(...e, N(sg, 0), [0, 1, 3, 1, 3, 0, 0, 0], LI.plain, tint); G.tri(e[3], e[2], rdg[sg > 0 ? 1 : 0], N(sg, 0), [0, 1, 1, 1, .5, 0], LI.plain, tint); }
    for (let i = 0; i < nW; i++) { const p = P(-W + (i + 0.5) * b.w / nW, D - 0.65, 0); G.box(p[0], y1 + 0.5, p[2], 1.35, 1.75, 1.3, b.a, LI.wohn, 0xf0ece2, { us: 0.74, vs: 0.57, seed: i * 31 + sd, topL: LI.metall, topT: 0x8c9296 }); }
    chim(); return;
  }
  const g = b.roof === 'giebel', span = g ? W : D, len = g ? D : W, rh = span * (g ? 1.12 : b.st === 'scheune' ? 0.75 : 0.82), Q = (a, bb, y) => g ? P(bb, a, y) : P(a, bb, y), sl = Math.hypot(span + ov, rh * (1 + ov / span)), k = 1 / 2.6;
  // zwei Dachflächen mit Überstand; Giebel als Dreiecke
  for (const sg of [1, -1]) {
    const e = sg * (span + ov), ye = y1 - rh * ov / span, l = len + ov * 0.7, ln = Math.hypot(rh, span), n = g ? N(sg * rh / ln, 0, span / ln) : N(0, sg * rh / ln, span / ln), a = Q(-l, e, ye), d = Q(l, e, ye), e1 = Q(l, 0, y1 + rh), f = Q(-l, 0, y1 + rh), flip = (sg > 0) === g;
    const uv = [0, sl * k, l * 2 * k, sl * k, l * 2 * k, 0, 0, 0]; flip ? G.quad(d, a, f, e1, n, uv, RL, rt) : G.quad(a, d, e1, f, n, uv, RL, rt);
    // Unterseite
    const m = n.map(v => -v); flip ? G.quad(a, d, e1, f, m, uv, LI.plain, 0x6a5a4c) : G.quad(d, a, f, e1, m, uv, LI.plain, 0x6a5a4c);
    const ga = Q(sg * len, -span, y1), gb = Q(sg * len, span, y1), gc = Q(sg * len, 0, y1 + rh), gn = g ? N(0, sg) : N(sg, 0), gl = b.st === 'fach' ? LI.fach : b.st === 'scheune' ? LI.scheune : LI.plain, gu = [0, rh / 3, span * 2 / 3, rh / 3, span / 3, 0];
    (sg > 0) !== g ? G.tri(gb, ga, gc, gn, gu, gl, tint, sd) : G.tri(ga, gb, gc, gn, gu, gl, tint, sd);
  }
  if (b.st !== 'scheune' && r() < 0.55 && !g) for (let i = 0; i < Math.max(1, nW - 1); i += 1 + (sd & 1)) { const p = P(-W + (i + 1) * b.w / nW, D * 0.55, 0); G.box(p[0], y1 + rh * 0.2, p[2], 1.3, rh * 0.42, D * 0.55, b.a, LI.wohn, tint, { us: 0.77, vs: 1 / (rh * 0.42), seed: i * 17 + sd, topL: LI.ziegel, topT: rt }); }
  if (b.st === 'dkirche') { const p = P(W + 2.4, 0, 0); G.box(p[0], by, p[2], 5, 17 + 1.6, 5, b.a, LI.altbau, tint, { us: 0.2, vs: 0.13 }); spire(G, p[0], y0 + 17, p[2], 3, 11, b.a, 0x5c6a62); cols.push({ x: p[0], z: p[2], fx: c, fz: s, hx: 2.5, hz: 2.5, y0: by, y1: y0 + 17 }); } else if (b.st !== 'scheune') chim();
}
function spire(G, x, y, z, r, h, a, t, seg = 4) { const o = a + Math.PI / 4; for (let i = 0; i < seg; i++) { const p = o + i / seg * Math.PI * 2, q = o + (i + 1) / seg * Math.PI * 2, m = (p + q) / 2, R = r * (seg === 4 ? 1.414 : 1); G.tri([x + Math.cos(q) * R, y, z + Math.sin(q) * R], [x + Math.cos(p) * R, y, z + Math.sin(p) * R], [x, y + h, z], [Math.cos(m) * 0.96, 0.28, Math.sin(m) * 0.96], [0, h / 3, r * 0.6, h / 3, r * 0.3, 0], 37, t); } }
function church(G, b, y0, P, N, cols, c, s) {
  const W = b.w / 2, D = b.d / 2, S = 0xffffff, by = y0 - 1, KF = LI.kfenster, ST = LI.stein;
  const body = (u0, u1, d, h) => { const q = P((u0 + u1) / 2, 0, 0), l = u1 - u0; for (const sg of [1, -1]) { const a = P(sg > 0 ? u0 : u1, sg * d, by), e = P(sg > 0 ? u1 : u0, sg * d, by); G.quad(a, e, [e[0], y0 + h, e[2]], [a[0], y0 + h, a[2]], N(0, sg), [0, 1, l / 6.5, 1, l / 6.5, 0, 0, 0], KF, S, 9); } for (const sg of [1, -1]) { const a = P(sg > 0 ? u1 : u0, sg * d, by), e = P(sg > 0 ? u1 : u0, -sg * d, by); G.quad(a, e, [e[0], y0 + h, e[2]], [a[0], y0 + h, a[2]], N(sg, 0), [0, h / 5, d * 0.4, h / 5, d * 0.4, 0, 0, 0], ST, S); } return q; };
  const gable = (u0, u1, d, y, h, t) => { for (const sg of [1, -1]) { const l = Math.hypot(d, h), a = P(sg > 0 ? u0 : u1, sg * (d + 0.6), y - 0.8), e = P(sg > 0 ? u1 : u0, sg * (d + 0.6), y - 0.8), f = P(sg > 0 ? u1 : u0, 0, y + h), g = P(sg > 0 ? u0 : u1, 0, y + h); G.quad(a, e, f, g, N(0, sg * h / l, d / l), [0, l / 2.6, (u1 - u0) / 2.6, l / 2.6, (u1 - u0) / 2.6, 0, 0, 0], LI.ziegel, t); const ea = P(sg > 0 ? u1 : u0, sg * d, y), eb = P(sg > 0 ? u1 : u0, -sg * d, y), ec = P(sg > 0 ? u1 : u0, 0, y + h); G.tri(ea, eb, ec, N(sg, 0), [0, 3, 4, 3, 2, 0], ST, S); } };
  body(-W + 14, W, D * 0.98, 9); gable(-W + 14, W, D * 0.98, y0 + 9, 4, 0x8a4a3a); body(-W + 14, W - 1, D * 0.6, 19); gable(-W + 14, W - 1, D * 0.6, y0 + 19, 11, 0x9c4a38);
  { const u = W * 0.35; const q = P(u, 0, 0); G.box(q[0], by, q[2], 12, 20, D * 2 + 9, b.a, KF, S, { us: 1 / 6, vs: 1 / 20, topL: ST }); G.box(q[0], y0 + 26, q[2], 3, 8, 3, b.a, ST, S, { us: 0.2, vs: 0.2 }); spire(G, q[0], y0 + 34, q[2], 1.9, 9, b.a, 0x4f6f63); cols.push({ x: q[0], z: q[2], fx: c, fz: s, hx: 6, hz: D + 4.5, y0: by, y1: y0 + 20 }); }
  { const q = P(-W + 7, 0, 0), t = 13; G.box(q[0], by, q[2], t, 27, t, b.a, KF, S, { us: 1 / 6.5, vs: 1 / 14 }); G.box(q[0], y0 + 26, q[2], t + 0.9, 1, t + 0.9, b.a, ST, 0xe8dcc4); G.box(q[0], y0 + 27, q[2], t - 1.4, 21, t - 1.4, b.a, KF, S, { us: 1 / 5.8, vs: 1 / 21, seed: 3 }); G.box(q[0], y0 + 48, q[2], t, 1.2, t, b.a, ST, 0xe8dcc4);
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = P(-W + 7 + i * 5.4, j * 5.4, 0); G.box(p[0], y0 + 49, p[2], 1.6, 5, 1.6, b.a, ST, S, { us: 0.2, vs: 0.2 }); spire(G, p[0], y0 + 54, p[2], 0.9, 5, b.a, 0x4f6f63); } spire(G, q[0], y0 + 49, q[2], 5.2, 34, b.a + 0.39, 0x4f6f63, 8); cols.push({ x: q[0], z: q[2], fx: c, fz: s, hx: t / 2, hz: t / 2, y0: by, y1: y0 + 60 }); }
}
function tower(G, b, y0) { const { x, z } = b; G.cyl(x, y0 - 3, z, 5.4, 2.6, 130, 14, LI.beton, 0xd8d8d4, { u: 5, v: 24 }); G.cyl(x, y0 + 126, z, 3, 8, 5, 18, LI.metall, 0xc8ccd0); G.cyl(x, y0 + 131, z, 8, 8, 9, 18, LI.glas, 0xffffff, { u: 16, v: 3 }); G.cyl(x, y0 + 140, z, 8, 3, 3, 18, LI.metall, 0xb0b4b8); G.cyl(x, y0 + 143, z, 1.3, 0.9, 34, 8, LI.plain, 0xd84028); G.cyl(x, y0 + 177, z, 0.7, 0.2, 24, 6, LI.plain, 0xf0f0f0); for (const h of [131, 178, 200]) G.box(x + (h < 140 ? 8 : 0), y0 + h, z, 0.9, 0.9, 0.9, 0, LI.plain, 0xff2010, { flag: 2 }); }

// vereinfachte Fernansicht: Quader plus Dachprisma
export function farBuilding(G, b, y0) {
  const st = STY[b.st], L = b.st === 'halle' ? LI.halle : LI[st[0]], r = rng(b.seed * 7 + 13), t = b.st === 'glas' || b.st === 'glas2' || b.st === 'buero' || b.st === 'kirche' ? 0xffffff : PLASTER[(r() * PLASTER.length) | 0], sd = b.seed & 255;
  if (b.st === 'funk') return tower(G, b, y0);
  if (b.st === 'kirche') { const P = (u, v, y) => [b.x + Math.cos(b.a) * u - Math.sin(b.a) * v, y, b.z + Math.sin(b.a) * u + Math.cos(b.a) * v]; return church(G, b, y0, P, (u, v, y = 0) => [Math.cos(b.a) * u - Math.sin(b.a) * v, y, Math.sin(b.a) * u + Math.cos(b.a) * v], [], 1, 0); }
  G.box(b.x, y0 - 3, b.z, b.w, b.h + 3, b.d, b.a, L, t, { us: 1 / st[1], vs: 1 / st[2], seed: sd, topL: LI.bitumen });
  if (b.roof !== 'flach') { const c = Math.cos(b.a), s = Math.sin(b.a), P = (u, v, y) => [b.x + c * u - s * v, y, b.z + s * u + c * v], g = b.roof === 'giebel', W = b.w / 2, D = b.d / 2, h = (g ? W * 1.1 : D * 0.8), y1 = y0 + b.h, rt = ROOF[sd % 5]; const A = [P(-W, D, y1), P(W, D, y1), P(W, -D, y1), P(-W, -D, y1)], R = g ? [P(0, D, y1 + h), P(0, -D, y1 + h)] : [P(-W, 0, y1 + h), P(W, 0, y1 + h)], n = (u, v) => [c * u - s * v, 0.7, s * u + c * v];
    if (g) { G.quad(A[1], A[2], R[1], R[0], n(0.7, 0), [0, 2, 3, 2, 3, 0, 0, 0], LI.ziegel, rt); G.quad(A[3], A[0], R[0], R[1], n(-0.7, 0), [0, 2, 3, 2, 3, 0, 0, 0], LI.ziegel, rt); G.tri(A[0], A[1], R[0], n(0, 1), [0, 1, 1, 1, .5, 0], LI.plain, t); G.tri(A[2], A[3], R[1], n(0, -1), [0, 1, 1, 1, .5, 0], LI.plain, t); }
    else { G.quad(A[0], A[1], R[1], R[0], n(0, 0.7), [0, 2, 3, 2, 3, 0, 0, 0], LI.ziegel, rt); G.quad(A[2], A[3], R[0], R[1], n(0, -0.7), [0, 2, 3, 2, 3, 0, 0, 0], LI.ziegel, rt); G.tri(A[1], A[2], R[1], n(1, 0), [0, 1, 1, 1, .5, 0], LI.plain, t); G.tri(A[3], A[0], R[0], n(-1, 0), [0, 1, 1, 1, .5, 0], LI.plain, t); } }
}

// Anbauteile für den Nahbereich (Falkenstadt): Fensterbänke, Gesimse, Rinnen, Balkone, Markisen, Dachaufbauten
export function anbau(E, b, y0, world) {
  const st = STY[b.st]; if (!st || ['kirche', 'funk', 'dkirche', 'glas'].includes(b.st) || b.h > 60) return; const c = Math.cos(b.a), s = Math.sin(b.a), W = b.w / 2, D = b.d / 2, sd = b.seed & 255, r = rng(b.seed * 3 + 1), y1 = y0 + b.h;
  const nW = Math.max(1, Math.round(b.w / st[1])), nD = Math.max(1, Math.round(b.d / st[1])), nF = Math.max(1, Math.round(b.h / st[2])), fh = b.h / nF, at = (u, v, y, w, h, d, L, t, o) => E.box(b.x + c * u - s * v, y, b.z + s * u + c * v, w, h, d, b.a, L, t, o), M = { altbau: [0.32, 0.36, 0.74], gruender: [0.36, 0.38, 0.77], fach: [0.32, 0.34, 0.66], wohn: [0.5, 0.42, 0.68], haus: [0.42, 0.44, 0.7], platte: [0.58, 0.5, 0.68] }[b.st];
  if (M && b.h < 24) for (const [n, sg, len, off] of [[nW, 1, b.w, D], [nW, -1, b.w, D]]) for (let f = 0; f < nF; f++) for (let i = 0; i < n; i++) { if (f === 0 && b.d > 9 && sg > 0 && nF > 2) continue; const bw = len / n, u = (-len / 2 + (i + 0.5) * bw), y = y0 + 0.35 + (b.h - 0.35) / nF * (f + 1 - M[2]) - 0.05; at(u, sg * (off + 0.06), y, bw * M[0] + 0.3, 0.07, 0.18, LI.plain, 0xc9c5ba); if (b.st === 'gruender' || b.st === 'altbau') at(u, sg * (off + 0.05), y + (b.h / nF) * 0.56, bw * M[0] + 0.34, 0.16, 0.16, LI.plain, 0xe6e1d5); }
  if (b.st === 'gruender' || b.st === 'altbau') { for (const y of [y0 + fh, y1 - 0.28]) at(0, D + 0.1, y, b.w, 0.26, 0.3, LI.plain, 0xe4dfd2); at(0, -D - 0.1, y1 - 0.28, b.w, 0.26, 0.3, LI.plain, 0xe4dfd2); }
  if (b.roof !== 'flach' && b.roof !== 'giebel' && b.st !== 'scheune') for (const sg of [1, -1]) { at(0, sg * (D + 0.5), y1 - 0.5, b.w + 0.6, 0.13, 0.14, LI.metall, sd % 2 ? 0x9c6a4c : 0xb2b8bc); at(-W + 0.2, sg * (D + 0.08), y0, 0.1, b.h - 0.4, 0.1, LI.metall, sd % 2 ? 0x9c6a4c : 0xb2b8bc); }
  if ((b.st === 'altbau' || b.st === 'gruender' || b.st === 'fach') && nF > 2 && b.d > 9) for (let i = 0; i < Math.round(b.w / 4.2); i++) if (r() < 0.5) { const u = -W + (i + 0.5) * b.w / Math.round(b.w / 4.2), t = [0xa83228, 0x2f6a4a, 0xd8b040, 0x3a5a8a, 0xe8e4d8][(sd + i) % 5]; const p = (a, v, y) => [b.x + c * (u + a) - s * (D + v), y, b.z + s * (u + a) + c * (D + v)]; const y = y0 + fh * 0.86; E.quad(p(-1.7, 1.5, y - 0.55), p(1.7, 1.5, y - 0.55), p(1.7, 0.02, y), p(-1.7, 0.02, y), [-s * 0.35, 0.93, c * 0.35], [0, 1, 4, 1, 4, 0, 0, 0], LI.plain, t); E.quad(p(1.7, 1.5, y - 0.57), p(-1.7, 1.5, y - 0.57), p(-1.7, 0.02, y - 0.02), p(1.7, 0.02, y - 0.02), [0, -1, 0], [0, 1, 4, 1, 4, 0, 0, 0], LI.plain, t); }
  if (b.st === 'balkon' || b.st === 'platte') { const k = b.st === 'balkon' ? 1 : 2; for (let f = 1; f < nF; f++) for (let i = 0; i < nW; i += k) { const bw = b.w / nW, u = -W + (i + 0.5) * bw, y = y0 + 0.35 + (b.h - 0.35) / nF * f; at(u, D + 0.7, y, bw * 0.92, 0.16, 1.4, LI.beton, 0xe2e0da); at(u, D + 1.38, y + 0.16, bw * 0.92, 0.9, 0.05, LI.metall, [0xc4d0d6, 0xd8a070, 0xe0e0dc][sd % 3]); } }
  if (b.roof === 'flach' && b.h > 12 && !(b.h > 24 && world && world.plaetze && dachWahl(world) === b)) for (let i = 0; i < 5; i++) at((r() - 0.5) * b.w * 0.7, (r() - 0.5) * b.d * 0.6, y1, 1 + r() * 2.4, 0.8 + r() * 1.3, 1 + r() * 1.6, LI.metall, 0xb8bec2, { us: 0.4, vs: 0.4 });
}
