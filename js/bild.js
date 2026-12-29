// Bildaufbau: Spiegelungswürfel für den Lack, Überstrahlen heller Stellen, Farbabstimmung.
import * as THREE from './three.js';
import { U } from './material.js';

export class Bild {
  constructor(r, scene, q) {
    this.r = r; this.s = scene; this.q = q; const ok = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'), hf = ok ? THREE.HalfFloatType : THREE.UnsignedByteType; this.hf = hf; this.f = 0;
    if (q.shadow) { r.shadowMap.autoUpdate = false; }
    if (q.env) { this.cube = new THREE.WebGLCubeRenderTarget(q.env, { type: hf, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.cc = new THREE.CubeCamera(0.4, 900, this.cube); this.cc.coordinateSystem = null; this.leer = new THREE.WebGLCubeRenderTarget(1).texture; U.uEnv.value = this.leer; U.uEnvMip.value = Math.log2(q.env); }
    this.post = q.post && ok ? 1 : 0; if (this.post) this.aufbau();
  }
  umgebung(model, p) { // je Bild eine Würfelseite, Fahrzeug ausgeblendet
    if (!this.cube) return; const c = this.cc, r = this.r; if (!this.init) { c.position.set(p.x, p.y, p.z); c.updateMatrixWorld(); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); }
    const n = this.init ? 1 : 6; if (this.init && this.q.env < 100 && this.f++ % 2) return; const v = model.root.visible, tm = r.toneMapping; model.root.visible = false; r.toneMapping = THREE.NoToneMapping; U.uEnv.value = this.leer; U.uEnvOn.value = 0; for (let i = 0; i < n; i++) { const k = this.face = ((this.face || 0) + 1) % 6; if (k === 0 || !this.init) c.position.set(p.x, p.y + 0.35, p.z); c.updateMatrixWorld(true); this.cube.texture.generateMipmaps = k === 5 || !this.init && i === n - 1; r.setRenderTarget(this.cube, k); r.render(this.s, c.children[k]); } r.setRenderTarget(null); r.toneMapping = tm; model.root.visible = v; this.init = true; U.uEnv.value = this.cube.texture; U.uEnvOn.value = 1;
  }
  aufbau() {
    const o = { type: this.hf, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: 4 }); this.b = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.u = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    const V = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', M = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;\n' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.mD = M('uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.); vec3 s=min(texture2D(t,v+o*px).rgb,vec3(24.)); if(th>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(th*.75,th*2.2,l); float k=1./(1.+l); c+=s*k; w+=k; } else { c+=s; w+=1.; } } gl_FragColor=vec4(c/w,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.mU = M('uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=texture2D(t,v).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.); c+=texture2D(t,v+o*px).rgb*2.; } c/=12.; gl_FragColor=vec4(c*.9+texture2D(b,v).rgb,1.); }', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
    this.mF = M(`uniform sampler2D t,b; uniform float ex,bl,ti; uniform vec2 px;
      vec3 rr(vec3 v){ vec3 a=v*(v+.0245786)-.000090537; vec3 b=v*(.983729*v+.4329510)+.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c*=ex/.6; return clamp(O*rr(I*c),0.,1.); }
      void main(){ vec3 c=texture2D(t,v).rgb; vec3 g=texture2D(b,v).rgb; c+=g*bl; vec2 q=v-.5; c*=1.-dot(q,q)*.42; c=aces(max(c,0.)); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.10); c=mix(c,c*c*(3.-2.*c),.06); c=mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308))); float n=fract(sin(dot(gl_FragCoord.xy+ti,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)/170.,1.); }`, { t: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: 0.1 }, ti: { value: 0 }, px: { value: new THREE.Vector2() } });
    this.qs = new THREE.Scene(); this.qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mF); this.qm.frustumCulled = false; this.qs.add(this.qm); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.groesse();
  }
  groesse() { if (!this.post) return; const s = this.r.getDrawingBufferSize(new THREE.Vector2()); if (s.x === this.W && s.y === this.H) return; this.W = s.x; this.H = s.y; this.rt.setSize(s.x, s.y); let w = s.x, h = s.y; this.b.forEach((t, i) => { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); t.setSize(w, h); if (i < 4) this.u[i].setSize(w, h); }); }
  durch(m, z) { this.qm.material = m; this.r.setRenderTarget(z); this.r.render(this.qs, this.qc); }
  render(cam, sky) {
    const r = this.r; if (this.q.shadow) r.shadowMap.needsUpdate = true; if (!this.post) { r.render(this.s, cam); return; }
    const a = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.rt); r.render(this.s, cam); const ex = r.toneMappingExposure; let src = this.rt.texture, w = this.W, h = this.H;
    this.b.forEach((t, i) => { this.mD.uniforms.t.value = src; this.mD.uniforms.px.value.set(0.5 / w * 1.5, 0.5 / h * 1.5); this.mD.uniforms.th.value = i ? 0 : 1.15 / ex; this.durch(this.mD, t); src = t.texture; w = t.width; h = t.height; });
    for (let i = 3; i >= 0; i--) { this.mU.uniforms.t.value = src; this.mU.uniforms.b.value = this.b[i].texture; this.mU.uniforms.px.value.set(1 / w, 1 / h); this.durch(this.mU, this.u[i]); src = this.u[i].texture; w = this.u[i].width; h = this.u[i].height; }
    const F = this.mF.uniforms; F.t.value = this.rt.texture; F.b.value = src; F.ex.value = ex; F.bl.value = 0.05 + 0.10 * sky.dark; F.ti.value = (F.ti.value + 1.7) % 61; this.durch(this.mF, null); r.toneMapping = a;
  }
}
