// Motorklang: Schleifen aus echten Aufnahmen, je Drehzahl unter Last und im Schub, laufen phasengleich zum Kurbelwinkel und werden ineinander überblendet.
// Links und rechts lesen dieselbe Schleife an verschiedenen Takten: die Zündfolge bleibt gemeinsam, das Rauschen wird räumlich.
class Motor extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [['rpm', 800], ['load', 0], ['boost', 0], ['vol', 0], ['dmg', 0]].map(([name, defaultValue]) => ({ name, defaultValue, minValue: 0, maxValue: 20000, automationRate: 'k-rate' })); }
  constructor() { super(); this.K = null; this.ph = 0; this.rpm = 800; this.ld = 0; this.vo = 0; this.bo = 0; this.tp = 0; this.tq = 0; this.sd = 1; this.zu = 0; this.lp = 0; this.aus = 0; this.port.onmessage = e => { const m = e.data; if (m.d) { this.neu = m; } }; }
  rnd() { this.sd = (this.sd * 16807) % 2147483647; return this.sd / 1073741823.5 - 1; }
  laden() { const m = this.neu; this.neu = null; this.K = m.k; this.D = m.d; this.R = m.k.filter((_, i) => i % 2 === 0).map(k => k[0]); this.turbo = m.turbo || 0; this.pfeif = m.pfeif || 1; this.rpm = Math.max(this.rpm, this.R[0]); }
  lies(k, ph) { const c = k[4], n = k[3]; let u = ph / c; u = (u - Math.floor(u)) * n; const i = u | 0, f = u - i, D = this.D, o = k[2], a = D[o + (i ? i - 1 : n - 1)], b = D[o + i], d = D[o + (i + 1) % n], e = D[o + (i + 2) % n]; return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }
  process(_, out, P) {
    const L = out[0][0], Q = out[0][1] || L; if (this.neu && this.vo < 0.004) this.laden(); if (!this.K) return true; const n = L.length, wr = P.rpm[0], wl = P.load[0], wv = this.neu ? 0 : P.vol[0], wb = P.boost[0], dm = P.dmg[0], R = this.R, S = sampleRate, kr = 1 - Math.exp(-n / S / 0.022), kl = 1 - Math.exp(-n / S / 0.045);
    const r0 = this.rpm, l0 = this.ld, v0 = this.vo, b0 = this.bo; this.rpm += (Math.max(60, wr * (1 + this.rnd() * (0.004 + dm * 0.03))) - r0) * kr; this.ld += (wl - l0) * kl; this.vo += (wv - v0) * (1 - Math.exp(-n / S / 0.02)); this.bo += (wb - b0) * (1 - Math.exp(-n / S / 0.12));
    if (dm > 0.15) { this.aus -= n / S; if (this.aus < -0.05 - Math.random() * 0.6 / dm) this.aus = 0.05 + Math.random() * 0.06; } const mis = this.aus > 0 ? 0.35 : 1;
    let i = 0; while (i < R.length - 2 && this.rpm > R[i + 1]) i++; const K = this.K, A = K[i * 2], B = K[i * 2 + 2], a = K[i * 2 + 1], b = K[i * 2 + 3], u = Math.min(1, Math.max(0, (this.rpm - R[i]) / (R[i + 1] - R[i]))), tief = Math.min(1, this.rpm / R[0]);
    // Überblenden mit gleich bleibender Lautheit: K[..][6] und [7] sagen, wie ähnlich sich zwei Stufen bei gleicher Kurbelstellung sind
    const c1 = Math.cos(u * 1.5708), c2 = Math.sin(u * 1.5708), gA = c1 / Math.sqrt(1 + 2 * c1 * c2 * (A[6] || 0)), gB = c2 / Math.sqrt(1 + 2 * c1 * c2 * (A[6] || 0)), hA = c1 / Math.sqrt(1 + 2 * c1 * c2 * (a[6] || 0)), hB = c2 / Math.sqrt(1 + 2 * c1 * c2 * (a[6] || 0)), lz = (A[7] || 0) * (1 - u) + (B[7] || 0) * u, vA = A[4] >> 1, vB = B[4] >> 1, va = a[4] >> 1, vb = b[4] >> 1;
    for (let s = 0; s < n; s++) { const t = s / n, r = r0 + (this.rpm - r0) * t, l = l0 + (this.ld - l0) * t, v = (v0 + (this.vo - v0) * t) * tief * mis; this.ph += r / 120 / S; const p = this.ph, ln = 1 / Math.sqrt(1 + 2 * Math.sqrt(Math.max(0, l * (1 - l))) * lz), wl1 = Math.sqrt(Math.max(0, l)) * ln, wc = Math.sqrt(Math.max(0, 1 - l)) * ln; let y = 0, z = 0;
      if (l > 0.003) { const g1 = wl1 * gA * A[5], g2 = wl1 * gB * B[5]; y += g1 * this.lies(A, p) + g2 * this.lies(B, p); z += g1 * this.lies(A, p + vA) + g2 * this.lies(B, p + vB); } if (l < 0.997) { const g1 = wc * hA * a[5], g2 = wc * hB * b[5]; y += g1 * this.lies(a, p) + g2 * this.lies(b, p); z += g1 * this.lies(a, p + va) + g2 * this.lies(b, p + vb); }
      let w = 0; if (this.turbo) { const o = b0 + (this.bo - b0) * t; if (o > 0.02) { const f = (2600 + 5200 * o) * this.pfeif * (0.75 + 0.25 * r / R[R.length - 1]); this.tp += f / S; if (this.tp > 1) this.tp -= 1; const q = this.rnd(); this.lp += (q - this.lp) * 0.35; w = this.turbo * o * o * (Math.sin(this.tp * 6.2832) * 0.10 + (q - this.lp) * 0.40); } }
      L[s] = (y * 0.88 + z * 0.12 + w) * v; Q[s] = (z * 0.88 + y * 0.12 + w) * v; }
    return true;
  }
}
registerProcessor('motor', Motor);
