// Kartenstücke: baut Gelände, Straßen, Kreuzungen, Blöcke, Häuser, Schilder und Bäume rund um die Kamera auf.
import * as THREE from './three.js';
import { clamp, lerp, smooth, noise, rng, hash2, TAU } from './util.js';
import { HALF, CH, NC, CELL, GN, PLACES, PAD, ORT, RT, gehweg } from './world.js';
import { ortExtra, wasserVorbereiten } from './ortbau.js';
import { S as SM } from './vehicles.js';
import { Geo, U } from './material.js';
import { LI } from './textures.js';
import { building, farBuilding, anbau } from './buildings.js';
import { ortshaus, ortsFern } from './ortshaus.js';

const SG = { yield: 0, stop: 1, main: 2, prio: 3, l30: 4, l50: 5, l70: 6, l100: 7, l60: 8, zone30: 9, end: 10, ab: 11, abEnd: 12, zebra: 13, curve: 14, rvl: 15 };

// Netz in n × n Felder teilen (gemeinsame Punkte, eigene Dreieckslisten), damit nur sichtbare und nahe Felder gezeichnet werden
function zerlegen(q, m, n, w, ax, az) {
  const I = q.index.array, P = q.attributes.position.array, L = Array.from({ length: n * n }, () => []), O = [];
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3, u = clamp(Math.floor(((P[a] + P[b] + P[d]) / 3 - ax) / w), 0, n - 1), v = clamp(Math.floor(((P[a + 2] + P[b + 2] + P[d + 2]) / 3 - az) / w), 0, n - 1); L[v * n + u].push(I[i], I[i + 1], I[i + 2]); }
  for (const l of L) { if (!l.length) continue; const h = new THREE.BufferGeometry(); for (const a in q.attributes) h.setAttribute(a, q.attributes[a]); h.setIndex(new THREE.BufferAttribute(new I.constructor(l), 1)); let x1 = 1e9, y1 = 1e9, z1 = 1e9, x2 = -1e9, y2 = -1e9, z2 = -1e9; for (const j of l) { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2]; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); z1 = Math.min(z1, z); z2 = Math.max(z2, z); }
    h.boundingSphere = new THREE.Sphere(new THREE.Vector3((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), Math.hypot(x2 - x1, y2 - y1, z2 - z1) / 2); const o = new THREE.Mesh(h, m); o.feld = [(x1 + x2) / 2, (z1 + z2) / 2, Math.max(x2 - x1, z2 - z1) / 2]; O.push(o); }
  return O;
}

export class Chunks {
  constructor(world, scene, mats, q) {
    this.w = world; this.scene = scene; this.M = mats; this.q = q; this.map = new Map(); this.queue = []; this.job = null; this.group = new THREE.Group(); scene.add(this.group); this.lampCells = new Map(); this.treeB = new Map();
    this.prepare(); const old = world.colliders.bind(world);
    world.colliders = (x, z, r, cb) => { old(x, z, r, cb); for (let b = Math.floor((z - r) / 32); b <= Math.floor((z + r) / 32); b++) for (let a = Math.floor((x - r) / 32); a <= Math.floor((x + r) / 32); a++) { const t = this.treeB.get(b * 4096 + a); if (t) for (let i = 0; i < t.length; i += 4) { const dx = t[i] - x, dz = t[i + 1] - z; if (dx * dx + dz * dz < r * r) { TC.x = t[i]; TC.z = t[i + 1]; TC.r = t[i + 3]; TC.y0 = t[i + 2] - 1; TC.y1 = t[i + 2] + 8; cb(TC); } } } };
    world.onBreak = c => { if (c.geo && c.geo.g) { const p = c.geo.g.attributes.position; for (let i = c.v0; i < c.v1; i++) p.setXYZ(i, 0, -200, 0); p.needsUpdate = true; } if (this.onProp) this.onProp(c); };
    // gemeinsame Indexlisten des Geländes
    const mk = st => { const I = [], n = GN + 1; for (let j = 0; j < GN; j += st) for (let i = 0; i < GN; i += st) { const a = j * n + i, b = a + st, c = a + st * n, d = c + st; I.push(a, c, b, b, c, d); } return new THREE.BufferAttribute(new Uint16Array(I), 1); };
    this.idx = [mk(1), mk(2)];
  }
  // ---- einmalige Vorarbeiten: Segmente, Laternen, Schilder und Blöcke den Kartenstücken zuordnen
  prepare() {
    const w = this.w, key = (x, z) => clamp(Math.floor((z + HALF) / CH), 0, NC - 1) * 64 + clamp(Math.floor((x + HALF) / CH), 0, NC - 1), put = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
    this.cSeg = new Map(); this.cNode = new Map(); this.cFace = new Map(); this.cProp = new Map(); this.key = key;
    for (const s of w.segs) put(this.cSeg, key(s.ax + s.dx / 2, s.az + s.dz / 2), s);
    for (const n of w.nodes) if (n.poly) put(this.cNode, key(n.x, n.z), n);
    this.faces(put); if (ORT) wasserVorbereiten(this, put); const P = (t, x, z, o) => put(this.cProp, key(x, z), { t, x, z, ...o });
    // Laternen
    const lamp = (x, z, a, h = 7.5, arm = 1.6) => { P('lamp', x, z, { a, h, arm }); const hx = x + Math.cos(a) * arm, hz = z + Math.sin(a) * arm, y = w.S(x, z) + h; for (let b = Math.floor((hz - 26) / 32); b <= Math.floor((hz + 26) / 32); b++) for (let c = Math.floor((hx - 26) / 32); c <= Math.floor((hx + 26) / 32); c++) put(this.lampCells, b * 4096 + c, [hx, y, hz, h > 6 ? 1 : 0.7]); };
    const q = {};
    for (const e of w.edges) {
      const T = e.T, vil = !e.city && (e.rural || e.type === 'land' || e.type === 'kreis');
      if (e.city || vil) { const two = e.type === 'haupt', st = two ? 32 : 30; let k = e.id & 1; for (let s = e.ta + 6; s < e.len - e.tb - 4; s += st) { w.at(e, s, q); if (ORT ? !w.inOrt(q.x, q.z) || e.art === 'gasse' || e.art === 'weg' || q.dk !== undefined : !e.city && !w.placeAt(q.x, q.z) && !e.rural && Math.hypot(q.x, q.z) > 1450) continue; if (!e.city && w.riverDist(q.x, q.z) < 60) continue; for (let sd of two ? [1, -1] : [k++ & 1 ? 1 : -1]) { if (ORT && T.walk && !gehweg(T, sd)) sd = -sd; const gw = gehweg(T, sd), o = T.hw + (gw ? gw - 0.35 : 0.7); if (w.imHaus(q.x - q.dz * (o + 0.5) * sd, q.z + q.dx * (o + 0.5) * sd)) continue; lamp(q.x - q.dz * o * sd, q.z + q.dx * o * sd, Math.atan2(-q.dx * sd, q.dz * sd), e.type === 'alt' ? 4.6 : 7.6, e.type === 'alt' ? 0.5 : two ? 2.2 : 1.5); } } }
      // Leitpfosten, Schutzplanken
      if (e.type === 'land' && !e.dorf || e.type === 'auto' || ORT && e.art === 'kreis') for (let s = e.ta + 25; s < e.len - e.tb - 10; s += 50) { w.at(e, s, q); if (w.placeAt(q.x, q.z)) continue; for (const sd of [1, -1]) { const o = T.hw + (e.type === 'auto' ? 0.4 : 0.9); if (e.type === 'auto' && sd < 0) continue; if (q.dk !== undefined) continue; P('post', q.x - q.dz * o * sd, q.z + q.dx * o * sd, { a: Math.atan2(q.dz, q.dx), dy: q.dy }); } }
      if (ORT && e.deck) for (let i = 0; i < e.p.length - 1; i++) { if (!(e.deck[i] === e.deck[i] && e.deck[i + 1] === e.deck[i + 1])) continue; const a = w.at(e, e.s[i] + 0.01), b = w.at(e, e.s[i + 1] - 0.01), tun = e.tun && e.tun.some(t => i >= t[0] && i < t[1]); if (tun || a.dk === undefined || b.dk === undefined) continue; for (const sd of [1, -1]) { const o = T.hw + Math.max(gehweg(T, sd), 0.45) + 0.12; P('rail', (a.x + b.x) / 2, (a.z + b.z) / 2, { yA: a.dk, yB: b.dk, x0: a.x - a.dz * o * sd, z0: a.z + a.dx * o * sd, x1: b.x - b.dz * o * sd, z1: b.z + b.dx * o * sd, d0: 0, d1: 0, riv: 1, sd }); } }
      if (e.type === 'auto' || e.type === 'land' || e.type === 'kreis' || e.type === 'stadt' && e.rural) for (let i = 0; i < e.p.length - 1; i++) {
        if (ORT && e.deck && e.deck[i] === e.deck[i]) continue;
        const s0 = Math.max(e.s[i], e.ta), s1 = Math.min(e.s[i + 1], e.len - e.tb); if (s1 - s0 < 1) continue; const a = w.at(e, s0), b = w.at(e, s1), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, riv = w.riverDist(mx, mz) < 58;
        for (const sd of [1, -1]) { let need = riv; const o = T.hw + (riv ? 0.35 : 0.75);
          if (e.type === 'auto') { need = true; if (sd > 0 && !riv) { const c = w.cells.get(Math.floor(mz / 32) * 4096 + Math.floor(mx / 32)); if (c) for (const g of c.s) if (g.e.type === 'ramp') { const px = mx - a.dz * 9 - g.ax, pz = mz + a.dx * 9 - g.az, t = clamp((px * g.dx + pz * g.dz) / g.L2, 0, 1); if (Math.hypot(px - g.dx * t, pz - g.dz * t) < 6.5) need = false; } } if (sd < 0) need = !e.outer || riv; }
          else if (!need && e.serp) { const fx = mx - a.dz * 14 * sd, fz = mz + a.dx * 14 * sd; need = w.T(fx, fz) < w.S(mx, mz) - 1.8 || w.T(mx - a.dz * 26 * sd, mz + a.dx * 26 * sd) < w.S(mx, mz) - 5; }
          if (need) P('rail', mx, mz, { yA: a.dk, yB: b.dk, x0: a.x - a.dz * o * sd, z0: a.z + a.dx * o * sd, x1: b.x - b.dz * o * sd, z1: b.z + b.dx * o * sd, d0: a.dy, d1: b.dy, riv, sd }); }
      }
      if (e.serp) for (let i = 3; i < e.p.length - 3; i++) { const a = e.p[i - 3], b = e.p[i], c = e.p[i + 3], t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]), d = Math.atan2(Math.sin(t), Math.cos(t)); if (Math.abs(d) > 0.75 && i % 2) { const sd = d > 0 ? -1 : 1, o = T.hw + 1.6; w.at(e, e.s[i], q); P('chev', q.x - q.dz * o * sd, q.z + q.dx * o * sd, { a: Math.atan2(q.dz, q.dx), left: d < 0 }); } }
    }
    // Schilder an Kreuzungen
    for (const n of w.nodes) if (n.arms && n.poly) for (const A of n.arms) {
      const e = A.e; if (e.type === 'feld' || e.type === 'race') continue; const out = !(e.T.one && !A.end), r = (s, o) => { w.at(e, A.end ? e.len - s : s, q); const k = A.end ? -1 : 1, dx = q.dx * k, dz = q.dz * k; return [q.x + dz * o, q.z - dx * o, Math.atan2(dz, dx)]; }, side = e.T.hw + (gehweg(e.T, A.end ? 1 : -1) ? 0.45 : 0.65), sgn = (id, s, o = {}) => { const [x, z, a] = r(s, side + (o.off || 0)); P('sign', x, z, { a, id, ...o }); };
      if (!out || e.len < 30) continue;
      if (n.ctl === 'signal') { const [x, z, a] = r(A.t + (e.city ? 3.6 : 1.5), side); P('signal', x, z, { a, n: n.id, g: A.g, big: e.type === 'haupt', hw: e.T.hw }); if (!e.T.one) A.sig = 1; }
      if (n.ctl === 'prio' || n.ctl === 'signal') { if (A.yield || n.ctl === 'signal' && e.T.prio < 6) sgn(hash2(n.id, 3) < 0.3 && n.ctl === 'prio' ? SG.stop : SG.yield, A.t + 1.2, { hi: n.ctl === 'signal' }), A.stop = hash2(n.id, 3) < 0.3 && n.ctl === 'prio'; else sgn(e.city || n.village ? SG.main : SG.prio, A.t + (e.city ? 1.5 : 22)); }
      // Tempo 30-Zone beginnt hinter der Kreuzung (gegenüberliegende Seite)
      if ((e.type === 'zone' || e.type === 'alt') && e.art !== 'gasse' && n.arms.some(B => B.e.T.prio > 5)) { w.at(e, A.end ? e.len - A.t - 5 : A.t + 5, q); const k = A.end ? -1 : 1, dx = q.dx * k, dz = q.dz * k; P('sign', q.x - dz * side, q.z + dx * side, { a: Math.atan2(-dz, -dx), id: SG.zone30 }); }
      if (e.exit) sgn(SG.l60, 150); if (n.ramp && !e.T.one) { const [x, z, a] = r(A.t + 34, side + 1.1); P('board', x, z, { a, lay: LI.zeichen, id: SG.ab, sz: 1.5 }); }
    }
    for (const e of w.edges) if (e.type === 'land' || e.type === 'kreis' || e.type === 'stadt' && e.rural) { // Ortstafeln und Streckenlimits
      let pv; for (let i = 0; i < e.p.length; i++) { const [x, z] = e.p[i], p = w.placeAt(x, z) || (!ORT && Math.hypot(x, z) < 1430 ? PLACES[0] : null); if (i && p !== pv) { w.at(e, e.s[i], q); const into = p ? 1 : -1, pl = PLACES.indexOf(p || pv), o = e.T.hw + 1.5; if (pl < 8) { P('board', q.x - q.dz * o * into, q.z + q.dx * o * into, { a: Math.atan2(-q.dz * into, -q.dx * into), lay: LI.orte, id: pl, sz: 1.9, ort: 1 }); P('board', q.x + q.dz * o * into, q.z - q.dx * o * into, { a: Math.atan2(q.dz * into, q.dx * into), lay: LI.orte2, id: pl, sz: 1.9, ort: 1 }); if (e.serp) P('sign', q.x + q.dz * o * into - q.dx * into * 9, q.z - q.dx * o * into - q.dz * into * 9, { a: Math.atan2(q.dz * into, q.dx * into), id: SG.l70 }); } } pv = p; }
    }
    // Autobahn-Wegweiser vor jeder Ausfahrt
    for (const e of w.ab) for (const r of w.edges) if (r.exit) { const [x, z] = r.p[0]; let bi = -1, bd = 30; e.p.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; bi = i; } }); if (bi < 0) continue; const id = ORT ? (r.name.includes('Korb') ? 0 : 1) : ['Nord', 'Ost', 'Süd', 'West'].findIndex(s => r.name.endsWith(s)); for (const m of [40, 0]) { const s = (e.s[bi] - m * 12 + e.len) % e.len; w.at(e, s, q); const o = e.T.hw + 3.4; P('board', q.x - q.dz * o, q.z + q.dx * o, { a: Math.atan2(-q.dz, -q.dx), lay: LI.blau, id, sz: 4.2, blau: 1, dy: q.dy }); } }
    // Blitzer
    this.radar = []; const RA = [[0, 28, 5], [3, 40, 5]]; for (const e of w.edges) if (ORT ? e.len > 90 && ['Winnender Straße', 'Kelterstraße', 'Bahnhofstraße'].includes(e.name) && e.art === 'ort' && !this.radar.some(r => r.name === e.name) : e.ring === 5 && e.id % 9 === 2 || e.name === 'B 10' && e.len > 500 && !this.radar.some(r => r.name === 'B 10') || e.name === 'B 27' && e.len > 900) { const s = e.len * 0.5; w.at(e, s, q); const o = e.T.hw + 1.1; this.radar.push({ e, s, x: q.x, z: q.z, name: e.name }); P('radar', q.x - q.dz * o, q.z + q.dx * o, { a: Math.atan2(-q.dz, -q.dx) }); }
  }
  faces(put) { // Häuserblöcke aus dem Straßengraphen
    const w = this.w, seen = new Set(); this.nFaces = 0;
    for (const n0 of w.nodes) if (n0.city) for (const A0 of n0.arms) {
      if (!A0.e.city || seen.has(A0.e.id * 2 + A0.end)) continue; let A = A0, n = n0, ok = true, g = 0; const P = [], R = [];
      do {
        seen.add(A.e.id * 2 + A.end); const e = A.e, hw = e.T.hw, s0 = A.end ? e.len - e.tb : e.ta, s1 = A.end ? e.ta : e.len - e.tb, k = A.end ? -1 : 1, q = {}, add = s => { w.at(e, s, q); const dx = q.dx * k, dz = q.dz * k; P.push([q.x + dz * hw, q.z - dx * hw, dz, -dx, e.T.side]); };
        add(s0); const L = A.end ? e.s.filter(s => s < s0 - 2 && s > s1 + 2).reverse() : e.s.filter(s => s > s0 + 2 && s < s1 - 2); L.forEach(add); add(s1);
        const m = w.nodes[A.end ? e.a : e.b], i = m.arms.findIndex(B => B.e === e && B.end === (A.end ? 0 : 1)), B = m.arms[(i + 1) % m.arms.length]; if (!B.e.city) { ok = false; break; }
        const c = m.arms[i].cs; for (let j = 0; j < 4; j++) P.push([m.poly[c + j][0], m.poly[c + j][1], 0, 0, Math.min(e.T.side, B.e.T.side)]); A = B; n = m;
      } while (A !== A0 && ++g < 40);
      if (!ok || g > 30) continue; let ar = 0, cx = 0, cz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; cx += a[0]; cz += a[1]; } cx /= P.length; cz /= P.length; if (Math.abs(ar) > 3e5) continue;
      for (let i = 0; i < P.length; i++) if (!P[i][2] && !P[i][3]) { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; P[i][2] = dz / l; P[i][3] = -dx / l; }
      put(this.cFace, this.key(cx, cz), { P, cx, cz, R: Math.hypot(cx, cz), ar }); this.nFaces++;
    }
  }
  lampAt(x, y, z, nx, ny, nz) { const c = this.lampCells.get(Math.floor(z / 32) * 4096 + Math.floor(x / 32)); if (!c) return 0; let s = 0; for (const l of c) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 700) continue; const d = Math.sqrt(d2) + 0.3, co = Math.max(0.12, (dx * nx + dy * ny + dz * nz) / d); s += l[3] * co * 70 / (d2 + 22) * (dy > -1 ? 1 : 0.25) * smooth(700, 300, d2); } return clamp(s * 88, 0, 255) | 0; }

  // ---- Fenster um die Kamera nachführen
  update(x, z, budget) {
    const n = this.q.win, h = (n - 1) / 2, ci = Math.floor((x + HALF) / CH), cj = Math.floor((z + HALF) / CH);
    if (ci !== this.ci || cj !== this.cj) {
      this.ci = ci; this.cj = cj; const want = []; for (let j = cj - h; j <= cj + h; j++) for (let i = ci - h; i <= ci + h; i++) if (i >= 0 && j >= 0 && i < NC && j < NC) want.push([j * 64 + i, i, j, Math.hypot(i - ci, j - cj)]);
      const ws = new Set(want.map(v => v[0])); for (const [k, c] of this.map) if (!ws.has(k)) { if (this.job && this.job.k === k) this.job = null; this.drop(k, c); }
      this.queue = want.filter(v => !this.map.has(v[0])).sort((a, b) => a[3] - b[3]);
    }
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.job) { const v = this.queue.shift(); if (!v) break; const c = { k: v[0], i: v[1], j: v[2], cols: [], props: [], trees: [], done: false }; this.map.set(v[0], c); this.job = { k: v[0], c, it: this.build(c) }; }
      if (this.job.it.next().done) { this.job.c.done = true; this.job = null; this.treesDirty = true; this.lodDirty = true; this.neuS = true; }
    }
    if (this.lodDirty || this.li !== ci || this.lj !== cj) { this.li = ci; this.lj = cj; this.lodDirty = false; for (const c of this.map.values()) if (c.ter && !c.ownIdx) { const d = Math.max(Math.abs(c.i - ci), Math.abs(c.j - cj)); c.ter.geometry.setIndex(this.idx[d <= (this.q.lod || 1) ? 0 : 1]); } }
    // Fernansicht nur dort ausblenden, wo das nahe Fenster vollständig steht
    let r = h; for (let q = 0; q <= h; q++) { let all = true; for (let j = cj - q; j <= cj + q && all; j++) for (let i = ci - q; i <= ci + q; i++) if (i >= 0 && j >= 0 && i < NC && j < NC) { const c = this.map.get(j * 64 + i); if (!c || !c.done) { all = false; break; } } if (!all) { r = q - 1; break; } }
    this.ready = r; U.uWin.value.set(-HALF + (ci + 0.5) * CH, -HALF + (cj + 0.5) * CH, r < 0 ? -1 : (r + 0.5) * CH, 0); if (this.w.fernH) { const W = U.uWin.value; for (const o of this.w.fernH.children) { const f = o.feld; o.visible = Math.max(Math.abs(f[0] - W.x), Math.abs(f[1] - W.y)) + f[2] > W.z; } }
    for (const c of this.map.values()) if (c.g) { c.g.visible = c.done && Math.max(Math.abs(c.i - ci), Math.abs(c.j - cj)) <= r; if (c.det) for (const m of c.det) { const f = m.feld; m.visible = Math.hypot(Math.max(0, Math.abs(x - f[0]) - f[2]), Math.max(0, Math.abs(z - f[1]) - f[2])) < this.q.det; } }
  }
  drop(k, c) { this.map.delete(k); if (c.g) { this.group.remove(c.g); c.g.traverse(o => { if (o.geometry) { o.geometry.setIndex(null); o.geometry.dispose(); } }); } for (const o of c.cols) this.w.delCol(o); for (const q of c.tk || []) this.treeB.delete(q); c.trees.length = 0; this.treesDirty = true; }

  *build(c) {
    const w = this.w, x0 = -HALF + c.i * CH, z0 = -HALF + c.j * CH, g = c.g = new THREE.Group(); g.visible = false; this.group.add(g);
    const lamp = (x, y, z, a, b, d) => this.lampAt(x, y, z, a, b, d), add = (G, m, cast) => { const q = G.build(); G.g = q; if (!q) return; const o = new THREE.Mesh(q, m); o.position.set(x0, 0, z0); o.receiveShadow = true; o.castShadow = !!cast; o.matrixAutoUpdate = false; o.updateMatrix(); g.add(o); return o; }, felder = (G, m, cast, n) => { const q = G.build(); G.g = q; if (!q) return []; return zerlegen(q, m, n, CH / n, 0, 0).map(o => { o.position.set(x0, 0, z0); o.feld[0] += x0; o.feld[1] += z0; o.receiveShadow = true; o.castShadow = !!cast; o.matrixAutoUpdate = false; o.updateMatrix(); g.add(o); return o; }); };
    const nG = () => { const G = new Geo(); G.ox = x0; G.oz = z0; G.lamp = lamp; return G; };
    this.terrain(c, x0, z0, g); yield;
    const R = nG(), D = nG(), B = nG(), F = nG(), E = this.q.det ? nG() : null; let k = 0;
    for (const s of this.cSeg.get(c.k) || []) { this.roadSeg(R, s, c); if (++k % 12 === 0) yield; }
    for (const n of this.cNode.get(c.k) || []) { this.junction(R, D, n); if (++k % 6 === 0) yield; }
    for (const f of this.cFace.get(c.k) || []) { this.block(R, f, c); yield; }
    if (Math.abs(x0 + CH / 2 - PAD.x) < 400 && Math.abs(z0 + CH / 2 - PAD.z) < 300) this.pad(R, D, x0, z0);
    for (const b of w.lotCh.get(c.k) || []) { const L = []; if (ORT) ortshaus(B, E, b, (x, z) => w.ground(x, z), L, w); else { const y0 = w.inCity(b.x, b.z) ? 7.12 : this.lotY(b); building(B, b, y0, w, L); if (E) anbau(E, b, y0, w); } for (const o of L) { w.addCol(o); c.cols.push(o); } if (++k % 5 === 0) yield; }
    for (const p of this.cProp.get(c.k) || []) { this.prop(F, p, c); if (++k % 30 === 0) yield; }
    if (ORT) { this.gaerten(B, E, c, x0, z0); yield; ortExtra(this, { R, D, B, F, E }, c); yield; } if (this.q.det && !ORT) { this.vorgarten(B, E, c, x0, z0); yield; }
    yield; if (c.tafeln && w.schildTex) { const P = [], U = [], I = []; for (const [x, y, z, a, id] of c.tafeln) for (const s of [1, -1]) { const C = Math.cos(a) * s, S = Math.sin(a) * s, k = P.length / 3, u = (id % 8) / 8, v = Math.floor(id / 8) / 32, b = 0.62; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x - x0 + C * (i * b + b * s) - S * 0.012, y + j * 0.1, z - z0 + S * (i * b + b * s) + C * 0.012); U.push(u + (i + 1) / 2 * 0.125, 1 - (v + (1 - j) / 2 / 32)); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); const m = new THREE.Mesh(q, w.schildTex); m.position.set(x0, 0, z0); g.add(m); }
    if (E) { c.det = felder(E, this.M.world, this.q.shadow > 2048, 4); for (const m of c.det) { m.visible = false; m.layers.set(1); } } add(R, this.M.world); yield; add(D, this.M.decal); felder(B, this.M.world, true, 2); yield; add(F, this.M.dbl, true); yield;
    yield* this.plant(c, x0, z0);
  }
  lotY(b) { const w = this.w, c = Math.cos(b.a), s = Math.sin(b.a); let m = -1e9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) m = Math.max(m, w.ground(b.x + c * u * b.w / 2 - s * v * b.d / 2, b.z + s * u * b.w / 2 + c * v * b.d / 2)); return m; }

  terrain(c, x0, z0, g) {
    const w = this.w, H = w.heights(c.i, c.j), n = GN + 1, N = n * n, sk = 4 * n, pos = new Float32Array((N + sk) * 3), nor = new Int8Array((N + sk) * 4), sp = new Uint8Array((N + sk) * 4), ti = new Uint8Array((N + sk) * 4), fl = new Float32Array(N + sk);
    const h = (i, j) => i >= 0 && j >= 0 && i <= GN && j <= GN ? H[j * n + i] : w.T(x0 + i * CELL, z0 + j * CELL); let allCity = true, anyCity = false; const inC = new Uint8Array(N);
    if (ORT) return this.gelaendeOrt(c, x0, z0, g, H, pos, nor, sp, ti, fl, h);
    const FL = [LI.gras, LI.acker, LI.getreide, LI.raps], q = { nx: 0, ny: 1, nz: 0 };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = x0 + i * CELL, z = z0 + j * CELL, y = H[k]; pos[k * 3] = i * CELL; pos[k * 3 + 1] = y; pos[k * 3 + 2] = j * CELL;
      const gx = (h(i + 1, j) - h(i - 1, j)) / 16, gz = (h(i, j + 1) - h(i, j - 1)) / 16, l = 1 / Math.sqrt(1 + gx * gx + gz * gz); nor[k * 4] = -gx * l * 127; nor[k * 4 + 1] = l * 127; nor[k * 4 + 2] = -gz * l * 127;
      const r = Math.hypot(x, z), ic = r < 940 || r < 1070 && w.inCity(x, z); inC[k] = r < 860 || r < 1070 && w.inCity(x, z) && w.inCity(x + 5, z) && w.inCity(x - 5, z) && w.inCity(x, z + 5) && w.inCity(x, z - 5) ? 1 : 0; if (ic) anyCity = true; else allCity = false;
      const f = w.forest(x, z), fd = w.field(x, z), dR = w.roadDist(x, z), vil = r < 1450 || w.placeAt(x, z); let wf = 0; if (fd.k && !vil && dR > 7 && f < 0.3 && y > 1.5) wf = 1; const rock = Math.max(smooth(0.86, 0.72, l), smooth(300, 380, y) * 0.8), wet = smooth(1.6, 0.2, y), wd = smooth(0.15, 0.6, f) * (dR < 5 ? 0.2 : 1);
      sp[k * 4 + 3] = 255 * Math.max(rock, wet * 0.8); sp[k * 4 + 2] = 255 * wd * (1 - rock) * (1 - wet); sp[k * 4 + 1] = 255 * wf * (1 - rock) * (1 - wd); sp[k * 4] = Math.max(0, 255 - sp[k * 4 + 1] - sp[k * 4 + 2] - sp[k * 4 + 3]);
      fl[k] = FL[fd.k]; const v = wf ? fd.h : 0.5 + 0.3 * noise(x / 140, z / 140), br = 118 + (v - 0.5) * 40; ti[k * 4] = br * (wet > 0.3 ? 1.1 : 1); ti[k * 4 + 1] = br * (wf && fd.k === 2 ? 1 + (fd.h - 0.5) * 0.25 : 1); ti[k * 4 + 2] = br * 0.97; ti[k * 4 + 3] = this.lampAt(x, y, z, 0, 1, 0);
    }
    let o = N; const cp = (k) => { for (let e = 0; e < 3; e++) pos[o * 3 + e] = pos[k * 3 + e]; pos[o * 3 + 1] -= 7; for (let e = 0; e < 4; e++) { nor[o * 4 + e] = nor[k * 4 + e]; sp[o * 4 + e] = sp[k * 4 + e]; ti[o * 4 + e] = ti[k * 4 + e]; } fl[o] = fl[k]; return o++; };
    if (allCity && !inC.includes(0)) return; const G = new THREE.BufferGeometry(); let I = null;
    const sI = []; for (const [a, b] of [[0, 1], [GN * n, 1], [0, n], [GN, n]]) { let p = -1, pk; for (let i = 0; i < n; i++) { const k = a + i * b, s = cp(k); if (i) { sI.push(pk, p, k, k, p, s, pk, k, p, k, s, p); } p = s; pk = k; } }
    if (anyCity) { I = []; for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * n + i, b = a + 1, e = a + n, d = e + 1; if (inC[a] + inC[b] + inC[e] + inC[d] < 4) I.push(a, e, b, b, e, d); } c.ownIdx = true; }
    G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); G.setAttribute('splat', new THREE.BufferAttribute(sp, 4, true)); G.setAttribute('tint', new THREE.BufferAttribute(ti, 4, true)); G.setAttribute('fl', new THREE.BufferAttribute(fl, 1));
    G.setIndex(I ? new THREE.BufferAttribute(new Uint16Array(I), 1) : this.idx[1]); G.computeBoundingSphere();
    const m = c.ter = new THREE.Mesh(G, this.M.terrain); m.position.set(x0, 0, z0); m.receiveShadow = true; g.add(m);
    if (!anyCity) { const s = new THREE.BufferGeometry(); for (const k in G.attributes) s.setAttribute(k, G.attributes[k]); s.setIndex(new THREE.BufferAttribute(new Uint16Array(sI), 1)); s.computeBoundingSphere(); const q2 = new THREE.Mesh(s, this.M.terrain); q2.position.copy(m.position); g.add(q2); }
  }

  gelaendeOrt(c, x0, z0, g, H, pos, nor, sp, ti, fl, h) { // Bodenarten kommen im Shader aus dem amtlichen Nutzungsraster, Farbe aus dem Luftbild
    const n = GN + 1, N = n * n, K2 = 2 * CELL;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = x0 + i * CELL, z = z0 + j * CELL, y = H[k]; pos[k * 3] = i * CELL; pos[k * 3 + 1] = y; pos[k * 3 + 2] = j * CELL; const gx = (h(i + 1, j) - h(i - 1, j)) / K2, gz = (h(i, j + 1) - h(i, j - 1)) / K2, l = 1 / Math.sqrt(1 + gx * gx + gz * gz); nor[k * 4] = -gx * l * 127; nor[k * 4 + 1] = l * 127; nor[k * 4 + 2] = -gz * l * 127;
      sp[k * 4] = 255; ti[k * 4] = ti[k * 4 + 1] = ti[k * 4 + 2] = 255; ti[k * 4 + 3] = this.lampAt(x, y, z, 0, 1, 0); }
    let o = N; const cp = k => { for (let e = 0; e < 3; e++) pos[o * 3 + e] = pos[k * 3 + e]; pos[o * 3 + 1] -= 9; for (let e = 0; e < 4; e++) { nor[o * 4 + e] = nor[k * 4 + e]; sp[o * 4 + e] = sp[k * 4 + e]; ti[o * 4 + e] = ti[k * 4 + e]; } return o++; }, sI = [];
    for (const [a, b] of [[0, 1], [GN * n, 1], [0, n], [GN, n]]) { let p = -1, pk; for (let i = 0; i < n; i++) { const k = a + i * b, s = cp(k); if (i) sI.push(pk, p, k, k, p, s, pk, k, p, k, s, p); p = s; pk = k; } }
    const G = new THREE.BufferGeometry(); for (const [nm, ar, sz, nz] of [['position', pos, 3], ['normal', nor, 4, true], ['splat', sp, 4, true], ['tint', ti, 4, true], ['fl', fl, 1]]) G.setAttribute(nm, new THREE.BufferAttribute(ar, sz, !!nz));
    G.setIndex(this.idx[1]); G.computeBoundingSphere(); const m = c.ter = new THREE.Mesh(G, this.M.terrain); m.position.set(x0, 0, z0); m.receiveShadow = true; g.add(m); const s = new THREE.BufferGeometry(); for (const k in G.attributes) s.setAttribute(k, G.attributes[k]); s.setIndex(new THREE.BufferAttribute(new Uint16Array(sI), 1)); s.boundingSphere = G.boundingSphere; const q2 = new THREE.Mesh(s, this.M.terrain); q2.position.copy(m.position); g.add(q2);
  }
  gleis(G, a, b, sg) { // Schienen, Oberleitungsmasten und Fahrdraht
    const L = Math.hypot(b.q.x - a.q.x, b.q.z - a.q.z), an = Math.atan2(b.q.z - a.q.z, b.q.x - a.q.x), P = (c, o, y) => { const p = c.p(o); return [p[0], p[1] + y, p[2]]; };
    for (const t of [-2.05, 2.05]) for (const r of [-0.72, 0.72]) { const o = t + r, n = [0, 1, 0]; G.quad(P(a, o - 0.035, 0.17), P(a, o + 0.035, 0.17), P(b, o + 0.035, 0.17), P(b, o - 0.035, 0.17), n, [0, 0, 1, 0, 1, 1, 0, 1], LI.metall, 0xe8eaec); for (const s of [1, -1]) { const A = P(a, o + 0.05 * s, 0), B = P(b, o + 0.05 * s, 0), C = P(b, o + 0.035 * s, 0.17), D = P(a, o + 0.035 * s, 0.17), m = [-Math.sin(an) * s, 0.1, Math.cos(an) * s]; s > 0 ? G.quad(B, A, D, C, m, [0, 1, 1, 1, 1, 0, 0, 0], LI.metall, 0x7a5a44) : G.quad(A, B, C, D, m, [0, 1, 1, 1, 1, 0, 0, 0], LI.metall, 0x7a5a44); } }
    for (const t of [-2.05, 2.05]) for (const y of [5.6, 6.9]) { const A = P(a, t, y), B = P(b, t, y); G.quad([A[0], A[1], A[2]], [B[0], B[1], B[2]], [B[0], B[1] + 0.03, B[2]], [A[0], A[1] + 0.03, A[2]], [-Math.sin(an), 0, Math.cos(an)], [0, 0, 1, 0, 1, 1, 0, 1], LI.plain, 0x30302c); G.quad([B[0], B[1], B[2]], [A[0], A[1], A[2]], [A[0], A[1] + 0.03, A[2]], [B[0], B[1] + 0.03, B[2]], [Math.sin(an), 0, -Math.cos(an)], [0, 0, 1, 0, 1, 1, 0, 1], LI.plain, 0x30302c); }
    if (sg.i % 5 === 0) for (const s of [1, -1]) { const p = P(a, 4.9 * s, 0), q = P(a, 2.05 * s, 0); G.box(p[0], p[1] - 1.2, p[2], 0.26, 9, 0.26, an, LI.metall, 0x8d9791); G.box((p[0] + q[0]) / 2, p[1] + 6.85, (p[2] + q[2]) / 2, 0.08, 0.08, 3.1, an, LI.metall, 0x8d9791); G.box((p[0] + q[0]) / 2, p[1] + 5.7, (p[2] + q[2]) / 2, 0.06, 0.06, 3, an, LI.metall, 0x8d9791); }
  }

  roadSeg(G, sg, c) {
    if (sg.tun) return;
    const w = this.w, e = sg.e, T = e.T, s0 = Math.max(e.s[sg.i], e.ta), s1 = Math.min(e.s[sg.i + 1], e.len - e.tb); if (s1 - s0 < 0.05) return; const L = LI[T.tex], hw = T.hw, lift = 0.012 + T.prio * 0.003 + (e.type === 'ramp' ? -0.008 : 0);
    const st = (s) => { const q = w.at(e, s), y = (q.dk !== undefined ? q.dk : w.S(q.x, q.z) + q.dy) + lift; return { q, y, s, p: (o, d = 0) => { const X = q.x - q.dz * o, Z = q.z + q.dx * o; return [X, (q.dk === undefined && Math.abs(o) <= hw + 0.01 ? w.S(X, Z) + q.dy + lift : y) + d, Z]; } }; };
    const a = st(s0), b = st(s1), v0 = s0 / T.rep, v1 = s1 / T.rep, n = [0, 1, 0]; { const o = {}; w.S(a.q.x, a.q.z, o); n[0] = o.nx; n[1] = o.ny; n[2] = o.nz; }
    const cols = hw > 4.5 ? [-hw, -hw / 2, 0, hw / 2, hw] : [-hw, 0, hw];
    for (let i = 0; i < cols.length - 1; i++) { const l = cols[i], r = cols[i + 1], u0 = (l + hw) / (2 * hw), u1 = (r + hw) / (2 * hw); G.quad(a.p(l), a.p(r), b.p(r), b.p(l), n, [u0, v0, u1, v0, u1, v1, u0, v1], L, 0xffffff, 0, 0, 1); }
    const mx = (a.q.x + b.q.x) / 2, mz = (a.q.z + b.q.z) / 2, dy = Math.max(a.q.dy, b.q.dy), riv = w.riverDist(mx, mz) < 58 && !e.city, span = dy > 0.5 && w.underSpan(mx, mz);
    if (e.type === 'bahn') this.gleis(G, a, b, sg);
    if (ORT) return this.ortRand(G, a, b, sg, s0, s1, c);
    if (T.walk && dy < 0.05) { const W = T.walk; for (const sd of [1, -1]) { this.strip(G, a, b, hw * sd, (hw - 0.001) * sd, 0, 0.10, LI.beton, s0, s1, sd, 0xdcdad4); this.strip(G, a, b, hw * sd, (hw + 0.13) * sd, 0.10, 0.10, LI.beton, s0, s1, sd, 0xe2e0da); this.strip(G, a, b, (hw + 0.13) * sd, (hw + W) * sd, 0.10, 0.105, e.id % 3 ? LI.gehweg : LI.pflaster, s0, s1, sd, 0xe4e0d8); this.strip(G, a, b, (hw + W) * sd, (hw + W + 0.45) * sd, 0.105, -0.35, LI.beton, s0, s1, sd, 0xcac6bc); } if (!span) return; }
    if (e.city) { if (e.ring === 6) for (const [o0, o1, d0, d1, t, uu] of [[hw, hw, 0, 0.12, LI.beton, 1], [hw, hw + 3.3, 0.12, 0.12, LI.gehweg, 3.3 / 2.4], [hw + 3.3, hw + 4.2, 0.12, -0.5, LI.gras, 1]]) this.strip(G, a, b, o0, o1, d0, d1, t, s0, s1, 1); return; }
    for (const sd of [1, -1]) {
      if (riv || span) { // Brücke: Kappe, Randbalken, Unterseite
        this.strip(G, a, b, hw * sd, (hw + 0.6) * sd, 0, 0.14, LI.beton, s0, s1, sd); this.strip(G, a, b, (hw + 0.6) * sd, (hw + 0.6) * sd, 0.14, -1.15, LI.beton, s0, s1, sd); if (sd > 0) { const p = (o, c) => c.p(o, -1.15); G.quad(p(hw + 0.6, a), p(-hw - 0.6, a), p(-hw - 0.6, b), p(hw + 0.6, b), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.beton, 0x9a9a96); }
        if (riv && sg.i % 3 === 0 && sd > 0) { const y = w.S(mx, mz) - 1.1; G.box(mx, -5, mz, 1.3, y + 5, hw * 1.7, Math.atan2(a.q.dz, a.q.dx), LI.beton, 0xd0d0cc, { us: 0.3, vs: 0.3, noTop: 1 }); }
      } else if (dy > 0.05) { // Damm
        const w1 = hw + 1.6; this.strip(G, a, b, hw * sd, w1 * sd, 0, -0.03, LI.gras, s0, s1, sd); const f = (c) => { const h = c.q.dy + 0.45; return [w1 + 1.6 * h, -h]; }, A = f(a), B = f(b); const p0 = a.p(w1 * sd, -0.03), p1 = b.p(w1 * sd, -0.03), p2 = b.p(B[0] * sd, B[1]), p3 = a.p(A[0] * sd, A[1]), nn = [-a.q.dz * sd * 0.53, 0.85, a.q.dx * sd * 0.53], uv = [0, s0 / 4, 0, s1 / 4, 1.5, s1 / 4, 1.5, s0 / 4]; sd > 0 ? G.quad(p3, p2, p1, p0, nn, [1.5, s0 / 4, 1.5, s1 / 4, 0, s1 / 4, 0, s0 / 4], LI.gras) : G.quad(p0, p1, p2, p3, nn, uv, LI.gras);
      } else if (e.type === 'feld') this.strip(G, a, b, hw * sd, (hw + (ORT ? 0.9 : 1.7)) * sd, -0.01, ORT ? -0.36 : -0.42, ORT ? LI.wiese : LI.gras, s0, s1, sd, ORT ? 0xb9c08c : 0xdfe4d0); else { this.strip(G, a, b, hw * sd, (hw + 0.5) * sd, -0.01, -0.05, LI.schotter, s0, s1, sd, 0xa8a48c); this.strip(G, a, b, (hw + 0.5) * sd, (hw + 1.8) * sd, -0.05, -0.44, LI.gras, s0, s1, sd, 0xdfe4d0); }
    }
    if (span || dy > 5) for (const c of w.crossings) { if (Math.hypot(c.x - mx, c.z - mz) > 40 || c.mid && c.mid !== (e.type === 'bahn' ? w.bahn : w.abMid)) continue; w.underSpan(c.x, c.z); if (c.wall === undefined) c.wall = 0; if (c.wall < 99 && !c['w' + e.id]) { c['w' + e.id] = 1; const ang = Math.atan2(c.dir[1], c.dir[0]); for (const k of [1, -1]) { const X = c.x + c.dir[0] * (c.span + 0.4) * k, Z = c.z + c.dir[1] * (c.span + 0.4) * k; c.col = c.col || []; c.col.push({ x: X, z: Z, fx: c.dir[0], fz: c.dir[1], hx: 0.7, hz: c.wd ? c.wd / 2 : 15.5, y0: w.S(X, Z) - 1, y1: w.S(X, Z) + 5.3 }); } if (c.col.length === 2) c.col.forEach(o => w.addCol(o)); } if (e.outer && Math.hypot(c.x - mx, c.z - mz) < 20 && !G['wall' + c.i]) { G['wall' + c.i] = 1; const ang = Math.atan2(c.dir[1], c.dir[0]); for (const k of [1, -1]) { const X = c.x + c.dir[0] * (c.span + 0.4) * k, Z = c.z + c.dir[1] * (c.span + 0.4) * k; G.box(X, w.S(X, Z) - 1, Z, 1.2, c.wd ? 5.6 : 6.4, c.wd || 31, ang, LI.beton, 0xe0dfda, { us: 0.2, vs: 0.2 }); } } }
  }
  ortRand(G, a, b, sg, s0, s1, c) { // in Kreuzungsnähe in kurzen Stücken, damit kein Gehweg quer über eine andere Fahrbahn läuft
    const e = sg.e, nah = Math.min(s0 - e.ta, e.len - e.tb - s1) < 26, m = nah && e.type !== 'bahn' ? Math.ceil((s1 - s0) / 2.2) : 1; if (m < 2) return this.ortRand2(G, a, b, sg, s0, s1, c); const w = this.w, T = e.T, hw = T.hw, st = s => { const t = (s - s0) / (s1 - s0), L = {}, q = w.at(e, s, {}); void L; const y = lerp(a.y, b.y, t); return { q, y: q.dk !== undefined ? y : w.S(q.x, q.z) + q.dy + (a.y - (a.q.dk !== undefined ? a.q.dk : w.S(a.q.x, a.q.z) + a.q.dy)), s, p: (o, d = 0) => { const X = q.x - q.dz * o, Z = q.z + q.dx * o; return [X, (q.dk !== undefined ? y : w.S(q.x, q.z) + q.dy + 0.02) + d, Z]; } }; };
    let u = st(s0); for (let i = 1; i <= m; i++) { const v = st(lerp(s0, s1, i / m)); this.ortRand2(G, u, v, sg, u.s, v.s, c, true); u = v; }
  }
  ortRand2(G, a, b, sg, s0, s1, c, pruef) { // Straßenrand in Schwaikheim: Bordstein, Gehweg je Seite, Bankett oder Brückenkappe
    const w = this.w, e = sg.e, T = e.T, hw = T.hw, dk = sg.k0 !== undefined, inn = e.rural || w.inOrt(a.q.x, a.q.z), S = (o0, o1, d0, d1, L, sd, t) => this.strip(G, a, b, o0 * sd, o1 * sd, d0, d1, L, s0, s1, sd, t); let br = hw;
    for (const sd of [1, -1]) { const W = gehweg(T, sd); let o = hw; if (pruef) { const x = (a.q.x + b.q.x) / 2 - a.q.dz * (hw + (W || 0.6) * 0.6) * sd, z = (a.q.z + b.q.z) / 2 + a.q.dx * (hw + (W || 0.6) * 0.6) * sd, r = w.roadAt(x, z, a.y, 0); if (r && r.e !== e) { br = Math.max(br, hw + 0.7); continue; } }
      if (W) { S(hw, hw - 0.001, 0, 0.10, LI.beton, sd, 0xdcdad4); S(hw, hw + 0.13, 0.10, 0.10, LI.beton, sd, 0xe2e0da); S(hw + 0.13, hw + W, 0.10, 0.105, e.id % 3 ? LI.gehweg : LI.pflaster, sd, 0xe4e0d8); o = hw + W; if (!dk) S(o, o + 0.45, 0.105, -0.35, LI.beton, sd, 0xcac6bc); }
      else if (dk) { S(hw, hw + 0.45, 0, 0.14, LI.beton, sd); o = hw + 0.45; }
      else if (e.type === 'feld') S(hw, hw + 0.9, -0.01, -0.36, LI.wiese, sd, 0xb9c08c);
      else if (inn && e.type !== 'auto' && e.type !== 'ramp' && e.type !== 'bahn') { S(hw, hw + 0.32, 0.004, 0.02, LI.pflaster, sd, 0xd0ccc2); S(hw + 0.32, hw + 0.85, 0.02, -0.35, LI.beton, sd, 0xbab6ac); }
      else { S(hw, hw + 0.5, -0.01, -0.05, LI.schotter, sd, 0xa8a48c); S(hw + 0.5, hw + 1.8, -0.05, -0.44, e.type === 'bahn' ? LI.schotter : LI.gras, sd, e.type === 'bahn' ? 0xa8a49a : 0xdfe4d0); }
      if (dk) { o += 0.25; S(o - 0.25, o, W ? 0.105 : 0.14, 0.14, LI.beton, sd); S(o, o, 0.14, -1.05, LI.beton, sd, 0xd6d4cc); br = Math.max(br, o); } }
    if (!dk) return; const p = (o, q) => q.p(o, -1.05); G.quad(p(br, a), p(-br, a), p(-br, b), p(br, b), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.beton, 0x9a9a96);
    const an = Math.atan2(a.q.dz, a.q.dx), block = (q, y, wd, tief) => { const g = w.ground(q.x, q.z), h = y - 1.05 - g; if (h < 0.6) return; G.box(q.x, g - 1.5, q.z, tief, h + 1.5, wd, an, LI.beton, 0xcfcdc6, { us: 0.3, vs: 0.3 }); const o = { x: q.x, z: q.z, fx: Math.cos(an), fz: Math.sin(an), hx: tief / 2, hz: wd / 2, y0: g - 2, y1: y - 1.1 }; w.addCol(o); c.cols.push(o); };
    const K = e.deck, i = sg.i, frei = k => !(K[k] === K[k]); if (i === 0 || frei(i - 1)) block(w.at(e, Math.min(e.len, e.s[i] + 5.2), {}), a.y, br * 2 - 0.2, 1.4); if (i + 2 >= K.length || frei(i + 2)) block(w.at(e, Math.max(0, e.s[i + 1] - 5.2), {}), b.y, br * 2 - 0.2, 1.4);
    if (Math.floor(s0 / 26) !== Math.floor(s1 / 26)) { const m = w.at(e, (s0 + s1) / 2, {}); if (a.y - w.ground(m.x, m.z) > 4.5) { const r = w.roadAt(m.x, m.z, w.S(m.x, m.z), 1.2); if (!r || r.e === e) block(m, (a.y + b.y) / 2, br * 1.3, 1.1); } }
  }
  strip(G, a, b, o0, o1, d0, d1, L, s0, s1, sd, t = 0xffffff) { const p0 = a.p(o0, d0), p1 = b.p(o0, d0), p2 = b.p(o1, d1), p3 = a.p(o1, d1), wd = Math.hypot(o1 - o0, d1 - d0), k = 1 / 2.4, vert = Math.abs(o1 - o0) < 0.01, n = vert ? (d1 > d0 ? [a.q.dz * sd, 0, -a.q.dx * sd] : [-a.q.dz * sd, 0, a.q.dx * sd]) : [0, 1, 0], u = [0, s0 * k, 0, s1 * k, wd * k, s1 * k, wd * k, s0 * k]; sd > 0 ? G.quad(p3, p2, p1, p0, n, [wd * k, s0 * k, wd * k, s1 * k, 0, s1 * k, 0, s0 * k], L, t) : G.quad(p0, p1, p2, p3, n, u, L, t); }

  junction(G, D, n) {
    const w = this.w, P = n.poly, y = (x, z) => w.S(x, z) + 0.014, L = n.mat === SM.cobble ? LI.cobble : n.mat === SM.dirt ? LI.wiese : n.arms.every(a => a.e.type === 'feld') ? LI.beton : LI.asphalt, k = 1 / 6.4, nr = { nx: 0, ny: 1, nz: 0 }; w.S(n.x, n.z, nr);
    const c = G.v(n.x, y(n.x, n.z), n.z, nr.nx, nr.ny, nr.nz, n.x * k, n.z * k, L, 0xffffff, 0, 0, 1), id = P.map(p => G.v(p[0], y(p[0], p[1]), p[1], nr.nx, nr.ny, nr.nz, p[0] * k, p[1] * k, L, 0xffffff, 0, 0, 1)); for (let i = 0; i < id.length; i++) G.i.push(c, id[(i + 1) % id.length], id[i]);
    if (n.kr && !n.wende) { const r = n.kr - 6.2, m = 28, yy = (x, z) => w.S(x, z), col = n.isl = n.isl || { x: n.x, z: n.z, r: r - 0.6, y0: w.S(n.x, n.z) - 1, y1: w.S(n.x, n.z) + 0.9 }; for (let i = 0; i < m; i++) { const a = i / m * TAU, b = (i + 1) / m * TAU, p = (q, t, h) => [n.x + Math.cos(t) * q, yy(n.x + Math.cos(t) * q, n.z + Math.sin(t) * q) + h, n.z + Math.sin(t) * q], md = (a + b) / 2, nn = [Math.cos(md), 0, Math.sin(md)]; G.quad(p(r + 1.5, b, 0.02), p(r + 1.5, a, 0.02), p(r, a, 0.1), p(r, b, 0.1), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.pflaster, 0xffffff, 0, 0, 1); G.quad(p(r, b, 0.1), p(r, a, 0.1), p(r, a, 0.3), p(r, b, 0.3), nn, [0, 0, 1, 0, 1, .2, 0, .2], LI.beton, 0xeeeeea); G.quad(p(r, b, 0.3), p(r, a, 0.3), p(r * 0.5, a, 0.95), p(r * 0.5, b, 0.95), [nn[0] * 0.2, 0.97, nn[2] * 0.2], [0, 0, 1, 0, 1, 1, 0, 1], LI.gras, 0xe6f0d0); G.tri(p(r * 0.5, b, 0.95), p(r * 0.5, a, 0.95), [n.x, yy(n.x, n.z) + 1.15, n.z], [0, 1, 0], [0, 0, 1, 0, .5, .5], LI.gras, 0xe6f0d0); } if (!n.islOn) { n.islOn = 1; w.addCol(col); } }
    if (ORT) for (let i = 0; i < n.arms.length; i++) { // Gehweg um die Ecken
      const A = n.arms[i], B = n.arms[(i + 1) % n.arms.length], wa = gehweg(A.e.T, A.end ? -1 : 1), wb = gehweg(B.e.T, B.end ? 1 : -1); if (!wa && !wb || n.arms.length < 2) continue; const W = Math.min(wa || wb, wb || wa), pts = [n.poly[i * 6 + 1], n.poly[i * 6 + 2], n.poly[i * 6 + 3], n.poly[i * 6 + 4], n.poly[i * 6 + 5], n.poly[(i * 6 + 6) % n.poly.length]]; if (pts.some(q => !q)) continue; const nor = pts.map((q, j) => { const u = pts[Math.max(0, j - 1)], v = pts[Math.min(5, j + 1)], dx = v[0] - u[0], dz = v[1] - u[1], l = Math.hypot(dx, dz) || 1; let nx = dz / l, nz = -dx / l; if (nx * (q[0] - n.x) + nz * (q[1] - n.z) < 0 && !(j === 0 || j === 5)) { nx = -nx; nz = -nz; } return [nx, nz]; }); const d0 = A.e.T.hw, sA = [A.dz * -1, A.dx], sB = [B.dz, -B.dx]; nor[0] = sA; nor[5] = sB; void d0;
      const q = (j, o, h) => { const X = pts[j][0] + nor[j][0] * o, Z = pts[j][1] + nor[j][1] * o; return [X, w.S(X, Z) + h, Z]; }; for (let j = 0; j < 5; j++) { const u = j * 0.6; G.quad(q(j + 1, 0, 0), q(j, 0, 0), q(j, 0, 0.1), q(j + 1, 0, 0.1), [-nor[j][0], 0, -nor[j][1]], [0, 0.1, 1, 0.1, 1, 0, 0, 0], LI.beton, 0xdcdad4); G.quad(q(j, 0, 0.1), q(j + 1, 0, 0.1), q(j + 1, W, 0.105), q(j, W, 0.105), [0, 1, 0], [u, 0, u + 0.6, 0, u + 0.6, W / 2.4, u, W / 2.4], LI.gehweg, 0xe4e0d8); G.quad(q(j + 1, 0, 0.1), q(j, 0, 0.1), q(j, W, 0.105), q(j + 1, W, 0.105), [0, 1, 0], [u, 0, u + 0.6, 0, u + 0.6, W / 2.4, u, W / 2.4], LI.gehweg, 0xe4e0d8); G.quad(q(j, W, 0.105), q(j + 1, W, 0.105), q(j + 1, W + 0.45, -0.35), q(j, W + 0.45, -0.35), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.beton, 0xcac6bc); G.quad(q(j + 1, W, 0.105), q(j, W, 0.105), q(j, W + 0.45, -0.35), q(j + 1, W + 0.45, -0.35), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.beton, 0xcac6bc); }
    }
    if (!w.inCity(n.x, n.z)) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; let arm = false; for (const A of n.arms) if (Math.hypot((a[0] + b[0]) / 2 - A.px, (a[1] + b[1]) / 2 - A.pz) < 0.6) arm = true; if (arm) continue; const o = q => { const dx = q[0] - n.x, dz = q[1] - n.z, l = Math.hypot(dx, dz); return [q[0] + dx / l * 1.8, y(q[0], q[1]) - 0.42, q[1] + dz / l * 1.8]; }; G.quad([b[0], y(b[0], b[1]), b[1]], [a[0], y(a[0], a[1]), a[1]], o(a), o(b), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.gras, 0xdfe4d0); }
    // Haltelinien, Zebrastreifen, Pfeile
    for (const A of n.arms) {
      const e = A.e; if (e.type === 'feld' || e.type === 'race' || e.T.one && !A.end || n.arms.length < 3) continue; const hw = e.T.hw, pt = (s, o) => { const q = w.at(e, A.end ? e.len - s : s), d = A.end ? -1 : 1, X = q.x + q.dz * d * o, Z = q.z - q.dx * d * o; return [X, w.S(X, Z) + 0.05, Z]; }, bar = (s0, s1, o0, o1, t = 0xf0f0ea) => D.quad(pt(s0, o1), pt(s0, o0), pt(s1, o0), pt(s1, o1), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.plain, t, 0, 0, 1);
      const cw = n.ctl === 'signal' && e.city; if (e.type === 'alt' || e.T.mat === SM.cobble) continue;
      if (cw) { for (const s of [A.t + 0.2, A.t + 3.0]) for (let o = -hw + 0.4; o < hw - 0.5; o += 1) bar(s, s + 0.12, o, o + 0.5); bar(A.t + 4, A.t + 4.5, 0.12, hw - 0.35); }
      else if (n.ctl === 'signal') bar(A.t + 0.6, A.t + 1.1, 0.12, hw - 0.3); else if (n.kr && ORT) { if (e.T.walk && e.len > 25) for (let o = -hw + 0.25; o < hw - 0.4; o += 1) bar(A.t + 3.2, A.t + 6.2, o, o + 0.5); for (let o = 0.2; o < hw - 0.6; o += 0.75) bar(A.t + 0.3, A.t + 0.65, o, o + 0.5); } else if (A.yield && A.stop) bar(A.t + 0.4, A.t + 0.9, 0.12, hw - 0.3); else if (A.yield) for (let o = 0.2; o < hw - 0.6; o += 0.75) bar(A.t + 0.4, A.t + 0.75, o, o + 0.5);
    }
  }
  block(G, f, c) {
    const P = f.P, n = P.length, Y = 7.12, wd = i => P[i][4], I = P.map((p, i) => [p[0] + p[2] * wd(i), p[1] + p[3] * wd(i)]); let s = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], b = P[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; const u0 = s / 2.4, u1 = (s + l) / 2.4; s += l;
      G.quad([a[0], 7, a[1]], [b[0], 7, b[1]], [b[0], Y, b[1]], [a[0], Y, a[1]], [-a[2], 0, -a[3]], [u0, .05, u1, .05, u1, 0, u0, 0], LI.beton, 0xe6e4de);
      G.quad([a[0], Y, a[1]], [b[0], Y, b[1]], [I[j][0], Y, I[j][1]], [I[i][0], Y, I[i][1]], [0, 1, 0], [u0, 0, u1, 0, u1, wd(j) / 2.4, u0, wd(i) / 2.4], LI.gehweg); }
    const L = f.R < 330 ? LI.cobble : f.R < 640 ? LI.platten : LI.gras, k = f.R < 330 ? 1 / 6 : 1 / 4.2, pts = I.map(q => new THREE.Vector2(q[0], q[1])), id = I.map(q => G.v(q[0], Y - 0.002, q[1], 0, 1, 0, q[0] * k, q[1] * k, L, L === LI.gras ? 0xd8e8c8 : 0xffffff));
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) { const [a, b, e] = t, cr = (I[b][0] - I[a][0]) * (I[e][1] - I[a][1]) - (I[b][1] - I[a][1]) * (I[e][0] - I[a][0]); cr < 0 ? G.i.push(id[a], id[b], id[e]) : G.i.push(id[a], id[e], id[b]); }
    // Bäume im Hof und auf dem Platz
    const r = rng(Math.round(f.cx * 7 + f.cz)), m = f.R < 100 ? 0 : f.R < 330 ? 1 : f.R < 640 ? 4 : 12; for (let i = 0; i < m; i++) { const x = f.cx + (r() - 0.5) * 46, z = f.cz + (r() - 0.5) * 46; this.tryTree(c, x, z, Y, 0.55 + r() * 0.4, 0, r()); }
    if (f.R < 60) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.2, x = Math.cos(a) * 78, z = Math.sin(a) * 78; this.tryTree(c, x, z, Y, 0.55, 0, r()); }
  }
  pad(G, D, x0, z0) { // Testgelände mit Bremsstrecke und Slalom
    const w = this.w, L = LI.asphalt, st = 20; for (let z = PAD.z - PAD.hz; z < PAD.z + PAD.hz; z += st) for (let x = PAD.x - PAD.hx; x < PAD.x + PAD.hx; x += st) { if (this.key(x + 10, z + 10) !== this.key(x0 + 9, z0 + 9)) continue; const p = (a, b) => [a, w.S(a, b) + 0.02, b]; G.quad(p(x, z + st), p(x + st, z + st), p(x + st, z), p(x, z), [0, 1, 0], [x / 6.4, (z + st) / 6.4, (x + st) / 6.4, (z + st) / 6.4, (x + st) / 6.4, z / 6.4, x / 6.4, z / 6.4], L, 0xffffff, 0, 0, 1); }
    if (this.key(PAD.x, PAD.z) === this.key(x0 + 9, z0 + 9)) { const b = (x, z, a, d) => D.quad([x, w.S(x, z) + 0.05, z + d], [x + a, w.S(x, z) + 0.05, z + d], [x + a, w.S(x, z) + 0.05, z], [x, w.S(x, z) + 0.05, z], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], LI.plain, 0xf0f0ea, 0, 0, 1); for (let i = 0; i <= 12; i++) b(PAD.x - 60 + i * 10, PAD.z - 40, 0.25, i % 5 ? 4 : 8); for (let a = 0; a < 60; a++) b(PAD.x + 90 + Math.cos(a / 60 * TAU) * 34, PAD.z + 20 + Math.sin(a / 60 * TAU) * 34, 0.6, 0.6); }
  }

  // ---- Schilder, Laternen, Ampeln, Planken
  prop(G, p, c) {
    const w = this.w, r = w.roadAt(p.x, p.z, undefined, 4), city = w.inCity(p.x, p.z), y = city ? 7.12 : p.dy > 0.3 ? w.S(p.x, p.z) + p.dy - 0.1 : p.t === 'rail' ? 0 : w.ground(p.x, p.z), v0 = G.c, C = Math.cos, S = Math.sin; let brk = 0, rad = 0.12, h = 3;
    const pole = (x, z, h, r, t = 0x9aa0a4, L = LI.metall) => G.cyl(x, y - 0.4, z, r, r * 0.8, h + 0.4, 5, L, t), px = (a, o) => p.x + C(a) * o, pz = (a, o) => p.z + S(a) * o;
    // Tafel mit Bild (Vorderseite in Richtung a)
    const board = (x, yy, z, a, bw, bh, L, uv, back = 0x8c9296) => { const ca = C(a), sa = S(a), q = (u, v, o) => [x - sa * u + ca * o, yy + v, z + ca * u + sa * o], A = bw / 2, B = bh / 2; G.quad(q(A, -B, 0.05), q(-A, -B, 0.05), q(-A, B, 0.05), q(A, B, 0.05), [ca, 0, sa], [uv[0], uv[3], uv[2], uv[3], uv[2], uv[1], uv[0], uv[1]], L, 0xffffff, 0, 0, 2); G.quad(q(-A, -B, 0.03), q(A, -B, 0.03), q(A, B, 0.03), q(-A, B, 0.03), [-ca, 0, -sa], [0, 0, 1, 0, 1, 1, 0, 1], LI.metall, back); };
    const cell = (i, n = 4) => { const e = 0.004, u = (i % n) / n, v = Math.floor(i / n) / n; return [u + e, v + e, u + 1 / n - e, v + 1 / n - e]; };
    switch (p.t) {
      case 'lamp': { h = p.h; const alt = h < 5, t = alt ? 0x2c3432 : 0x8f9598; pole(p.x, p.z, h, alt ? 0.07 : 0.1, t); const x = px(p.a, p.arm), z = pz(p.a, p.arm); if (alt) { G.box(p.x, y + h, p.z, 0.36, 0.5, 0.36, 0, LI.plain, 0xfff4d8, { flag: 1 }); G.box(p.x, y + h + 0.5, p.z, 0.5, 0.12, 0.5, 0, LI.plain, t); } else { G.box((p.x + x) / 2, y + h - 0.05, (p.z + z) / 2, p.arm, 0.08, 0.08, p.a, LI.metall, t); G.box(x, y + h - 0.12, z, 0.9, 0.14, 0.32, p.a, LI.metall, t); G.box(x, y + h - 0.17, z, 0.7, 0.05, 0.24, p.a, LI.plain, 0xfff6e0, { flag: 1, bottom: 1 }); } brk = 21000; rad = 0.13; break; }
      case 'sign': { h = 2.3; pole(p.x, p.z, p.hi ? 3.6 : 2.75, 0.035); const s = p.id === SG.stop ? 0.92 : p.id === SG.yield || p.id === SG.prio ? 0.95 : p.id === SG.main || p.id === SG.zone30 ? 0.85 : 0.75; board(p.x, y + (p.hi ? 3.3 : 2.45), p.z, p.a, s, s, LI.zeichen, cell(p.id)); brk = 1600; break; }
      case 'chev': pole(p.x, p.z, 1, 0.04); for (const k of [0, Math.PI]) board(p.x, y + 1.05, p.z, p.a + k, 0.8, 0.8, LI.zeichen2, cell((k === 0) === p.left ? 2 : 3)); brk = 1400; break;
      case 'board': { const s = p.sz, bh = p.ort ? s * 0.5 : s * (p.blau ? 0.92 : 1), by = p.blau ? 2.6 : 1.25 + bh / 2 + 0.2; for (const o of [-s * 0.34, s * 0.34]) pole(p.x - S(p.a) * o, p.z + C(p.a) * o, by + bh / 2, p.blau ? 0.1 : 0.045); let uv; if (p.ort) { const u = (p.id % 2) / 2, v = (p.id >> 1) / 4; uv = [u, v, u + 0.5, v + 0.25]; } else if (p.blau) { const u = (p.id % 2) / 2, v = (p.id >> 1) / 2; uv = [u, v, u + 0.5, v + 0.5]; } else uv = cell(p.id); board(p.x, y + by + (p.blau ? 0.6 : 0), p.z, p.a, s, bh, p.lay, uv); brk = p.blau ? 60000 : 4000; rad = p.blau ? 0.4 : 0.3; break; }
      case 'post': { G.box(p.x, y - 0.2, p.z, 0.05, 1.2, 0.12, p.a, LI.plain, 0xf4f4f0); G.box(p.x, y + 0.72, p.z, 0.056, 0.2, 0.126, p.a, LI.plain, 0x181818); G.box(p.x, y + 0.77, p.z, 0.06, 0.1, 0.05, p.a, LI.plain, 0xffffff, { flag: 2 }); brk = 250; h = 1; break; }
      case 'radar': G.box(p.x, y - 0.3, p.z, 0.5, 2.1, 0.5, p.a, LI.metall, 0xb8b4a8); G.box(px(p.a, 0.26), y + 1.2, pz(p.a, 0.26), 0.03, 0.3, 0.36, p.a, LI.plain, 0x1a1a1a); brk = 30000; rad = 0.3; h = 1.8; break;
      case 'signal': this.signal(G, p, y); brk = 26000; h = 3.4; break;
      case 'rail': { const y0 = p.yA !== undefined ? p.yA : w.S(p.x0, p.z0) + p.d0, y1 = p.yB !== undefined ? p.yB : w.S(p.x1, p.z1) + p.d1, L = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), a = Math.atan2(p.z1 - p.z0, p.x1 - p.x0), nx = -S(a), nz = C(a), b = (lo, hi, L0, t) => G.quad([p.x0, y0 + lo, p.z0], [p.x1, y1 + lo, p.z1], [p.x1, y1 + hi, p.z1], [p.x0, y0 + hi, p.z0], [nx, 0, nz], [0, 0.5, L / 4, 0.5, L / 4, 0, 0, 0], L0, t);
        if (p.riv) { b(0.98, 1.06, LI.metall, 0x8fa0a8); b(0.5, 0.54, LI.metall, 0x8fa0a8); const n = Math.ceil(L / 1.6); for (let i = 0; i < n; i++) { const t = i / n; G.box(lerp(p.x0, p.x1, t), lerp(y0, y1, t), lerp(p.z0, p.z1, t), 0.06, 1.05, 0.06, a, LI.metall, 0x8fa0a8, { noTop: 1 }); } } else { b(0.46, 0.60, LI.metall, 0xd8dcde); b(0.60, 0.77, LI.metall, 0xffffff); const n = Math.ceil(L / 4); for (let i = 0; i < n; i++) { const t = i / n; G.box(lerp(p.x0, p.x1, t) + nx * 0.08 * p.sd, lerp(y0, y1, t) - 0.5, lerp(p.z0, p.z1, t) + nz * 0.08 * p.sd, 0.1, 1.2, 0.06, a, LI.metall, 0x9a9ea0, { noTop: 1 }); } }
        const o = { x: p.x, z: p.z, fx: C(a), fz: S(a), hx: L / 2 + 0.2, hz: 0.12, y0: Math.min(y0, y1) - 0.6, y1: Math.max(y0, y1) + 1.0, rail: 1 }; w.addCol(o); c.cols.push(o); return; }
    }
    if (brk) { const o = { x: p.x, z: p.z, r: rad, y0: y - 1, y1: y + h, brk, geo: G, v0, v1: G.c, prop: p, y }; w.addCol(o); c.cols.push(o); }
  }
  signal(G, p, y) { // Mast rechts, bei breiten Straßen zusätzlich Ausleger; Lampen werden getrennt gezeichnet
    const C = Math.cos(p.a), S = Math.sin(p.a), head = (x, yy, z) => { G.box(x, yy, z, 0.26, 1.0, 0.34, p.a, LI.plain, 0x15181a); p.heads.push([x + C * 0.15, yy, z + S * 0.15]); }; p.heads = []; p.y = y;
    G.cyl(p.x, y - 0.4, p.z, 0.09, 0.08, p.big ? 6.2 : 3.6, 6, LI.metall, 0x4c5255); head(p.x + C * 0.05, y + 2.2, p.z + S * 0.05);
    if (p.big) { const l = p.hw * 0.72, ex = -S, ez = C; const sx = p.x + ex * l, sz = p.z + ez * l; G.box((p.x + sx) / 2, y + 5.6, (p.z + sz) / 2, l, 0.12, 0.12, p.a + Math.PI / 2, LI.metall, 0x4c5255); head(sx, y + 4.85, sz); }
  }

  // ---- Gärten: Hecken, Zäune, Mauern, Straßennamen
  zaun(B, E, c, x0, z0, x1, z1, art, h, sd) {
    const w = this.w, l = Math.hypot(x1 - x0, z1 - z0); if (l < 1) return; const a = Math.atan2(z1 - z0, x1 - x0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ya = w.ground(x0, z0), yb = w.ground(x1, z1), y = Math.min(ya, yb), nx = -Math.sin(a), nz = Math.cos(a);
    // schräger Körper folgt dem Gelände
    const body = (G, t, u, v, L, col, us, vs) => { const P = (k, s, y) => { const X = k ? x1 : x0, Z = k ? z1 : z0; return [X + nx * t * s, (k ? yb : ya) + y, Z + nz * t * s]; }; G.quad(P(0, 1, u), P(1, 1, u), P(1, 1, v), P(0, 1, v), [nx, 0, nz], [0, (v - u) * vs, l * us, (v - u) * vs, l * us, 0, 0, 0], L, col, sd); G.quad(P(1, -1, u), P(0, -1, u), P(0, -1, v), P(1, -1, v), [-nx, 0, -nz], [0, (v - u) * vs, l * us, (v - u) * vs, l * us, 0, 0, 0], L, col, sd); G.quad(P(0, 1, v), P(1, 1, v), P(1, -1, v), P(0, -1, v), [0, 1, 0], [0, 0, l * us, 0, l * us, t * 2 * vs, 0, t * 2 * vs], L, col, sd); for (const k of [0, 1]) { const s = k ? 1 : -1; const q = [P(k, s, u), P(k, -s, u), P(k, -s, v), P(k, s, v)]; G.quad(q[0], q[1], q[2], q[3], [Math.cos(a) * s, 0, Math.sin(a) * s], [0, (v - u) * vs, t * 2 * us, (v - u) * vs, t * 2 * us, 0, 0, 0], L, col, sd); } };
    let brk = 0; if (art === 'hecke') body(B, 0.34, -0.3, h, LI.hecke, [0xffffff, 0xd8f0c0, 0xf0e8b8, 0xb8d8b0][sd % 4], 0.7, 0.7); else if (art === 'mauer') { body(B, 0.13, -0.5, h, LI.stein, 0xe8e0d0, 0.4, 0.4); body(B, 0.17, h, h + 0.06, LI.beton, 0xd8d5cc, 0.4, 0.4); }
    else { const G = E || B, L = art === 'holz' ? LI.holz : LI.metall, col = art === 'holz' ? [0xb58a5e, 0xf0ece0, 0x7a5638][sd % 3] : [0x3f5a46, 0x8a9094, 0x2f3336][sd % 3], n = Math.max(1, Math.round(l / 2)); for (let i = 0; i <= n; i++) { const t = i / n, X = lerp(x0, x1, t), Z = lerp(z0, z1, t); G.box(X, lerp(ya, yb, t) - 0.3, Z, 0.07, h + 0.36, 0.07, a, L, col); } if (art === 'holz' && E) { const m = Math.round(l / 0.16); for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; E.box(lerp(x0, x1, t) + nx * 0.03, lerp(ya, yb, t) + 0.05, lerp(z0, z1, t) + nz * 0.03, 0.1, h - 0.05, 0.02, a, L, col, { noTop: 1 }); } } body(G, 0.015, h * 0.75, h * 0.75 + 0.06, L, col, 1, 1); body(G, 0.015, 0.14, 0.2, L, col, 1, 1); if (art !== 'holz') body(G, 0.008, h * 0.45, h * 0.45 + 0.03, L, col, 1, 1); brk = 9000; }
    const o = { x: mx, z: mz, fx: Math.cos(a), fz: Math.sin(a), hx: l / 2, hz: 0.3, y0: y - 1, y1: Math.max(ya, yb) + h }; if (!brk || true) { w.addCol(o); c.cols.push(o); }
  }
  parkt(c, x, z, a, seed) { // abgestelltes Auto mit Kollisionskörper
    if (!this.q.park) return; const w = this.w, y = w.surface(x, z, 1e9, {}).h, g = (k) => w.surface(x + Math.cos(a) * k, z + Math.sin(a) * k, 1e9, {}).h, k = ['klein', 'klein', 'limo', 'kombi', 'kombi', 'van'][seed % 6]; (c.park = c.park || []).push({ x, z, a, y: (g(1.3) + g(-1.3)) / 2 + 0.01, pit: Math.atan2(g(1.3) - g(-1.3), 2.6), k, c: seed * 7 % 13 }); const o = { x, z, fx: Math.cos(a), fz: Math.sin(a), hx: k === 'van' ? 2.7 : 2.15, hz: 0.86, y0: y, y1: y + (k === 'van' ? 2.2 : 1.45) }; w.addCol(o); c.cols.push(o);
  }
  frei(x, z, r = 2.6) { const w = this.w; if (w.roadAt(x, z, undefined, 2)) return false; if (ORT) { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]]) if (w.imHaus(x + a, z + b)) return false; return true; } for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const g of w.lotCh.get(this.key(x, z) + dj * 64 + di) || []) { const dx = x - g.x, dz = z - g.z, C = Math.cos(g.a), S = Math.sin(g.a); if (Math.abs(dx * C + dz * S) < g.w / 2 + r && Math.abs(-dx * S + dz * C) < g.d / 2 + r) return false; } return true; }
  gaerten(B, E, c, x0, z0) {
    const w = this.w, q = {}, haus = (x, z) => { let m = null, md = 21; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const b of w.lotCh.get(c.k + dj * 64 + di) || []) { if (b.st !== 'haus' && b.st !== 'block') continue; const d = Math.hypot(b.x - x, b.z - z); if (d < md) { md = d; m = b; } } return m; };
    for (const s of this.cSeg.get(c.k) || []) { const e = s.e; if (!e.rural && !e.T.walk || s.k0 !== undefined || e.type === 'feld') continue; const S0 = Math.max(e.s[s.i], e.ta + 2.5), S1 = Math.min(e.s[s.i + 1], e.len - e.tb - 2.5); if (S1 - S0 < 3) continue;
      for (const sd of [1, -1]) { const o = e.T.hw + (gehweg(e.T, sd) || 0.3) + 0.75, at = (t, u) => { w.at(e, t, q); return [q.x - q.dz * u * sd, q.z + q.dx * u * sd]; }, m = at((S0 + S1) / 2, o + 9), b = haus(m[0], m[1]); if (!b) continue; const h = hash2(b.seed, sd + 5), k = hash2(s.i * 7 + e.id, sd + 9); if (k < 0.24) { const p = at((S0 + S1) / 2, o + 2.6); if (k < 0.17 && this.frei(p[0], p[1], 1.2)) this.parkt(c, p[0], p[1], Math.atan2(q.dx * sd, -q.dz * sd) + (b.seed & 1 ? Math.PI : 0), (b.seed >>> 2) + s.i); continue; } // Einfahrt frei
        const a = at(S0, o), z = at(S1, o); let bad = false; for (const t of [0, 0.5, 1]) { const X = lerp(a[0], z[0], t), Z = lerp(a[1], z[1], t), r = w.roadAt(X, Z, undefined, 0.3); if (r) bad = true; for (const g of w.lotCh.get(this.key(X, Z)) || []) { const dx = X - g.x, dz = Z - g.z, C = Math.cos(g.a), S = Math.sin(g.a); if (Math.abs(dx * C + dz * S) < g.w / 2 + 0.7 && Math.abs(-dx * S + dz * C) < g.d / 2 + 0.7) bad = true; } } if (ORT) { for (const t of [0, 0.25, 0.5, 0.75, 1]) { const X = lerp(a[0], z[0], t), Z = lerp(a[1], z[1], t), k = w.roh(X, Z); if (w.imHaus(X, Z) || k === 11 || k === 6 || k === 3) bad = true; } } if (bad) continue;
        const art = h < 0.42 ? 'hecke' : h < 0.62 ? 'holz' : h < 0.8 ? 'metall' : h < 0.93 ? 'mauer' : null; if (art) this.zaun(B, E, c, a[0], a[1], z[0], z[1], art, art === 'hecke' ? 0.9 + (b.seed % 5) * 0.16 : art === 'mauer' ? 0.7 : 0.95, b.seed); } }
    // Straßennamen an Kreuzungen
    if (E && w.schild) for (const n of this.cNode.get(c.k) || []) { if (!w.inOrt(n.x, n.z)) continue; let done = 0; for (let i = 0; i < n.arms.length && done < 2; i++) { const A = n.arms[i], nm = A.e.name, id = w.schild.get(nm); if (id === undefined || A.e.type === 'feld') continue; const sX = [A.px - A.dz * -(A.e.T.hw + (gehweg(A.e.T, A.end ? 1 : -1) || 0.6) - 0.25), A.pz + A.dx * -(A.e.T.hw + (gehweg(A.e.T, A.end ? 1 : -1) || 0.6) - 0.25)], y = w.surface(sX[0], sX[1], 1e9, {}).h, a = Math.atan2(A.dz, A.dx); E.cyl(sX[0], y - 0.2, sX[1], 0.035, 0.035, 2.95, 6, LI.metall, 0x9aa0a4); (c.tafeln = c.tafeln || []).push([sX[0], y + 2.55, sX[1], a, id]); done++; } }
  }
  vorgarten(B, E, c, x0, z0) { // Falkenstadt: Dörfer und Vorstadt
    const w = this.w, q = {}; for (const s of this.cSeg.get(c.k) || []) { const e = s.e; if (e.city || !['land', 'kreis', 'stadt', 'zone'].includes(e.type) || e.ind || s.y0 > 0.1) continue; const S0 = Math.max(e.s[s.i], e.ta + 5), S1 = Math.min(e.s[s.i + 1], e.len - e.tb - 5); if (S1 - S0 < 4) continue;
      for (const sd of [1, -1]) { const o = e.T.hw + 2.3; w.at(e, (S0 + S1) / 2, q); const mx = q.x - q.dz * (o + 8) * sd, mz = q.z + q.dx * (o + 8) * sd; let b = null, bd = 13; for (const g of w.lotCh.get(this.key(mx, mz)) || []) { if (g.st !== 'haus' && g.st !== 'fach') continue; const d = Math.hypot(g.x - mx, g.z - mz); if (d < bd) { bd = d; b = g; } } const hk = hash2(s.i * 7 + e.id, sd + 9); if (b && hk < 0.2) { const px = q.x - q.dz * (o + 2.2) * sd, pz = q.z + q.dx * (o + 2.2) * sd; if (this.frei(px, pz, 1.1)) this.parkt(c, px, pz, Math.atan2(q.dx * sd, -q.dz * sd) + (b.seed & 1 ? Math.PI : 0), (b.seed >>> 2 & 4095) + s.i); } if (!b || hk < 0.28) continue; const at = t => { w.at(e, t, q); return [q.x - q.dz * o * sd, q.z + q.dx * o * sd]; }, a = at(S0), z = at(S1), h = hash2(b.seed | 0, sd + 5); if (w.roadAt((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, undefined, 1)) continue; const art = h < 0.45 ? 'hecke' : h < 0.7 ? 'holz' : h < 0.88 ? 'metall' : null; if (art) this.zaun(B, E, c, a[0], a[1], z[0], z[1], art, art === 'hecke' ? 1.15 : 0.95, b.seed | 0); } }
  }

  // ---- Bepflanzung
  tryTree(c, x, z, y, s, type, v) { const w = this.w; const r = w.roadAt(x, z, undefined, 2.2); if (r) return; if (ORT) { c.trees.push(x, y, z, s, type, v); return; } for (const b of w.lotCh.get(this.key(x, z)) || []) { const dx = x - b.x, dz = z - b.z, C = Math.cos(b.a), S = Math.sin(b.a); if (Math.abs(dx * C + dz * S) < b.w / 2 + 1.6 && Math.abs(-dx * S + dz * C) < b.d / 2 + 1.6) return; } c.trees.push(x, y, z, s, type, v); }
  *plant(c, x0, z0) {
    if (ORT) { const w = this.w, a = w.baum.get(c.k) || [], f = this.q.baumK || 1; // amtliche Baumspitzen: Größe nach gemessener Höhe
      for (let i = 0; i < a.length; i += 4) { const x = a[i], z = a[i + 1], h = a[i + 2], v = hash2(x * 16 | 0, z * 16 | 0); if (v > f) continue; const y = w.ground(x, z), v2 = hash2(x * 7 | 0, z * 3 | 0); if (h < 3.6) c.trees.push(x, y - h * 0.62, z, h * 1.62 / 7.2, 2, v2); else if (h < 7.5) c.trees.push(x, y - 0.12 - (h < 5 ? h * 0.2 : 0), z, h * (h < 5 ? 1.2 : 1) / 7.2, a[i + 3] ? 1 : 2, v2); else c.trees.push(x, y - 0.15, z, h / (a[i + 3] ? 17 : 14.2), a[i + 3] ? 1 : 0, v2); if (i % 800 === 0) yield; }
      for (const n of this.cNode.get(c.k) || []) if (n.kr && !n.wende) { const R = n.kr - 6.2; for (let i = 0; i < 9; i++) { const a = i * 2.399, q = i ? R * (0.28 + 0.07 * i) : 0; c.trees.push(n.x + Math.cos(a) * q, w.S(n.x, n.z) + (q < R * 0.5 ? 0.93 : 0.55), n.z + Math.sin(a) * q, i ? 0.20 + hash2(i, 4) * 0.14 : 0.62, 2, hash2(i, 7)); } } this.baumRaster(c); return; }
    const w = this.w, r = rng(c.k * 977 + 5), st = this.q.tree, q = {};
    for (let z = z0; z < z0 + CH; z += st) { for (let x = x0; x < x0 + CH; x += st) {
      const X = x + r() * st, Z = z + r() * st, v = r(), u = r(), R = Math.hypot(X, Z); if (R < 1075) continue; const f = w.forest(X, Z); let p = f > 0.35 ? 0.92 : 0; if (!p) { const d = w.riverDist(X, Z); p = d < 95 && d > 48 ? 0.16 : w.placeAt(X, Z) || R < 1500 ? 0.07 : 0.006; if (w.isField(X, Z)) p *= 0.05; } if (v > p) continue; const dR = w.roadDist(X, Z); if (dR < (f > 0.35 ? 4.5 : 3)) continue; const y = w.ground(X, Z, q); if (y < 0.8 || q.ny < 0.74 || y > 330 + u * 60) continue; if (Math.abs(X - PAD.x) < PAD.hx + 8 && Math.abs(Z - PAD.z) < PAD.hz + 8) continue; if (Math.hypot(X - 2900, Z + 1050) < 200 && u > 0.1) continue;
      const con = clamp((y - 60) / 110, 0, 0.9) + 0.32 * (noise(X / 260, Z / 260) + 0.2) > 0.35 + hash2(X | 0, Z | 0) * 0.3; this.tryTree(c, X, Z, y - 0.15, (con ? 0.8 : 0.72) + u * 0.6, con ? 1 : 0, r()); if (this.q.hi && !con && (f < 0.62 || dR < 26) && u < 0.62) { const a = v * 97, bx = X + Math.cos(a) * 3.4, bz = Z + Math.sin(a) * 3.4; if (w.roadDist(bx, bz) > 3.4) this.tryTree(c, bx, bz, w.ground(bx, bz) - 0.12, 0.24 + u * 0.22, 2, r()); }
    } yield; }
    // Allee- und Straßenbäume
    for (const s of this.cSeg.get(c.k) || []) { const e = s.e, city = e.city && (e.type === 'haupt' || e.type === 'stadt' && e.ring), al = e.type === 'land' && !e.serp && hash2(e.id, 77) < 0.5 || e.type === 'kreis' && hash2(e.id, 78) < 0.6; if (!(city && s.i % 2 === 0 || al && s.i % 2 === 0)) continue; const S0 = e.s[s.i]; if (S0 < e.ta + 14 || S0 > e.len - e.tb - 14) continue; w.at(e, S0 + 4, q); for (const sd of [1, -1]) { const o = e.T.hw + (city ? 1.5 : 3.6), X = q.x - q.dz * o * sd, Z = q.z + q.dx * o * sd; if (!city && (w.riverDist(X, Z) < 60 || q.dy > 0.1)) continue; if (city && hash2(X | 0, Z | 0) < 0.3) continue; if (city) c.trees.push(X, 7.1, Z, 0.52 + hash2(Z | 0, 3) * 0.16, 0, r()); else this.tryTree(c, X, Z, w.ground(X, Z) - 0.1, 0.75 + r() * 0.3, 0, r()); } }
    this.baumRaster(c);
  }
  baumRaster(c) {
    const b = new Map(); for (let i = 0; i < c.trees.length; i += 6) { if (c.trees[i + 3] < 0.47 && c.trees[i + 4] === 2) continue; const k = Math.floor(c.trees[i + 2] / 32) * 4096 + Math.floor(c.trees[i] / 32); let a = b.get(k); if (!a) b.set(k, a = this.treeB.get(k) || []); a.push(c.trees[i], c.trees[i + 2], c.trees[i + 1], 0.2 + c.trees[i + 3] * 0.14); } c.tk = [...b.keys()]; for (const [k, a] of b) this.treeB.set(k, a);
  }
}
const TC = { x: 0, z: 0, r: 0.3, y0: 0, y1: 0 };

// ---- Bäume: ein gemeinsamer Puffer je Art und Detailstufe, wird beim Fahren neu gefüllt
export class Trees {
  constructor(scene, mats, q) {
    this.q = q; const mk = (g, m, n, cast) => { const o = new THREE.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = false; o.count = 0; const c = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('icol', c); o.ic = c; scene.add(o); return o; };
    this.near = [mk(leafTree(), mats.leaf, q.treeNear, q.shadow > 0), mk(conifer(), mats.leaf, q.treeNear, q.shadow > 0)]; this.far = [mk(cross(0), mats.leafFar, q.treeFar, false), mk(cross(1), mats.leafFar, q.treeFar, false)]; this.px = 1e9; this.pz = 0; this.pa = 0;
  }
  update(chunks, cam, force) {
    const x = cam.position.x, z = cam.position.z, e = cam.matrixWorld.elements, dx = -e[8], dz = -e[10], a = Math.atan2(dz, dx); let da = Math.abs(a - this.pa); if (da > Math.PI) da = TAU - da;
    if (!force && !chunks.treesDirty && Math.hypot(x - this.px, z - this.pz) < 10 && da < 0.16) return; chunks.treesDirty = false; this.px = x; this.pz = z; this.pa = a; const l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l, co = Math.cos(Math.min(1.5, cam.fov * cam.aspect * 0.0087 + 0.42)), N = this.q.nearTree, N2 = N * N, F2 = this.q.farTree ** 2, n = [0, 0], f = [0, 0];
    const set = (o, i, X, Y, Z, s, v, sy) => { const m = o.instanceMatrix.array, k = i * 16, c = Math.cos(v * 40) * s, t = Math.sin(v * 40) * s; m[k] = c; m[k + 1] = 0; m[k + 2] = -t; m[k + 3] = 0; m[k + 4] = 0; m[k + 5] = s * sy; m[k + 6] = 0; m[k + 7] = 0; m[k + 8] = t; m[k + 9] = 0; m[k + 10] = c; m[k + 11] = 0; m[k + 12] = X; m[k + 13] = Y; m[k + 14] = Z; m[k + 15] = 1; const q = o.ic.array, w = v * 7.3 % 1; q[i * 3] = 0.86 + w * 0.42; q[i * 3 + 1] = 0.88 + v * 0.26; q[i * 3 + 2] = 0.86 + w * 0.12; };
    for (const c of chunks.map.values()) { if (!c.done || !c.g.visible) continue; const t = c.trees; for (let i = 0; i < t.length; i += 6) {
      const X = t[i] - x, Z = t[i + 2] - z, d2 = X * X + Z * Z; if (d2 > F2) continue; const d = Math.sqrt(d2); if (d > 32 && (X * fx + Z * fz) / d < co) continue; const ty = t[i + 4], v = t[i + 5];
      if (d2 < N2 && n[ty] < this.q.treeNear) set(this.near[ty], n[ty]++, t[i], t[i + 1], t[i + 2], t[i + 3], v, 0.9 + v * 0.25); else { if (d > 420 && v < 0.45) continue; if (f[ty] < this.q.treeFar) set(this.far[ty], f[ty]++, t[i], t[i + 1], t[i + 2], t[i + 3] * (d > 420 ? 1.22 : 1), v, 0.9 + v * 0.25); } } }
    for (let k = 0; k < 2; k++) for (const [o, c] of [[this.near[k], n[k]], [this.far[k], f[k]]]) { o.count = c; o.visible = c > 0; for (const at of [o.instanceMatrix, o.ic]) { at.clearUpdateRanges(); at.addUpdateRange(0, c * at.itemSize); at.needsUpdate = true; } }
  }
}
function card(A, m, w, h, cell, n, flipN) { // Blattkarte: Mitte m, Achsen w und h
  const k = A.p.length / 3, u = (cell % 2) * 0.5, v = (cell >> 1) * 0.5, e = 0.004; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { A.p.push(m[0] + w[0] * a + h[0] * b, m[1] + w[1] * a + h[1] * b, m[2] + w[2] * a + h[2] * b); A.u.push(u + e + (a + 1) * 0.5 * (0.5 - 2 * e), v + e + (1 - b) * 0.5 * (0.5 - 2 * e)); const q = n(a, b); A.n.push(...q); } A.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function toGeo(A) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3)); g.setAttribute('auv', new THREE.Float32BufferAttribute(A.u, 2)); g.setIndex(A.i); return g; }
function trunk(A, h, r, cell) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = (i + 1) / 5 * TAU, k = A.p.length / 3; for (const [t, y, q] of [[a, 0, r], [b, 0, r], [b, h, r * 0.55], [a, h, r * 0.55]]) { A.p.push(Math.cos(t) * q, y, Math.sin(t) * q); A.n.push(Math.cos(t), 0, Math.sin(t)); A.u.push(cell ? 0.75 : 0.25, cell ? 0.985 : 0.985); } A.i.push(k, k + 2, k + 1, k, k + 3, k + 2); } }
function leafTree() { // Laubbaum, etwa 12 m: mehrere Kronenteile auf Ästen
  const A = { p: [], n: [], u: [], i: [] }, r = rng(31); trunk(A, 5.6, 0.24, 0); const B = [[0, 9.0, 0, 2.3, 9], [1.9, 7.2, 0.6, 1.9, 7], [-1.6, 7.6, 1.2, 1.9, 7], [-0.6, 6.8, -1.9, 1.9, 7], [0.9, 5.6, 1.7, 1.45, 5], [-1.7, 5.4, -0.6, 1.4, 5]], c = [0, 7.2, 0];
  for (const [bx, by, bz, br, n] of B) for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - y * y), a = i * 2.4 + bx, d = [Math.cos(a) * q, y, Math.sin(a) * q], m = [bx + d[0] * br * 0.62, by + d[1] * br * 0.58, bz + d[2] * br * 0.62], s = br * (0.62 + r() * 0.28), t = r() * TAU, w0 = [-Math.sin(a), 0, Math.cos(a)], h0 = [-d[0] * y, q, -d[2] * y], k0 = (r() - 0.5) * 0.7, w = [0, 1, 2].map(k => (w0[k] * Math.cos(t) + h0[k] * Math.sin(t) + d[k] * k0) * s), h = [0, 1, 2].map(k => (h0[k] * Math.cos(t) - w0[k] * Math.sin(t)) * s); card(A, m, w, h, 0, (e, f) => { const v = [0, 1, 2].map(k => (m[k] + w[k] * e + h[k] * f) - (c[k] * 0.45 + [bx, by, bz][k] * 0.55)), l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l * 0.9 + 0.22, v[2] / l]; }); } return toGeo(A);
}
function conifer() { const A = { p: [], n: [], u: [], i: [] }, r = rng(8); trunk(A, 4, 0.22, 1); for (let l = 0; l < 9; l++) { const t = l / 9, y = 2.2 + t * 12.2, L = 3.5 * (1 - t) + 0.45, k = l < 5 ? 5 : 4; for (let i = 0; i < k; i++) { const a = i / k * TAU + l * 1.1 + r() * 0.4, d = [Math.cos(a), -0.32, Math.sin(a)], w = [d[0] * L * 0.55, d[1] * L * 0.55, d[2] * L * 0.55], h = [-Math.sin(a) * 0.35 * L * 0.6, L * 0.42 + 0.25, Math.cos(a) * 0.35 * L * 0.6]; card(A, [d[0] * L * 0.5, y + d[1] * L * 0.5, d[2] * L * 0.5], w, h, 1, () => [d[0] * 0.75, 0.66, d[2] * 0.75]); } } card(A, [0, 14.6, 0], [0.7, 0, 0], [0, 1.1, 0], 3, () => [0, 0.8, 0.6]); card(A, [0, 14.6, 0], [0, 0, 0.7], [0, 1.1, 0], 3, () => [0.6, 0.8, 0]); return toGeo(A); }
function cross(t) { const A = { p: [], n: [], u: [], i: [] }, H = t ? 7.9 : 5.9, W = t ? 5.0 : 5.4; for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2; card(A, [0, H, 0], [Math.cos(a) * W, 0, Math.sin(a) * W], [0, H, 0], 2 + t, (e, f) => [Math.cos(a) * e * 0.6 - Math.sin(a) * 0.25, 0.55 + f * 0.35, Math.sin(a) * e * 0.6 + Math.cos(a) * 0.25]); } return toGeo(A); }

// ---- Fernsicht: ganze Welt als ein Geländenetz plus vereinfachte Häuser
export function* farWorld(world, scene, mats, q) {
  const E = 9000, n = q.far, d = 2 * E / n, m = n + 1, pos = new Float32Array(m * m * 3), col = new Uint8Array(m * m * 4), nor = new Int8Array(m * m * 4), hh = new Float32Array(m * m), I = []; const FC = [[72, 92, 42], [98, 82, 58], [126, 122, 66], [150, 146, 52]];
  for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) {
    const x = -E + i * d, z = -E + j * d, k = j * m + i, cx = clamp(x, -HALF, HALF), cz = clamp(z, -HALF, HALF), out = Math.max(Math.abs(x), Math.abs(z)) - HALF; let y = world.T(cx, cz); if (out > 0) { const t = smooth(0, 3800, out); y = ORT ? y + t * 40 * noise(x / 2100 + 5, z / 2100) + t * 60 * smooth(500, 3000, x) * smooth(-500, 2500, z) : z < -2500 ? y + t * 260 * (0.6 + 0.6 * noise(x / 900, z / 900)) : z > 3700 ? -14 : Math.max(y, 4) + t * 120 * (0.5 + 0.6 * noise(x / 1100, z / 1100)) * smooth(4200, 2500, z); }
    const f = world.forest(ORT ? cx : x, ORT ? cz : z), r = ORT ? 1e4 : Math.hypot(x, z); if (y > 1.5 && f > 0.4 && (y < 340 || ORT)) y += ORT ? 9 : 6; const fd = ORT ? { k: noise(x / 210, z / 210) > 0.2 ? 0 : noise(x / 330 + 7, z / 330) > 0 ? 1 : 2 } : world.field(x, z), rk = ORT ? 0 : smooth(230, 360, y); let c = r < 1050 ? [96, 94, 90] : f > 0.35 ? [34, 50, 24] : FC[fd.k]; hh[k] = y; pos[k * 3] = x; pos[k * 3 + 1] = y - (r < 1100 ? 1 : 2.5); pos[k * 3 + 2] = z; c = c.map((v, e) => lerp(v, [128, 124, 116][e], rk)); if (y < 0.5 && !ORT) c = [70, 74, 60]; for (let e = 0; e < 3; e++) col[k * 4 + e] = 255 * Math.pow(c[e] / 255, 2.2);
  } if (j % 16 === 0) yield; }
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * m + i, gx = (hh[j * m + Math.min(n, i + 1)] - hh[j * m + Math.max(0, i - 1)]) / (2 * d), gz = (hh[Math.min(n, j + 1) * m + i] - hh[Math.max(0, j - 1) * m + i]) / (2 * d), l = 1 / Math.sqrt(1 + gx * gx + gz * gz); nor[k * 4] = -gx * l * 127; nor[k * 4 + 1] = l * 127; nor[k * 4 + 2] = -gz * l * 127; if (i < n && j < n) { const a = k, b = k + 1, c = k + m, e = c + 1; I.push(a, c, b, b, c, e); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('col', new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); const t = new THREE.Mesh(g, mats.farTerrain); t.frustumCulled = false; scene.add(t); yield;
  const G = new Geo(); let c = 0; for (const l of world.lotCh.values()) { for (const b of l) { if (ORT) { if (b.ar < (q.farH > 12 ? 150 : 75)) continue; ortsFern(G, b, world.S(b.x, b.z)); } else { if (b.h < q.farH && b.st !== 'kirche' && b.st !== 'funk') continue; farBuilding(G, b, world.inCity(b.x, b.z) ? 7.1 : world.T(b.x, b.z)); } if (++c % 300 === 0) yield; } } const fb = new THREE.Group(), fw = ORT ? 512 : 1024; for (const o of zerlegen(G.build(), mats.far, Math.ceil(2 * HALF / fw), fw, -HALF, -HALF)) fb.add(o); scene.add(fb); world.fernH = fb; return { terrain: t, houses: fb };
}
