// Motorklang als Physik-Nachbildung: Auslassstöße je Zylinder laufen durch Krümmer- und Auspuffrohre (Verzögerungsleitungen)
class Engine extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [['rpm', 800], ['load', 0], ['boost', 0], ['vol', 0], ['dmg', 0]].map(([name, defaultValue]) => ({ name, defaultValue, minValue: 0, maxValue: 20000, automationRate: 'k-rate' })); }
  constructor(o) { super(); this.set(o.processorOptions); this.port.onmessage = e => this.set(e.data); this.ph = 0; this.rpm = 800; this.ld = 0; this.vo = 0; this.tp = 0; this.sd = 12345; this.dc = 0; this.pv = 0; }
  set(s) {
    const n = this.n = s.cyl; this.s = s; this.off = []; this.bank = [];
    for (let i = 0; i < n; i++) { let o = i / n; if (n === 10) o = Math.floor(i / 2) / 5 + (i % 2) * (54 / 720); // V10 mit 90°-Bank: Zündabstände 54°/90°
      this.off.push(o); this.bank.push(n === 8 && s.cross ? [0, 1, 1, 0, 1, 0, 0, 1][i] : n > 6 ? i % 2 : 0); }
    const L = m => Math.max(8, Math.round(m / 520 * sampleRate)); // Schall im heißen Abgas etwa 520 m/s
    this.d = [0, 1].map(k => ({ b: new Float32Array(8192), n: L(s.pipe * (1 + k * 0.045)), i: 0, l: 0, h: new Float32Array(4096), hn: L(0.42 + k * 0.03), hl: 0 })); this.amp = new Float32Array(n).fill(1); this.last = new Float32Array(n); this.mf = [0, 0, 0, 0]; this.kn = [0, 0]; this.nz = [0, 0]; this.ex = new Float32Array(2); this.lp = [0, 0]; this.sub = [0, 0];
  }
  rnd() { this.sd = (this.sd * 1664525 + 1013904223) | 0; return this.sd / 2147483648; }
  process(_, out, p) {
    const o = out[0][0], o2 = out[0][1], s = this.s, n = this.n, dies = s.type === 'diesel', sr = sampleRate, tr = p.rpm[0], tl = p.load[0], tb = p.boost[0], tv = p.vol[0], dm = p.dmg[0]; if (!o) return true;
    const br = s.bright, cut = Math.exp(-6.283 * (dies ? 1100 + 1900 * tl : 1700 + 4600 * br * (0.35 + tl * 0.65) + this.rpm * 0.3) / sr), pop = tl < 0.05 && this.rpm > 2600 && !dies;
    for (let q = 0; q < o.length; q++) {
      this.rpm += (tr - this.rpm) * 0.0009; this.ld += (tl - this.ld) * 0.0012; this.vo += (tv - this.vo) * 0.002; const f = this.rpm / 120, ld = this.ld; this.ph += f / sr; if (this.ph >= 1) this.ph -= 1; const e = this.ex; e[0] = e[1] = 0; let knock = 0, intake = 0;
      for (let i = 0; i < n; i++) {
        let x = this.ph + this.off[i]; if (x >= 1) x -= 1; if (x < this.last[i]) { const r = this.rnd(); this.amp[i] = 1 + r * (0.10 + 0.22 * (1 - ld)) - (dm > 0.3 && r > 0.5 ? 0.8 : 0); this.fire = pop && this.rnd() > 0.72 ? 1 + this.rnd() : 0; } this.last[i] = x;
        const a = this.amp[i]; // Auslass öffnet bei x = 0,18: steiler Druckstoß, dann Ausschieben
        if (x > 0.18 && x < 0.52) { const t = (x - 0.18) / 0.34, pu = Math.exp(-t * (dies ? 9 : 7.5)) * Math.min(1, t * 26), sw = Math.sin(t * 3.1416); e[this.bank[i]] += a * (pu * (0.62 + 1.0 * ld) + sw * 0.13 - 0.05); }
        if (dies && x < 0.05) { const t = x / 0.05; knock += a * Math.exp(-t * 5) * (0.5 + 0.6 * ld) * (this.rpm < 1000 ? 1.35 : 1); } if (x > 0.52 && x < 0.76) intake += Math.sin((x - 0.52) / 0.24 * 3.1416);
      }
      const w = this.rnd(); let y = 0;
      for (let k = 0; k < 2; k++) { if (k && !(n > 6)) break; const d = this.d[k]; // Krümmer (kurz) + Auspuffrohr (lang) mit Reflexion am offenen Ende
        const hi = (d.i - d.hn + 4096) & 4095, hv = d.h[hi]; d.hl = d.hl * 0.45 + hv * 0.55; const src = e[k] + (this.fire ? w * 0.7 * this.fire * (e[k] > 0.05 ? 1 : 0) : 0) + w * 0.05 * ld * Math.abs(e[k]) * 6 * br; d.h[d.i & 4095] = src - d.hl * 0.52;
        const pi = (d.i - d.n + 8192) & 8191, pv = d.b[pi]; d.l = d.l * 0.55 + pv * 0.45; d.b[d.i & 8191] = d.h[d.i & 4095] * 0.8 - d.l * 0.60; d.i++; y += (d.b[(d.i - 1) & 8191] + pv * 0.9) * 0.5; }
      const m = this.mf; m[0] += (y - m[0]) * (1 - cut); m[1] += (m[0] - m[1]) * (1 - cut); let v = m[1] * (dies ? 1.7 : 1.15) + (y - m[0]) * 0.10 * br * (0.4 + ld);
      const nz = this.nz; nz[0] += (w - nz[0]) * 0.18; nz[1] += (nz[0] - nz[1]) * 0.05; v += (nz[0] - nz[1]) * intake * 0.16 * (0.25 + ld) * (0.4 + this.rpm / 6500);
      if (dies) { const kn = this.kn, wo = 6.283 * 1750 / sr; kn[0] += (knock * (0.55 + 0.45 * w) - kn[0] * 0.05 - kn[1]) * wo; kn[1] += kn[0] * wo; v += kn[1] * 0.30 + knock * w * 0.16; } else v += w * 0.012 * (this.rpm / 5000) * (0.3 + br);
      if (s.turbo) { this.tp += (2200 + tb * 7800) / sr; if (this.tp > 1) this.tp -= 1; v += (Math.sin(this.tp * 6.283) * 0.010 + (w - nz[0]) * 0.022) * tb * s.turbo * (0.35 + tb); }
      this.dc += (v - this.dc) * 0.0012; v -= this.dc; v = v * 0.9 + Math.tanh(v * 7) * 0.11; v = Math.tanh(v * 1.9 * this.vo * s.vol); o[q] = v; if (o2) o2[q] = v;
    }
    return true;
  }
}
registerProcessor('motor', Engine);
