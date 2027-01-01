// Feinheiten der Karosserien nach dem Vorbild echter Fotos: Leuchten mit LED-Struktur, Lufteinlässe mit Wabengitter, Türgriffe, Tankklappe, Rückstrahler.
// Zwei Bildebenen je Fahrzeug, auf die Karosserie projiziert: 0 Seiten (untere Hälfte links, obere rechts), 1 Heck (unten) und Front (oben). Maße in Metern wie im Modell.
const X0 = -4.2, XL = 5.4, Z0 = -1.1, ZL = 2.2, YL = 1.9, TAU = Math.PI * 2;
export const DEKOR_GLSL = `vec3 q0=vec3((vRef.x+${-X0})/${XL},vRef.y/${YL}*.5+(vRef.z>0.?.5:0.),0.), q1=vec3((vRef.z+${-Z0})/${ZL.toFixed(1)},vRef.y/${YL}*.5+(vRef.x>-1.?.5:0.),1.);`;
class Blatt {
  constructor(S) { const c = this.c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S }); this.S = S; this.g = c.getContext('2d', { willReadFrequently: true }); this.g.lineJoin = this.g.lineCap = 'round'; }
  // Zeichenfläche wählen; danach gelten Meter
  feld(a) { const g = this.g, S = this.S, h = S / 2 * (a === 'r' || a === 'v' ? 1 : 0); g.restore(); g.save(); g.beginPath(); g.rect(0, h, S, S / 2); g.clip(); const s = a === 'l' || a === 'r'; g.transform(S / (s ? XL : ZL), 0, 0, S / 2 / YL, s ? -X0 * S / XL : -Z0 * S / ZL, h); return this; }
  weg(P, zu = 1) { const g = this.g; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (zu) g.closePath(); return g; }
  flaeche(P, f) { const g = this.weg(P); g.fillStyle = f; g.fill(); return this; }
  linie(P, f, b, zu = 0) { const g = this.weg(P, zu); g.strokeStyle = f; g.lineWidth = b; g.stroke(); return this; }
  rr(x, y, w, h, r, f, st, b) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } if (st) { g.strokeStyle = st; g.lineWidth = b; g.stroke(); } return this; }
  kreis(x, y, r, f, st, b) { const g = this.g; g.beginPath(); g.arc(x, y, r, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (st) { g.strokeStyle = st; g.lineWidth = b; g.stroke(); } return this; }
  // Wabengitter innerhalb einer Fläche
  waben(P, grund, steg, m = 0.030) { const g = this.g; this.flaeche(P, grund); g.save(); this.weg(P); g.clip(); const xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = m * 1.5, b = m * Math.sqrt(3) / 2; g.strokeStyle = steg; g.lineWidth = m * 0.20; let j = 0; for (let y = Math.min(...ys) - m; y < Math.max(...ys) + m; y += b, j++) for (let x = Math.min(...xs) - m + (j % 2) * a; x < Math.max(...xs) + m; x += a * 2) { g.beginPath(); for (let k = 0; k <= 6; k++) { const w = k * TAU / 6; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(w) * m, y + Math.sin(w) * m); } g.stroke(); } g.restore(); return this; }
  // waagerechte Lamellen
  lamellen(P, grund, steg, n, d = 0.45) { const g = this.g, ys = P.map(p => p[1]), y0 = Math.min(...ys), h = (Math.max(...ys) - y0) / n, xs = P.map(p => p[0]), x0 = Math.min(...xs), w = Math.max(...xs) - x0; this.flaeche(P, grund); g.save(); this.weg(P); g.clip(); for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * h, q = g.createLinearGradient(0, y - h * d / 2, 0, y + h * d / 2); q.addColorStop(0, '#101214'); q.addColorStop(0.45, steg); q.addColorStop(1, '#e9edf0'); g.fillStyle = q; g.fillRect(x0, y - h * d / 2, w, h * d); } g.restore(); return this; }
  // Rückleuchte: dunkelrotes Gehäuse mit hellen Lichtleitern
  ruecklicht(P, leiter, b = 0.014) { this.flaeche(P, '#4a0507'); this.linie(P, '#160203', 0.008, 1); for (const L of leiter) { this.linie(L, '#8e0a0d', b * 2.2); this.linie(L, '#ff2a22', b); } return this; }
  linse(x, y, r) { const g = this.g; this.kreis(x, y, r * 1.25, '#1b1f23', '#7f878d', r * 0.16); const q = g.createRadialGradient(x - r * 0.25, y + r * 0.3, 0, x, y, r); q.addColorStop(0, '#ffffff'); q.addColorStop(0.45, '#c7d6e2'); q.addColorStop(0.8, '#5d6b77'); q.addColorStop(1, '#20262b'); this.kreis(x, y, r, q); return this; }
  griff(x, y, w = 0.21, h = 0.034) { const g = this.g; this.rr(x - w / 2, y - h / 2, w, h, h / 2, 'rgba(0,0,0,.42)', 'rgba(0,0,0,.85)', 0.006); this.rr(x - w / 2 + 0.014, y - h * 0.16, w - 0.028, h * 0.5, h / 4, 'rgba(255,255,255,.20)'); void g; return this; }
  klappe(x, y, r = 0.085) { this.rr(x - r, y - r * 0.9, r * 2, r * 1.8, 0.035, null, 'rgba(0,0,0,.72)', 0.007); this.rr(x - r + 0.007, y - r * 0.9 - 0.002, r * 2, r * 1.8, 0.035, null, 'rgba(255,255,255,.13)', 0.004); return this; }
  strahler(y, z0, z1, h = 0.035) { for (const s of [-1, 1]) this.rr(s > 0 ? z0 : -z1, y - h / 2, z1 - z0, h, 0.008, '#7a0d10', '#1a0404', 0.005); return this; }
}
const sp = P => P.map(([x, y]) => [-x, y]), beide = (b, f) => { f(P => P, 1); f(sp, -1); void b; };
const MACH = {};
export const DEKOR = id => !!MACH[id];
export function dekor(id, S) { // zwei Ebenen zu je S × S Punkten, RGBA
  const f = MACH[id]; if (!f) return null; const out = []; for (let e = 0; e < 2; e++) { const b = new Blatt(S), nimm = e ? ['h', 'v'] : ['l', 'r'], feld = b.feld.bind(b); b.g.save(); b.feld = a => { if (nimm.includes(a)) { b.aus = 0; return feld(a); } b.aus = 1; b.g.restore(); b.g.save(); b.g.beginPath(); b.g.rect(0, 0, 0, 0); b.g.clip(); return b; }; f(b); const d = b.g.getImageData(0, 0, S, S).data; out.push(new Uint8Array(d.buffer)); } return out;
}
