// Materialien: gemeinsame Shader-Bausteine für Himmelsspiegelung, Nässe, Schnee, Laternenlicht und Fensterlicht.
import * as THREE from './three.js';
import { SCHNEE_GLSL, SAND_GLSL } from './gebiete.js';
import { LI, DI, detTable } from './textures.js';
import { ORT, HALF, XR, WB, NX, NC } from './world.js';
const IN = `vWP.x>-${HALF}.&&vWP.x<${XR}.&&abs(vWP.z)<${HALF}.`, FLAECHE = `vec2(${WB}.,${2 * HALF}.)`; // Kartenrechteck
import { FAS_V, FAS_VM, FAS_F, tabelle } from './fassade.js';
import { DYN, BAUM, BAUMLAGE, WAGEN, stromMat } from './strom.js';

export const U = {
  uAtlas: { value: null }, uDet: { value: null }, uTab: { value: null }, uOrtho: { value: null }, uKl: { value: null }, uDop: { value: null }, uDopA: { value: new THREE.Vector4(0, 0, 1, 0) }, uDopM: { value: new THREE.Vector3(0, 0, 0) }, uEnv: { value: null }, uEnvOn: { value: 0 }, uEnvMip: { value: 6 }, uWet: { value: 0 }, uSnow: { value: 0 }, uIce: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uWinLit: { value: 0.4 }, uRain: { value: 0 },
  uZen: { value: new THREE.Color(0.2, 0.4, 0.8) }, uHor: { value: new THREE.Color(0.7, 0.8, 0.9) }, uGndC: { value: new THREE.Color(0.2, 0.2, 0.18) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uCity: { value: 0 }, uWin: { value: new THREE.Vector4(0, 0, 0, 0) }, uMask: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(NX * NC), NX, NC, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; })() }, uCloud: { value: 0.3 }, uStu: { value: new THREE.Vector2(48, 200) }, uLampK: { value: 0 }, uWolk: { value: null }, uWolk2: { value: null }, uWolkF: { value: 0 }, uWolkAn: { value: 0 }, uMip: { value: 0 },
};
export const LUFT = `vec3 luft(vec3 c){ c=pow(c,vec3(1.32))*1.06*vec3(1.07,1.,.80); float l=dot(c,vec3(.3,.59,.11)); return max(mix(vec3(l),c,1.32),0.); }\n`; // Luftbild: Dunst herausrechnen, wärmer
export const COMMON = LUFT + /* glsl */`

uniform float uWet,uSnow,uIce,uNight,uTime,uWinLit,uCity,uCloud,uRain,uLampK; uniform vec3 uZen,uHor,uGndC,uSunDir,uSunCol; uniform vec4 uWin; uniform sampler2D uMask; uniform vec2 uStu;
uniform float uMip; uniform sampler2D uDop; uniform vec4 uDopA; uniform vec3 uDopM;
vec4 fein(vec2 p){ vec4 c=texture(uDop,(p-uDopA.xy)*uDopA.z); vec2 d=abs(p-uDopM.xy); c.rgb/=max(c.a,.01); c.a=smoothstep(.5,.96,c.a)*uDopM.z*smoothstep(uDopA.w,uDopA.w*.84,max(d.x,d.y)); return c; } // feines Luftbild rund um das Fahrzeug
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
${ORT ? '' : SCHNEE_GLSL + SAND_GLSL}uniform sampler2D uWolk,uWolk2; uniform float uWolkF,uWolkAn;
vec4 wk(vec2 p){ return mix(textureLod(uWolk,p,0.),textureLod(uWolk2,p,0.),uWolkF); }
vec4 wolken(vec3 d){ vec2 p=d.xz/(1.+max(d.y,0.))*.5+.5;
#ifdef FEINWOLK
 vec2 e=.62/vec2(textureSize(uWolk,0)); return (wk(p+e*vec2(1.,.4))+wk(p+e*vec2(-.4,1.))+wk(p+e*vec2(-1.,-.4))+wk(p+e*vec2(.4,-1.)))*.25;
#else
 return wk(p);
#endif
}
vec3 wolkMix(vec3 c,vec3 d,vec3 sonne){ if(uWolkAn<.5||d.y<=.004) return c; vec4 w=wolken(d); float a=w.a*smoothstep(.004,.07,d.y); vec3 amb=uZen*.52+uHor*.62; vec3 k=sonne*w.r*w.r*3.2+amb*w.g*mix(1.,.62,smoothstep(.6,1.,uCloud)); float ds=w.b*40000.; k=mix(k,uHor*1.02,1.-exp(-ds*.000042)); return mix(c,k,a); }
vec3 skyEnv(vec3 d,float r){
  float h=d.y; vec3 c=mix(uHor,uZen,pow(clamp(h,0.,1.),.5)); if(r<.25) c=wolkMix(c,d,uSunCol*.42);
  float az=atan(d.z,d.x)*6.; float b=.05+.26*h21(vec2(floor(az),3.))*uCity+.035*vns(vec2(az*2.,1.)); // Umriss von Häusern und Bäumen am Horizont
  vec3 g=uGndC; c=mix(mix(uHor*.32,uGndC*.9,.5)+vec3(1.,.72,.4)*uNight*uCity*.16*step(.55,h21(floor(vec2(az*9.,h*60.))))*smoothstep(.5,.1,length(fract(vec2(az*9.,h*60.))-.5))*smoothstep(.12,.03,r),c,smoothstep(b-.012-r*.25,b+.012+r*.25,h));
  c=mix(c,g,smoothstep(.02+r*.2,-.06-r*.3,h)); return c; }
`;
const VDECL = `attribute vec2 auv; attribute vec4 tint; attribute vec4 aux; varying vec2 vAuv; varying vec4 vTint; flat varying vec4 vAux; varying vec3 vWP; varying vec3 vWN;\n`;
const FDECL = `uniform sampler2DArray uAtlas; uniform sampler2D uOrtho; varying vec2 vAuv; varying vec4 vTint; flat varying vec4 vAux; varying vec3 vWP; varying vec3 vWN;\n`;
const ENV = `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular )
{ vec3 rW=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); radiance+=skyEnv(rW,material.roughness)*uEnvK; }
#endif`;

// Relief und Körnung aus dem Detailstapel; liefert vN2 (Weltnormale) und dL (Helligkeit)
const DETAIL = `
uniform sampler2DArray uDet;
vec3 detN(vec4 t,float k,vec3 N,vec3 T,vec3 B){ vec2 q=(t.rg*2.-1.)*k; return normalize(N+T*q.x+B*q.y); }
`;
const DETMAP = `
    vec3 vN2=normalize(vWN); float dLu=1.,dAo=1.; { vec3 dt=vDt; float ds=length(vWP-cameraPosition),df=clamp(1.25-ds*.014,0.,1.);
      if(dt.z>0.){ vec3 T,B; vec2 q; if(dt.y<0.){ q=vAuv; vec3 p1=dFdx(vWP),p2=dFdy(vWP); vec2 u1=dFdx(vAuv),u2=dFdy(vAuv); float sg=sign(u1.x*u2.y-u2.x*u1.y); T=normalize(p1*u2.y-p2*u1.y+1e-7)*sg; B=normalize(p1*u2.x-p2*u1.x+1e-7)*sg; }
        else if(abs(vN2.y)>.55){ q=vWP.xz*dt.y; T=vec3(1.,0.,0.); B=vec3(0.,0.,-1.); } else { vec2 h=normalize(vN2.xz+1e-5); q=vec2(dot(vWP.xz,vec2(-h.y,h.x)),-vWP.y)*dt.y; T=vec3(-h.y,0.,h.x); B=vec3(0.,1.,0.); }
        vec4 dd=texture(uDet,vec3(q,dt.x),uMip); vN2=detN(dd,dt.z*df,vN2,T,B); dLu=mix(1.,dd.b*2.,.75*df); dAo=mix(1.,.55+.45*dd.a,df); } }`;

// Dunst: zum Boden hin dichter, ferne Flächen bläulich, zur Sonne hin warm
const DUNST = `#ifdef USE_FOG
  { vec3 dv=vWP-cameraPosition; float dl=length(dv); dv/=max(dl,.01); float fo=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); float weit=(1.-exp(-dl*.00011))*.55*(1.-uCloud*.35)*(1.-uNight); float so=pow(max(dot(dv,uSunDir),0.),6.); vec3 lf=mix(fogColor*vec3(.80,.92,1.10),uSunCol*.24+fogColor*.72,so*.65); gl_FragColor.rgb=mix(gl_FragColor.rgb,lf,weit); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uSunCol*.25+fogColor*.8,so*.5*(1.-uNight)),fo); }
#endif`;

export function base(mat, o) {
  mat.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k]; s.uniforms.uEnvK = { value: 1 };
    const V = o.vert || VDECL, F = o.frag || FDECL;
    s.vertexShader = V + (o.vcommon || '') + s.vertexShader.replace('#include <project_vertex>', (o.vpre || '') + '#include <project_vertex>\n' + (o.vmain || 'vAuv=auv; vTint=tint; vAux=aux; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);'));
    if (o.vbegin) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vbegin);
    s.fragmentShader = F + 'uniform float uEnvK;\n' + COMMON + (o.det ? DETAIL : '') + (o.fcommon || '') + s.fragmentShader
      .replace('#include <map_fragment>', o.map)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=rgh;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (o.metal || ''))
      .replace('#include <emissivemap_fragment>', o.emi || '')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || ''))
      .replace('#include <lights_fragment_maps>', ENV).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (o.licht || ''));
    if (s.fragmentShader.includes('#include <fog_fragment>')) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', DUNST);
    if (o.id) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=' + o.id + ';');
    if (o.after) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', o.after + '\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => o.key + (mat.isMeshLambertMaterial ? 'L' : 'S'); mat.userData.rang = RANG[o.key.slice(0, 2)] ?? 4; return mat;
}
// Zeichenreihenfolge: was vorn steht und viel verdeckt, kommt zuerst; große Flächen, die meist verdeckt sind, zuletzt
const RANG = { au: 0, pt: 0, st: 2, fg: 3, lf: 4, gr: 5, fn: 6, te: 8, fa: 9, lr: 10, ft: 11 };
export const reihe = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material.userData.rang ?? 5) - (b.material.userData.rang ?? 5) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
const Std = (hi, p) => hi ? new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...p }) : new THREE.MeshLambertMaterial(p);

// Wetter auf Bodenflächen; road > 0.5: Fahrbahn
const WETTER0 = `
  float up=smoothstep(.4,.8,vWN.y); float pn=vns(vWP.xz*.35)*.65+vns(vWP.xz*1.7)*.35; float pud=0.;
  if(uWet>0.){ float w=uWet*up; diffuseColor.rgb*=mix(1.,road>.5?.52:.72,w); rgh=mix(rgh,road>.5?.30:.62,w); if(road>.5){ pud=smoothstep(.60,.72,pn)*w; rgh=mix(rgh,.04,pud); diffuseColor.rgb*=1.-pud*.55; } }
  if(uSnow>0.){ float cv=uSnow*1.5-(road>.5?.55:.12); float sn=up*smoothstep(0.,.35,cv+(pn-.5)*.9)*(road>.5?.50+.34*pn:1.); vec3 sc=vec3(.80,.85,.91)*(.86+.2*pn)*SK; if(road>.5) sc=mix(sc,vec3(.52,.54,.57),.45*vns(vWP.xz*vec2(.9,.9)+7.)); diffuseColor.rgb=mix(diffuseColor.rgb,sc,sn*.96); rgh=mix(rgh,.72,sn); }
  if(uIce>0.&&road>.5){ float ic=uIce*up; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.46,.52),ic*(.25+.35*pn)); rgh=mix(rgh,.07+.12*pn,ic); }
`;
// In Falkenstadt liegt oben in den Bergen und im Skigebiet immer Schnee (TR: im Tunnel bleibt es trocken)
const WEATHER = ORT ? WETTER0.replace('*SK', '') : 'float hS=bergS(vWP)*TR, snw=max(uSnow,hS*(road>.5?.43:1.)); ' + WETTER0.replaceAll('uSnow', 'snw').replace('SK', 'mix(1.,.74+.20*vns(vWP.xz*.045),hS)');
// Flurstücke wie in world.js field(): je Bildpunkt gerechnet, damit Feldränder gerade laufen. Ergebnis: Art, Zufall, Abstand zum Rand
const FLUR = `
float noiseJ(vec2 p){ ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i),u=f*f*f*(f*(f*6.-15.)+10.); vec4 r; for(int k=0;k<4;k++){ ivec2 q=i+ivec2(k&1,k>>1); uint h=uint(q.x)*374761393u+uint(q.y)*668265263u; h=(h^(h>>13))*1274126177u; float a=float((h^(h>>16))&63u)*.0490873852; vec2 d=f-vec2(k&1,k>>1); r[k]=cos(a)*d.x+sin(a)*d.y; } return mix(mix(r.x,r.y,u.x),mix(r.z,r.w,u.x),u.y)*1.5; }
float hashJ(ivec2 q){ uint h=uint(q.x)*374761393u+uint(q.y)*668265263u; h=(h^(h>>13))*1274126177u; return float(h^(h>>16))/4294967296.; }
vec4 flur(vec2 p,out vec2 lok){ vec2 u=p+40.*vec2(noiseJ(p/300.),noiseJ(vec2(p.x/300.+9.,p.y/300.))); vec2 m=vec2(u.x*.939373-u.y*.342898,u.x*.342898+u.y*.939373),g=m/vec2(210.,130.),c=floor(g),f=g-c; lok=m; float h=hashJ(ivec2(c)); return vec4(h<.5?0.:h<.7?1.:h<.91?2.:3.,hashJ(ivec2(c)+ivec2(91,0)),min(min(f.x,1.-f.x)*210.,min(f.y,1.-f.y)*130.),h); }
`;
const LAMP = `totalEmissiveRadiance+=diffuseColor.rgb*vTint.a*uNight*vec3(1.25,.90,.55)*2.3;`;

// Echte Dachfläche aus dem Luftbild: Sonnenstand der Aufnahme herausgerechnet, Ziegelrelief bleibt erhalten
const DACH = `if(abs(vAux.z-5.)<.5){ vec4 fo=fein(vWP.xz); if(fo.a>.004){ vec3 l=fo.rgb*vec3(1.05,1.,.90)/clamp(.385+.652*vWN.y-.400*vWN.x+.519*vWN.z,.42,1.6); l.g=max(l.g,min(l.r,l.b)*.98); l=pow(l,vec3(1.15))*1.12; float m=dot(l,vec3(.3,.59,.11)); l=max(mix(vec3(m),l,1.25),0.); l*=(min(m,.34)+max(m-.34,0.)*.38)/max(m,.01); vec3 zm=textureLod(uAtlas,vec3(vAuv,vAux.x),7.).rgb; float td=dot(tx.rgb,vec3(.333))/max(dot(zm,vec3(.333)),.02); float pv=smoothstep(1.02,1.35,l.b/max(l.r,.008))*(1.-smoothstep(.09,.20,m)); diffuseColor.rgb=mix(diffuseColor.rgb,l*mix(clamp(mix(1.,td,.75),.5,1.55),1.,pv),fo.a); rgh=mix(rgh,.30,pv*fo.a); } }`;

export function makeMaterials(hi, det) {
  const M = {}; det = hi && det; U.uTab.value = tabelle(detTable());
  const staticMap = `
    float trocken=1.-step(8.5,vAux.z)*step(vAux.z,9.5), wetT=uWet*trocken, snoT=uSnow*trocken, eisT=uIce*trocken; // im Tunnel bleibt es trocken
    vec4 tx=texture(uAtlas,vec3(vAuv,vAux.x),uMip); float glass=1.-tx.a; float road=mod(vAux.w,2.); float rgh=.88;
    ${det ? DETMAP + ' tx.rgb*=mix(dLu*dAo,1.,glass);' + (ORT ? ` { float gl=step(abs(vAux.x-${LI.gras}.),.1)+step(abs(vAux.x-${LI.wiese}.),.1); if(gl>.5){ vec3 oo=luft(textureLod(uOrtho,(vWP.xz+${HALF}.)/${FLAECHE},2.5).rgb); float ol=dot(oo,vec3(.3,.59,.11)); ol=mix(ol,.105,.55); oo=mix(oo,vec3(.100,.135,.038)*ol/.115,.62); tx.rgb=mix(tx.rgb,oo*clamp(dot(tx.rgb,vec3(.33))/.085,.6,1.3)*.86,.8); } }` : '') + ' vN2=normalize(mix(vN2,vWN,glass)); if(road>.5&&road<1.5){ float mv=vns(vWP.xz*.07)*.6+vns(vWP.xz*.31)*.4; float ri=vns(vWP.xz*.9)*.6+vns(vWP.xz*2.9)*.4; tx.rgb=mix(tx.rgb,vec3(dot(tx.rgb,vec3(.33))),.6)*(1.12+.46*mv)*(.93+.14*ri)*vec3(1.02,1.,.97); rgh=.90-.16*dLu-.08*mv; }' : ''}
    diffuseColor.rgb*=tx.rgb*mix(vTint.rgb,vec3(1.),glass); rgh=mix(rgh,.07,glass); ${det ? `{ vec3 fT=normalize(vec3(-vWN.z,0.,vWN.x)+1e-6); float fs=dFdx(vAuv.x)*dot(dFdx(vWP),fT)+dFdy(vAuv.x)*dot(dFdy(vWP),fT); vec2 fw=fwidth(vAuv);
      if(abs(vWN.y)<.3){ float wn=vns(vWP.xz*.31+vWP.y*.23)*.6+vns(vec2(dot(vWP.xz,fT.xz)*1.9,vWP.y*.35))*.4; diffuseColor.rgb*=mix(1.,.80+.36*wn,step(${LI.fach}.-.5,vAux.x)*(1.-glass)); }
      if(vFk.w>0.&&abs(vWN.y)<.3){ float g0=glass; vec3 ww=vTint.rgb*.80*mix(1.,dLu,.5); if(max(fw.x,fw.y)*max(vFs.w,1.)<.095){ vec3 c=diffuseColor.rgb; fassade(c,rgh,vN2,ww,fs<0.?-1.:1.,fw); diffuseColor.rgb=c; float nk=1.-smoothstep(.045,.095,max(fw.x*max(vFs.w,1.),fw.y)); glass*=1.-nk; } } }` : ''} bool nas=abs(vAux.z-4.)<.5; ${ORT ? DACH : ''} if(nas){ float t=uTime*.7; vec2 q=vWP.xz; vec2 g=vec2(vns(q*2.3+vec2(t,t*.6))-vns(q*2.3+vec2(.35,0.)+vec2(t,t*.6)),vns(q*2.3+vec2(t,t*.6))-vns(q*2.3+vec2(0.,.35)+vec2(t,t*.6)))+.5*vec2(vns(q*6.1-t)-vns(q*6.1+vec2(.3,0.)-t),vns(q*6.1-t)-vns(q*6.1+vec2(0.,.3)-t)); ${det ? 'vN2=normalize(vec3(g.x*.55,1.,g.y*.55));' : ''} diffuseColor.rgb=mix(vec3(.030,.040,.026),vec3(.075,.080,.050),vns(q*1.3)); glass=.0; rgh=.05; } if(vAux.w>1.5) rgh=mix(.42,.07,glass);
    ${WEATHER.replace('TR', 'trocken').replaceAll('uWet', 'wetT').replaceAll('uSnow', 'snoT').replaceAll('uIce', 'eisT')}
    #ifndef STANDARD
      diffuseColor.rgb+=glass*skyEnv(reflect(normalize(vWP-cameraPosition),vWN),.1)*.42*(1.-uNight*.7); if(road>.5) diffuseColor.rgb+=skyEnv(reflect(normalize(vWP-cameraPosition),vec3(0,1,0)),.2)*(wetT*.16+pud*.35)*up;
    #endif`;
  const staticEmi = `
    ${LAMP}
    if(vAux.z>.5&&vAux.z<1.5) totalEmissiveRadiance+=vec3(1.,.80,.52)*uNight*3.2; if(vAux.z>1.5&&vAux.z<2.5) totalEmissiveRadiance+=diffuseColor.rgb*.6*uNight; if(vAux.z>8.5&&vAux.z<9.5) totalEmissiveRadiance+=diffuseColor.rgb*.42; else if(vAux.z>9.5&&vAux.z<10.5) totalEmissiveRadiance+=vec3(1.,.90,.74)*2.6;
    if(glass>.3&&uNight>.01){ vec2 cl=floor(vAuv); float q=h21(cl+vAux.y*7.13); float on=vAux.z>3.5&&vAux.z<6.5?0.:vAux.z>2.5&&vAux.z<3.5?1.:step(1.-uWinLit,q); vec3 wc=mix(vec3(1.,.70,.38),vec3(.80,.90,1.),step(.72,fract(q*7.7))); vec2 f=fract(vAuv); totalEmissiveRadiance+=glass*on*wc*uNight*(.35+.75*fract(q*13.))*(.72+.5*vns(vAuv*vec2(5.,7.))*step(.25,f.y)); }`;
  const VS = 'vAuv=auv; vTint=tint; vAux=aux; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);';
  const so = { key: 'st' + (det ? 'd' : ''), det, ...(det ? { vert: VDECL + FAS_V, vmain: VS + FAS_VM, frag: FDECL + 'uniform samplerCube uEnv; uniform float uEnvOn;\n', fcommon: FAS_F, licht: 'reflectedLight.directDiffuse*=fSonne; reflectedLight.directSpecular*=fSonne;', after: 'if(road>.5&&wetT>.05&&uEnvOn>.5&&vWN.y>.8){ vec3 wv=normalize(vWP-cameraPosition); vec3 wn=normalize(vec3((vns(vWP.xz*5.+uTime*.6)-.5)*.05*(1.-pud*.7),1.,(vns(vWP.xz*5.+9.-uTime*.5)-.5)*.05*(1.-pud*.7))); vec3 wr=reflect(wv,wn); wr.y=abs(wr.y); float wf=.03+.97*pow(1.-max(-dot(wv,wn),0.),4.2); vec3 wc=textureLod(uEnv,vec3(-wr.x,wr.yz),mix(2.6,.3,pud)).rgb; outgoingLight+=wc*wf*wetT*(.45+.55*pud)*smoothstep(120.,30.,length(vWP-cameraPosition)); } outgoingLight=mix(outgoingLight,fL,fG);' } : {}), normal: det ? 'if(gl_FrontFacing) normal=normalize((viewMatrix*vec4(vN2,0.)).xyz);' : '', map: staticMap, emi: staticEmi, metal: 'metalnessFactor=glass*.62*(1.-road); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.58,.64),glass*.5*(1.-road)); roughnessFactor=rgh;' };
  M.world = base(Std(hi, {}), so);
  M.decal = base(Std(hi, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), so);
  M.dbl = base(Std(hi, { side: THREE.DoubleSide }), so);
  M.far = base(Std(false, {}), { key: 'fa', emi: staticEmi, metal: so.metal, det: false, normal: '', map: `if(uWin.z>0.&&${IN}&&texture2D(uMask,(vWP.xz+${HALF}.)/${FLAECHE}).r>.5) discard;` + staticMap.replace(DETMAP, '').replace(/vN2=normalize\(vec3\(g\.x[^;]*;/, '').replace(/ tx\.rgb\*=mix\(dLu.*/, '').replace(/\{ vec3 fT=[\s\S]*?bool nas=/, ' bool nas=') });
  M.fernN = base(Std(false, {}), { key: 'fn', emi: staticEmi, metal: so.metal, det: false, normal: '', map: `` + staticMap.replace(DETMAP, '').replace(/vN2=normalize\(vec3\(g\.x[^;]*;/, '').replace(/ tx\.rgb\*=mix\(dLu.*/, '').replace(/\{ vec3 fT=[\s\S]*?bool nas=/, ' bool nas=') });
  // Gelände: vier Gewichte (Gras, Feld, Wald, Fels)
  const T = `flat varying float vFL; varying vec4 vSp;\n`;
  const tSo = (k, l, sc, e = '') => det ? `{ vec4 z=texture(uDet,vec3(p*${sc},${DI[l]}.),uMip); tS+=vec4((z.rg*2.-1.),z.b*2.,z.a)*w.${k}; }` : '';
  const TDETAIL = det ? `vec4 tS=vec4(0.); ${tSo('x', 'gras', '.62')} ${tSo('y', 'acker', '.36')} ${tSo('z', 'wald', '.5')} if(w.w>.02) { vec4 z=texture(uDet,vec3(p*${ORT ? '.46' : '.25'},${ORT ? DI.pflaster : DI.fels}.),uMip); tS+=vec4((z.rg*2.-1.),z.b*2.,z.a)*w.w; } float tdf=clamp(1.3-length(vWP-cameraPosition)*.016,0.,1.); vN2=normalize(normalize(vWN)+vec3(tS.x,0.,-tS.y)*tdf*1.1); float tL=mix(1.,tS.z*(.5+.5*tS.w),tdf*.85);` : 'float tL=1.;';
  M.terrain = base(Std(hi, {}), {
    key: 'te' + (det ? 'd' : '') + (ORT ? 'o' : ''), det, fcommon: ORT ? '' : FLUR, vert: `attribute vec4 splat; attribute vec4 tint; attribute float fl; varying vec4 vTint; varying vec3 vWP; varying vec3 vWN;\n` + T, frag: `uniform sampler2DArray uAtlas; uniform sampler2D uOrtho; uniform sampler2D uKl; varying vec4 vTint; varying vec3 vWP; varying vec3 vWN; vec3 vN2;\n` + T,
    vmain: 'vTint=tint; vSp=splat; vFL=fl; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
    normal: det ? 'normal=normalize((viewMatrix*vec4(vN2,0.)).xyz);' : '',
    map: ORT ? `
    vec2 p=vWP.xz; vN2=normalize(vWN); float ds=length(vWP-cameraPosition); float e=vns(p*.55)*.5+vns(p*2.1)*.5; vec4 w=vec4(0.); vec4 v=vec4(0.); // w: Rasen, Acker/Saat, Wald, befestigt; v: Asphalt, Schotter, Sand, Kunststoff
    { vec2 g=(p+${HALF}.)*.5-.5+(vec2(vns(p*.9),vns(p*.9+31.))-.5)*.5; vec2 f=fract(g); ivec2 b=ivec2(floor(g)); for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); float a=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y); int c=int(texelFetch(uKl,clamp(b+o,ivec2(0),ivec2(${WB / 2 - 1},2047)),0).r*255.+.5)&15; if(c==1||c==2) w.y+=a; else if(c==3) w.z+=a; else if(c==4||c==11||c==7||c==9||c==10){ w.w+=a; if(c==11) v.x+=a; else if(c==7) v.y+=a; else if(c==9) v.z+=a; else if(c==10) v.w+=a; } else w.x+=a; } }
    v/=max(w.w,1e-3); w=pow(w,vec4(3.5)); w/=w.x+w.y+w.z+w.w+1e-4; ${TDETAIL}
    vec2 ou=(p+${HALF}.)/${FLAECHE}; vec3 c=luft(texture2D(uOrtho,ou).rgb), cb=luft(textureLod(uOrtho,ou,3.2).rgb); float nr=clamp(1.2-ds*.011,0.,1.), lb=dot(cb,vec3(.3,.59,.11)), cl=dot(c,vec3(.3,.59,.11));
    vec4 fo=fein(p); fo.g=max(fo.g,min(fo.r,fo.b)*.99); vec3 fc=luft(fo.rgb), dr=mix(vec3(1.),clamp(fc/max(cb,vec3(.012)),.45,1.9),fo.a); float gruen=mix(1.,smoothstep(.015,.075,(2.*fc.g-fc.r-fc.b)/(fc.r+fc.g+fc.b+.02)),fo.a); c=mix(c,fc,fo.a); // Einzelheiten aus dem 20-cm-Bild
    float m1=vns(p*.045)*.6+vns(p*.17)*.4; vec3 g1=texture(uAtlas,vec3(p*.52,${LI.gras}.),uMip).rgb, g2=texture(uAtlas,vec3(p*.23,${LI.wiese}.),uMip).rgb; vec3 g=mix(g1,g2,.35+.45*smoothstep(.35,.7,m1))*mix(vec3(.86,.94,.72),vec3(1.22,1.10,.92),m1); g*=clamp(lb/.085,.62,1.45)*mix(vec3(1.),clamp(cb/max(lb,.02),.6,1.5),.45);
    g*=mix(vec3(1.),dr,.72); vec3 cd=mix(c,g,w.x*nr*mix(.86,.80*gruen,fo.a));
    if(w.y>.02) cd=mix(cd,mix(texture(uAtlas,vec3(p.yx*.16,${LI.acker}.),uMip).rgb,g2*1.05,smoothstep(.0,.05,cb.g-cb.r+.012))*clamp(lb/.12,.55,1.5)*mix(vec3(1.),dr,.6),w.y*nr*mix(.6,.5,fo.a));
    if(w.z>.02) cd=mix(cd,texture(uAtlas,vec3(p*.24,${LI.wald}.),uMip).rgb*.9,w.z*.85);
    if(w.w>.02){ vec3 pf=texture(uAtlas,vec3(p*.42,${LI.pflaster}.),uMip).rgb*vec3(1.02,.99,.95), as=texture(uAtlas,vec3(p*.156,${LI.asphalt}.),uMip).rgb, sc=texture(uAtlas,vec3(p*.4,${LI.schotter}.),uMip).rgb; vec3 h=mix(pf,as,max(v.x,smoothstep(.52,.6,vns(p*.021+5.)))); h=mix(h,sc,v.y); h=mix(h,vec3(.30,.115,.055)*(.8+.4*e),v.z); h=mix(h,vec3(.24,.065,.05)*(.9+.2*e),v.w); h*=mix(clamp(lb/.16,.7,1.35),1.,max(v.z,v.w)); h*=mix(vec3(1.),clamp(dr,.72,1.6),.8); cd=mix(cd,h,w.w*nr*mix(.88,.62,fo.a)); }
    diffuseColor.rgb*=cd*tL*(.80+.26*vns(p*.22)+.14*vns(p*1.3)); float rgh=.95; float road=0.; ${WEATHER.replace('TR', '1.')}` : `
    vec2 p=vWP.xz; vN2=normalize(vWN); vec4 w=vSp; float e=vns(p*.55)*.5+vns(p*2.1)*.5; w=max(w-.0,0.)*(.6+.8*vec4(e,1.-e,e,1.-e)); w=pow(w,vec4(1.6)); w/=w.x+w.y+w.z+w.w+1e-4; vec2 lk=p; vec4 fl=vec4(0.); if(w.y>.01){ fl=flur(p,lk); float kf=fl.x<.5?0.:smoothstep(.7,1.5,fl.z+(vns(p*1.7)-.5)*.9); w.x+=w.y*(1.-kf); w.y*=kf; } ${TDETAIL}
    vec3 c=vec3(0.); float mc=vns(p*.021)*.6+vns(p*.09)*.4;
    if(w.x>.01){ vec3 g=mix(texture(uAtlas,vec3(p*.52,${LI.gras}.),uMip).rgb,texture(uAtlas,vec3(p*.23,${LI.wiese}.),uMip).rgb,.25+.6*smoothstep(.35,.7,mc)); g=mix(vec3(.105,.130,.042),g,.72)*(.86+.20*vns(p*1.3)+.12*vns(p*4.7)); c+=w.x*g*mix(vec3(.84,.90,.72),vec3(1.24,1.10,.94),mc); }
    if(w.y>.01){ float L=fl.x<1.5?${LI.acker}.:fl.x<2.5?${LI.getreide}.:${LI.raps}.; vec3 k=mix(texture(uAtlas,vec3(lk.yx*.13,L),uMip).rgb,texture(uAtlas,vec3(lk*.031,L),uMip).rgb,.35)*(.72+.42*mc+.24*fl.y); if(fl.x>2.5) k*=vec3(.80,.78,.9); float sp=abs(mod(lk.y,18.)-9.); if(fl.x>1.5) k=mix(k,vec3(.13,.095,.055),(1.-smoothstep(.16,.30,abs(sp-.9)))*.75*clamp(1.6-length(vWP-cameraPosition)*.004,.25,1.)); c+=w.y*k; }
    if(w.z>.01) c+=w.z*texture(uAtlas,vec3(p*.21,${LI.wald}.),uMip).rgb*(.7+.5*mc);
    if(w.w>.01) c+=w.w*mix(texture(uAtlas,vec3(vWP.xy*.09+vWP.z*.09,${LI.fels}.),uMip).rgb,texture(uAtlas,vec3(p*.023,${LI.fels}.),uMip).rgb,.4)*(.75+.5*mc);
    diffuseColor.rgb*=c*vTint.rgb*2.*tL; float rgh=.95; float road=0.; if(vWP.z>3600.){ vec2 sa=sandS(vWP); if(sa.x>.01){ float r1=vns(p*vec2(.9,5.)+2.*vns(p*.3)),r2=vns(p*9.); vec3 sd=mix(vec3(.56,.45,.30),vec3(.66,.56,.40),vns(p*.07)*.6+r1*.4)*(.86+.16*r2); sd=mix(sd,sd*vec3(.50,.46,.42),sa.y); diffuseColor.rgb=mix(diffuseColor.rgb,sd,sa.x); rgh=mix(rgh,mix(.93,.42,sa.y),sa.x); } } ${WEATHER.replace('TR', '1.')} if(hS>.2){ float pi=vWP.z<-2940.&&abs(vWP.x+2600.)<1060.?smoothstep(.2,.6,vSp.y):0., na=clamp(1.4-length(vWP-cameraPosition)*.022,0.,1.); vec2 g=vec2(vns(p*.31+vec2(.35,0.))-vns(p*.31),vns(p*.31+vec2(0.,.35))-vns(p*.31))*1.3+na*.5*vec2(vns(p*1.7+vec2(.3,0.))-vns(p*1.7),vns(p*1.7+vec2(0.,.3))-vns(p*1.7)); vN2=normalize(vN2-vec3(g.x,0.,g.y)*mix(.95,.10,pi)*hS); diffuseColor.rgb*=mix(1.,mix(.92,1.08-.10*na*smoothstep(-.3,.7,sin(p.x*24.+1.4*vns(p*.4))),pi),hS); }`, emi: LAMP,
  });
  M.farTerrain = base(Std(false, {}), {
    key: 'ft', fcommon: ORT ? '' : FLUR, vert: `attribute vec4 col; varying vec4 vC; varying vec3 vWP; varying vec3 vWN;\n`, frag: `uniform sampler2D uOrtho; varying vec4 vC; varying vec3 vWP; varying vec3 vWN;\n`, vmain: 'vC=col; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
    map: `if(uWin.z>0.&&${IN}&&texture2D(uMask,(vWP.xz+${HALF}.)/${FLAECHE}).r>.5) discard; ${ORT ? `vec2 ou=(vWP.xz+${HALF}.)/${FLAECHE}; vec2 oe=smoothstep(vec2(.5),vec2(.485),abs(ou-.5)); diffuseColor.rgb*=mix(vC.rgb*(.78+.44*vns(vWP.xz*.05)),luft(texture2D(uOrtho,ou).rgb),oe.x*oe.y);` : `{ vec3 k=vC.rgb; vec2 lk; if(vC.a>.02){ vec4 fl=flur(vWP.xz,lk); vec3 f=fl.x<.5?vec3(.085,.115,.036):fl.x<1.5?vec3(.150,.098,.055):fl.x<2.5?vec3(.235,.195,.078):vec3(.36,.32,.028); f*=.78+.44*fl.y; f=mix(vec3(.05,.075,.024),f,smoothstep(1.,4.,fl.z)); k=mix(k,f,smoothstep(.3,.7,vC.a)); } diffuseColor.rgb*=k*(.74+.30*vns(vWP.xz*.05)+.22*vns(vWP.xz*.011)); }`} float rgh=.95; float road=0.; ${ORT ? '' : 'if(vWP.z>3600.){ vec2 sa=sandS(vWP); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.46,.31)*(1.-.5*sa.y),sa.x); }'} float snF=${ORT ? 'uSnow' : 'max(uSnow,bergS(vWP))'}; if(snF>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.89),snF*smoothstep(.5,.8,vWN.y)*.9);`,
  });
  // Laub
  const sway = 'float sw=sin(uTime*1.3+instanceMatrix[3].x*.31+instanceMatrix[3].z*.17+position.y*.4)*.012*position.y; transformed.x+=sw*(1.+uRain); transformed.z+=sw*.6;';
  const leaf = (key, extra, fern, stufe) => base(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.42 }), {
    key, vert: 'attribute vec2 auv; attribute float ao; varying vec2 vAuv; varying float vAo; varying vec3 vWP; varying vec3 vWN; varying vec3 vIC; varying vec2 vBo;\n', vcommon: 'uniform float uTime,uRain; uniform vec2 uStu;\n', vbegin: extra, vmain: 'vAuv=auv; vAo=ao; vIC=iK; vBo=instanceMatrix[3].xz; vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.); vWP=wp.xyz; vWN=normalize(mat3(instanceMatrix)*objectNormal);',
    frag: 'uniform sampler2D uLeaf,uFernN; uniform sampler2DArray uAtlas; varying vec2 vAuv; varying float vAo; varying vec3 vWP; varying vec3 vWN; varying vec3 vIC; varying vec2 vBo;\n',
    map: `{ float bd=distance(vBo,cameraPosition.xz), ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); ${stufe === 2 ? 'vec3 kn=cross(dFdx(vWP),dFdy(vWP)); if((bd-uStu.y)/24.+1.<=ig||abs(dot(normalize(kn.xz+1e-6),normalize(cameraPosition.xz-vBo)))<.34) discard;' : `${stufe ? 'if((bd-uStu.x)/10.+1.<=ig||(bd-uStu.y)/24.+1.>ig) discard;' : 'if((bd-uStu.x)/10.+1.>ig) discard;'}`} } vec4 tx; float md=clamp(length(vWP-cameraPosition)*.004,0.,.28); ${fern ? 'tx=texture2D(uLeaf,vAuv); tx.rgb=pow(tx.rgb,vec3(2.2)); ' : `if(vAuv.x>1.5) tx=vec4(texture(uAtlas,vec3(vAuv-2.,${LI.rinde}.),uMip).rgb,1.); else { tx=texture2D(uLeaf,vAuv); }`} float bk=${fern ? '0.' : 'step(1.5,vAuv.x)'};
      vec3 lc=tx.rgb*mix(vIC*vec3(.60,.62,.56),vec3(1.),bk); float lm=dot(lc,vec3(.3,.59,.11)); lc=mix(lc,vec3(lm)*vec3(1.04,1.02,.84),.36*(1.-bk)); diffuseColor=vec4(pow(lc*3.,vec3(1.25))*.333*vAo,mix(smoothstep(.12,.62,tx.a+md),1.,bk)); float rgh=.9; float snF=${ORT ? 'uSnow' : 'max(uSnow,bergS(vWP)*.62)'}; if(snF>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.88),snF*(.35+.5*smoothstep(-.1,.7,vWN.y))*step(.25,vns(vWP.xy*3.+vWP.z)));`,
    normal: fern ? '{ vec3 p1=dFdx(vWP),p2=dFdy(vWP); vec2 u1=dFdx(vAuv),u2=dFdy(vAuv); float sg=sign(u1.x*u2.y-u2.x*u1.y); vec3 T=normalize(p1*u2.y-p2*u1.y+1e-7)*sg,F=normalize(vec3(-T.z,0.,T.x)); if(dot(F,cameraPosition-vWP)<0.) F=-F; vec3 q=texture2D(uFernN,vAuv).rgb*2.-1.; vec3 nW=normalize(T*q.x+vec3(0.,q.y,0.)+F*max(q.z,.0)*.9); normal=normalize((viewMatrix*vec4(nW,0.)).xyz); }' : '{ vec2 lv=vAuv*vec2(44.,22.); vec3 nW=normalize(vWN+(1.-bk)*1.1*(vec3(vns(lv),vns(lv+17.),vns(lv+31.))-.5)); normal=normalize((viewMatrix*vec4(nW,0.)).xyz); }', emi: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*uCity*vec3(1.,.74,.42)*(.10+.16*smoothstep(.9,-.6,vWN.y)); { float tr=max(dot(normalize(vWP-cameraPosition),uSunDir),0.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.05,.45)*uSunCol*(tr*tr*tr*.36+.020)*vAo*vAo; }',
  });
  M.leaf = leaf('lf', sway, 0, 0); M.leafMitte = leaf('lm', sway, 0, 1); M.leafFar = leaf('lr', 'if(distance(instanceMatrix[3].xz,cameraPosition.xz)<uStu.y-26.) transformed*=0.;', 1, 2);
  for (const k of ['leaf', 'leafMitte', 'leafFar']) { const m = M[k], f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.uniforms.uLeaf = k !== 'leafFar' ? U.uLeaf : U.uFern; s.uniforms.uFernN = U.uFernN || { value: null }; }; stromMat(m, BAUM, '', BAUMLAGE); }
  // Lack: Grundschicht + Klarlack mit Himmelsspiegelung; tex = Karosseriezeichnung (a: 1 Lack, 0,5 Glas, 0 matt)
  M.paint = (color, tex, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0, side: o.offen ? THREE.DoubleSide : o.side || THREE.FrontSide, transparent: !!o.glas, depthWrite: !o.glas }); const P = { uMap: { value: tex }, uMas: { value: tex.mask }, uArch: { value: o.arch || Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1, 0)) }, uDirt: { value: 0 }, uLights: { value: new THREE.Vector4(0, 0, 0, 0) }, uCol: { value: new THREE.Color(color) }, uZoff: { value: o.zmin || 0 } };
    base(m, {
      id: o.glas ? 0 : o.inst ? '1.+floor(pLt.w+.5)' : '.25', key: 'pt' + (hi ? 1 : 0) + (o.inst ? 'i' : '') + (o.offen ? 'o' : '') + (o.glas ? 'g' : ''),
      vert: 'attribute vec2 auv; attribute vec3 ref; attribute float dmg; attribute float lgt; varying float vL; varying vec2 vAuv; varying vec3 vRef; varying float vD; varying vec3 vWP; varying vec3 vWN;\n' + (o.inst ? 'attribute vec4 wc; vec3 iCol; vec4 iLt; vec2 iWh; vec4 iHit; varying vec3 pCol; varying vec4 pLt;\n' : ''),
      vbegin: o.inst ? `float hd=0.; if(wc.w>.5){ vec3 q=transformed-wc.xyz; float a=iWh.x,c=cos(a),n=sin(a); q=vec3(q.x*c+q.y*n,-q.x*n+q.y*c,q.z); if(wc.x>-.5){ c=cos(iWh.y); n=sin(iWh.y); q=vec3(q.x*c-q.z*n,q.y,q.x*n+q.z*c); } transformed=q+wc.xyz; } else if(iHit.w>0.){ vec2 d=transformed.xz-iHit.xy; float r=1.-dot(d,d)/(iHit.w*iHit.w); if(r>0.){ hd=r; vec2 cdir=normalize(vec2(-1.4,0.)-iHit.xy+vec2(.001)); transformed.xz+=cdir*iHit.z*r*(.8+.4*sin(position.x*19.+position.y*27.)); transformed.y-=iHit.z*r*.12; } }` : '',
      vmain: o.inst ? 'vAuv=auv; vRef=ref; vD=hd; vL=lgt; pCol=iCol; pLt=iLt; mat4 iM4=modelMatrix*instanceMatrix; vWP=(iM4*vec4(transformed,1.)).xyz; vWN=normalize(mat3(iM4)*objectNormal);' : 'vAuv=auv; vRef=ref; vD=dmg; vL=lgt; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
      frag: 'uniform samplerCube uEnv; uniform float uEnvOn,uEnvMip; uniform sampler2D uMap,uMas; uniform vec4 uArch[6]; uniform float uDirt,uZoff; varying float vL; varying vec2 vAuv; varying vec3 vRef; varying float vD; varying vec3 vWP; varying vec3 vWN;\n' + (o.inst ? 'varying vec3 pCol; varying vec4 pLt;\n' : 'uniform vec4 uLights; uniform vec3 uCol;\n#define pCol uCol\n#define pLt uLights\n'),
      map: `
      for(int i=0;i<6;i++){ vec4 a=uArch[i]; if(a.z>0.&&abs(vRef.z)>a.w&&length(vRef.xy-a.xy)<a.z&&vRef.y<a.y+a.z) discard; }
      vec4 tx=texture2D(uMap,vAuv); vec3 ms=texture2D(uMas,vAuv).rgb; float loch=step(.55,min(ms.g,ms.b)); float isP=smoothstep(.35,.65,ms.r), isG=smoothstep(.35,.65,ms.g)*(1.-loch), isC=smoothstep(.35,.65,ms.b)*(1.-loch); bool innen=false;
      if(loch>.5) discard; ${o.glas ? 'if(isG<.5||!gl_FrontFacing) discard;' : o.offen ? 'if(isG>.5) discard; innen=!gl_FrontFacing; if(innen){ isP=0.; isC=0.; }' : ''}
      ${o.offen || o.glas ? '' : 'isG=max(isG,step(.5,vL)*(1.-isC));'}
      vec3 bc=tx.rgb*mix(vec3(1.),pCol,isP); if(innen) bc=vec3(.052,.054,.058); float ds=vns(vRef.xz*7.+vRef.y*9.)*.6+vns(vRef.xy*23.)*.4; float dirt=uDirt*smoothstep(1.3,.15,vRef.y)*(.4+.9*ds)*(1.-isG*.6);
      float scr=smoothstep(.25,.9,vD*(.5+ds)); bc=mix(bc,mix(vec3(.28,.27,.26),vec3(.52,.50,.47),ds),scr*.75*isP); bc=mix(bc,vec3(.30,.25,.19),clamp(dirt,0.,.9));
      if(uSnow>0.) bc=mix(bc,vec3(.8,.85,.9),uSnow*.75*smoothstep(.75,.95,vWN.y)*smoothstep(.3,.6,ds));
      diffuseColor.rgb=bc; float rgh=mix(.82,.34,isP); rgh=mix(rgh,.05,isG); rgh=mix(rgh,.16,isC); rgh=mix(rgh,.7,max(scr,clamp(dirt,0.,1.))); float coat=(isP*.9+isG+isC*.8)*(1.-scr*.8)*(1.-clamp(dirt,0.,1.)*.85)*(innen?0.:1.);${o.glas ? ' float gLu=dot(tx.rgb,vec3(.33)), gSa=max(tx.r,max(tx.g,tx.b))-min(tx.r,min(tx.g,tx.b)); float gA=gSa>.3?.66:gLu>.7?.07:.40; gA=mix(gA,.9,max(scr*.7,clamp(dirt,0.,1.)*.55)); diffuseColor.rgb*=.8;' : ''}`,
      metal: ' metalnessFactor=isC*.85*(1.-scr);',
      emi: `{ float r=vL; vec3 e=vec3(0.); if(r>.5&&r<1.5) e=vec3(1.,.95,.85)*pLt.x*3.; else if(r<2.5&&r>1.5) e=vec3(1.,.03,.02)*pLt.y*2.2; else if(r>2.5&&r<3.15) e=vec3(1.,.42,.0)*mod(floor(pLt.z+.5),2.)*3.; else if(r>=3.15&&r<3.5) e=vec3(1.,.42,.0)*step(1.5,pLt.z)*3.; else if(r>7.5) e=tx.rgb*tx.rgb*3.5; else if(r>6.5) e=vec3(.95,.98,1.)*2.6; else if(r>5.5) e=vec3(1.,.4,.02)*step(.2,pLt.x)*.6; else if(r>3.5) e=vec3(1.)*${o.inst ? '0.' : 'pLt.w'}*2.; totalEmissiveRadiance+=e*(.35+tx.rgb); totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.78,.5)*uLampK*(.35+.75*max(vWN.y,0.)); }`,
      after: `{ vec3 vd=normalize(cameraPosition-vWP), n2=normalize(inverseTransformDirection(normal,viewMatrix)); float fr=.045+.955*pow(1.-clamp(dot(vd,n2),0.,1.),5.); vec3 rr=reflect(-vd,n2); vec3 sk=skyEnv(rr,.02); if(uEnvOn>.5) sk=textureLod(uEnv,vec3(-rr.x,rr.yz),mix(.6,uEnvMip-2.,rgh*.8)).rgb; float sp=pow(max(dot(rr,uSunDir),0.),900.)*8.; ${o.glas ? 'float ga=clamp(gA+fr*.9,0.,1.); outgoingLight=min((outgoingLight*gA+(sk+uSunCol*sp)*fr*1.25)/max(ga,.05),vec3(30.)); diffuseColor.a=ga;' : 'outgoingLight+=(sk+uSunCol*sp)*fr*coat;'} }`,
    });
    const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, P); }; m.P = P; return o.inst ? stromMat(m, DYN, '', WAGEN) : m;
  };
  return M;
}

// Netzbauer: sammelt Vierecke/Dreiecke eines Kartenstücks in einem einzigen Puffer
const VORRAT = []; // Puffer werden zwischen Kartenstücken weitergegeben, damit beim Fahren kein Speicher aufgeräumt werden muss
class Liste { constructor() { this.a = new Uint32Array(6144); this.n = 0; } get length() { return this.n; } push() { const m = arguments.length; if (this.n + m > this.a.length) { const b = new Uint32Array(this.a.length * 2); b.set(this.a); this.a = b; } for (let k = 0; k < m; k++) this.a[this.n++] = arguments[k]; } }
class Puffer { constructor() { this.gr = 4096; this.p = new Float32Array(this.gr * 3); this.uv = new Float32Array(this.gr * 2); this.n = new Int8Array(this.gr * 4); this.t = new Uint8Array(this.gr * 4); this.a = new Uint8Array(this.gr * 4); this.i = new Liste(); }
  mehr() { this.gr *= 2; for (const k of ['p', 'uv', 'n', 't', 'a']) { const b = new this[k].constructor(this[k].length * 2); b.set(this[k]); this[k] = b; } } }
export class Geo {
  constructor() { this.b = VORRAT.pop() || new Puffer(); this.b.i.n = 0; this.i = this.b.i; this.c = 0; this.lamp = null; this.ox = 0; this.oz = 0; this.li = -1; }
  v(x, y, z, nx, ny, nz, u, v, L, tint, seed = 0, flag = 0, road = 0, lampOff) {
    const c = this.c, B = this.b; if (c >= B.gr) B.mehr(); const p = B.p, q = c * 4, k = c * 3; p[k] = x - this.ox; p[k + 1] = y; p[k + 2] = z - this.oz; const n = B.n; n[q] = nx * 127; n[q + 1] = ny * 127; n[q + 2] = nz * 127; n[q + 3] = 0; B.uv[c * 2] = u; B.uv[c * 2 + 1] = v;
    const t = B.t, a = B.a; t[q] = tint >> 16 & 255; t[q + 1] = tint >> 8 & 255; t[q + 2] = tint & 255; t[q + 3] = this.lamp && !lampOff ? this.li >= 0 ? this.li : this.lamp(x, y, z, nx, ny, nz) : 0; a[q] = L; a[q + 1] = seed & 255; a[q + 2] = flag; a[q + 3] = road; return this.c++;
  }
  // Ecken gegen den Uhrzeigersinn (von außen gesehen)
  quad(a, b, c, d, n, uv, L, tint = 0xffffff, seed = 0, flag = 0, road = 0) {
    const k = this.c, dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; if (this.lamp && dx * dx + dy * dy + dz * dz < 9) this.li = this.lamp((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, n[0], n[1], n[2]);
    this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0], uv[1], L, tint, seed, flag, road); this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[2], uv[3], L, tint, seed, flag, road); this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[4], uv[5], L, tint, seed, flag, road); this.v(d[0], d[1], d[2], n[0], n[1], n[2], uv[6], uv[7], L, tint, seed, flag, road); this.li = -1; this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, n, uv, L, tint = 0xffffff, seed = 0, flag = 0) { const k = this.c, q = [a, b, c]; for (let j = 0; j < 3; j++) { const e = q[j]; this.v(e[0], e[1], e[2], n[0], n[1], n[2], uv[j * 2], uv[j * 2 + 1], L, tint, seed, flag, 0); } this.i.push(k, k + 1, k + 2); }
  // Kasten: Mitte x/z, Unterkante y, Maße, Drehung
  box(x, y, z, w, h, d, ang, L, tint, o = {}) {
    const c = Math.cos(ang), s = Math.sin(ang), P = (u, v, yy) => [x + c * u - s * v, yy, z + s * u + c * v], W = w / 2, D = d / 2, us = o.us || 1, vs = o.vs || 1, sd = o.seed || 0, f = o.flag || 0, T = y + h;
    const sides = [[-W, D, W, D, -s, c, w], [W, D, W, -D, c, s, d], [W, -D, -W, -D, s, -c, w], [-W, -D, -W, D, -c, -s, d]];
    for (const [u0, v0, u1, v1, nx, nz, l] of sides) this.quad(P(u0, v0, y), P(u1, v1, y), P(u1, v1, T), P(u0, v0, T), [nx, 0, nz], [0, h * vs, l * us, h * vs, l * us, 0, 0, 0], L, tint, sd, f, o.road || 0);
    if (!o.noTop) this.quad(P(-W, D, T), P(W, D, T), P(W, -D, T), P(-W, -D, T), [0, 1, 0], [0, 0, w * us, 0, w * us, d * us, 0, d * us], o.topL === undefined ? L : o.topL, o.topT || tint, sd, f);
    if (o.bottom) this.quad(P(-W, -D, y), P(W, -D, y), P(W, D, y), P(-W, D, y), [0, -1, 0], [0, 0, w * us, 0, w * us, d * us, 0, d * us], L, tint, sd, f);
  }
  cyl(x, y, z, r0, r1, h, seg, L, tint, o = {}) { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, m = (a + b) / 2; this.quad([x + Math.cos(b) * r0, y, z + Math.sin(b) * r0], [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1], [Math.cos(m), (r0 - r1) / h * 0.7, Math.sin(m)], [(i + 1) / seg * (o.u || 1), (o.v || 1), i / seg * (o.u || 1), (o.v || 1), i / seg * (o.u || 1), 0, (i + 1) / seg * (o.u || 1), 0], L, tint, o.seed || 0, o.flag || 0); } }
  build() {
    const B = this.b, c = this.c; if (!B) return null; this.b = null; const fertig = () => { if (VORRAT.length < 12) VORRAT.push(B); }; if (!c) { fertig(); return null; } const g = new THREE.BufferGeometry(), P = B.p.slice(0, c * 3);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(B.n.slice(0, c * 4), 4, true)); g.setAttribute('auv', new THREE.BufferAttribute(B.uv.slice(0, c * 2), 2));
    g.setAttribute('tint', new THREE.BufferAttribute(B.t.slice(0, c * 4), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(B.a.slice(0, c * 4), 4)); const I = B.i.a.subarray(0, B.i.n); g.setIndex(new THREE.BufferAttribute(c > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let k = 0; k < c * 3; k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2); fertig(); return g;
  }
}
