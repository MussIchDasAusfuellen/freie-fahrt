// Bausteine für die Führerstände: gerundete Körper, Rohre, Flächen und der Stoff dafür (Kunststoff, Metall, Aufdruck, Bildschirm, Leuchttaster).
import * as THREE from './three.js';
import { TAU, clamp, lerp } from './util.js';
import { base } from './material.js';

const C0 = new THREE.Color(), V0 = new THREE.Vector3(), N0 = new THREE.Vector3(), NM = new THREE.Matrix3();
// Art der Fläche: 0 Kunststoff, 1 Aufdruck, 2 Bildschirm, 3 Leuchttaster, 4 Kamerabild, 5 Polster, 6 Metall, 7 Spiegel
export class Bau {
  constructor(fein = 2) { this.P = []; this.N = []; this.C = []; this.Q = []; this.U = []; this.I = []; this.fein = fein; this.M = new THREE.Matrix4(); this.st = []; this.s = { c: [0.5, 0.5, 0.5], k: 0, r: 0.6, m: 0, i: 0, ao: 1 }; }
  stoff(c, o = {}) { C0.set(c); this.s = { c: [C0.r, C0.g, C0.b], k: o.k || 0, r: o.r ?? 0.62, m: o.m || 0, i: o.i || 0, ao: o.ao ?? this.s.ao }; return this; }
  mit(M, f) { this.st.push(this.M.clone()); this.M.multiply(M); f(this); this.M.copy(this.st.pop()); return this; }
  an(x, y, z, rx = 0, ry = 0, rz = 0, f) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); M.setPosition(x, y, z); return this.mit(M, f); }
  v(p, n, u) { const s = this.s; V0.set(p[0], p[1], p[2]).applyMatrix4(this.M); N0.set(n[0], n[1], n[2]).applyMatrix3(NM.setFromMatrix4(this.M)).normalize(); this.P.push(V0.x, V0.y, V0.z); this.N.push(N0.x, N0.y, N0.z); this.C.push(s.c[0], s.c[1], s.c[2], s.ao); this.Q.push(s.k, s.r, s.m, s.i); this.U.push(u ? u[0] : 0, u ? u[1] : 0); return this.P.length / 3 - 1; }
  dr(a, b, c) { this.I.push(a, b, c); }
  // Viereck gegen den Uhrzeigersinn, u: [u0, v0, u1, v1] (unten links, oben rechts)
  q(a, b, c, d, u, n) { if (!n) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; } const w = u || [0, 0, 1, 1], i = this.v(a, n, [w[0], w[1]]), j = this.v(b, n, [w[2], w[1]]), k = this.v(c, n, [w[2], w[3]]), l = this.v(d, n, [w[0], w[3]]); this.I.push(i, j, k, i, k, l); return this; }
  // Gitter von Punkten R[j][i]; Normalen aus den Nachbarn, um: Seite wechseln
  gitter(R, um, uvf) { um = !um; const J = R.length, K = R[0].length, id = []; for (let j = 0; j < J; j++) { id.push([]); for (let i = 0; i < K; i++) { const a = R[j][Math.max(0, i - 1)], b = R[j][Math.min(K - 1, i + 1)], c = R[Math.max(0, j - 1)][i], d = R[Math.min(J - 1, j + 1)][i], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], s = um ? -1 : 1; id[j].push(this.v(R[j][i], [(e[1] * f[2] - e[2] * f[1]) * s, (e[2] * f[0] - e[0] * f[2]) * s, (e[0] * f[1] - e[1] * f[0]) * s], uvf ? uvf(i / (K - 1), j / (J - 1), R[j][i]) : null)); } } for (let j = 1; j < J; j++) for (let i = 1; i < K; i++) { const a = id[j - 1][i - 1], b = id[j - 1][i], c = id[j][i], d = id[j][i - 1]; um ? this.I.push(a, c, b, a, d, c) : this.I.push(a, b, c, a, c, d); } return this; }
  // gerundeter Quader um die Mitte
  rk(x, y, z, lx, ly, lz, r = 0.004, n = this.fein) { r = Math.min(r, lx / 2 - 1e-5, ly / 2 - 1e-5, lz / 2 - 1e-5); const h = [lx / 2, ly / 2, lz / 2], T = []; for (let i = 0; i <= n; i++) T.push([-1, Math.tan((i / n - 1) * Math.PI / 4)]); for (let i = 0; i <= n; i++) T.push([1, Math.tan(i / n * Math.PI / 4)]);
    for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) { const a = (ax + 1) % 3, b = (ax + 2) % 3, id = []; for (const [sv, tv] of T) { const row = []; for (const [su, tu] of T) { const nn = [0, 0, 0]; nn[ax] = s; nn[a] = tu; nn[b] = tv; const l = Math.hypot(nn[0], nn[1], nn[2]); for (let k = 0; k < 3; k++) nn[k] /= l; const p = [0, 0, 0]; p[ax] = s * (h[ax] - r) + nn[ax] * r; p[a] = su * (h[a] - r) + nn[a] * r; p[b] = sv * (h[b] - r) + nn[b] * r; row.push(this.v([x + p[0], y + p[1], z + p[2]], nn)); } id.push(row); } for (let j = 1; j < T.length; j++) for (let i = 1; i < T.length; i++) { const A = id[j - 1][i - 1], B = id[j - 1][i], C = id[j][i], D = id[j][i - 1]; s > 0 ? this.I.push(A, B, C, A, C, D) : this.I.push(A, C, B, A, D, C); } } return this; }
  // Drehkörper um die y-Achse: [Radius, Höhe] von unten nach oben; Knicke durch doppelte Punkte
  dreh(x, y, z, L, seg = 6 + this.fein * 8) { const R = L.map(([r, h], j) => { const a = L[j - 1] && (L[j - 1][0] !== r || L[j - 1][1] !== h) ? L[j - 1] : L[j], b = L[j + 1] && (L[j + 1][0] !== r || L[j + 1][1] !== h) ? L[j + 1] : L[j], dr = b[0] - a[0], dh = b[1] - a[1], row = []; for (let i = 0; i <= seg; i++) { const w = i / seg * TAU; row.push(this.v([x + Math.cos(w) * r, y + h, z - Math.sin(w) * r], [Math.cos(w) * dh, -dr, -Math.sin(w) * dh])); } return row; }); for (let j = 1; j < R.length; j++) for (let i = 1; i <= seg; i++) this.I.push(R[j - 1][i - 1], R[j - 1][i], R[j][i], R[j - 1][i - 1], R[j][i], R[j][i - 1]); return this; }
  knopf(x, y, z, r, h) { return this.dreh(x, y, z, [[r, 0], [r, h * 0.72], [r * 0.93, h * 0.94], [r * 0.8, h], [0, h * 1.02]], 10 + this.fein * 5); }
  // Rohr entlang von Punkten, weich verbunden
  rohr(L, r, seg = 5 + this.fein * 3, fein = 4) { const k = new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.max(1, (L.length - 1) * (L.length > 2 ? fein : 1)), F = k.computeFrenetFrames(n), id = []; for (let j = 0; j <= n; j++) { const p = k.getPointAt(j / n), a = F.normals[j], b = F.binormals[j], row = []; for (let i = 0; i <= seg; i++) { const w = i / seg * TAU, c = Math.cos(w), s = Math.sin(w), nn = [a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s]; row.push(this.v([p.x + nn[0] * r, p.y + nn[1] * r, p.z + nn[2] * r], nn)); } id.push(row); } for (let j = 1; j <= n; j++) for (let i = 1; i <= seg; i++) this.I.push(id[j - 1][i - 1], id[j - 1][i], id[j][i], id[j - 1][i - 1], id[j][i], id[j][i - 1]); for (const [j, s] of [[0, -1], [n, 1]]) { const p = k.getPointAt(j / n), t = F.tangents[j], m = this.v([p.x, p.y, p.z], [t.x * s, t.y * s, t.z * s]); for (let i = 1; i <= seg; i++) s < 0 ? this.I.push(m, id[j][i - 1], id[j][i]) : this.I.push(m, id[j][i], id[j][i - 1]); } return this; }
  // Aufdruck liegend: x = oben im Bild, z = rechts
  druck(x, y, z, b, h, u) { return this.q([x - h / 2, y, z - b / 2], [x - h / 2, y, z + b / 2], [x + h / 2, y, z + b / 2], [x + h / 2, y, z - b / 2], u, [0, 1, 0]); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(this.C, 4)); g.setAttribute('par', new THREE.Float32BufferAttribute(this.Q, 4)); g.setAttribute('auv', new THREE.Float32BufferAttribute(this.U, 2)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}

// Aufdrucke: ein Blatt, auf das alle Beschriftungen und Sinnbilder gezeichnet werden
export class Druck {
  constructor(n = 1024) { const c = this.c = document.createElement('canvas'); c.width = c.height = this.n = n; this.g = c.getContext('2d'); this.k = n / 1024; this.g.scale(this.k, this.k); this.x = this.y = 4; this.h = 0; this.alt = new Map(); }
  feld(w, h, f, id) { if (id && this.alt.has(id)) return this.alt.get(id); if (this.x + w > 1020) { this.x = 4; this.y += this.h + 4; this.h = 0; } const x = this.x, y = this.y; this.x += w + 4; this.h = Math.max(this.h, h); if (y + h > 1024) console.warn('Druckblatt voll'); const g = this.g; g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip(); g.translate(x, y); f(g, w, h); g.restore(); const u = [(x + 0.5) / 1024, 1 - (y + h - 0.5) / 1024, (x + w - 0.5) / 1024, 1 - (y + 0.5) / 1024]; if (id) this.alt.set(id, u); return u; }
  tex() { const t = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
}

export function kabStoff(druck, hi) {
  const P = { uDr: { value: druck }, uCamT: { value: null }, uLm: { value: new Float32Array(32) }, uDisp: { value: 1 }, uKab: { value: 0 }, uCamA: { value: 0 } }, m = hi ? new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }) : new THREE.MeshLambertMaterial();
  base(m, { key: 'kb' + (hi ? 1 : 0), id: '.25', vert: 'attribute vec4 col; attribute vec4 par; attribute vec2 auv; varying vec4 vC; flat varying vec4 vQ; varying vec2 vAuv; varying vec3 vWP,vWN,vL;\n', vmain: 'vAuv=auv; vC=col; vQ=par; vL=position; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
    frag: 'uniform samplerCube uEnv; uniform float uEnvOn,uEnvMip; uniform sampler2D uDr,uCamT; uniform float uLm[32]; uniform float uDisp,uKab,uCamA; varying vec4 vC; flat varying vec4 vQ; varying vec2 vAuv; varying vec3 vWP,vWN,vL; float art,kGl; vec3 bc,eT;\n',
    map: `art=floor(vQ.x+.5); if(art>3.5&&art<4.5&&vQ.w>.5&&uCamA<.5) art=7.; bc=vC.rgb; float rgh=vQ.y; eT=vec3(0.); vec3 vN2=normalize(vWN); { float ds=length(vWP-cameraPosition), nah=clamp(1.4-ds*.55,0.,1.);
      if(art>7.5){ vec3 p=vL*1150.; float a=vns(p.xz+p.y*.7),b=vns(p.xy*1.1+p.z*.6),c=vns(p.yz*1.07+p.x*.3); float g=vns(vL.xz*190.+vL.y*170.); vN2=normalize(vN2+((vec3(a,b,c)-.5)*.26+(g-.5)*.05)*nah*nah); bc*=1.+((a+b-1.)*.10+(g-.5)*.07)*nah; }
      if(art<.5||art>4.5&&art<5.5){ float f=art>1.?420.:760.; vec3 p=vL*f; float a=vns(p.xz+p.y*.7),b=vns(p.xy*1.1+p.z*.6),c=vns(p.yz*1.07+p.x*.3); vN2=normalize(vN2+(vec3(a,b,c)-.5)*(art>1.?.55:.20)*nah); bc*=1.+(a+b-1.)*(art>1.?.30:.10)*nah; }
      if(art>5.5&&art<6.5){ float s=vns(vec2(vL.x*40.+vL.z*40.,vL.y*2600.)); bc*=.94+.12*s*nah; }
      if(art>.5&&art<1.5){ vec4 t=texture2D(uDr,vAuv); if(t.a<.35) discard; bc=t.rgb; eT=t.rgb*uNight*(.10+uKab*.2); } else if(art>3.5&&art<4.5){ vec3 k=texture2D(uCamT,vAuv).rgb; eT=min(k*1.15,vec3(3.))*uCamA; bc=vec3(.012); rgh=.16; }
      } diffuseColor.rgb=bc; kGl=rgh;`,
    metal: ' metalnessFactor=vQ.z*.75;', normal: 'normal=normalize((viewMatrix*vec4(vN2,0.)).xyz);',
    licht: 'reflectedLight.indirectDiffuse*=vC.a*1.45;' + (hi ? ' reflectedLight.indirectSpecular*=vC.a*.35;' : ''),
    emi: `if(art>.5&&art<1.5||art>3.5&&art<4.5) totalEmissiveRadiance+=eT; if(art>2.5&&art<3.5){ float l=uLm[int(vQ.w+.5)]; totalEmissiveRadiance+=vC.rgb*(l*1.5*(uDisp*.7+.3)+uNight*.03); } totalEmissiveRadiance+=diffuseColor.rgb*uKab*(.30+.70*max(vWN.y,0.))*vec3(1.,.93,.80)*vC.a;`,
    after: `{ vec3 vd=normalize(cameraPosition-vWP),n2=vN2; float fr=.04+.96*pow(1.-clamp(dot(vd,n2),0.,1.),5.); vec3 rr=reflect(-vd,n2); float gl=1.-smoothstep(.05,.6,kGl); if(vQ.z>.3||gl>.02||art>6.5&&art<7.5){ vec3 sk=skyEnv(rr,.2+kGl); if(uEnvOn>.5) sk=textureLod(uEnv,vec3(-rr.x,rr.yz),art>6.5&&art<7.5?0.:(uEnvMip-1.)*sqrt(kGl)).rgb; if(art>6.5&&art<7.5) outgoingLight=sk*.85; else outgoingLight+=sk*(vQ.z>.3?bc*.55:vec3(fr*gl*.55))*vC.a; } }`,
  });
  const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, P); }; m.P = P; return m;
}

// Frontscheibe: schwarzer Siebdruckrand mit runden Ecken, Farbkeil oben, Regentropfen und die vom Wischer geputzte Fläche
export function glasStoff(U) {
  const P = { uMass: { value: new THREE.Vector4(2, 1.3, 0.09, 0.16) }, uNass: { value: 0 }, uFl: { value: 0 }, uWi: { value: new THREE.Vector4(0, -0.2, 1.1, 0) }, uWz: { value: new THREE.Vector4(0, 0, 1, 0) }, uWi2: { value: new THREE.Vector4(0, 0, 0, 0) }, uWo: { value: new THREE.Vector2(0, 1) }, uSeit: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...U, ...P },
    vertexShader: 'attribute vec2 auv; varying vec2 v; varying vec3 vWP,vWN; void main(){ v=auv; vec4 w=modelMatrix*vec4(position,1.); vWP=w.xyz; vWN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 v; varying vec3 vWP,vWN; uniform vec4 uMass,uWi,uWz,uWi2; uniform vec2 uWo; uniform float uNass,uFl,uSeit; uniform float uTime,uNight,uCloud,uWolkF,uWolkAn,uCity; uniform vec3 uZen,uHor,uGndC,uSunDir,uSunCol; uniform sampler2D uWolk,uWolk2;
      float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 p=(v-.5)*uMass.xy, h=uMass.xy*.5-uMass.z; vec2 d=abs(p)-h+uMass.w; float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-uMass.w, aa=fwidth(sd)+1e-5;
        vec3 c=vec3(0.); float a=0.; vec3 vd=normalize(cameraPosition-vWP),n=normalize(vWN); if(dot(n,vd)<0.) n=-n;
        // Reflex und leichter Schleier gegen die Sonne
        float so=pow(max(dot(-vd,uSunDir),0.),24.); a=.02+.10*so*(1.-uNight); c=mix(uHor*.5,uSunCol*.6,so);
        float top=uSeit>.5?0.:smoothstep(uMass.y*.5-.30,uMass.y*.5-.02,p.y); a=max(a,top*.42); c=mix(c,vec3(.015,.045,.055),top*.9);
        if(uNass>.01){ // Tropfen in drei Größen; nach dem Wischen entstehen sie neu
          float seit=99.; if(uSeit<.5&&uWi.w>.5) for(int j=0;j<2;j++){ vec4 W=j==0?uWi:uWi2; if(j==1&&uWi2.w<.5) break; vec2 w=p-W.xy; float r=length(w),phi=(atan(w.x,w.y)-uWo.x)*uWo.y; if(r<W.z&&r>W.z*.16&&abs(phi)<uWz.z){ float k=(phi/uWz.z+1.)*.5; float t=uWz.x; float hin=k*uWz.y,ruck=(2.-k)*uWz.y; seit=min(seit,t>=ruck?t-ruck:t>=hin?t-hin:t+uWz.w-ruck); } }
          for(int i=0;i<3;i++){ float g=i==0?26.:i==1?48.:90.; vec2 q=p*g; q.y+=uTime*(i==0?.10:.0)*g*.06; vec2 id=floor(q),f=fract(q)-.5; float z=h21(id+float(i)*17.3),z2=h21(id*1.7+5.1); float alt=fract(z2+uTime*.03*(1.+z)); float da=step(1.-uNass*(i==2?.75:.42),z)*smoothstep(0.,1.4+z*3.5,seit)*(uSeit>.5||uWi.w<.5?1.:1.); float rad=(.16+.26*z2)*sqrt(alt)*(1.-smoothstep(.93,1.,alt)); vec2 o=(vec2(z2,fract(z*91.7))-.5)*.4; vec2 e=f-o; e.x*=1.+.25*z; float l=length(e); float m=smoothstep(rad,rad*.72,l)*da; if(m>.01){ vec2 nn=e/max(rad,.01); vec3 rt=normalize(-vd+vec3(0.,1.,0.)*(-nn.y)*1.1+cross(vd,vec3(0.,1.,0.))*nn.x*1.1); float hh=clamp(rt.y*1.6+.45,0.,1.); vec3 li=mix(uGndC*.55,mix(uHor,uZen,.35),smoothstep(.25,.75,hh)); li*=.72+.5*smoothstep(.2,-.7,nn.y); float ran=smoothstep(.55,1.,l/max(rad,.01)); c=mix(c,li*(1.-ran*.55),m); a=max(a,m*(.42+.38*ran)); } }
          float film=uNass*.10*smoothstep(0.,2.5,seit); a=max(a,film); }
        float rand=smoothstep(-aa,aa,sd); rand=max(rand,smoothstep(-.03,0.,sd)*.55); c=mix(c,vec3(.006),rand); a=max(a,rand);
        gl_FragColor=vec4(c,clamp(a,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  m.P = P; return m;
}
void clamp; void lerp;
