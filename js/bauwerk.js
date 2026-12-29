// Baut Kartenstücke im Hintergrund: eigener Rechenkern mit derselben Welt, liefert fertige Netze, Bäume und Kollisionskörper.
import { World, ORT } from './world.js';
import { Schwaikheim } from './schwaikheim.js';
import { Chunks } from './chunks.js';
import { GELADEN } from './auto.js';

let W, C, rand = false;
const M = new Proxy({}, { get: (t, k) => k }), szene = { add() {} };
async function init(d) {
  W = ORT ? new Schwaikheim() : new World(); if (W.laden) await W.laden(); for (const p of W.generate()) void p; if (d.schild) W.schildTex = 'schild'; C = new Chunks(W, szene, M, d.q); postMessage({ bereit: 1 });
}
function bau(k, verkehr) {
  GELADEN.verkehr = verkehr; const neu = [], alt = W.addCol; W.addCol = o => { neu.push(o); alt.call(W, o); };
  const c = { k, i: k % 64, j: Math.floor(k / 64), cols: [], props: [], trees: [], done: false }; try { for (const p of C.build(c)) void p; } finally { W.addCol = alt; }
  const tr = new Set(), G = [], gi = new Map(), kopie = a => { tr.add(a.buffer); return a; }, geom = g => { const pos = g.attributes.position.array; let i = gi.get(pos); if (i === undefined) { i = G.length; gi.set(pos, i); const A = {}; for (const n in g.attributes) { const a = g.attributes[n]; A[n] = [kopie(a.array), a.itemSize, a.normalized]; } G.push(A); } return i; };
  const rolle = new Map(); for (const [n, l] of [['klein', c.klein], ['str', c.str], ['haus', c.haus || []], ['det', c.det || []]]) for (const m of l) rolle.set(m, n); if (c.hausF) rolle.set(c.hausF, 'hausF'); if (c.ter) rolle.set(c.ter, 'ter');
  const N = c.g.children.map(m => { const g = m.geometry, B = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere), r = rolle.get(m), gem = r === 'ter' && !c.ownIdx; return { a: geom(g), i: gem ? null : kopie(m.stI ? m.stI[0].array : g.index.array), i2: m.stI ? kopie(m.stI[1].array) : null, b: [B.center.x, B.center.y, B.center.z, B.radius], m: m.material, r, f: m.feld, p: [m.position.x, m.position.y, m.position.z], cs: m.castShadow, rs: m.receiveShadow, v: m.visible, l: m.layers.mask }; });
  const L = C.cProp.get(k) || [], col = o => { const { geo, k: _k, prop, ...r } = o; void _k; if (geo) r.gi = geo.g ? gi.get(geo.g.attributes.position.array) : -1; if (prop) r.pi = L.indexOf(prop); return r; }, eig = new Set(c.cols), fest = neu.filter(o => !eig.has(o)).map(col), cols = c.cols.map(col), kopf = []; L.forEach((p, i) => { if (p.heads) kopf.push([i, p.heads, p.y]); });
  const H = new Float32Array(W.heights(c.i, c.j)), T = new Float32Array(c.trees), idxR = !rand && c.rand && C.idxR ? C.idxR.map(a => new Uint16Array(a.array)) : null; if (idxR) rand = true;
  for (const o of neu) W.delCol(o); for (const q of c.tk || []) C.treeB.delete(q);
  postMessage({ k, G, N, cols, fest, kopf, H, T, park: c.park, ownIdx: c.ownIdx, rand: c.rand, idxR }, [...tr, H.buffer, T.buffer]);
}
let kette = Promise.resolve();
onmessage = e => { const d = e.data; kette = kette.then(() => d.init ? init(d) : bau(d.k, d.verkehr)).catch(x => postMessage({ k: d.k, fehler: String(x && x.stack || x) })); };
