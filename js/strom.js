// Werte, die sich im Spiel ständig ändern (Lage von Verkehr, Fußgängern, Partikeln, Bäumen, Gras), stehen in kleinen Texturen
// statt in Vertexpuffern: Ein geänderter Puffer hält Grafiktreiber und Grafikchip an, eine Textur wird nebenbei nachgereicht.
import * as THREE from './three.js';

const B = 512; // Texel je Zeile
export class Strom {
  constructor(texel) { this.u = { value: null }; if (texel) this.gross(texel); }
  gross(texel) { this.h = Math.ceil(texel / B); this.a = new Float32Array(this.h * B * 4); this.n = 0; const t = this.t = new THREE.DataTexture(this.a, B, this.h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; this.u.value = t; }
  platz(n) { const o = this.n; this.n += n; if (this.n > this.h * B) throw new Error('Strom zu klein: ' + this.n); return o; }
  hoch(n = this.n) { if (this.fertig) this.t.image = { data: this.a, width: B, height: Math.max(1, Math.min(this.h, Math.ceil(n / B))) }; else this.t.onUpdate = () => { this.fertig = true; this.t.onUpdate = null; }; this.t.needsUpdate = true; }
}
export const DYN = new Strom(16 * B); // alles, was jedes Bild neu kommt

const KOPF = '#define instanceMatrix iM\n#define instanceColor iK\nuniform highp sampler2D uDyn; attribute float iB; mat4 iM; vec3 iK; vec4 dT(int i){ return texelFetch(uDyn,ivec2(i&511,i>>9),0); }\n';
// Lage in vier Texeln, deren vierte Werte (dW) für anderes frei sind
export const LAGE = 'int i0=int(iB+.5); vec4 d0=dT(i0),d1=dT(i0+1),d2=dT(i0+2),d3=dT(i0+3); iM=mat4(vec4(d0.xyz,0.),vec4(d1.xyz,0.),vec4(d2.xyz,0.),vec4(d3.xyz,1.)); vec4 dW=vec4(d0.w,d1.w,d2.w,d3.w); iK=dW.xyz;';
export function einbau(s, S, decl = '', code = LAGE) { s.uniforms.uDyn = S.u; s.vertexShader = KOPF + decl + s.vertexShader.replace('void main() {', 'void main() {\n' + code); }
export function stromMat(m, S, decl, code) { const f = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { f.call(m, s, r); einbau(s, S, decl, code); }; m.customProgramCacheKey = () => 'st' + (code ? code.length : 0) + k.call(m); return m; }
// Verkehrsfahrzeug: 7 Texel (Lage, Farbe, Raddrehung | Lichter | Beule | Lenkung)
export const WAGEN = LAGE + ' iCol=iK; iLt=dT(i0+4); iHit=dT(i0+5); iWh=vec2(d3.w,dT(i0+6).x);';
// Baum: ein Texel (Ort, Größe in 1/200 und Zufallswert); Drehung, Streckung und Farbton folgen aus dem Zufallswert
export const BAUM = new Strom(0), BAUMLAGE = 'vec4 d0=dT(int(iB+.5)); float bv=fract(d0.w)/.99,bs=floor(d0.w)*.005,bc=cos(bv*40.)*bs,bt=sin(bv*40.)*bs,bw=fract(bv*7.3); iM=mat4(vec4(bc,0.,-bt,0.),vec4(0.,bs*(.9+bv*.25),0.,0.),vec4(bt,0.,bc,0.),vec4(d0.xyz,1.)); iK=vec3(.78+bw*.26,.86+bv*.18,.80+bw*.14);';
let TM = null; const tiefe = () => TM || (TM = stromMat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), DYN));

// Instanzen mit fester Nummer je Stück; T Texel je Stück im Strom S ab Platz o. m.dat: Teil des Stroms dieser Instanzen
export function stromNetz(g, mat, N, T, S = DYN, tief = tiefe()) {
  const m = new THREE.InstancedMesh(g, mat, 1), o = S.platz(N * T); return nummern(m, g, N, i => o + i * T, S, o, T, tief);
}
export function nummern(m, g, N, f, S, o, T, tief) { const b = new Float32Array(N); for (let i = 0; i < N; i++) b[i] = f(i); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 1)); m.dat = S.a.subarray(o * 4, (o + N * T) * 4); m.T4 = T * 4; m.N = N; m.frustumCulled = false; m.count = 0; if (tief) m.customDepthMaterial = tief; return m; }
