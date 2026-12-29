// Stadtplan von Falkenstadt und der Dörfer: Hauptzüge von Hand gesetzt, dazwischen gewachsene Nebenstraßen.
// Jeder neue Straßenzug wird in das vorhandene Netz eingefügt: Er teilt gekreuzte Straßen, bildet Knoten und wird über dem Fluss zur Brücke.
import { clamp, lerp, rng, TAU } from './util.js';
import { spline, RT } from './world.js';

export const KAI = 57; // Abstand der Uferstraßen von der Flussmitte
export const MAUER = 45; // Abstand der Ufermauer
// Stadtrand: Abstand vom Mittelpunkt je Richtung
const RAND = [[1405, 40], [1330, 330], [1235, 690], [960, 1010], [560, 1270], [110, 1420], [-110, 1405], [-300, 1300], [-470, 1262], [-640, 1338], [-800, 1390], [-1010, 1160], [-1220, 820], [-1370, 420], [-1410, -20], [-1330, -420], [-1190, -760], [-960, -1060], [-560, -1290], [-120, -1400], [170, -1315], [328, -1322], [432, -1452], [600, -1440], [860, -1240], [1090, -930], [1270, -600], [1380, -280]];
const LADEN = { alt: 'Altstadt', city: 'Innenstadt', bank: 'Bankenviertel', gruender: 'Gründerzeitviertel', wohn: 'Wohnviertel', platte: 'Hochhaussiedlung', haus: 'Siedlung', gewerbe: 'Gewerbegebiet', park: 'Park' };
export const BEZIRK = LADEN;

// Viertel: [x, z, Reichweite, Art] – es gilt das nächste, gemessen an der Reichweite
const VIERTEL = [[40, 270, 300, 'alt'], [-380, -200, 330, 'city'], [250, -560, 210, 'bank'], [60, -1010, 260, 'gruender'], [-560, -760, 300, 'gruender'], [-930, -250, 300, 'gruender'], [-900, 330, 260, 'wohn'], [700, 200, 330, 'gruender'], [420, 760, 300, 'gruender'], [-250, 860, 280, 'wohn'],
  [1150, -480, 300, 'gewerbe'], [880, -1000, 250, 'gewerbe'], [980, 640, 260, 'platte'], [1180, 150, 230, 'wohn'], [560, 1130, 230, 'haus'], [120, 1220, 220, 'wohn'], [-300, 1160, 200, 'haus'], [-880, 1060, 260, 'gewerbe'], [-1210, 480, 260, 'haus'], [-1230, -80, 220, 'haus'], [-1080, -640, 260, 'haus'], [-700, -1080, 260, 'haus'], [-250, -1260, 230, 'wohn']];
export function viertel(x, z) { let b = 'wohn', bd = 1e9; for (const [X, Z, r, a] of VIERTEL) { const d = Math.hypot(x - X, z - Z) / r; if (d < bd) { bd = d; b = a; } } return b; }
const ZIEL = { alt: 5600, city: 13000, bank: 15000, gruender: 13500, wohn: 17000, platte: 42000, haus: 14500, gewerbe: 46000, park: 9e9 }; // Blockgröße in m²
const ART = { alt: 'alt', city: 'stadt', bank: 'stadt', gruender: 'zone', wohn: 'zone', platte: 'zone', haus: 'zone', gewerbe: 'stadt' };
const NAMEN = {
  alt: ['Mühlgasse', 'Rosengasse', 'Webergasse', 'Turmgasse', 'Klostergasse', 'Fischergasse', 'Hafnergasse', 'Salzgasse', 'Judengasse', 'Badgasse', 'Schmiedgasse', 'Pfarrgasse', 'Hirschgasse', 'Bäckergasse', 'Färbergasse', 'Kornmarkt', 'Küfergasse', 'Zwingergasse', 'Schulgasse', 'Obere Gasse', 'Untere Gasse', 'Am Zeughaus'].filter(n => n !== 'Judengasse'),
  gruender: ['Goethestraße', 'Schillerstraße', 'Uhlandstraße', 'Lessingstraße', 'Mozartstraße', 'Beethovenstraße', 'Bachstraße', 'Hölderlinstraße', 'Kantstraße', 'Hegelstraße', 'Mörikestraße', 'Silcherstraße', 'Hauffstraße', 'Wielandstraße', 'Kernerstraße', 'Herderstraße', 'Schubartstraße', 'Brahmsstraße', 'Händelstraße', 'Haydnstraße', 'Lortzingstraße', 'Fontanestraße', 'Heinestraße', 'Raabestraße'],
  wohn: ['Ahornweg', 'Buchenweg', 'Eichenweg', 'Kastanienweg', 'Lindenstraße', 'Birkenweg', 'Ulmenstraße', 'Erlenweg', 'Eschenweg', 'Pappelallee', 'Weidenweg', 'Platanenstraße', 'Tannenweg', 'Fliederweg', 'Holunderweg', 'Haselweg'],
  haus: ['Amselweg', 'Finkenweg', 'Meisenweg', 'Drosselweg', 'Lerchenweg', 'Schwalbenweg', 'Starenweg', 'Falkenweg', 'Spechtweg', 'Rotkehlchenweg', 'Tulpenweg', 'Nelkenweg', 'Asternweg', 'Dahlienweg', 'Malvenweg', 'Im Rosengarten'],
  gewerbe: ['Daimlerstraße', 'Dieselstraße', 'Ottostraße', 'Benzstraße', 'Boschstraße', 'Siemensstraße', 'Röntgenstraße', 'Zeppelinstraße', 'Werkstraße', 'Hafenstraße', 'Gutenbergstraße', 'Liebigstraße'],
  city: ['Kronenstraße', 'Friedrichstraße', 'Wilhelmstraße', 'Karlstraße', 'Theaterstraße', 'Museumstraße', 'Marienstraße', 'Olgastraße', 'Kanzleistraße', 'Schlossstraße', 'Lange Straße', 'Büchsenstraße'],
  bank: ['Börsenstraße', 'Messeallee', 'Mainkai', 'Europaallee', 'Handelsstraße', 'Taunusweg', 'Kaiserplatz'].filter(n => !/Main|Taunus/.test(n)),
  platte: ['Berliner Straße', 'Leipziger Straße', 'Dresdner Straße', 'Rostocker Straße', 'Erfurter Straße', 'Weimarer Straße'],
};

const umr = []; { const P = spline(RAND, 12, true); for (let i = 0; i < 360; i++) umr.push(0); const f = new Array(360).fill(0); for (const p of P) { const k = Math.round((Math.atan2(p[1], p[0]) + TAU) / TAU * 360) % 360, r = Math.hypot(p[0], p[1]); umr[k] = Math.max(umr[k], r); f[k] = 1; } for (let i = 0; i < 360; i++) if (!f[i]) { let a = i, b = i; while (!f[a = (a + 359) % 360]); while (!f[b = (b + 1) % 360]); const n = (b - a + 360) % 360, t = ((i - a + 360) % 360) / n; umr[i] = lerp(umr[a], umr[b], t); } }
export function umriss(x, z) { const a = (Math.atan2(z, x) + TAU) / TAU * 360, i = Math.floor(a) % 360; return Math.hypot(x, z) - lerp(umr[i], umr[(i + 1) % 360], a - Math.floor(a)); } // Abstand vom Stadtrand, innen negativ

const kreuz = (a, b, c, d) => { const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-6) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den; return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, u, den / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - c[0], d[1] - c[1]))] : null; };
const laenge = p => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
function gleich(p, step) { // Linie gleichmäßig neu abtasten, Enden bleiben genau
  const L = laenge(p), n = Math.max(2, Math.round(L / step)), out = [p[0].slice()]; let j = 1, s0 = 0, l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
  for (let i = 1; i < n; i++) { const s = L * i / n; while (j < p.length - 1 && s0 + l < s) { s0 += l; j++; l = Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); } const t = l ? (s - s0) / l : 0; out.push([lerp(p[j - 1][0], p[j][0], t), lerp(p[j - 1][1], p[j][1], t)]); } out.push(p[p.length - 1].slice()); return out;
}

export class Netz {
  constructor(w) { this.w = w; this.log = []; }
  // Straße e an Punkt (Stück i, Anteil t) teilen
  teile(e, i, t, n) {
    const w = this.w, a = e.p[i], b = e.p[i + 1], q = [n.x, n.z], A = w.nodes[e.a], B = w.nodes[e.b], { id, p, dy, s, len, ta, tb, a: _a, b: _b, T, type, dead, bb, ...o } = e; void bb; void id; void dy; void s; void len; void ta; void tb; void _a; void _b; void T; void dead; void a; void b; void t;
    e.dead = 1; A.e.splice(A.e.indexOf(e.id), 1); B.e.splice(B.e.indexOf(e.id), 1);
    const l = p.slice(0, i + 1).filter(v => Math.hypot(v[0] - q[0], v[1] - q[1]) > 3 || v === p[0]), r = p.slice(i + 1).filter(v => Math.hypot(v[0] - q[0], v[1] - q[1]) > 3 || v === p[p.length - 1]), st = e.city ? 9 : 10.5;
    return [w.edge(A, n, type, gleich([...l, q], st), o), w.edge(n, B, type, gleich([q, ...r], st), o)];
  }
  // Straßenzug einfügen. o.nur: Prüfung je Teilstück (Mittelpunkt) · o.streng: bei spitzen Winkeln oder engen Abständen ganz verwerfen
  zug(pts, type, { attr = {}, nur, streng = 0, snap = 24, filt, step = 9, minA = 0.55, art, kopf = 1 } = {}) {
    const w = this.w, H = []; let S = 0; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const cand = w.edges.filter(e => !e.dead && e.type !== 'auto' && (!filt || filt(e)) && (e.bb || (e.bb = e.p.reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], [1e9, 1e9, -1e9, -1e9])))[0] < x1 + 40 && e.bb[2] > x0 - 40 && e.bb[1] < z1 + 40 && e.bb[3] > z0 - 40), cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(S += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; for (const e of cand) { if (e.bb[0] > Math.max(a[0], b[0]) || e.bb[2] < Math.min(a[0], b[0]) || e.bb[1] > Math.max(a[1], b[1]) || e.bb[3] < Math.min(a[1], b[1])) continue; for (let i = 0; i < e.p.length - 1; i++) { const c = e.p[i], d = e.p[i + 1]; if (Math.abs(c[0] - a[0]) + Math.abs(c[1] - a[1]) > 60) continue; const h = kreuz(a, b, c, d); if (h) H.push({ s: lerp(cum[k - 1], cum[k], h[0]), e, i, t: h[1], sin: Math.abs(h[2]), x: lerp(a[0], b[0], h[0]), z: lerp(a[1], b[1], h[0]) }); } } }
    H.sort((p, q) => p.s - q.s); if (streng) { if (H.some(h => h.sin < minA)) return null; for (let i = 1; i < H.length; i++) if (H[i].s - H[i - 1].s < snap + 6) return null; }
    // Knoten entlang des Zugs: vorhandene in der Nähe benutzen
    const N = [], frei = (x, z) => { const n = w.node(x, z, { city: attr.city, ...(art || {}) }); return n; }, tot = new Map();
    for (const h of H) { let e = h.e, i = h.i; while (e.dead && tot.has(e)) { let best = null; for (const f of tot.get(e)) for (let k = 0; k < f.p.length - 1; k++) { const c = f.p[k], d = f.p[k + 1], dx = d[0] - c[0], dz = d[1] - c[1], l2 = dx * dx + dz * dz || 1, t = clamp(((h.x - c[0]) * dx + (h.z - c[1]) * dz) / l2, 0, 1), D = Math.hypot(c[0] + dx * t - h.x, c[1] + dz * t - h.z); if (!best || D < best.D) best = { D, f, k }; } e = best.f; i = best.k; }
      let n = null; for (const q of [w.nodes[e.a], w.nodes[e.b]]) if (Math.hypot(q.x - h.x, q.z - h.z) < snap) n = q; if (!n) { n = frei(h.x, h.z); if (!e.city) n.city = 0; const r = this.teile(e, i, h.t, n); tot.set(e, r); } if (N.length && N[N.length - 1].n === n) continue; N.push({ s: h.s, n }); }
    // freie Enden
    const L = S, zu = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1, stueck = (a, b) => { const q = []; for (let k = 0; k < pts.length; k++) if (cum[k] > a + 0.5 && cum[k] < b - 0.5) q.push(pts[k]); return q; };
    const neu = [], mach = (A, B, mid, extra) => { const p = [[A.x, A.z], ...mid.filter(v => Math.hypot(v[0] - A.x, v[1] - A.z) > snap * 0.5 && Math.hypot(v[0] - B.x, v[1] - B.z) > snap * 0.5), [B.x, B.z]], q = laenge(p) > 30 ? spline(p, step) : gleich(p, step), m = q[q.length >> 1]; if (A === B && laenge(q) < 120 || nur && !nur(m[0], m[1], q)) return; if (A.e.some(id => { const f = w.edges[id]; if (!(f.a === A.id && f.b === B.id || f.b === A.id && f.a === B.id)) return false; const g = f.p[f.p.length >> 1]; return Math.hypot(g[0] - m[0], g[1] - m[1]) < 30; })) return; neu.push(w.edge(A, B, type, q, { ...attr, ...extra })); };
    if (!N.length) { if (zu) { const n = frei(pts[0][0], pts[0][1]); mach(n, n, pts.slice(1, -1)); } else mach(frei(...pts[0]), frei(...pts[pts.length - 1]), pts.slice(1, -1)); return neu; }
    for (let i = 1; i < N.length; i++) mach(N[i - 1].n, N[i].n, stueck(N[i - 1].s, N[i].s));
    if (zu) { const a = N[N.length - 1], b = N[0]; mach(a.n, b.n, [...stueck(a.s, L), ...stueck(-1, b.s)]); }
    else { if (kopf && N[0].s > 32) mach(frei(...pts[0]), N[0].n, stueck(-1, N[0].s).slice(1), { sack: 1 }); const e = N[N.length - 1]; if (L - e.s > 32) mach(e.n, frei(...pts[pts.length - 1]), stueck(e.s, L + 1).slice(0, -1), { sack: 1 }); }
    return neu;
  }
  // ---- Flächen zwischen den Straßen (nur Stadtnetz ohne Brücken)
  flaechen(nim) {
    const w = this.w, arms = new Map(), seen = new Set(), F = []; for (const e of w.edges) if (!e.dead && nim(e)) for (const end of [0, 1]) { const n = end ? e.b : e.a, p = e.p, q = end ? p[Math.max(0, p.length - 2)] : p[1], N = w.nodes[n]; let l = arms.get(n); if (!l) arms.set(n, l = []); l.push({ e, end, a: Math.atan2(q[1] - N.z, q[0] - N.x) }); }
    for (const l of arms.values()) l.sort((p, q) => p.a - q.a);
    for (const [n0, l0] of arms) for (const A0 of l0) { if (seen.has(A0.e.id * 2 + A0.end)) continue; let n = n0, A = A0, g = 0; const P = [], E = []; do { seen.add(A.e.id * 2 + A.end); E.push(A); const p = A.end ? A.e.p.slice().reverse() : A.e.p; for (let i = 0; i < p.length - 1; i++) P.push(p[i]); n = A.end ? A.e.a : A.e.b; const l = arms.get(n), i = l.findIndex(B => B.e === A.e && B.end === (A.end ? 0 : 1)); A = l[(i + 1) % l.length]; } while (A !== A0 && ++g < 900); let ar = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; } F.push({ P, E, ar: ar / 2 }); }
    return F;
  }
}
const innen = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export { innen };
const mitte = P => { let A = 0, X = 0, Z = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], k = a[0] * b[1] - b[0] * a[1]; A += k; X += (a[0] + b[0]) * k; Z += (a[1] + b[1]) * k; } return [X / 3 / A, Z / 3 / A]; };
const versatz = (R, d) => R.map((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [p[0] - dz / l * d, p[1] + dx / l * d]; });

export function bauStadt(w) {
  const N = w.netz = new Netz(w), C = { city: 1 }, inn = (x, z) => umriss(x, z) < 6, rd = (x, z) => w.riverDist(x, z);
  const land = (x, z) => inn(x, z) && rd(x, z) > KAI - 8, quer = (x, z, q) => inn(x, z) && (rd(x, z) > KAI - 8 || q.length < 24); // Brücken nur als kurze, direkte Verbindung zweier Ufer
  N.zug(spline(RAND, 9, true), 'stadt', { attr: { ...C, name: 'Außenring', aussen: 1 } });
  const fl = w.river.filter(p => umriss(p[0], p[1]) < 120), fein = spline(fl, 9);
  for (const [d, nm] of [[KAI, 'Neckarufer'], [-KAI, 'Falkenkai']]) N.zug(gleich(versatz(fein, d), 9), 'stadt', { attr: { ...C, name: nm === 'Neckarufer' ? 'Falkenufer' : nm, kai: 1 }, nur: inn });
  const Z = (name, type, pts, zu) => { const r = N.zug(spline(pts, 9, zu), type, { attr: { ...C, name, zug: 1 }, nur: quer, snap: 30 }); return r; };
  Z('Cityring', 'haupt', [[480, -190], [452, 40], [420, 300], [280, 530], [20, 610], [-220, 560], [-390, 445], [-560, 330], [-660, 262], [-770, 60], [-700, -230], [-450, -500], [-80, -640], [200, -585], [320, -470], [395, -345]], true);
  Z('Nordstraße', 'haupt', [[30, -1450], [5, -1150], [-62, -850], [-79, -655], [-81, -618]]); Z('Königstraße', 'stadt', [[-80, -655], [-100, -400], [-112, -180], [-62, -44], [0, 75], [40, 215], [105, 390], [70, 615]]); Z('Südstraße', 'haupt', [[66, 600], [92, 850], [130, 1120], [112, 1460]]);
  Z('Weststraße', 'haupt', [[-1450, 30], [-1100, 20], [-785, 58], [-742, 66]]); Z('Oststraße', 'haupt', [[428, 62], [470, 57], [700, 30], [1000, -20], [1450, -30]]);
  Z('Ringstraße', 'stadt', [[1040, -20], [1015, 380], [820, 770], [480, 1000], [120, 1080], [-240, 1090], [-500, 1062], [-690, 1040], [-890, 1000], [-1080, 760], [-1075, 380], [-1015, 20], [-965, -380], [-740, -770], [-400, -1010], [-20, -1080], [280, -1080], [500, -960], [690, -860], [850, -790], [990, -480]], true);
  Z('Museumstraße', 'stadt', [[-88, -852], [200, -790], [430, -690], [628, -640], [800, -625], [960, -552], [1000, -535]]); Z('Klinikstraße', 'stadt', [[-1096, 538], [-920, 610], [-730, 665], [-560, 695], [-300, 780], [92, 850], [420, 800], [700, 640], [955, 530], [1003, 512]]);
  Z('Rathausstraße', 'stadt', [[-122, -470], [0, -420], [120, -330], [206, -178], [268, -40], [300, 130], [400, 235], [440, 268]]); Z('Theaterstraße', 'stadt', [[-440, -300], [-412, -150], [-392, -20], [-335, 130], [-262, 250], [-225, 420], [-226, 540], [-226, 585]]);
  Z('Nordwestallee', 'stadt', [[-440, -510], [-720, -760], [-960, -1010], [-1010, -1090]]); Z('Südostallee', 'stadt', [[270, 525], [500, 800], [760, 860], [960, 1010], [1010, 1070]]); Z('Industriestraße', 'stadt', [[470, -170], [740, -300], [980, -470], [1190, -700], [1260, -760]]); Z('Flussstraße', 'stadt', [[-1080, 760], [-1090, 1000], [-1080, 1110]]);
  Z('Hafenstraße', 'stadt', [[856, -765], [848, -810], [830, -1050], [860, -1280]]); Z('Bergstraße', 'stadt', [[-930, -330], [-980, -330], [-1150, -330], [-1360, -330]]); Z('Seilerstraße', 'stadt', [[702, 8], [699, 60], [690, 300], [640, 560], [512, 780], [488, 815]]);
  Z('Schlossallee', 'stadt', [[-795, -8], [-740, -12], [-560, -30], [-400, -20], [-230, -140], [-110, -180]]);
  const putzen = () => { for (let k = 0; k < 6; k++) for (const e of w.edges) if (!e.dead && e.city && [e.a, e.b].some(i => w.nodes[i].e.length === 1)) { e.dead = 1; for (const i of [e.a, e.b]) { const l = w.nodes[i].e; l.splice(l.indexOf(e.id), 1); } } }; putzen(); // lose Enden entfernen
  // Blöcke fortlaufend teilen
  const r = rng(20), zahl = {}, name = b => { const L = NAMEN[b] || NAMEN.wohn; return L[(zahl[b] = (zahl[b] || 0) + 1) % L.length]; };
  const nur = e => e.city, tot = new Set(); let lauf = 0;
  while (lauf++ < 14) { let n = 0;
    const FF = N.flaechen(nur), or = FF.filter(f => f.ar > 0).length * 2 > FF.length;
    for (const f of FF) { const A = Math.abs(f.ar); if (f.ar > 0 !== or || A > 3e6) continue; const c = mitte(f.P); if (f.P.some(p => rd(p[0], p[1]) < KAI - 12)) continue; const bz = viertel(c[0], c[1]), key = Math.round(c[0]) + '/' + Math.round(c[1]), pk = PARKS.find(p => innen(f.P, p[0], p[1])); if (tot.has(key) || pk && A < pk[2] * 1.6) continue; if (A < ZIEL[bz] * 1.45) continue; if (teileBlock(N, f, c, bz, A, r, name)) n++; else tot.add(key); }
    if (!n) break; }
  for (const e of w.edges) if (!e.dead && e.city) { const m = e.p[e.p.length >> 1]; if (rd(m[0], m[1]) < KAI - 14) { e.br = 1; e.type = e.type === 'haupt' ? 'brH' : e.type === 'alt' || e.name === 'Königstraße' ? 'brA' : 'brS'; e.T = RT[e.type]; e.name = { Cityring: m[0] > 0 ? 'Cityringbrücke Ost' : 'Cityringbrücke West', 'Königstraße': 'Alte Brücke', 'Ringstraße': m[0] > 0 ? 'Schillerbrücke' : 'Südbrücke', 'Museumstraße': 'Museumsbrücke', 'Klinikstraße': 'Klinikbrücke', 'Rathausstraße': 'Rathausbrücke', 'Theaterstraße': 'Theaterbrücke', 'Außenring': m[1] < 0 ? 'Nordbrücke' : 'Falkenbrücke' }[e.name] || e.name; } }
  w.nCity = w.edges.length;
}
// Plätze und Parks: [x, z, gewünschte Fläche, Art]
export const PARKS = [[40, 215, 5200, 'dom'], [130, 330, 4200, 'markt'], [-560, -120, 52000, 'park'], [-430, 640, 30000, 'park'], [560, 400, 24000, 'park'], [-560, -930, 26000, 'park'], [860, 330, 22000, 'park'], [-240, -330, 9000, 'platz'], [-900, 130, 16000, 'park']];

function teileBlock(N, f, c, bz, A, r, name) {
  const P = f.P, w = N.w; let best = null; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI, u = [Math.cos(a), Math.sin(a)]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of P) { const s = p[0] * u[0] + p[1] * u[1], t = -p[0] * u[1] + p[1] * u[0]; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); } const F = (a1 - a0) * (b1 - b0); if (!best || F < best.F) best = a1 - a0 > b1 - b0 ? { F, u, l: a1 - a0, s: [a0, a1], t: [b0, b1] } : { F, u: [-u[1], u[0]], l: b1 - b0, s: [b0, b1], t: [-a1, -a0] }; }
  const { u, s, t } = best, v = [-u[1], u[0]], n = P.length, seg = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; });
  for (let vs = 0; vs < 22; vs++) {
    const bias = vs < 14 ? 0.5 + (r() - 0.5) * (bz === 'alt' ? 0.34 : 0.22) : 0.3 + r() * 0.4, dreh = (r() - 0.5) * (vs < 8 ? 0.22 : 0.7) + (vs > 17 ? Math.PI / 2 : 0), S = lerp(s[0], s[1], vs > 17 ? 0.5 : bias), T = (t[0] + t[1]) / 2, cc = Math.cos(dreh), ss = Math.sin(dreh), d = [v[0] * cc - v[1] * ss, v[0] * ss + v[1] * cc], O = [u[0] * S + v[0] * T, u[1] * S + v[1] * T];
    // Schnitte der Geraden mit dem Rand; das Stück um die Mitte nehmen
    const H = []; for (let i = 0; i < n; i++) { const a = P[i], q = P[(i + 1) % n], h1 = (a[0] - O[0]) * d[1] - (a[1] - O[1]) * d[0], h2 = (q[0] - O[0]) * d[1] - (q[1] - O[1]) * d[0]; if (h1 > 0 === h2 > 0) continue; const k = h1 / (h1 - h2), x = lerp(a[0], q[0], k), z = lerp(a[1], q[1], k); H.push({ s: (x - O[0]) * d[0] + (z - O[1]) * d[1], x, z, i }); } H.sort((a, b) => a.s - b.s); if (H.length < 2) continue;
    let g = -1, gl = 0; for (let i = 0; i + 1 < H.length; i++) { const x = (H[i].x + H[i + 1].x) / 2, z = (H[i].z + H[i + 1].z) / 2, l = H[i + 1].s - H[i].s; if (l > gl && innen(P, x, z)) { gl = l; g = i; } } if (g < 0) continue; let a = H[g], b = H[g + 1];
    if (gl < (bz === 'alt' ? 42 : 60) || gl > 950) continue;
    // an vorhandene Knoten andocken oder Abstand halten
    const dock = (h, o) => { for (const E of f.E) { const e = E.e; for (const id of [e.a, e.b]) { const m = w.nodes[id], D = Math.hypot(m.x - h.x, m.z - h.z); if (D > 34) continue; const ang = Math.atan2(o.z - m.z, o.x - m.x); let ok = m.e.length < 4; for (const j of m.e) { const f2 = w.edges[j], p = f2.a === id ? f2.p[1] : f2.p[f2.p.length - 2]; let k = Math.abs(Math.atan2(p[1] - m.z, p[0] - m.x) - ang); if (k > Math.PI) k = TAU - k; if (k < 0.95) ok = false; } return ok ? { x: m.x, z: m.z, n: m } : null; } } const sg = seg[h.i], l = Math.hypot(o.x - h.x, o.z - h.z); return Math.abs((o.x - h.x) * sg[1] - (o.z - h.z) * sg[0]) / l > 0.72 ? { x: h.x, z: h.z, sg } : null; };
    const da = dock(a, b), db = da && dock(b, da); if (!db) continue; if (da.n && da.n === db.n) continue;
    // Verlauf: an den Enden möglichst senkrecht, dazwischen leicht geschwungen
    const L = Math.hypot(db.x - da.x, db.z - da.z), dir = [(db.x - da.x) / L, (db.z - da.z) / L], tan = (q, vz) => { if (!q.sg) return dir; let nx = -q.sg[1], nz = q.sg[0]; if ((nx * dir[0] + nz * dir[1]) < 0) { nx = -nx; nz = -nz; } void vz; return [lerp(dir[0], nx, 0.6), lerp(dir[1], nz, 0.6)]; }, ta = tan(da), tb = tan(db), kr = (bz === 'alt' ? 11 : bz === 'haus' ? 13 : 4) * (r() * 2 - 1) * Math.min(1, L / 120), pts = [], m = Math.max(4, Math.round(L / 9));
    for (let i = 0; i <= m; i++) { const q = i / m, q2 = q * q, q3 = q2 * q, h0 = 2 * q3 - 3 * q2 + 1, h1 = q3 - 2 * q2 + q, h2 = -2 * q3 + 3 * q2, h3 = q3 - q2, o = kr * Math.sin(q * Math.PI) * (bz === 'alt' ? Math.sin(q * 5.2) : 1); pts.push([h0 * da.x + h1 * ta[0] * L + h2 * db.x + h3 * tb[0] * L - dir[1] * o, h0 * da.z + h1 * ta[1] * L + h2 * db.z + h3 * tb[1] * L + dir[0] * o]); }
    let ok = true; for (let i = 2; i < pts.length - 2 && ok; i++) if (!innen(P, pts[i][0], pts[i][1])) ok = false; if (!ok) continue;
    // Abstand zum übrigen Rand: keine schmalen Streifen
    for (let i = 0; i < pts.length && ok; i++) { const q = pts[i], s0 = Math.min(Math.hypot(q[0] - da.x, q[1] - da.z), Math.hypot(q[0] - db.x, q[1] - db.z)); if (s0 < 34) continue; for (let k = 0; k < n; k += 2) if (Math.hypot(P[k][0] - q[0], P[k][1] - q[1]) < (bz === 'alt' ? 25 : 32)) { ok = false; break; } } if (!ok) continue;
    const big = A > 120000 && bz !== 'alt', ty = big ? 'stadt' : ART[bz] || 'zone', nm = big && bz !== 'gewerbe' ? name('gruender') : name(bz);
    const kn = (q, h) => { if (q.n) return q.n; const e = w.edges.filter(e => !e.dead && e.city); let B = null; for (const E of f.E) { let l = [E.e]; if (E.e.dead) l = e; for (const x of l) for (let i = 0; i < x.p.length - 1; i++) { const a = x.p[i], b = x.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((q.x - a[0]) * dx + (q.z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), D = Math.hypot(a[0] + dx * k - q.x, a[1] + dz * k - q.z); if (!B || D < B.D) B = { D, e: x, i, k }; } if (E.e.dead) break; } void h; const m = w.node(q.x, q.z, { city: 1 }); N.teile(B.e, B.i, B.k, m); return m; };
    const na = kn(da, a), nb = kn(db, b); pts[0] = [na.x, na.z]; pts[pts.length - 1] = [nb.x, nb.z]; w.edge(na, nb, ty, gleich(pts, 9), { city: 1, name: nm, bz }); return true;
  }
  return false;
}

// ---- Dörfer: gewachsene Ortskerne statt Stern
const ORTE = { Waldhausen: 'haufen', Steinach: 'strasse', Birkenau: 'anger', Seedorf: 'rund', Seeheim: 'haufen', Fischbach: 'anger', Auenheim: 'haufen', Talheim: 'wein' };
export function bauDorf(w, p, nr) {
  const N = w.netz, typ = ORTE[p.n] || 'haufen', r = rng(900 + nr * 17), cx = p.x, cz = p.z, G = ['Kirchgasse', 'Schulstraße', 'Im Winkel', 'Mühlweg', 'Lindenhof', 'Hintere Gasse', 'Vordere Gasse', 'Gartenweg', 'Brunnenstraße', 'Am Anger', 'Pfarrweg', 'Keltergasse', 'Wiesenweg', 'Backhausgasse']; let gi = nr * 3;
  const ok = (x, z) => w.riverDist(x, z) > 85 && z < 3700 && w.lakeDist(x, z) > 60, an = (pts, type = 'zone', zu = false, streng = 1, kopf = 1) => { for (const q of pts) if (!ok(q[0], q[1])) return null; const e = N.zug(spline(pts, 9, zu), type, { attr: { name: G[gi++ % G.length], rural: 1, dorf: 1 }, streng, kopf, snap: 26, minA: 0.6, step: 9, filt: e => !e.city }); if (e) for (const k of e) if (k.sack) k.dorf = 2; return e; };
  const c = w.nodes.find(n => n.village === p), dir = c.e.map(i => { const e = w.edges[i], k = e.a === c.id ? e.p[Math.min(6, e.p.length - 1)] : e.p[Math.max(0, e.p.length - 7)]; return Math.atan2(k[1] - cz, k[0] - cx); }), P = (a, R) => [cx + Math.cos(a) * R, cz + Math.sin(a) * R], ach = dir[0] || 0;
  const frei = (a, g) => dir.every(d => Math.abs(Math.atan2(Math.sin(d - a), Math.cos(d - a))) > g);
  const ring = (R, wob, ty, el = 1, dre = 0) => { for (let v = 0; v < 12; v++) { const ph = r() * 6, pts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = R * (1 + wob * (Math.sin(2 * a + ph) * 0.6 + (r() - 0.5))), X = Math.cos(a) * q * el, Z = Math.sin(a) * q; pts.push([cx + X * Math.cos(dre) - Z * Math.sin(dre), cz + X * Math.sin(dre) + Z * Math.cos(dre)]); } const e = an(pts, ty, true); if (e && e.length) return e; } return null; };
  const arme = (n, R0, R1, ty = 'zone') => { const st = r() * TAU; let k = 0; for (let i = 0; i < n * 3 && k < n; i++) { const a = st + i * 2.399, L = R0 + (R1 - R0) * (0.55 + r() * 0.45); if (!frei(a, 0.42)) continue; const b = a + (r() - 0.5) * 0.9, d = a + (r() - 0.5) * 1.1, e = an([P(a, R0 * 0.80), P(a, R0 * 1.12), P(lerp(a, b, 0.6), lerp(R0, L, 0.55)), P(lerp(b, d, 0.5), L)], ty, false, 1, 0); if (e && e.length) k++; } };
  if (typ === 'haufen') { ring(88 + r() * 14, 0.32, 'alt', 1.18, r() * 3); ring(178 + r() * 12, 0.22, 'zone', 1.1, r() * 3); arme(5, 92, 176); arme(5, 180, p.r + 25); }
  else if (typ === 'rund') { ring(72, 0.08, 'alt'); arme(7, 76, 190); ring(200, 0.14, 'zone'); arme(4, 204, p.r + 20); }
  else if (typ === 'anger') { // zwei Straßen umschließen den langen Dorfplatz
    for (const s of [1, -1]) { const q = (u, v) => [cx + Math.cos(ach) * u - Math.sin(ach) * v * s, cz + Math.sin(ach) * u + Math.cos(ach) * v * s]; an([q(-196, -14), q(-168, 34), q(-90, 62), q(0, 68), q(92, 60), q(166, 36), q(192, -14)], s > 0 ? 'alt' : 'zone', false, 1) || an([q(-150, -16), q(-128, 42), q(0, 74), q(120, 46), q(150, -16)], 'zone', false, 0); for (const u of [-105, 12, 112]) an([q(u, 40), q(u + 8, 92), q(u - 14 + r() * 28, 150), q(u + (r() - 0.5) * 60, 205 + r() * 40)], 'zone'); an([q(-150, 158), q(-60, 150 + r() * 14), q(40, 164), q(150, 146)], 'zone'); } }
  else if (typ === 'strasse') { for (const s of [1, -1]) { const q = (u, v) => [cx + Math.cos(ach) * u - Math.sin(ach) * v * s, cz + Math.sin(ach) * u + Math.cos(ach) * v * s]; an([q(-230, 78), q(-130, 96 + r() * 20), q(-20, 84), q(90, 108), q(220, 88)], 'zone', false, 0); for (const u of [-150, -58, 48, 150]) an([q(u, -14), q(u + 10 * (r() - 0.5), 42), q(u + 26 * (r() - 0.5), 112 + r() * 70), q(u + 60 * (r() - 0.5), 196 + r() * 40)], u === -58 ? 'alt' : 'zone'); } ring(150, 0.1, 'zone', 1.4, ach); }
  else { for (let i = 0; i < 3; i++) { const v = -120 + i * 92, q = (u, k) => [cx + Math.cos(ach + 1.2) * u - Math.sin(ach + 1.2) * k, cz + Math.sin(ach + 1.2) * u + Math.cos(ach + 1.2) * k]; an([q(-190, v - 30), q(-80, v + 14), q(40, v - 10), q(180, v + 34)], i === 1 ? 'alt' : 'zone'); } ring(118, 0.2, 'zone', 1.3, ach); arme(4, 124, p.r + 20); }
}

// ---- nach dem Verschneiden der Kreuzungen: Blöcke, Uferstreifen, Brückenränder und Stadtrand
const RW = 2, RH = 1500, RN = 2 * RH / RW;
export class Grund { // Raster: 0 außerhalb, sonst Nummer des Blocks + 1, 65535 Gehwegstreifen
  constructor() { this.b = new Uint16Array(RN * RN); }
  an(x, z) { const i = Math.floor((x + RH) / RW), j = Math.floor((z + RH) / RW); return i < 0 || j < 0 || i >= RN || j >= RN ? 0 : this.b[j * RN + i]; }
  fuell(P, v, nurLeer) { let z0 = 1e9, z1 = -1e9; for (const p of P) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let j = Math.max(0, Math.floor((z0 + RH) / RW)); j <= Math.min(RN - 1, Math.floor((z1 + RH) / RW)); j++) { const z = (j + 0.5) * RW - RH, X = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] > z) !== (b[1] > z)) X.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.round((X[q] + RH) / RW)); i < Math.min(RN, Math.round((X[q + 1] + RH) / RW)); i++) if (!nurLeer || !this.b[j * RN + i]) this.b[j * RN + i] = v; } }
}
export function flaechenBau(w) {
  const G = w.grund = new Grund(), FF = w.netz.flaechen(e => e.city), or = FF.filter(f => f.ar > 0).length * 2 > FF.length; w.fl = []; w.rd = [];
  for (const f of FF) {
    const fluss = f.P.some(p => w.riverDist(p[0], p[1]) < KAI - 12), aus = f.ar > 0 !== or;
    const eck = (A, B, wa, wb, n) => { const i = n.arms.indexOf(A), c = A.cs; void i; const q = []; for (let j = 0; j < 4; j++) q.push([n.poly[c + j][0], n.poly[c + j][1], 0, 0, lerp(wa, wb, (j + 1) / 5)]); return q; };
    const breit = e => e.br ? e.T.side : aus ? 3.3 : fluss ? KAI - MAUER - e.T.hw : e.T.side, art = e => e.br ? 'br' : aus ? 'aussen' : 'kai', P = [], st = f.E.map(A0 => { const e = A0.e, hw = e.T.hw, s0 = A0.end ? e.len - e.tb : e.ta, s1 = A0.end ? e.ta : e.len - e.tb, k = A0.end ? -1 : 1, q = {}, L = [], wd = breit(e), add = s => { w.at(e, s, q); const dx = q.dx * k, dz = q.dz * k; L.push([q.x + dz * hw, q.z - dx * hw, dz, -dx, wd, s]); }; add(s0); (A0.end ? e.s.filter(s => s < s0 - 2 && s > s1 + 2).reverse() : e.s.filter(s => s > s0 + 2 && s < s1 - 2)).forEach(add); add(s1); return { e, L, wd, A0 }; });
    st.forEach((S, k) => { const T = st[(k + 1) % st.length], m = w.nodes[S.A0.end ? S.e.a : S.e.b], A = m.arms.find(B => B.e === S.e && B.end === (S.A0.end ? 0 : 1)), i = m.arms.indexOf(A), nx = m.arms[(i + 1) % m.arms.length], B = m.arms.find(q => q.e === T.e && q.end === T.A0.end); S.ecken = []; if (!m.poly) return; if (nx === B) S.ecken.push({ q: eck(A, B, S.wd, T.wd, m), zu: T.L[0] }); else { S.ecken.push({ q: eck(A, nx, S.wd, 0.6, m) }); let j = (i + 1) % m.arms.length; while (m.arms[j] !== B && j !== i) { const C = m.arms[j], D = m.arms[(j + 1) % m.arms.length]; S.ecken.push({ q: eck(C, D, 0.6, D === B ? T.wd : 0.6, m), zu: D === B ? T.L[0] : null, frei: 1 }); j = (j + 1) % m.arms.length; } } });
    const norm = L => { for (let i = 0; i < L.length; i++) if (!L[i][2] && !L[i][3]) { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; L[i][2] = dz / l; L[i][3] = -dx / l; } return L; };
    if (!fluss && !aus) {
      for (const S of st) { P.push(...S.L); for (const c of S.ecken) P.push(...c.q); } const n = P.length; for (let i = 0; i < n; i++) if (!P[i][2] && !P[i][3]) { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; P[i][2] = dz / l; P[i][3] = -dx / l; }
      const c = mitte(f.P), pk = PARKS.find(p => innen(f.P, p[0], p[1]) && Math.abs(f.ar) < p[2] * 2.4), F = { P, M: f.P, cx: c[0], cz: c[1], ar: Math.abs(f.ar), bz: pk ? pk[3] : viertel(c[0], c[1]), id: w.fl.length }; w.fl.push(F); G.fuell(f.P, F.id + 1); continue; }
    for (const S of st) { const a = art(S.e), reihe = (L, ar, e) => { norm(L); for (let i = 0; i + 1 < L.length; i++) { const p = L[i], q = L[i + 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.03) continue; w.rd.push({ a: p, b: q, art: ar, e }); } };
      reihe(S.L, a, S.e); for (const c of S.ecken) { const L = [...c.q]; if (!c.frei) L.unshift(S.L[S.L.length - 1].slice()); if (c.zu) L.push(c.zu.slice()); reihe(L.map(p => p.slice()), aus ? 'aussen' : 'kai', null); } }
  }
  for (const r of w.rd) { const { a, b } = r, q = p => [p[0] + p[2] * (p[4] + 0.2), p[1] + p[3] * (p[4] + 0.2)], z = p => [p[0] - p[2] * 7, p[1] - p[3] * 7]; G.fuell([z(a), z(b), q(b), q(a)], 65535, 1); }
}
