import { clamp, lerp } from './util.js';

// Catmull-Rom durch Stützpunkte, gleichmäßig abgetastet
export function spline(pts, step, closed) {
  const n = pts.length, raw = [], g = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.max(2, Math.ceil(L / 4));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
      raw.push([f(0), f(1)]);
    }
  }
  raw.push(closed ? raw[0].slice() : pts[n - 1].slice());
  return resample(raw, step);
}
function resample(raw, step) {
  let L = 0; const cum = [0];
  for (let i = 1; i < raw.length; i++) cum.push(L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const n = Math.max(1, Math.round(L / step)), out = []; let j = 1;
  for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < raw.length - 1 && cum[j] < s) j++; const t = (s - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1); out.push([lerp(raw[j - 1][0], raw[j][0], t), lerp(raw[j - 1][1], raw[j][1], t)]); }
  return out;
}
