// Abkippen: Die Ladung liegt in der Mulde und kippt mit ihr, rutscht nach hinten, fällt über die Kante und wird draußen zum Haufen
import * as THREE from './three.js';
import { clamp, lerp, smooth } from './util.js';
const V = 1.06, H = 6.34, BODEN = 1.31, KANTE = 1.31, DREH = [-6.10, 1.16], G = 9.81, N = 260; // Maße der Mulde: vordere und hintere Innenkante, Boden, Drehpunkt
const mk25 = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=.25;'); }; return m; };
export class Schutt {
  constructor(M) {
    this.M = M; this.A = M.anbau; const q = this.A[1].netz, g = q.geometry; this.g = g; this.p0 = g.attributes.position.array.slice(); this.n0 = g.attributes.normal.array.slice(); this.w = 0; this.f = 0; this.uebrig = 0;
    const grp = this.grp = new THREE.Group(), st = mk25(new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.32, metalness: 0.7 })); this.zyl = [0.115, 0.092, 0.07].map(r => { const z = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14), st); z.castShadow = true; grp.add(z); return z; }); grp.visible = false; M.units[0].grp.add(grp);
    const sg = new THREE.IcosahedronGeometry(1, 0), P = sg.attributes.position; for (let i = 0; i < P.count; i++) { const s = 0.78 + 0.3 * Math.abs(Math.sin(P.getX(i) * 12.9 + P.getY(i) * 78.2 + P.getZ(i) * 37.7)); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s * 0.8, P.getZ(i) * s); } sg.computeVertexNormals();
    this.st = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), N); this.st.frustumCulled = false; this.st.castShadow = true; this.st.count = 0; const c = new THREE.Color(); for (let i = 0; i < N; i++) { const h = 0.75 + Math.random() * 0.5; this.st.setColorAt(i, c.setRGB(0.30 * h, 0.25 * h, 0.185 * h)); } this.S = [];
  }
  // w: Winkel der Mulde, f: schon abgerutschter Anteil
  setze(w, f) {
    this.w = w; const [mu, la, kl] = this.A; mu.rotation.z = w; const cg = this.M.units[0].cg, C = Math.cos(w), S = Math.sin(w);
    // Klappe hängt senkrecht und wird vom Schutt etwas weiter aufgedrückt
    const druck = f > 0 && f < 0.97 ? smooth(0, 0.06, f) * (1 - smooth(0.8, 0.97, f)) : 0, auf = smooth(0.30, 0.55, w); if (kl) kl.rotation.z = -(w * auf + druck * 0.42);
    // Teleskopzylinder zwischen Rahmen und Muldenboden
    this.grp.visible = w > 0.015; if (this.grp.visible) { const ax = -1.95 - cg[0], ay = 0.92 - cg[1], rx = -1.70 - DREH[0], ry = 1.22 - DREH[1], bx = DREH[0] + rx * C - ry * S - cg[0], by = DREH[1] + rx * S + ry * C - cg[1], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); this.zyl.forEach((z, i) => { const s0 = l * i / 3, s1 = l * (i + 1) / 3, m = (s0 + s1) / 2; z.position.set(ax + Math.cos(a) * m, ay + Math.sin(a) * m, 0); z.rotation.z = a - Math.PI / 2; z.scale.y = s1 - s0 + 0.03; }); }
    if (f === this.f) return; this.f = f; la.scale.y = 1; la.visible = f < 0.995; if (!la.visible) return;
    const A = this.g.attributes.position, P = A.array, Q = this.p0, d = f * (H - V + 0.5), tau = smooth(0, 0.35, d), duenn = 1 - 0.45 * f;
    for (let i = 0; i < P.length; i += 3) {
      let x = Q[i] - d, h = Q[i + 1] - BODEN; const vorn = Q[i] + V; // Abstand zur Vorderkante der Ladung (negativ)
      h *= lerp(1, smooth(0, 1.5, -vorn + 0.02) * duenn, tau); let y = BODEN + h; const o = -H - x;
      if (o > 0) { const s = Math.min(o, 0.95), nx = -s * 0.95, fall = 1.55 * s * s, k = 1 - 0.72 * smooth(0, 0.7, s); // hinter der Kante: freier Fall in Weltrichtung, zurückgerechnet in die Mulde
        x = -H + nx * 1 - fall * S; y = KANTE - fall * C + h * k; }
      P[i] = x; P[i + 1] = y; P[i + 2] = Q[i + 2];
    }
    A.needsUpdate = true; this.g.computeVertexNormals();
  }
  zurueck() { this.g.attributes.position.array.set(this.p0); this.g.attributes.position.needsUpdate = true; this.g.attributes.normal.array.set(this.n0); this.g.attributes.normal.needsUpdate = true; this.f = 0; }
  kante(o) { const g = this.M.units[0].grp, cg = this.M.units[0].cg, C = Math.cos(this.w), S = Math.sin(this.w), rx = -H - DREH[0], ry = KANTE - DREH[1]; return g.localToWorld(o.set(DREH[0] + rx * C - ry * S - cg[0], DREH[1] + rx * S + ry * C - cg[1], 0)); }
  steine(dt, rate, haufen) { // einzelne Brocken vor und neben dem Strom; haufen(x,z) = Höhe, auf der sie liegen bleiben
    const L = this.S, g = this.M.units[0].grp; this.uebrig += rate * dt; const k = this.kante(V3), x0 = k.x, y0 = k.y, z0 = k.z; const e = g.matrixWorld.elements, fx = e[0], fz = e[2], rx = e[8], rz = e[10];
    while (this.uebrig > 1) { this.uebrig--; if (L.length >= N) continue; const q = (Math.random() - 0.5) * 2.2, v = 1.2 + Math.random() * 1.6, h = Math.random() * 0.75; L.push({ x: x0 + rx * q, y: y0 + h, z: z0 + rz * q, vx: -fx * v + (Math.random() - 0.5) * 0.7, vy: -v * 0.8, vz: -fz * v + (Math.random() - 0.5) * 0.7, r: 0.028 + Math.random() ** 3 * 0.085, a: Math.random() * 6, w: 4 + Math.random() * 9, t: 0 }); }
    for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; if (s.t > 0) { if ((s.t -= dt) <= 0) L.splice(i, 1); continue; } s.vy -= G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.a += s.w * dt; const h = haufen(s.x, s.z) + s.r * 0.4; if (s.y < h) { s.y = h; if (s.vy < -2.2 && Math.random() < 0.55) { s.vy *= -0.22; s.vx *= 0.7; s.vz *= 0.7; } else s.t = 0.5 + Math.random() * 1.5; } }
    this.st.count = L.length; L.forEach((s, i) => { M4.makeRotationFromEuler(EU.set(s.a, s.a * 0.7, i)); M4.scale(V3.setScalar(s.r)); M4.setPosition(s.x, s.y, s.z); this.st.setMatrixAt(i, M4); }); this.st.instanceMatrix.needsUpdate = true;
  }
  weg() { this.grp.removeFromParent(); this.st.removeFromParent(); this.st.dispose(); for (const z of this.zyl) z.geometry.dispose(); }
}
const V3 = new THREE.Vector3(), M4 = new THREE.Matrix4(), EU = new THREE.Euler();
