// Motorklang: Schleifen je Drehzahl und Last laufen phasengleich zum Kurbelwinkel und werden ineinander überblendet.
class Motor extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [['rpm', 800], ['load', 0], ['boost', 0], ['vol', 0], ['dmg', 0]].map(([name, defaultValue]) => ({ name, defaultValue, minValue: 0, maxValue: 20000, automationRate: 'k-rate' })); }
  constructor() { super(); this.K = null; this.ph = 0; this.rpm = 800; this.ld = 0; this.vo = 0; this.bo = 0; this.tp = 0; this.tq = 0; this.sd = 1; this.zu = 0; this.lp = 0; this.aus = 0; this.port.onmessage = e => { const m = e.data; if (m.d) { this.neu = m; } }; }
  rnd() { this.sd = (this.sd * 16807) % 2147483647; return this.sd / 1073741823.5 - 1; }
  laden() { const m = this.neu; this.neu = null; this.K = m.k; this.D = m.d; this.R = m.k.filter((_, i) => i % 2 === 0).map(k => k[0]); this.turbo = m.turbo || 0; this.pfeif = m.pfeif || 1; this.rpm = Math.max(this.rpm, this.R[0]); }
  lies(k, ph) { const c = k[4], n = k[3]; let u = ph / c; u = (u - Math.floor(u)) * n; const i = u | 0, f = u - i, D = this.D, o = k[2], a = D[o + (i ? i - 1 : n - 1)], b = D[o + i], d = D[o + (i + 1) % n], e = D[o + (i + 2) % n]; return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }
  process(_, out, P) {
    const L = out[0][0], Q = out[0][1] || L; if (this.neu && this.vo < 0.004) this.laden(); if (!this.K) return true; const n = L.length, wr = P.rpm[0], wl = P.load[0], wv = this.neu ? 0 : P.vol[0], wb = P.boost[0], dm = P.dmg[0], R = this.R, S = sampleRate, kr = 1 - Math.exp(-n / S / 0.022), kl = 1 - Math.exp(-n / S / 0.030);
    const r0 = this.rpm, l0 = this.ld, v0 = this.vo, b0 = this.bo; this.rpm += (Math.max(60, wr * (1 + this.rnd() * (0.004 + dm * 0.03))) - r0) * kr; this.ld += (wl - l0) * kl; this.vo += (wv - v0) * (1 - Math.exp(-n / S / 0.02)); this.bo += (wb - b0) * (1 - Math.exp(-n / S / 0.12));
    if (dm > 0.15) { this.aus -= n / S; if (this.aus < -0.05 - Math.random() * 0.6 / dm) this.aus = 0.05 + Math.random() * 0.06; } const mis = this.aus > 0 ? 0.35 : 1;
    let i = 0; while (i < R.length - 2 && this.rpm > R[i + 1]) i++; const K = this.K, A = K[i * 2], B = K[i * 2 + 2], a = K[i * 2 + 1], b = K[i * 2 + 3], u = Math.min(1, Math.max(0, (this.rpm - R[i]) / (R[i + 1] - R[i]))), tief = Math.min(1, this.rpm / R[0]);
    for (let s = 0; s < n; s++) { const t = s / n, r = r0 + (this.rpm - r0) * t, l = l0 + (this.ld - l0) * t, v = (v0 + (this.vo - v0) * t) * tief; this.ph += r / 120 / S; const p = this.ph, wl1 = Math.sqrt(l), wc = Math.sqrt(1 - l); let y = 0; if (l > 0.003) y += wl1 * ((1 - u) * A[5] * this.lies(A, p) + u * B[5] * this.lies(B, p)); if (l < 0.997) y += wc * ((1 - u) * a[5] * this.lies(a, p) + u * b[5] * this.lies(b, p)); y *= mis;
      let w = 0; if (this.turbo) { const o = b0 + (this.bo - b0) * t; if (o > 0.02) { const f = (2600 + 5200 * o) * this.pfeif * (0.75 + 0.25 * r / R[R.length - 1]); this.tp += f / S; this.tq += f * 1.007 / S; if (this.tp > 1) this.tp -= 1; if (this.tq > 1) this.tq -= 1; const z = this.rnd(); this.lp += (z - this.lp) * 0.35; w = this.turbo * o * o * (Math.sin(this.tp * 6.2832) * 0.6 + Math.sin(this.tq * 6.2832) * 0.35 + (z - this.lp) * 0.55); } }
      y = (y + w) * v; this.zu += (y - this.zu) * 0.35; L[s] = y; Q[s] = y * 0.86 + this.zu * 0.14; }
    return true;
  }
}
registerProcessor('motor', Motor);
