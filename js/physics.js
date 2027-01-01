// Fahrphysik: starre Körper mit 6 Freiheitsgraden, Einzelradfederung, Reifen mit kombiniertem Schlupf und
// Einlauflänge, ungefederte Radmassen auf eigener Reifenfeder, Motor – Kupplung/Wandler – Getriebe – Differenziale – Räder, ABS/ESP/ASR, Gelenke, Unfallschäden.
import { clamp, lerp, smooth, curve } from './util.js';
import { SURF } from './vehicles.js';

const G = 9.81, RHO = 1.2, RPM = 60 / (2 * Math.PI);

export class Body {
  constructor(m, ix, iy, iz) {
    this.m = m; this.im = 1 / m; this.I = [ix, iy, iz]; this.ii = [1 / ix, 1 / iy, 1 / iz];
    this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.R = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); // Spalten: vorn, oben, rechts
    this.F = [0, 0, 0]; this.T = [0, 0, 0];
  }
  rot() {
    const [x, y, z, w] = this.q, R = this.R;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
  }
  vec(o, x, y, z) { const R = this.R; o[0] = R[0] * x + R[1] * y + R[2] * z; o[1] = R[3] * x + R[4] * y + R[5] * z; o[2] = R[6] * x + R[7] * y + R[8] * z; return o; }
  inv(o, x, y, z) { const R = this.R; o[0] = R[0] * x + R[3] * y + R[6] * z; o[1] = R[1] * x + R[4] * y + R[7] * z; o[2] = R[2] * x + R[5] * y + R[8] * z; return o; }
  // Welt-Trägheit invers mal Vektor
  iI(o, x, y, z) { this.inv(o, x, y, z); return this.vec(o, o[0] * this.ii[0], o[1] * this.ii[1], o[2] * this.ii[2]); }
  force(fx, fy, fz, rx, ry, rz) {
    const F = this.F, T = this.T;
    F[0] += fx; F[1] += fy; F[2] += fz;
    T[0] += ry * fz - rz * fy; T[1] += rz * fx - rx * fz; T[2] += rx * fy - ry * fx;
  }
  impulse(jx, jy, jz, rx, ry, rz) {
    const v = this.v, w = this.w, im = this.im;
    v[0] += jx * im; v[1] += jy * im; v[2] += jz * im;
    const t = this.iI(T1, ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx);
    w[0] += t[0]; w[1] += t[1]; w[2] += t[2];
  }
  stepVel(dt) {
    const { v, w, F, T, im, I } = this;
    v[0] += F[0] * im * dt; v[1] += (F[1] * im - G) * dt; v[2] += F[2] * im * dt;
    const b = this.inv(T1, w[0], w[1], w[2]), wx = b[0], wy = b[1], wz = b[2];
    const t = this.inv(T1, T[0], T[1], T[2]);
    const ax = (t[0] - (I[2] - I[1]) * wy * wz) / I[0], ay = (t[1] - (I[0] - I[2]) * wz * wx) / I[1], az = (t[2] - (I[1] - I[0]) * wx * wy) / I[2];
    this.vec(w, wx + ax * dt, wy + ay * dt, wz + az * dt);
    F[0] = F[1] = F[2] = T[0] = T[1] = T[2] = 0;
  }
  stepPos(dt) {
    const { p, v, w, q } = this;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    const h = dt * 0.5, [x, y, z, s] = q, a = w[0] * h, b = w[1] * h, c = w[2] * h;
    q[0] += a * s + b * z - c * y; q[1] += b * s + c * x - a * z; q[2] += c * s + a * y - b * x; q[3] += -a * x - b * y - c * z;
    const n = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= n; q[1] *= n; q[2] *= n; q[3] *= n;
    this.rot();
  }
  setYaw(yaw) { this.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; this.rot(); }
  get yaw() { return Math.atan2(-this.R[6], this.R[0]); }
}
const T1 = [0, 0, 0], T2 = [0, 0, 0], T3 = [0, 0, 0], T4 = [0, 0, 0];

export class Vehicle {
  constructor(spec, world) {
    this.spec = spec; this.world = world;
    this.units = []; this.wheels = []; this.axles = [];
    this.in = { steer: 0, thr: 0, brk: 0, hand: 0 }; this.park = 0; // Feststellbremse, wirkt auf alle Räder
    this.opt = { abs: true, esc: 1, tcs: true, auto: true }; // esc: 0 aus, 1 sportlich (lässt Lastwechsel und Drift zu), 2 voll
    this.lock = false;
    this.events = []; // Aufprall, Schaltvorgang … für Klang und Anzeige
    const nU = spec.units.length;
    // statische Achslasten
    let jointLoad = 0;
    const loads = [];
    for (let i = nU - 1; i >= 0; i--) {
      const u = spec.units[i], W = u.m * G;
      if (u.axles.length === 2) {
        const a = u.axles[0].x, b = u.axles[1].x, jl = jointLoad, jx = u.joint ? u.joint[0] : 0;
        const Nb = (W * (a - u.cg[0]) + jl * (a - jx)) / (a - b);
        loads[i] = [W + jl - Nb, Nb];
      } else if (i === 0) { // Dreiachser: Vorderachse und gleich belastete Doppelachse
        const R = u.axles.slice(1), b = R.reduce((s, q) => s + q.x, 0) / R.length, a = u.axles[0].x, Nb = W * (a - u.cg[0]) / (a - b);
        loads[i] = [W - Nb, ...R.map(() => Nb / R.length)];
      } else {
        const mean = u.axles.reduce((s, a) => s + a.x, 0) / u.axles.length;
        const N = W * u.cg[0] / mean; jointLoad = W - N;
        loads[i] = u.axles.map(() => N / u.axles.length);
      }
    }
    spec.units.forEach((u, ui) => {
      const b = new Body(u.m, u.m * u.k[0] ** 2, u.m * u.k[1] ** 2, u.m * u.k[2] ** 2);
      b.spec = u; b.cg = u.cg; b.idx = ui;
      this.units.push(b);
      u.axles.forEach((a, ai) => {
        const N0 = loads[ui][ai] / 2, mu = a.mu0 || a.I / (a.r * a.r) * 2.6 + 0.018 * N0 / G, mc = Math.max(N0 / G - mu, mu), k = (2 * Math.PI * a.f) ** 2 * mc, cc = 2 * Math.sqrt(k * mc), kt = a.kt || N0 / (0.0125 + 0.022 * a.r), Ns = mc * G; // mu: ungefederte Masse, kt: Reifenfeder
        const ax = { a, wheels: [], unit: ui };
        for (const side of [-1, 1]) {
          const w = {
            a, ax, u: ui, side, x: a.x - u.cg[0], z: side * a.track / 2, r: a.r, N0, k, cb: a.zc * cc, cr: a.zr * cc,
            y0: a.r - u.cg[1] - Ns / k, // Nabenlage bei entlasteter Feder
            mr: mu, kt, ct: 0.10 * Math.sqrt(kt * mu), r0: a.r + N0 / kt, Ns, cs0: Ns / k, hv: 0,
            c: Ns / k, N: N0, om: 0, ang: 0, su: 0, sv: 0, steer: 0, slip: 0, slipK: 0, slipA: 0, Fx: 0, Fy: 0, mat: 0, abs: 1, esc: 0, tb: 0,
            iI: 1 / a.I, toe: 0, dmg: 0, flat: false, px: 0, py: 0, pz: 0, vs: 0, ground: true, share: 0,
          };
          ax.wheels.push(w); this.wheels.push(w);
        }
        this.axles.push(ax);
      });
    });
    this.mass = spec.units.reduce((s, u) => s + u.m, 0); this.units.forEach((b, i) => { const mu = this.wheels.reduce((s, w) => s + (w.u === i ? w.mr : 0), 0); b.fak = b.m / (b.m - mu); b.nv = [0, 0, 0]; });
    { const R = spec.units[0].axles.slice(1); this.L = -R.reduce((s, q) => s + q.x, 0) / R.length; }
    // Antriebsverteilung
    const dr = this.axles.filter(a => a.a.drive), sp = spec.diff.split;
    for (const ax of dr) { const vorn = dr.some(q => q.a.x === 0), s = dr.length === 1 ? 1 : ax.a.x === 0 ? sp : (vorn ? 1 - sp : 1) / dr.filter(q => q.a.x !== 0).length; ax.share = s; ax.wheels.forEach(w => w.share = s / 2); }
    this.driven = dr;
    this.brakeSum = this.axles.reduce((s, a) => s + a.a.brake, 0);
    this.g = spec.gear; this.e = spec.engine;
    this.we = this.e.idle / RPM; this.gear = 1; this.shiftT = 0; this.sinceShift = 1; this.nextGear = 1;
    this.thr = 0; this.boost = 0; this.steer = 0; this.brk = 0; this.revT = 0; this.locked = false; this.load = 0; this.cut = 0;
    this.speed = 0; this.vx = 0; this.acc = [0, 0]; this.dist = 0;
    this.absOn = 0; this.escOn = 0; this.tcsOn = 0;
    this.dmg = { front: 0, rear: 0, left: 0, right: 0, engine: 0, heat: 0, total: 0 };
    this.t = 0; this.wIn = 0;
  }

  place(x, z, yaw, dy = 0) {
    let off = 0; const Y0 = this.world.S ? this.world.S(x, z) + dy : 0, hint = (X, Z) => !this.world.S ? 1e4 : Math.abs(dy) > 0.3 ? Y0 + 1.5 + 0.08 * Math.hypot(X - x, Z - z) : Math.max(Y0, this.world.S(X, Z) + dy) + 1.5; // auf Brücken zählt die Höhe der Brücke, nicht das Gelände unter dem Anhänger
    const fx = Math.cos(yaw), fz = -Math.sin(yaw);
    this.units.forEach((b, i) => {
      // Lage der Bezugspunkte: Einheit 0 Vorderachse, Folgeeinheiten Gelenk
      const rx = off + b.cg[0];
      const o = {}; let hs = 0;
      const ax = b.spec.axles;
      for (const a of ax) { const X = x + fx * (off + a.x), Z = z + fz * (off + a.x); this.world.surface(X, Z, hint(X, Z), o); hs += o.h; }
      b.p = [x + fx * rx, hs / ax.length + b.cg[1] + 0.03, z + fz * rx];
      b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.ps = null; b.setYaw(yaw);
      if (b.spec.axles.length > 1) { // an Steigung anpassen
        const a0 = ax[0].x, a1 = ax[1].x; const at = a => { const X = x + fx * (off + a), Z = z + fz * (off + a); this.world.surface(X, Z, hint(X, Z), o); return o.h; }, h0 = at(a0);
        const pit = Math.atan2(h0 - at(a1), a0 - a1);
        const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pit / 2), sp = Math.sin(pit / 2);
        b.q = [sy * sp, sy * cp, cy * sp, cy * cp]; b.rot();
      }
      if (b.spec.joint && i === 0) off = b.spec.joint[0];
    });
    for (const w of this.wheels) { w.om = 0; w.su = w.sv = 0; w.c = w.cs0; w.hv = 0; w.esc = 0; w.abs = 1; }
    this.gear = 1; this.nextGear = 1; this.shiftT = 0; this.steer = 0; this.wIn = 0; this.we = this.e.idle / RPM; this.revT = 0; this.boost = 0;
    this.upT = 0; this.park = 0;
  }
  repair() {
    for (const k in this.dmg) this.dmg[k] = 0;
    for (const w of this.wheels) { w.toe = 0; w.dmg = 0; w.flat = false; w.r = w.a.r; }
  }

  get rpm() { return this.we * RPM; }
  ratio(g) {
    const s = this.g, lo = this.lock && s.low ? s.low : 1;
    return g === 0 ? 0 : (g < 0 ? -s.rev : s.ratios[g - 1]) * s.final * lo;
  }
  shift(d) { // von Hand
    const n = clamp((this.shiftT > 0 ? this.nextGear : this.gear) + d, -1, this.g.ratios.length);
    if (n === -1 && this.vx > 2) return;
    this.toGear(n);
  }
  toGear(n) { if (n === this.nextGear && this.shiftT > 0) return; this.nextGear = n; this.shiftT = this.g.time; this.events.push({ t: 'shift', up: n > this.gear }); }

  autoGear(dt, thrIn, brkIn) {
    const g = this.g, v = this.vx, n = g.ratios.length;
    if (this.gear >= 0 && v < 0.6 && brkIn > 0.25 && thrIn < 0.05) { this.revT += dt; if (this.revT > 0.45) { this.revT = 0; this.gear = this.nextGear = -1; this.shiftT = 0; } }
    else if (this.gear === -1 && thrIn > 0.08 && v > -0.6) { this.gear = this.nextGear = g.first || 1; this.shiftT = 0; }
    else this.revT = 0;
    if (this.gear < 1 || this.shiftT > 0) return;
    const rpm = Math.abs(this.wIn) * RPM, th = this.thr;
    const up = lerp(g.up[0], g.up[1], th * th * 0.35 + th * 0.65), dn = lerp(g.dn[0], g.dn[1], Math.pow(th, 1.6));
    const first = this.lock || this.units[0].R[3] > 0.035 ? 1 : (g.first || 1);
    if (this.gear < n && rpm > up && this.sinceShift > 0.5 && this.slipMax < 3) {
      let t = this.gear + 1;
      if (g.skip && this.units[0].R[3] < 0.04) while (t < n && rpm * g.ratios[t] / g.ratios[this.gear - 1] > g.skip * (1 + 0.15 * th)) t++;
      this.toGear(t);
    } else if (this.gear > first && rpm < dn && this.sinceShift > 0.7) {
      let t = this.gear - 1;
      while (t > first && rpm * g.ratios[t - 1] / g.ratios[this.gear - 1] < dn * 1.02) t--;
      if (rpm * g.ratios[t - 1] / g.ratios[this.gear - 1] < up * 0.97) this.toGear(t);
    } else if (this.gear < first && v < 1) this.gear = this.nextGear = first;
  }

  step(dt) {
    this.t += dt;
    const { spec, units, wheels, world, opt } = this, tyre = spec.tyre, b0 = units[0], R0 = b0.R;
    const wea = world.weather;
    // ---- Fahrereingaben
    this.vx = b0.v[0] * R0[0] + b0.v[1] * R0[3] + b0.v[2] * R0[6];
    this.speed = Math.hypot(b0.v[0], b0.v[1], b0.v[2]);
    const av = Math.abs(this.vx);
    let tI = clamp(this.in.thr, 0, 1), bI = clamp(this.in.brk, 0, 1);
    if (opt.auto) { this.autoGear(dt, tI, bI); if (this.gear < 0) { const t = tI; tI = bI; bI = t; } }
    // Einschlag wird mit der Geschwindigkeit auf das physikalisch Sinnvolle begrenzt
    const ayMax = tyre.mu * G * 1.05, lim = Math.min(spec.steer.max, Math.atan(this.L * ayMax / Math.max(av * av, 1)) * 1.25 + tyre.ap * 0.95);
    // Gegenlenkhilfe: Rutscht das Heck, folgt die Lenkung teilweise der Bewegungsrichtung (wie der Nachlauf echter Räder); der volle Einschlag bleibt relativ dazu verfügbar
    const bq = this.beta || 0, slid = Math.sign(bq) * Math.max(0, Math.abs(bq) - 0.05), geg = av > 4 && this.vx > 0 ? clamp(slid, -0.6, 0.6) * (opt.gegen ?? 0.6) * clamp((av - 4) / 5, 0, 1) : 0;
    const tgt = clamp(clamp(this.in.steer, -1, 1) * lim + geg, -spec.steer.max, spec.steer.max), rate = spec.steer.rate * dt * (Math.abs(tgt) < Math.abs(this.steer) || tgt * bq > 0 ? 1.6 : 1);
    this.steer += clamp(tgt - this.steer, -rate, rate);
    this.brk += clamp(bI - this.brk, -dt * 9, dt * (spec.sound.air ? 4.5 : 8));

    // ---- Fahrwerk und Reifen
    let slipMax = 0, slS = 0, slN = 0, muAvg = 0, nG = 0, absOn = false;
    for (const ax of this.axles) {
      const [wl, wr] = ax.wheels, b = units[ax.unit], R = b.R, p = b.p, v = b.v, om = b.w;
      for (const w of ax.wheels) {
        // Radaufstandspunkt bei ausgefederter Achse
        const lx = w.x, ly = w.y0 - w.r, lz = w.z;
        const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
        const X = p[0] + rx, Y = p[1] + ry, Z = p[2] + rz;
        const fx = R[0], fz = R[6];
        world.surface(X, Z, Y + 1.1, O1);
        let h = O1.h, tilt = 0;
        // Reifen umschließt Kanten: Proben vor und hinter der Radmitte
        const s = 0.55 * w.r, dr = w.r * 0.165;
        world.surface(X + fx * s, Z + fz * s, Y + 1.1, O2); if (O2.h - dr > h + 0.004) { tilt = Math.min(0.32, (O2.h - dr - h) * 5); h = O2.h - dr; }
        world.surface(X - fx * s, Z - fz * s, Y + 1.1, O2); if (O2.h - dr > h + 0.004) { tilt = -Math.min(0.32, (O2.h - dr - h) * 5); h = O2.h - dr; }
        const sf = SURF[O1.mat]; w.mat = O1.mat;
        // Fahrbahnunebenheit
        if (sf.amp) { const q = 6.283 / sf.wl; h += sf.amp * (Math.sin(X * q) * Math.sin(Z * q * 0.83 + 1.7) + 0.5 * Math.sin((X + Z) * q * 2.3)) * (O1.soft === undefined ? 1 : O1.soft); }
        const un = R[1] * O1.nx + R[4] * O1.ny + R[7] * O1.nz; // oben · Normale
        // Rad als eigene Masse zwischen Reifenfeder (unten) und Aufbaufeder (oben), beides entlang der Hochachse des Aufbaus
        const ct = un > 0.25 ? (h - Y) * O1.ny / un + w.r0 - w.a.r : 0, vb = (v[0] + om[1] * rz - om[2] * ry) * R[1] + (v[1] + om[2] * rx - om[0] * rz) * R[4] + (v[2] + om[0] * ry - om[1] * rx) * R[7];
        const pen = Math.min(ct - w.c, w.r * 0.55), vn = w.hv, vg = -(v[0] * O1.nx + v[2] * O1.nz) / Math.max(O1.ny, 0.3); let Ft = 0; if (pen > 0) { const auf = pen > w.r * 0.22 ? (pen - w.r * 0.22) * w.kt * 5 : 0; Ft = Math.max(0, w.kt * pen + auf - w.ct * (vn - vg * un)); }
        const cd0 = w.hv - vb, tr = w.a.travel + w.cs0 * 0.45, zug = cd0 < 0, kn = zug ? 0.18 : 0.22, cdm = (zug ? w.cr : w.cb) * (Math.abs(cd0) < kn ? 1.25 : (1.25 * kn + 0.62 * (Math.abs(cd0) - kn)) / Math.abs(cd0)) * (1 - w.dmg * 0.6); // Dämpfer: straff bei langsamer, nachgiebig bei schneller Bewegung
        let Fk = w.k * w.c, kst = w.k; const weich = tr * 0.72; if (w.c > weich) { const q = (w.c - weich) / (tr - weich); Fk += w.k * (w.c - weich) * q * 1.6; } if (w.c > tr) { Fk += (w.c - tr) * w.k * 34; kst += w.k * 34; } // Zusatzfeder, dann Anschlag
        const al = dt * (cdm + kst * dt) / w.mr, hv = (w.hv + dt / w.mr * (Ft * Math.max(un, 0) - Fk - w.mr * G * R[4]) + al * vb) / (1 + al);
        let cv = hv - vb, F = Fk + (cdm + kst * dt) * cv; w.hv = hv; w.c += cv * dt; if (w.c < 0) { w.c = 0; w.hv = vb; F = 0; } if (F < 0) F = Math.max(F, -w.Ns * 0.6);
        w.lx = lx; w.F = F; w.cc = w.c; w.tilt = tilt; w.pen = pen; w.N = Ft;
        w.ground = Ft > 0; w.nx = O1.nx; w.ny = O1.ny; w.nz = O1.nz; const e = Math.min(w.c, Math.max(ct, w.c)) - Math.min(pen, w.r * 0.3) * 0; w.rx = rx + R[1] * e; w.ryy = ry + R[4] * e; w.rz = rz + R[7] * e;
        w.px = X + R[1] * e; w.py = w.ground ? h : Y + R[4] * e; w.pz = Z + R[7] * e;
      }
      // Stabilisator
      const d = wl.c - wr.c, T = ax.a.arb * d; wl.F += T; wr.F -= T; wl.hv -= T * dt / wl.mr; wr.hv += T * dt / wr.mr;
      for (const w of ax.wheels) {
        // Aufbaufeder trägt den Aufbau (fak: Radmassen sind in der Gesamtmasse enthalten, hängen aber nicht an ihr)
        { const q = w.F * b.fak; b.force(R[1] * q, R[4] * q, R[7] * q, w.rx, w.ryy, w.rz); }
        if (!w.ground) { w.N = 0; w.Fx = w.Fy = 0; w.vs = 0; w.slip = 0; w.su *= 0.9; w.sv *= 0.9; continue; }
        const N = w.N = Math.min(w.N, w.N0 * 7), sf = SURF[w.mat];
        // Radrichtung (Ackermann-Geometrie)
        let del = 0;
        if (ax.a.steer) { const t = Math.tan(this.steer); del = Math.atan(this.L * t / (this.L - w.z * t)); }
        else if (this.mass < 6000) del -= w.side * (w.a.kin ?? 0.14) * (w.c - w.cs0); // Hinterachse: beim Einfedern Vorspur, beim Ausfedern Nachspur – entlastet sie sich beim Gaswegnehmen, lenkt sie mit
        del += w.toe; w.steer = del;
        const cs = Math.cos(del), sn = Math.sin(del);
        let hx = R[0] * cs + R[2] * sn, hy = R[3] * cs + R[5] * sn, hz = R[6] * cs + R[8] * sn;
        const nx = w.nx, ny = w.ny, nz = w.nz, hn = hx * nx + hy * ny + hz * nz;
        hx -= nx * hn; hy -= ny * hn; hz -= nz * hn; const il = 1 / (Math.hypot(hx, hy, hz) || 1); hx *= il; hy *= il; hz *= il;
        const sx = hy * nz - hz * ny, sy = hz * nx - hx * nz, sz = hx * ny - hy * nx; // rechts
        const { rx, rz } = w, ry = w.ryy;
        const vx = v[0] + om[1] * rz - om[2] * ry, vy = v[1] + om[2] * rx - om[0] * rz, vz = v[2] + om[0] * ry - om[1] * rx;
        const Vx = vx * hx + vy * hy + vz * hz, Vy = vx * sx + vy * sy + vz * sz, aV = Math.abs(Vx);
        // Reibwert
        const hard = w.mat === 0 || w.mat === 1 || w.mat === 5;
        let mu = lerp(sf.mu, sf.wet, wea.wet) * (hard ? tyre.mu : (0.5 + 0.5 * tyre.mu) * tyre.off), sl = sf.slip, sd = sf.slide;
        if (hard && wea.wet > 0.35 && tyre.ap < 0.2) mu *= 1 - 0.6 * wea.wet * smooth(20 + 260 * (0.3 - w.a.w) * 0.25, 42, aV); // Aquaplaning
        if (wea.snow > 0 && w.mat !== 7) { const k = Math.min(1, wea.snow * 1.4); mu = lerp(mu, 0.33 * tyre.snow, k); sl = lerp(sl, 2, k); sd = lerp(sd, 0.9, k); }
        if (wea.ice > 0 && w.mat !== 7) { mu = lerp(mu, 0.125 * (0.7 + 0.3 * tyre.snow), wea.ice); sl = lerp(sl, 0.8, wea.ice); }
        mu *= (w.a.mu || 1) * clamp(1 - tyre.ls * (N / w.N0 - 1), 0.6, 1.2) * (w.flat ? 0.6 : 1);
        { const q = w.muf === undefined ? 1 : Math.min(1, dt * (3 + aV) / 0.35); w.muf = mu = q === 1 ? mu : w.muf + (mu - w.muf) * q; } // Belagwechsel wirkt erst, wenn die Aufstandsfläche darübergerollt ist
        muAvg += mu; nG++;
        const nl = clamp(N / w.N0, 0.15, 3), kp = tyre.kp * sl, ap = tyre.ap * (1 + (sl - 1) * 0.5) * (w.a.apk || 1) * Math.pow(nl, 0.22), sg = tyre.relax * (0.7 + 0.3 * nl); // mehr Last: größerer Schräglaufwinkel am Maximum, längerer Einlauf
        const Vsx = w.om * w.r - Vx, Vsy = -Vy;
        const a = aV / sg, e = Math.exp(-a * dt), g1 = a > 0.01 ? (1 - e) / a : dt;
        w.su = w.su * e + Vsx * g1; w.sv = w.sv * e + Vsy * g1;
        let kx = w.su / (sg * kp), ky = w.sv / (sg * ap), sq = Math.hypot(kx, ky);
        if (sq > 1) { w.su /= sq; w.sv /= sq; kx /= sq; ky /= sq; sq = 1; }
        const vd = Math.max(aV, 1.2), si = Math.hypot(Vsx / vd / kp, Vsy / vd / ap);
        const fall = si > 1 ? sd + (1 - sd) / (1 + 0.16 * (si - 1) * (si - 1)) + (hard ? 0 : 0.035 * Math.min(3, si - 1)) : 1; // loser Boden staut sich vor dem quer rutschenden Rad auf
        const m = mu * N, f = m * fall * (3 - 3 * sq + sq * sq);
        let Fx = f * kx, Fy = f * ky * (tyre.lat || 0.93);
        if (aV < 3) { const cd = 0.3 * Math.sqrt(3 * m / (sg * kp) * N / G) * (1 - aV / 3); Fx = clamp(Fx + cd * Vsx, -m, m); Fy = clamp(Fy + cd * Vsy, -m, m); }
        w.Fx = Fx; w.Fy = Fy; w.slip = si; w.slipK = Vsx / vd; w.slipA = Math.atan2(Vy, vd); w.vs = si > 0.9 ? Math.hypot(Vsx, Vsy) : 0; w.mu = mu; w.Vx = Vx;
        if (w.share) { w.sa = Vsx * Math.sign(this.gear || 1) > 0 ? Math.abs(Vsx) / vd / kp : 0; slipMax = Math.max(slipMax, w.sa); slS += w.sa * N; slN += N; }
        // Kräfte: Normalkraft (an Kanten geneigt) und Längskraft am Aufstandspunkt, Seitenkraft in Höhe des Rollzentrums
        const tl = w.tilt, Nh = -N * tl, qx = nx - R[1] * (nx * R[1] + ny * R[4] + nz * R[7]), qy = ny - R[4] * (nx * R[1] + ny * R[4] + nz * R[7]), qz = nz - R[7] * (nx * R[1] + ny * R[4] + nz * R[7]); // quer zur Hochachse trägt der Lenker die Aufstandskraft
        b.force(qx * N + hx * (Fx + Nh), qy * N + hy * (Fx + Nh), qz * N + hz * (Fx + Nh), rx, ry, rz);
        const rc = w.a.rc; b.force(sx * Fy, sy * Fy, sz * Fy, rx + R[1] * rc, ry + R[4] * rc, rz + R[7] * rc);
      }
    }
    this.slipMax = slipMax; this.slipM = slN > 0 ? slS / slN : 0; this.muAvg = nG ? muAvg / nG : 1; this.nGround = nG;

    // ---- Luftwiderstand, Abtrieb, Wasser
    for (const b of units) {
      const s = b.spec, v = b.v, R = b.R, V = Math.hypot(v[0], v[1], v[2]), q = 0.5 * RHO * V;
      const cd = s.cd * (1 + this.dmg.total * 0.4), hy = s.aeroY - b.cg[1], u = R;
      const lat = v[0] * R[2] + v[1] * R[5] + v[2] * R[8], A = (s.box[0] - s.box[1]) * (s.box[4] - s.box[3]) * 0.9;
      const fx = -q * cd * v[0] - 0.5 * RHO * Math.abs(lat) * lat * A * R[2], fz = -q * cd * v[2] - 0.5 * RHO * Math.abs(lat) * lat * A * R[8], fy = -q * cd * v[1] - q * V * s.cl;
      b.force(fx, fy, fz, u[1] * hy, u[4] * hy, u[7] * hy);
      const wl = world.waterLevel, dep = wl - (b.p[1] - b.cg[1] + s.box[3]);
      if (dep > 0) {
        const k = Math.min(dep, 1.6), Av = (s.box[4] - s.box[3]) * 0 + k * 2 * s.box[2];
        b.force(-v[0] * V * 380 * Av - v[0] * b.m * 0.15 * k, -v[1] * b.m * 1.2 + b.m * G * Math.min(0.75, k * 0.45), -v[2] * V * 380 * Av - v[2] * b.m * 0.15 * k, 0, 0, 0);
        b.w[0] *= 1 - dt; b.w[1] *= 1 - dt; b.w[2] *= 1 - dt;
      }
      b.dep = dep;
    }

    this.drivetrain(dt, tI);

    // ---- Integration, Gelenk, Unfälle
    for (const b of units) b.stepVel(dt);
    if (units.length > 1) this.joint(dt);
    this.collide(dt);
    const pv = this._pv || (this._pv = [0, 0, 0]);
    const ax = (b0.v[0] - pv[0]) / dt, az = (b0.v[2] - pv[2]) / dt; pv[0] = b0.v[0]; pv[2] = b0.v[2];
    const lf = 1 - Math.exp(-dt * 7);
    this.acc[0] += (clamp(ax * R0[0] + az * R0[6], -60, 60) - this.acc[0]) * lf; this.acc[1] += (clamp(ax * R0[2] + az * R0[8], -60, 60) - this.acc[1]) * lf;
    for (const b of units) b.stepPos(dt);
    for (const w of wheels) w.ang += w.om * dt;
    this.dist += av * dt;
    // auf der Seite oder dem Dach
    this.upT = b0.R[4] < 0.45 ? (this.upT || 0) + dt : 0;
  }

  drivetrain(dt, tI) {
    const { spec, wheels, opt, g, e } = this, b0 = this.units[0];
    // ESP: Soll-Gierrate aus Einspurmodell, Bremseingriff an einzelnen Rädern
    const v = this.vx, yr = -b0.w[1]; // positiv = rechts
    for (const w of wheels) w.esc = 0;
    let escCut = 1; this.escOn = Math.max(0, this.escOn - dt * 4); this.tcsOn = Math.max(0, this.tcsOn - dt * 5); this.absOn = Math.max(0, this.absOn - dt * 6);
    const beta = Math.atan2(b0.v[0] * b0.R[2] + b0.v[1] * b0.R[5] + b0.v[2] * b0.R[8] + yr * (this.L * 0.5), Math.max(v, 3)); this.beta = beta; // Schwimmwinkel an der Hinterachse
    if (opt.esc && v > 6 && this.nGround > 1) {
      const sport = opt.esc === 1 && !spec.voll && this.units.length < 2 && this.mass < 6000;
      const ref0 = v * Math.tan(this.steer) / (this.L + (spec.ku ?? 0.0026) * v * v), mx = 0.92 * this.muAvg * G / v, ref = clamp(ref0, -mx, mx);
      const err = yr - ref, th = 0.075 + 0.02 * (spec.units.length - 1) + (sport ? 0.16 + 5 * Math.max(0, 0.30 - Math.abs(beta)) : 0); // sportlich: erst ab etwa 17° Schwimmwinkel eingreifen
      if (Math.abs(err) > th) {
        const over = Math.abs(yr) > Math.abs(ref) || yr * ref < 0, k = clamp((Math.abs(err) - th) * 4.5, 0, 1);
        const [fl, fr] = this.axles[0].wheels, [rl, rr] = this.axles[1].wheels;
        const w = over ? (err > 0 ? fl : fr) : (ref > 0 ? rr : rl);
        w.esc = (sport ? 0.55 : 1) * k * w.N0 * w.r * (over ? 0.95 : 0.5);
        if (over && this.units.length > 1) for (const q of wheels) if (q.u) q.esc = Math.max(q.esc, k * 0.35 * q.N0 * q.r);
        escCut = 1 - k * (sport ? 0.35 : 0.85); this.escOn = 1;
      }
    }
    let thrT = tI;
    if (opt.tcs && this.gear !== 0) { const lim = 1.15 + (this.muAvg < 0.5 ? 0.6 : 0) + (this.lock ? 2 : 0) + (opt.esc === 2 ? 0 : 0.9); if (this.slipM > lim && tI > 0.05) { thrT *= clamp(1 - (this.slipM - lim) * 0.55, 0.06, 1); this.tcsOn = 1; }
      for (const ax of this.driven) { const [l, r] = ax.wheels; for (const [w, o] of [[l, r], [r, l]]) if (w.sa > lim * 1.1 && o.sa < w.sa * 0.6) { w.esc = Math.max(w.esc, Math.min(1, (w.sa - lim) * 0.3) * w.N0 * w.r * 0.45); this.tcsOn = 1; } } } // durchdrehendes Rad einzeln bremsen, das andere zieht weiter
    thrT *= escCut;
    if (spec.topspeed && v * 3.6 > spec.topspeed - 1.5) thrT *= clamp((spec.topspeed + 0.5 - v * 3.6) / 2, 0, 1);
    this.thr += (thrT - this.thr) * Math.min(1, dt * 14);

    // Motor
    const rpm = this.we * RPM;
    let cap = 0; this.sinceShift += dt;
    if (this.shiftT > 0) { this.shiftT -= dt; if (this.shiftT <= g.time * 0.45 && this.gear !== this.nextGear) { this.gear = this.nextGear; } if (this.shiftT <= 0) { this.shiftT = 0; this.sinceShift = 0; } }
    const shifting = this.shiftT > 0, conv = g.type === 'converter';
    const bT = Math.min(1, this.thr * 1.5) * smooth(e.idle * 0.8, e.idle * 1.9, rpm);
    this.boost += (bT - this.boost) * dt * (this.boost < bT ? 2.4 / (0.3 + e.turbo) : 4);
    if (rpm > e.max) this.cut = 0.045; this.cut -= dt;
    let thrE = shifting && !conv ? (this.nextGear < this.gear ? 0.35 : 0) : this.cut > 0 ? 0 : this.thr;
    // Anfahrregler: hält beim Schleifen der Kupplung die Anfahrdrehzahl
    const lr = lerp(e.idle * 1.15, g.launch, this.thr);
    if (!conv && this.gear && this.thr > 0.03 && Math.abs(this.wIn || 0) * RPM < lr * 0.85 && rpm < lr) thrE = Math.max(thrE, clamp((lr - rpm) / (lr * 0.12), 0, 1));
    const full = curve(e.tq, rpm) * (1 - this.dmg.engine * 0.75), drag = e.drag[0] + e.drag[1] * rpm;
    let Te = Math.min(thrE * (full + drag), full * (1 - e.turbo * (1 - this.boost)) + drag) - drag;
    if (rpm < e.idle) Te += clamp((e.idle - rpm) / e.idle * 6, 0, 0.6) * full;
    this.load += (clamp((Te + drag) / (curve(e.tq, 1e3 * 0 + rpm) + drag), 0, 1) - this.load) * Math.min(1, dt * 18);
    this.Te = Te; this.power = Te * this.we / 1000;
    this.we = Math.max(this.we + Te * dt / e.inertia, e.idle * 0.45 / RPM);

    // Reifenreaktion zuerst, damit Kupplung und Sperren am Ende des Schritts exakt erfüllt sind
    for (const w of wheels) w.om -= w.Fx * w.r * dt * w.iI;
    const G0 = this.ratio(this.gear), eff = g.eff, driven = wheels;
    // Eingangsdrehzahl und reduzierte Trägheit
    let wc = 0, iIg = 0;
    for (const w of driven) if (w.share) { wc += w.share * w.om; iIg += w.share * w.share * w.iI; }
    const wi1 = wc * G0; // nach Reifenreaktion; this.wIn ist der ausgeglichene Wert des letzten Schritts
    let J = 0;
    if (G0 !== 0) {
      const iIg2 = iIg * G0 * G0, Kt = 1 / (1 / e.inertia + iIg2);
      if (conv) {
        const sr = this.wIn / Math.max(this.we, 1);
        if (this.gear > 1 && !shifting && this.wIn * RPM > e.idle * 1.35) this.locked = true;
        if (this.wIn * RPM < e.idle * 1.15 || this.gear < 2) this.locked = false;
        if (this.locked && !shifting) J = clamp((this.we - wi1) * Kt, -g.cap * 1.6 * dt, g.cap * 1.6 * dt);
        else {
          const ws = g.stall / RPM, C = curve(e.tq, g.stall) * (1 - e.turbo * 0.4) / (ws * ws), s = clamp(sr, 0, 1);
          let Tp = sr < 1 ? C * this.we * this.we * (1 - s * s * s) : -C * this.we * this.we * Math.min(1, (sr - 1) * 3);
          const TR = sr < 0.88 ? lerp(g.tr, 1, s / 0.88) : 1;
          const mx = (this.we - wi1) * Kt / dt; Tp = Tp > 0 ? Math.min(Tp, Math.max(mx, 0)) : Math.max(Tp, Math.min(mx, 0));
          this.we -= Tp * dt / e.inertia; J = Tp * TR * dt; this.spin(J * G0 * (J > 0 ? eff : 1)); J = 0;
        }
      } else if (!shifting) {
        // Reibkupplung: beim Anfahren schleifend geregelt
        const wl = lr / RPM, wi = lerp(e.idle * 0.92, Math.max(e.idle * 0.92, lr * 0.74), this.thr) / RPM, inA = this.wIn;
        let en = clamp((this.we - wi) / Math.max(wl - wi, 1), 0, 1);
        if (inA > wl * 0.8) en = 1; else if (tI < 0.03 && inA < e.idle * 1.05 / RPM) en = 0;
        else if (this.thr < 0.05 && inA < e.idle * 1.05 / RPM) en = 0;
        cap = g.cap * en * Math.min(1, 0.35 + this.sinceShift * 6);
        J = clamp((this.we - wi1) * Kt, -cap * dt, cap * dt);
      }
      if (J) { this.we -= J / e.inertia; this.spin(J * G0 * (J > 0 ? eff : 1)); }
    }
    wc = 0; for (const w of driven) if (w.share) wc += w.share * w.om; this.wIn = wc * G0;
    // Sperren und Sperrdifferenziale
    const d = spec.diff, T = Math.abs(J * G0 / dt);
    const lk = (a, b, ia, ib, cap) => { const im = clamp((a - b) / (ia + ib), -cap * dt, cap * dt); return im; };
    this.driven.forEach(ax => {
      const [l, r] = ax.wheels, base = ax.a.x === 0 ? d.front : d.rear, c = this.lock && d.lockable ? 9000 : base + (base ? d.k * T * ax.share * 0.5 : 0);
      if (c) { const j = lk(l.om, r.om, l.iI, r.iI, c); l.om -= j * l.iI; r.om += j * r.iI; }
    });
    if (this.driven.length > 1) {
      const [f, r] = this.driven, c = this.lock && d.lockable ? 14000 : d.centre + d.k * T * 0.3;
      if (c) { const fo = (f.wheels[0].om + f.wheels[1].om) / 2, ro = (r.wheels[0].om + r.wheels[1].om) / 2, ii = f.wheels[0].iI / 2, ir = r.wheels[0].iI / 2, j = lk(fo, ro, ii, ir, c); for (const w of f.wheels) w.om -= j * ii; for (const w of r.wheels) w.om += j * ir; }
    }
    // Räder: Reifenreaktion, Rollwiderstand, Bremse mit ABS
    const totalF = this.mass * spec.brake.max * this.brk;
    for (const w of wheels) {
      const sf = SURF[w.mat], dep = this.world.weather.snow * 1.6;
      let Tb = totalF * w.a.brake / this.brakeSum * 0.5 * w.r;
      // elektronische Bremskraftverteilung nach Radlast
      Tb *= clamp(0.35 + 0.65 * w.N / w.N0, 0.2, 1.7);
      if (opt.abs && Math.abs(w.Vx || 0) > 1.6 && w.ground) {
        const sk = -w.slipK * Math.sign(w.Vx), tg = spec.tyre.kp * (this.muAvg < 0.45 ? 1.7 : 1.0) * 1.05;
        if (sk > tg && this.brk > 0.02) { w.abs = Math.max(0.05, w.abs - dt * 14 * Math.min(3, sk / tg)); this.absOn = 1; w.absA = 1; } else w.abs = Math.min(1, w.abs + dt * 5.5);
      } else w.abs = 1;
      Tb *= w.abs;
      Tb += w.esc;
      if (w.a.steer === 0 && this.in.hand > 0) Tb += this.in.hand * spec.brake.hand * this.mass * w.r / (spec.units.length > 1 ? 4 : 2); if (this.park) Tb += 4.5 * this.mass * w.r / wheels.length * 2;
      Tb += w.N * w.r * spec.tyre.rr * (sf.rr + dep + (w.flat ? 6 : 0) + w.dmg * 3);
      const dw = Tb * dt * w.iI;
      w.om = Math.abs(w.om) <= dw ? 0 : w.om - Math.sign(w.om) * dw;
    }
    // Schäden: Kühler defekt → Motor wird heiß
    const D = this.dmg; if (D.front > 0.45) D.heat = Math.min(1, D.heat + dt * (D.front - 0.4) * 0.012 * (0.4 + this.thr)); if (D.heat > 0.6) D.engine = Math.max(D.engine, (D.heat - 0.6) * 1.8);
  }
  spin(Jw) { for (const w of this.wheels) if (w.share) w.om += Jw * w.share * w.iI; }

  joint(dt) {
    const [a, b] = this.units, L = this.spec.link, ja = a.spec.joint, jb = b.spec.joint;
    const ra = a.vec([0, 0, 0], ja[0] - a.cg[0], ja[1] - a.cg[1], 0), rb = b.vec([0, 0, 0], jb[0] - b.cg[0], jb[1] - b.cg[1], 0);
    const C = [b.p[0] + rb[0] - a.p[0] - ra[0], b.p[1] + rb[1] - a.p[1] - ra[1], b.p[2] + rb[2] - a.p[2] - ra[2]];
    const K = this._K || (this._K = new Float64Array(9)); K.fill(0); K[0] = K[4] = K[8] = a.im + b.im;
    for (const [o, r] of [[a, ra], [b, rb]]) for (let c = 0; c < 3; c++) {
      const e = [0, 0, 0]; e[c] = 1;
      const t = o.iI(T2, r[1] * e[2] - r[2] * e[1], r[2] * e[0] - r[0] * e[2], r[0] * e[1] - r[1] * e[0]);
      K[c] += t[1] * r[2] - t[2] * r[1]; K[3 + c] += t[2] * r[0] - t[0] * r[2]; K[6 + c] += t[0] * r[1] - t[1] * r[0];
    }
    const M = inv3(K), bi = 0.18 / dt, bl = 0.8 / Math.max(0.8, Math.hypot(...C) * bi) * bi;
    // Knickwinkel (positiv: Hinterwagen nach links versetzt)
    const ub = b.R, ua = a.R;
    let yaw = Math.atan2(ub[0] * ua[2] + ub[3] * ua[5] + ub[6] * ua[8], ub[0] * ua[0] + ub[3] * ua[3] + ub[6] * ua[6]);
    this.kink = yaw;
    // Wankkopplung: Hochachse hinten ⟂ Querachse vorn
    const u2 = [ub[1], ub[4], ub[7]], r1 = [ua[2], ua[5], ua[8]];
    const n = [u2[1] * r1[2] - u2[2] * r1[1], u2[2] * r1[0] - u2[0] * r1[2], u2[0] * r1[1] - u2[1] * r1[0]];
    const Cr = u2[0] * r1[0] + u2[1] * r1[1] + u2[2] * r1[2];
    const up = [ua[1], ua[4], ua[7]];
    for (let it = 0; it < 4; it++) {
      // Winkelanteile
      const rel = [b.w[0] - a.w[0], b.w[1] - a.w[1], b.w[2] - a.w[2]];
      const ia = a.iI([0, 0, 0], ...n), ib = b.iI([0, 0, 0], ...n), k = n[0] * (ia[0] + ib[0]) + n[1] * (ia[1] + ib[1]) + n[2] * (ia[2] + ib[2]);
      let l = -(rel[0] * n[0] + rel[1] * n[1] + rel[2] * n[2] + Cr * 0.08 / dt) / k * 0.6;
      for (let i = 0; i < 3; i++) { a.w[i] -= ia[i] * l; b.w[i] += ib[i] * l; }
      if (it === 0) {
        const ya = a.iI([0, 0, 0], ...up), yb = b.iI([0, 0, 0], ...up), ky = up[0] * (ya[0] + yb[0]) + up[1] * (ya[1] + yb[1]) + up[2] * (ya[2] + yb[2]);
        const wr = (b.w[0] - a.w[0]) * up[0] + (b.w[1] - a.w[1]) * up[1] + (b.w[2] - a.w[2]) * up[2]; // positiv = links herum
        let j = -clamp(wr * L.damp * dt * (1 + this.speed * (L.type === 'bus' ? 0.35 : 0)), -Math.abs(wr) / ky, Math.abs(wr) / ky);
        const over = Math.abs(yaw) - L.yaw; if (over > 0) { const s = Math.sign(yaw), t = -(-wr * s + over * 0.15 / dt) / ky; if (t < 0) j -= t * s * 1; }
        for (let i = 0; i < 3; i++) { a.w[i] -= ya[i] * j; b.w[i] += yb[i] * j; }
      }
      const va = a.v, vb = b.v, wa = a.w, wb = b.w;
      const x = -(vb[0] + wb[1] * rb[2] - wb[2] * rb[1] - va[0] - wa[1] * ra[2] + wa[2] * ra[1] + C[0] * bl);
      const y = -(vb[1] + wb[2] * rb[0] - wb[0] * rb[2] - va[1] - wa[2] * ra[0] + wa[0] * ra[2] + C[1] * bl);
      const z = -(vb[2] + wb[0] * rb[1] - wb[1] * rb[0] - va[2] - wa[0] * ra[1] + wa[1] * ra[0] + C[2] * bl);
      const jx = M[0] * x + M[1] * y + M[2] * z, jy = M[3] * x + M[4] * y + M[5] * z, jz = M[6] * x + M[7] * y + M[8] * z;
      b.impulse(jx, jy, jz, ...rb); a.impulse(-jx, -jy, -jz, ...ra);
    }
  }

  // ---- Zusammenstöße
  collide(dt) {
    const wo = this.world;
    this.colT = (this.colT || 0) + 1;
    for (const b of this.units) {
      const s = b.spec.box, R = b.R, hl = (s[0] - s[1]) / 2, mid = (s[0] + s[1]) / 2 - b.cg[0];
      const fl = Math.hypot(R[0], R[6]) || 1, fx = R[0] / fl, fz = R[6] / fl;
      const cx = b.p[0] + R[0] * mid, cz = b.p[2] + R[6] * mid, y0 = b.p[1] - b.cg[1] + s[3], y1 = y0 + (s[4] - s[3]);
      const A = { x: cx, z: cz, fx, fz, hx: hl, hz: s[2], y0, y1 };
      if (R[4] > 0.3) {
        if (this.colT & 1 || this.speed > 20) wo.colliders(cx, cz, hl + 2.5, c => {
          if (c.dead || c.y1 + (c.rail && s[3] > 0.6 ? s[3] : 0) < y0 + 0.05 || c.y0 > y1) return; // Auflieger: Räder und Unterfahrschutz reichen bis zur Planke hinab
          const h = c.r !== undefined ? circle(A, c) : c.rail ? rail(A, c, c.n || (b.ps && this.colT - b.pt < 140 && Math.abs((c.x - b.pc.x) * b.ps[0] + (c.z - b.pc.z) * b.ps[1]) < 1.5 ? b.ps : null)) : boxbox(A, c);
          if (h) { if (c.rail) { b.ps = [h.nx, h.nz]; b.pc = c; b.pt = this.colT; } this.hit(b, h, c, dt); }
        });
        for (const m of wo.movers || []) {
          if (Math.abs(m.x - cx) + Math.abs(m.z - cz) > hl + m.hx + 6 || Math.abs(m.y - y0) > 5) continue;
          const h = boxbox(A, m); if (h) this.hit(b, h, m, dt);
        }
      }
      // Karosserie auf Boden (Überschlag, Aufsetzen)
      if (R[4] < 0.94 || this.colT % 4 === 0 || b.grd) {
        b.grd = false;
        for (let i = 0; i < 12; i++) {
          const xx = (i % 3 === 0 ? s[0] - 0.05 : i % 3 === 1 ? s[1] + 0.05 : (s[0] + s[1]) / 2) - b.cg[0], zz = (i % 6 < 3 ? -1 : 1) * s[2] * (i < 6 ? 0.92 : 0.8), yy = (i < 6 ? s[3] + (i % 3 === 0 ? 0.04 : 0) : s[4]) - b.cg[1];
          const r = b.vec(T3, xx, yy, zz), X = b.p[0] + r[0], Y = b.p[1] + r[1], Z = b.p[2] + r[2];
          wo.surface(X, Z, Y + 2, O1); const d = O1.h - Y; if (d <= 0 || d > 2.2) continue; // höher liegt nur der Berg über einem Tunnel
          b.grd = true; this.contact(b, r[0], r[1], r[2], O1.nx, O1.ny, O1.nz, d, null, 0.05, 0.45, dt, 'ground');
        }
      }
    }
  }
  hit(b, h, c, dt) {
    const py = clamp(Math.min(c.y1 !== undefined ? c.y1 : 1e9, b.p[1] - b.cg[1] + Math.min(0.62, b.spec.box[3] + 0.35)), b.p[1] - 1.2, b.p[1] + 1);
    const rx = h.x - b.p[0], ry = py - b.p[1], rz = h.z - b.p[2];
    if (c.brk) { // brechbar: Schild, Laterne, Leitpfosten, Zaun
      const vn = (b.v[0] * h.nx + b.v[2] * h.nz), E = 0.5 * b.m * vn * vn;
      if (vn < 0 && E > c.brk) {
        const f = c.brk / E, dv = -vn * (1 - Math.sqrt(1 - f)); b.v[0] += h.nx * dv; b.v[2] += h.nz * dv;
        this.damageAt(b, rx, ry, rz, h.nx, 0, h.nz, Math.min(4, 0.6 + c.brk / 9000 + dv)); c.dead = true; this.world.breakProp(c, b.v);
        this.events.push({ t: 'crash', dv: Math.min(5, 1 + dv * 3), kind: 'prop' }); return;
      }
    }
    this.flach = c.r === undefined; this.contact(b, rx, ry, rz, h.nx, 0, h.nz, h.d, c.im ? c : null, this.units.length > 1 ? 0.02 : 0.12, c.rail && !c.mauer ? 0.25 : 0.42, dt, c.rail && !c.mauer ? 'rail' : 'wall');
  }
  // Stoß mit Reibung, optional gegen bewegliches Fahrzeug m (ebene Bewegung)
  contact(b, rx, ry, rz, nx, ny, nz, depth, m, e, mu, dt, kind) {
    const v = b.v, w = b.w;
    let vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, qx = 0, qz = 0;
    if (m) { qx = b.p[0] + rx - m.x; qz = b.p[2] + rz - m.z; vx -= m.vx + m.w * qz; vz -= m.vz - m.w * qx; }
    const vn = vx * nx + vy * ny + vz * nz;
    const corr = Math.max(0, depth - 0.01) * (kind === 'ground' ? 0.12 : 0.35), sh = m ? m.im / (m.im + b.im) : 0;
    if (kind === 'ground') v[1] += Math.min(0.02, depth * 0.05); else { b.p[0] += nx * corr * (1 - sh); b.p[2] += nz * corr * (1 - sh); if (m) { m.x -= nx * corr * sh; m.z -= nz * corr * sh; } }
    if (vn >= 0) return;
    const eff = (x, y, z) => { const t = b.iI(T4, ry * z - rz * y, rz * x - rx * z, rx * y - ry * x); let k = b.im + (t[1] * rz - t[2] * ry) * x + (t[2] * rx - t[0] * rz) * y + (t[0] * ry - t[1] * rx) * z; if (m) { const c = qz * x - qx * z; k += m.im + c * c * m.iI; } return k; };
    const jn = -(1 + (vn < -2 ? e : 0)) * vn / eff(nx, ny, nz);
    b.impulse(nx * jn, ny * jn, nz * jn, rx, ry, rz);
    if (m) m.push(-nx * jn, -nz * jn, qx, qz);
    let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz; const tl = Math.hypot(tx, ty, tz);
    if (tl > 0.05) { tx /= tl; ty /= tl; tz /= tl; const jt = Math.min(mu * jn, tl / eff(tx, ty, tz)); b.impulse(-tx * jt, -ty * jt, -tz * jt, rx, ry, rz); if (m) m.push(tx * jt, tz * jt, qx, qz); this.scrape = Math.max(this.scrape || 0, Math.min(1, tl / 12)); }
    const dv = jn * b.im;
    if (dv > 1.1) { this.damageAt(b, rx, ry, rz, nx, ny, nz, dv); this.events.push({ t: 'crash', dv, kind }); if (m) m.crash(dv * b.m * m.im, this); }
  }
  damageAt(b, rx, ry, rz, nx, ny, nz, dv) {
    if (ny > 0.6 && (this.spec.id === 'buggy' || this.spec.id === 'gelaende')) dv -= this.spec.id === 'buggy' ? 5 : 2.5; // Unterfahrschutz: harte Landungen kosten nichts
    const l = b.inv([0, 0, 0], rx, ry, rz), n = b.inv([0, 0, 0], nx, ny, nz), s = b.spec.box;
    const heavy = b.m > 6000 ? 0.7 : 1, sev = clamp((dv - 0.8) / 17, 0, 1) * heavy;
    if (sev <= 0) return;
    const D = this.dmg, fr = (l[0] + b.cg[0] - s[1]) / (s[0] - s[1]); // 0 Heck … 1 Front
    if (b.idx === 0) {
      if (Math.abs(n[0]) > 0.5 && fr > 0.7) { D.front = Math.min(1, D.front + sev * 1.3); D.engine = Math.min(1, D.engine + Math.max(0, sev - 0.35) * (this.spec.id === 'sport' ? 0.5 : 1)); }
      else if (Math.abs(n[0]) > 0.5) D.rear = Math.min(1, D.rear + sev * 1.3);
      else if (l[2] < 0) D.left = Math.min(1, D.left + sev * 1.3); else D.right = Math.min(1, D.right + sev * 1.3);
    } else D.rear = Math.min(1, D.rear + sev);
    D.total = Math.min(1, (D.front + D.rear + D.left + D.right) / 2.4);
    // Radaufhängung in Aufprallnähe verbiegt
    if (sev > 0.16) for (const w of this.wheels) if (w.u === b.idx) {
      const d = Math.hypot(w.x - l[0], w.z - l[2]); if (d < 1.5) { const q = sev * (1 - d / 1.5); w.toe = clamp(w.toe + (w.z > 0 ? -1 : 1) * q * 0.14 * (Math.sin(this.t * 37) > -0.4 ? 1 : -1), -0.12, 0.12); w.dmg = Math.min(1, w.dmg + q); if (q > 0.55 && !w.flat) { w.flat = true; w.r = w.a.r * 0.9; } }
    }
    // Stauchtiefe: etwa 0,6 m bei 56 km/h gegen eine feste Wand (lineare Näherung)
    this.events.push({ t: 'dent', u: b.idx, x: l[0], y: l[1], z: l[2], nx: n[0], ny: n[1], nz: n[2], d: clamp(dv * 0.038 * heavy, 0.02, 0.75), r: clamp(0.35 + dv * 0.055, 0.35, 1.5), fl: this.flach && Math.abs(ny) < 0.5 ? 1 : 0 });
  }
}
const O1 = { h: 0, nx: 0, ny: 1, nz: 0, mat: 0 }, O2 = { h: 0, nx: 0, ny: 1, nz: 0, mat: 0 };

function inv3(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = c * h - b * i, C = b * f - c * e, det = 1 / (a * A + d * B + g * C);
  return [A * det, B * det, C * det, (f * g - d * i) * det, (a * i - c * g) * det, (c * d - a * f) * det, (d * h - e * g) * det, (b * g - a * h) * det, (a * e - b * d) * det];
}
// Kreis gegen gedrehtes Rechteck A; Normale zeigt vom Hindernis zum Fahrzeug
function circle(A, c) {
  const dx = c.x - A.x, dz = c.z - A.z, lx = dx * A.fx + dz * A.fz, lz = -dx * A.fz + dz * A.fx;
  const qx = clamp(lx, -A.hx, A.hx), qz = clamp(lz, -A.hz, A.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
  if (d > c.r) return null;
  let nx, nz, dep;
  if (d > 1e-4) { nx = -ex / d; nz = -ez / d; dep = c.r - d; }
  else { const px = A.hx - Math.abs(lx), pz = A.hz - Math.abs(lz); if (px < pz) { nx = lx > 0 ? -1 : 1; nz = 0; dep = px + c.r; } else { nx = 0; nz = lz > 0 ? -1 : 1; dep = pz + c.r; } }
  return { x: A.x + qx * A.fx - qz * A.fz, z: A.z + qx * A.fz + qz * A.fx, nx: nx * A.fx - nz * A.fz, nz: nx * A.fz + nz * A.fx, d: dep };
}
// Schutzplanke: Normale immer quer zur Planke, damit man an Stößen nicht hängen bleibt. seite: Richtung, in die sie eben noch geschoben hat;
// so drückt sie auch dann zurück, wenn die Wagenmitte bei hartem Aufprall schon darüber ist
function rail(A, c, seite) {
  // seite: bekannte Innenseite (c.n) oder Seite der letzten Berührung mit derselben Planke
  const nx = -c.fz, nz = c.fx, dx = A.x - c.x, dz = A.z - c.z, lz = dx * nx + dz * nz, k = seite ? seite[0] * nx + seite[1] * nz : 0, s = Math.abs(k) > 0.8 ? Math.sign(k) : lz < 0 ? -1 : 1, tief = c.n ? 4 : Math.abs(k) > 0.8 ? 2.6 : 1.6; if (c.n && lz * s < -c.tol) return null; /* Wand einer Nachbarröhre */ let best = null, m = 0;
  for (let i = 0; i < 4; i++) { const a = i & 1 ? 1 : -1, b = i & 2 ? 1 : -1, x = A.x + a * A.hx * A.fx - b * A.hz * A.fz, z = A.z + a * A.hx * A.fz + b * A.hz * A.fx, u = (x - c.x) * c.fx + (z - c.z) * c.fz, v = ((x - c.x) * nx + (z - c.z) * nz) * s, d = c.hz - v; if (Math.abs(u) <= c.hx && d > m && d < tief) { m = d; best = [x, z]; } }
  return best && { x: best[0], z: best[1], nx: nx * s, nz: nz * s, d: m };
}
// zwei gedrehte Rechtecke (Trennachsen), Kontaktpunkt = Mittel der eingedrungenen Ecken
export function boxbox(A, B) {
  const dx = A.x - B.x, dz = A.z - B.z; let best = 1e9, nx = 0, nz = 0;
  const ax = [[A.fx, A.fz], [-A.fz, A.fx], [B.fx, B.fz], [-B.fz, B.fx]];
  for (let i = 0; i < 4; i++) {
    const [x, z] = ax[i];
    const ra = A.hx * Math.abs(A.fx * x + A.fz * z) + A.hz * Math.abs(-A.fz * x + A.fx * z), rb = B.hx * Math.abs(B.fx * x + B.fz * z) + B.hz * Math.abs(-B.fz * x + B.fx * z);
    const d = dx * x + dz * z, o = ra + rb - Math.abs(d); if (o <= 0) return null;
    if (o < best) { best = o; const s = d < 0 ? -1 : 1; nx = x * s; nz = z * s; }
  }
  let sx = 0, sz = 0, n = 0;
  const pts = (P, Q) => { for (let i = 0; i < 4; i++) { const a = i & 1 ? 1 : -1, b = i & 2 ? 1 : -1, x = P.x + a * P.hx * P.fx - b * P.hz * P.fz, z = P.z + a * P.hx * P.fz + b * P.hz * P.fx, ex = x - Q.x, ez = z - Q.z; if (Math.abs(ex * Q.fx + ez * Q.fz) <= Q.hx + 0.02 && Math.abs(-ex * Q.fz + ez * Q.fx) <= Q.hz + 0.02) { sx += x; sz += z; n++; } } };
  pts(A, B); pts(B, A);
  if (!n) { sx = (A.x + B.x) / 2; sz = (A.z + B.z) / 2; n = 1; }
  return { x: sx / n, z: sz / n, nx, nz, d: best };
}
