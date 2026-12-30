// Navigation auf der Fahrbahn: ein Pfeil zeichnet den Weg durch die Kreuzung, davor kündigen kurze Pfeile die Richtung an
import * as THREE from './three.js';
import { clamp, lerp } from './util.js';
const KNICK = { l: -1.57, r: 1.57, gl: -0.7, gr: 0.7, u: -3.05, ab: 0.55, auf: 0, kr: 0 }, O = {}, VOR = 42, NACH = 21;
export class Wegpfeil {
  constructor(scene, world) {
    this.w = world; this.L = []; this.R = null; this.t = { value: 0 }; this.hell = { value: 1 }; this.scene = scene; this.probe = this.netz(new Float32Array(9), new Float32Array(9), [0, 1, 2]); this.probe.visible = false; scene.add(this.probe); // für das Übersetzen vor dem Start
  }
  netz(pos, uv, idx) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.BufferAttribute(uv, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: { t: this.t, hell: this.hell, a: { value: 0 } }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec3 q; varying vec3 v; void main(){ v=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      // v.x: quer −1…1, v.y: Meter auf dem Weg, v.z: halbe Breite
      fragmentShader: 'uniform float t,hell,a; varying vec3 v; void main(){ float r=(1.-abs(v.x))*v.z, w=max(fwidth(r),.004), k=smoothstep(0.,w*1.4,r), rand=1.-smoothstep(.09,.09+w,r); float p=fract((v.y-t*9.)/9.); vec3 c=mix(vec3(.92,.42,.0),vec3(1.,.90,.62),rand*.85); c*=.92+.6*smoothstep(.55,.95,p)*(1.-smoothstep(.95,1.,p)); gl_FragColor=vec4(c*hell,k*a*.9); }' })); m.renderOrder = 2; m.receiveShadow = m.castShadow = false; return m;
  }
  // Querschnitte [x, z, rx, rz, halbe Breite, s] zu einem Band auf der Fahrbahn verbinden
  band(Q, yS) {
    const n = Q.length, P = new Float32Array(n * 15), U = new Float32Array(n * 15), I = []; let y = yS; const h = (x, z) => { const r = this.w.surface(x, z, y + 1.3, O).h; return Math.abs(r - y) < 1.6 ? r : y; };
    for (let i = 0; i < n; i++) { const [x, z, rx, rz, b, s] = Q[i]; y = h(x, z); for (let k = 0; k < 5; k++) { const e = k / 2 - 1, j = (i * 5 + k) * 3, X = x + rx * b * e, Z = z + rz * b * e; P[j] = X; P[j + 1] = (k === 2 ? y : h(X, Z)) + 0.055; P[j + 2] = Z; U[j] = e; U[j + 1] = s; U[j + 2] = b; if (k && i) { const a = i * 5 + k; I.push(a - 6, a - 5, a - 1, a - 1, a - 5, a); } } }
    const m = this.netz(P, U, I); m.geometry.computeBoundingSphere(); return m;
  }
  // geglätteter Weg in der eigenen Spur zwischen zwei Stellen, ein Punkt je Meter
  linie(s0, s1) {
    const R = this.R, P = R.P, S = R.S, W = 6, a = s0 - 2 * W, n = Math.ceil(s1 - s0) + 4 * W + 1; let i = 0; const X = [], Z = [];
    for (let k = 0; k < n; k++) { const s = clamp(a + k, 0, R.len); while (i < S.length - 2 && S[i + 1] < s) i++; const p = P[i], q = P[i + 1] || p, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = clamp((s - S[i]) / l, 0, 1), dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, o = R.O ? R.O[Math.min(i + 1, R.O.length - 1)] : 0, v = a + k - s; X.push(lerp(p[0], q[0], u) - dz * o + dx * v); Z.push(lerp(p[1], q[1], u) + dx * o + dz * v); }
    let A = X, B = Z; for (let d = 0; d < 2; d++) { const m = A.length - W, F = [], G = []; for (let k = 0; k < m; k++) { let x = 0, z = 0; for (let j = 0; j <= W; j++) { x += A[k + j]; z += B[k + j]; } F.push(x / (W + 1)); G.push(z / (W + 1)); } A = F; B = G; }
    const L = []; for (let k = W; k < A.length - W; k++) L.push([A[k], B[k]]); return L; // Anfang liegt bei s0
  }
  schnitte(L, s0, hw, kopf, kl) { // Punktfolge zu Querschnitten mit Spitze
    const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const len = D[D.length - 1], Q = [], an = (d, b) => { d = clamp(d, 0, len); let i = 0; while (i < L.length - 2 && D[i + 1] < d) i++; const u = (d - D[i]) / (D[i + 1] - D[i] || 1), i0 = Math.max(0, i - 1), i1 = Math.min(L.length - 1, i + 2), dx = L[i1][0] - L[i0][0], dz = L[i1][1] - L[i0][1], l = Math.hypot(dx, dz) || 1; Q.push([lerp(L[i][0], L[i + 1][0], u), lerp(L[i][1], L[i + 1][1], u), -dz / l, dx / l, b, s0 + d]); };
    const e = len - kl, st = Math.min(1, e / 3); for (let d = 0; d < e; d += st) an(d, hw * Math.min(1, 0.35 + d / 2.5)); an(e, hw); for (let k = 0; k <= 6; k++) an(e + 0.01 + (kl - 0.01) * k / 6, kopf * (1 - k / 6)); return Q;
  }
  gruppen() { // dicht aufeinander folgende Hinweise ergeben einen gemeinsamen Pfeil
    const G = []; let g = null; for (const m of this.R.M) { if (m.typ === 'ziel') { G.push({ a: m.s, b: m.s, typ: 'ziel', ziel: 1 }); continue; } if (g && m.s - g.b < 45 && m.s - g.a < 150) g.b = m.s; else G.push(g = { a: m.s, b: m.s, typ: m.typ }); } return G;
  }
  hoehe(s0, s1, y) { // Fahrbahnhöhe vom Auto bis zum Pfeil verfolgen, damit Brücken und Tunnel stimmen
    if (s1 - s0 < 1) return y; const L = this.linie(s0, s1); for (let i = 0; i < L.length; i += 3) { const h = this.w.surface(L[i][0], L[i][1], y + 1.3, O).h; if (Math.abs(h - y) < 1.6) y = h; } return y;
  }
  baue(g, vor, s, y) {
    const R = this.R, T = [], ende = g.ziel ? R.len : Math.min(R.len, g.b + NACH), anf = Math.max(0, g.ziel ? g.a - 22 : g.a - VOR, vor ? vor.b + NACH + 3 : 0);
    if (ende - anf > 6) T.push(this.band(this.schnitte(this.linie(anf, ende), anf, 0.68, 1.75, 4.6), this.hoehe(Math.min(s, anf), anf, y)));
    if (!g.ziel) for (const d of [64, 98, 135]) { const p = g.a - d; if (p < s + 6 || p < 2 || vor && p < vor.b + NACH + 12) continue; const [A, B] = this.linie(p, p + 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l, w = KNICK[g.typ] || 0, L = []; let x = 0, q = 0, a = 0; const gehe = (m, k) => { for (let i = 0; i < m; i++) { a += k; x += Math.cos(a) * 0.25; q += Math.sin(a) * 0.25; L.push([x, q]); } }; L.push([0, 0]); gehe(Math.abs(w) > 0.1 ? 11 : 15, 0); if (Math.abs(w) > 0.1) { const n = Math.max(3, Math.round(Math.abs(w) * 4.4)); gehe(n, w / n); gehe(Math.abs(w) > 2 ? 9 : 6, 0); } T.push(this.band(this.schnitte(L, p, 0.20, 0.62, 1.3).map(([x, q, rx, rq, b, u]) => [A[0] + dx * x * 2.1 - dz * q * 1.4, A[1] + dz * x * 2.1 + dx * q * 1.4, dx * rx * 2.1 - dz * rq * 1.4, dz * rx * 2.1 + dx * rq * 1.4, b, u]), this.hoehe(s, p, y))); }
    if (!g.ziel && g.typ !== 'kr') { const t = this.tafel(g, s, y); if (t) T.push(t); }
    for (const m of T) this.scene.add(m); return T;
  }
  tafel(g, s, y) { // schwebende Winkel hinter der Kreuzung zeigen schon von weitem, wohin es geht
    const r = p => { const [A, B] = this.linie(p, p + 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [A[0], A[1], (B[0] - A[0]) / l, (B[1] - A[1]) / l]; }, p0 = Math.max(0, g.a - 20), A = r(p0), B = r(Math.min(this.R.len - 1, g.a + 13)), a = Math.atan2(A[2] * B[3] - A[3] * B[2], A[2] * B[2] + A[3] * B[3]); const soll = { l: -1, gl: -1, u: -1, r: 1, gr: 1, ab: 1 }[g.typ]; if (!soll || g.typ !== 'ab' && (Math.abs(a) < 0.35 || Math.sign(a) !== soll)) return null;
    const v = g.a - p0 + 7, x = A[0] + A[2] * v, z = A[1] + A[3] * v, y0 = this.hoehe(Math.min(s, p0), g.a, y) + 1.25, w = soll, P = [], U = []; for (const [u, h] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x - A[3] * w * u * 3.9, y0 + h * 2.0, z + A[2] * w * u * 3.9); U.push(u, h, 0); }
    const m = this.netz(new Float32Array(P), new Float32Array(U), [0, 1, 2, 0, 2, 3]); m.material.polygonOffset = false; m.renderOrder = 3; m.nah = 1;
    m.material.fragmentShader = 'uniform float t,hell,a; varying vec3 v; void main(){ float X=v.x*3.9, y=(v.y-.5)*2., d=(X+1.25*abs(y))/1.95+2., i=floor(d), f=(d-i)*1.95, w=max(fwidth(d)*1.95,.01), k=smoothstep(0.,w,f)*(1.-smoothstep(1.05,1.05+w,f))*step(0.,i)*step(i,3.)*smoothstep(0.,.05,1.-abs(y)); float r=min(f,1.05-f), rand=1.-smoothstep(.045,.045+w,r), p=fract(t*1.1-i/4.); vec3 c=mix(vec3(.92,.42,.0),vec3(1.,.90,.62),rand*.85)*(.80+.45*smoothstep(.6,1.,1.-p)); gl_FragColor=vec4(c*hell,k*a*.88); }'; return m;
  }
  weg(e) { for (const m of e.T) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
  leer() { for (const e of this.L) this.weg(e); this.L = []; this.R = null; }
  update(dt, navi, veh, an, dunkel) {
    const R = an ? navi.R : null; if (R !== this.R) { this.leer(); this.R = R; if (R) this.G = this.gruppen(); } if (!R) return; const s = navi.s || 0; this.t.value = (this.t.value + dt) % 900; this.hell.value = 1.15 - 0.6 * dunkel;
    for (let i = 0; i < this.G.length; i++) { const g = this.G[i]; if (g.da || g.a - s > 175 || s > g.b + NACH) continue; g.da = 1; const u = veh.units[0]; this.L.push({ g, T: this.baue(g, this.G[i - 1], s, u.p[1] - u.cg[1]), a: 0 }); break; }
    for (let i = this.L.length - 1; i >= 0; i--) { const e = this.L[i], fort = s > e.g.b + (e.g.ziel ? 30 : NACH + 1); e.a = clamp(e.a + (fort ? -dt : dt) * 2.5, 0, 1); for (const m of e.T) m.material.uniforms.a.value = m.nah ? e.a * clamp((e.g.a - s - 3) / 12, 0, 1) : e.a; if (fort && !e.a) { this.weg(e); this.L.splice(i, 1); } }
  }
}
