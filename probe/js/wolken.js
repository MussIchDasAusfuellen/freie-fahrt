// Raumwolken: Der Himmel wird in Kacheln über viele Bilder neu berechnet (Strahl durch eine 3D-Wolkenschicht) und weich überblendet.
import * as THREE from './three.js';
import { U } from './material.js';
import { load } from './daten.js';

export class Wolken {
  static async neu(r, q) { try { return new Wolken(r, q, await load('himmel/rausch.bin', 'buf')); } catch (e) { console.warn('Wolken fehlen:', e.message); return null; } }
  constructor(r, q, buf) {
    this.r = r; this.S = q.wolk; this.K = q.wolkK || 10; const t = this.t3 = new THREE.Data3DTexture(new Uint8Array(buf), 64, 64, 64); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    this.rt = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(this.S, this.S, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }));
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { n3: { value: t }, sun: { value: new THREE.Vector3(0, 1, 0) }, cl: { value: 0.3 }, zeit: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `precision highp sampler3D; uniform sampler3D n3; uniform vec3 sun; uniform float cl,zeit; varying vec2 v;
      const float Y0=1300.,Y1=3100.; float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float form(vec3 p,float fein){ float h=(p.y-Y0)/(Y1-Y0); if(h<0.||h>1.) return 0.; vec2 w=vec2(zeit*9.,zeit*3.5); vec3 q=p; q.xz+=w; float g=textureLod(n3,vec3(q.xz*.0000205,.37),0.).r*.42+textureLod(n3,vec3(q.xz*.000105,.71),0.).r*.58; float a0=.780-.285*cl; float cov=smoothstep(a0,a0+.085,g); if(cov<=0.) return 0.;
        float hp=mix(.34,1.,cov); float pr=smoothstep(0.,.07,h)*smoothstep(hp,hp*.35,h); float b=textureLod(n3,q*vec3(.00031,.00042,.00031),0.).r; float d=b-(1.-pr*mix(.50,.80,cov)); if(d<=0.) return 0.; d/=.42; if(fein>.5){ float e=textureLod(n3,q*vec3(.00150,.0017,.00150)+vec3(0.,-zeit*.0012,0.),0.).g; d-=(1.-e)*.42*(1.-d*.55); float e2=textureLod(n3,q*.0052,0.).g; d-=(1.-e2)*.12; } return max(d,0.); }
      float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(k*sqrt(k)*12.566); }
      void main(){ float r2=dot(v,v); if(r2>1.06){ gl_FragColor=vec4(0.,0.,0.,1.); return; } vec3 d=vec3(2.*v.x,1.-r2,2.*v.y)/(1.+r2); d=normalize(vec3(d.x,max(d.y,.012),d.z)); float R=6.371e6*.35; // stärker gekrümmt: Wolken sinken zum Horizont
        float b=R*d.y, t0=-b+sqrt(b*b+2.*R*Y0+Y0*Y0), t1=-b+sqrt(b*b+2.*R*Y1+Y1*Y1); float L=min(t1-t0,14000.); const int N=NSTEP; float st=L*1.6/float(N), t=t0+st*h21(gl_FragCoord.xy), te=t0+L; float gr=1.; float T=1.,S=0.,A=0.,Dm=0.; float c=dot(d,sun), ph=hg(c,.62)*.62+hg(c,-.18)*.38+hg(c,.90)*.05; vec3 sd=normalize(vec3(sun.x,max(sun.y,.10),sun.z));
        for(int i=0;i<N;i++){ if(t>te) break; vec3 p=d*t; float y=sqrt(dot(p.xz,p.xz)+(p.y+R)*(p.y+R))-R; p.y=y; if(gr>.5){ if(form(p,0.)>0.){ gr=0.; t-=st*1.2; } else { t+=st*2.; continue; } p=d*t; y=sqrt(dot(p.xz,p.xz)+(p.y+R)*(p.y+R))-R; p.y=y; } float dn=form(p,1.); if(dn<=.001){ gr+=.17; } else { gr=0.; float ld=0.; for(int k=0;k<5;k++){ float s=60.*pow(1.95,float(k)); ld+=form(p+sd*s,k<2?1.:0.)*s*.95; } float ex=dn*.0125; float od=ld*.0125; float li=exp(-od)+.42*exp(-od*.24)+.13*exp(-od*.06); li*=1.-.55*exp(-(od+dn*2.2)*2.); float h=clamp((y-Y0)/(Y1-Y0),0.,1.); float al=1.-exp(-ex*st); S+=T*al*li*(ph*7.2+.17); A+=T*al*(.30+.85*pow(h,.6))*(.55+.45*exp(-dn*1.5)); Dm+=T*al*t; T*=1.-al; if(T<.012) break; } t+=st*mix(.55,1.,smoothstep(3000.,20000.,t)); }
        float a=1.-T; gl_FragColor=vec4(sqrt(clamp(S/max(a,.001)/3.2,0.,1.)),A/max(a,.001),clamp(Dm/max(a,.001)/40000.,0.,1.),a); }`.replace('NSTEP', String(q.wolkN || 60)) });
    this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.sc.add(this.q); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.i = 0; this.a = 0; this.zeit = Math.random() * 400; U.uWolk.value = this.rt[0].texture; U.uWolk2.value = this.rt[0].texture;
  }
  kachel(i, z) { const r = this.r, K = this.K, s = this.S / K, x = i % K, y = i / K | 0, c = Math.hypot(Math.max(0, Math.abs(x + 0.5 - K / 2) - 0.5), Math.max(0, Math.abs(y + 0.5 - K / 2) - 0.5)) > K / 2; if (c) return false; const ac = r.autoClear; r.autoClear = false; z.scissorTest = true; z.scissor.set(Math.floor(x * s), Math.floor(y * s), Math.ceil(s), Math.ceil(s)); r.setRenderTarget(z); r.render(this.sc, this.c); r.setRenderTarget(null); r.autoClear = ac; return true; }
  alle(sky) { this.stand(sky); for (const z of [this.rt[0]]) for (let i = 0; i < this.K * this.K; i++) this.kachel(i, z); U.uWolk.value = U.uWolk2.value = this.rt[0].texture; U.uWolkF.value = 0; this.a = 0; this.b = 0; this.i = 0; this.cl0 = this.m.uniforms.cl.value; }
  stand(sky) { const u = this.m.uniforms; u.sun.value.copy(U.uSunDir.value); u.cl.value = sky.cur.cloud; u.zeit.value = this.zeit; }
  update(dt, sky) { // je Bild eine Kachel; ist die Karte fertig, wird zur neuen übergeblendet
    this.zeit += dt; if (!this.da) { this.da = true; this.alle(sky); return; } const n = this.K * this.K, w = 3 - (this.a === this.b ? 0 : 0); if (this.i === 0) { this.z = [0, 1, 2].find(k => k !== this.a && k !== this.b); this.stand(sky); }
    let k = 0; while (this.i < n && k < 4) { if (this.kachel(this.i++, this.rt[this.z])) break; k++; }
    U.uWolkF.value = Math.min(1, U.uWolkF.value + 1 / (n * 0.76)); if (this.i >= n) { this.a = this.b; this.b = this.z; this.i = 0; U.uWolk.value = this.rt[this.a].texture; U.uWolk2.value = this.rt[this.b].texture; U.uWolkF.value = 0; }
  }
}
