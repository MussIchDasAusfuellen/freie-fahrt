// Materialien: gemeinsame Shader-Bausteine für Himmelsspiegelung, Nässe, Schnee, Laternenlicht und Fensterlicht.
import * as THREE from './three.js';
import { LI } from './textures.js';

export const U = {
  uAtlas: { value: null }, uWet: { value: 0 }, uSnow: { value: 0 }, uIce: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uWinLit: { value: 0.4 }, uRain: { value: 0 },
  uZen: { value: new THREE.Color(0.2, 0.4, 0.8) }, uHor: { value: new THREE.Color(0.7, 0.8, 0.9) }, uGndC: { value: new THREE.Color(0.2, 0.2, 0.18) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uCity: { value: 0 }, uWin: { value: new THREE.Vector4(0, 0, 0, 0) }, uCloud: { value: 0.3 }, uLampK: { value: 0 },
};
export const COMMON = /* glsl */`
uniform float uWet,uSnow,uIce,uNight,uTime,uWinLit,uCity,uCloud,uRain,uLampK; uniform vec3 uZen,uHor,uGndC,uSunDir,uSunCol; uniform vec4 uWin;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 skyEnv(vec3 d,float r){
  float h=d.y; vec3 c=mix(uHor,uZen,pow(clamp(h,0.,1.),.5));
  float az=atan(d.z,d.x)*6.; float b=.05+.26*h21(vec2(floor(az),3.))*uCity+.035*vns(vec2(az*2.,1.)); // Umriss von Häusern und Bäumen am Horizont
  vec3 g=uGndC; c=mix(mix(uHor*.32,uGndC*.9,.5)+vec3(1.,.72,.4)*uNight*uCity*.16*step(.55,h21(floor(vec2(az*9.,h*60.))))*smoothstep(.5,.1,length(fract(vec2(az*9.,h*60.))-.5))*smoothstep(.12,.03,r),c,smoothstep(b-.012-r*.25,b+.012+r*.25,h));
  c=mix(c,g,smoothstep(.02+r*.2,-.06-r*.3,h)); return c; }
`;
const VDECL = `attribute vec2 auv; attribute vec4 tint; attribute vec4 aux; varying vec2 vAuv; varying vec4 vTint; flat varying vec4 vAux; varying vec3 vWP; varying vec3 vWN;\n`;
const FDECL = `uniform sampler2DArray uAtlas; varying vec2 vAuv; varying vec4 vTint; flat varying vec4 vAux; varying vec3 vWP; varying vec3 vWN;\n`;
const ENV = `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular )
{ vec3 rW=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); radiance+=skyEnv(rW,material.roughness)*uEnvK; }
#endif`;

function base(mat, o) {
  mat.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k]; s.uniforms.uEnvK = { value: 1 };
    const V = o.vert || VDECL, F = o.frag || FDECL;
    s.vertexShader = V + (o.vcommon || '') + s.vertexShader.replace('#include <project_vertex>', (o.vpre || '') + '#include <project_vertex>\n' + (o.vmain || 'vAuv=auv; vTint=tint; vAux=aux; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);'));
    if (o.vbegin) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vbegin);
    s.fragmentShader = F + 'uniform float uEnvK;\n' + COMMON + (o.fcommon || '') + s.fragmentShader
      .replace('#include <map_fragment>', o.map)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=rgh;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (o.metal || ''))
      .replace('#include <emissivemap_fragment>', o.emi || '')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || ''))
      .replace('#include <lights_fragment_maps>', ENV);
    if (o.after) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', o.after + '\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => o.key + (mat.isMeshLambertMaterial ? 'L' : 'S'); return mat;
}
const Std = (hi, p) => hi ? new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...p }) : new THREE.MeshLambertMaterial(p);

// Wetter auf Bodenflächen; road > 0.5: Fahrbahn
const WEATHER = `
  float up=smoothstep(.4,.8,vWN.y); float pn=vns(vWP.xz*.35)*.65+vns(vWP.xz*1.7)*.35; float pud=0.;
  if(uWet>0.){ float w=uWet*up; diffuseColor.rgb*=mix(1.,road>.5?.52:.72,w); rgh=mix(rgh,road>.5?.30:.62,w); if(road>.5){ pud=smoothstep(.60,.72,pn)*w; rgh=mix(rgh,.04,pud); diffuseColor.rgb*=1.-pud*.55; } }
  if(uSnow>0.){ float cv=uSnow*1.5-(road>.5?.55:.12); float sn=up*smoothstep(0.,.35,cv+(pn-.5)*.9)*(road>.5?.50+.34*pn:1.); vec3 sc=vec3(.80,.85,.91)*(.86+.2*pn); if(road>.5) sc=mix(sc,vec3(.52,.54,.57),.45*vns(vWP.xz*vec2(.9,.9)+7.)); diffuseColor.rgb=mix(diffuseColor.rgb,sc,sn*.96); rgh=mix(rgh,.72,sn); }
  if(uIce>0.&&road>.5){ float ic=uIce*up; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.46,.52),ic*(.25+.35*pn)); rgh=mix(rgh,.07+.12*pn,ic); }
`;
const LAMP = `totalEmissiveRadiance+=diffuseColor.rgb*vTint.a*uNight*vec3(1.25,.90,.55)*2.3;`;

export function makeMaterials(hi) {
  const M = {};
  const staticMap = `
    vec4 tx=texture(uAtlas,vec3(vAuv,vAux.x)); float glass=1.-tx.a; float road=mod(vAux.w,2.); float rgh=.88;
    diffuseColor.rgb*=tx.rgb*mix(vTint.rgb,vec3(1.),glass); rgh=mix(rgh,.07,glass); if(vAux.w>1.5) rgh=mix(.42,.07,glass);
    ${WEATHER}
    #ifndef STANDARD
      diffuseColor.rgb+=glass*skyEnv(reflect(normalize(vWP-cameraPosition),vWN),.1)*.42*(1.-uNight*.7); if(road>.5) diffuseColor.rgb+=skyEnv(reflect(normalize(vWP-cameraPosition),vec3(0,1,0)),.2)*(uWet*.16+pud*.35)*up;
    #endif`;
  const staticEmi = `
    ${LAMP}
    if(vAux.z>.5&&vAux.z<1.5) totalEmissiveRadiance+=vec3(1.,.80,.52)*uNight*3.2; if(vAux.z>1.5&&vAux.z<2.5) totalEmissiveRadiance+=diffuseColor.rgb*.6*uNight;
    if(glass>.3&&uNight>.01){ vec2 cl=floor(vAuv); float q=h21(cl+vAux.y*7.13); float on=vAux.z>2.5?1.:step(1.-uWinLit,q); vec3 wc=mix(vec3(1.,.70,.38),vec3(.80,.90,1.),step(.72,fract(q*7.7))); vec2 f=fract(vAuv); totalEmissiveRadiance+=glass*on*wc*uNight*(.35+.75*fract(q*13.))*(.72+.5*vns(vAuv*vec2(5.,7.))*step(.25,f.y)); }`;
  const so = { key: 'st', map: staticMap, emi: staticEmi, metal: 'metalnessFactor=glass*.62*(1.-road); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.58,.64),glass*.5*(1.-road)); roughnessFactor=rgh;' };
  M.world = base(Std(hi, {}), so);
  M.decal = base(Std(hi, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), so);
  M.dbl = base(Std(hi, { side: THREE.DoubleSide }), so);
  M.far = base(Std(false, {}), { ...so, key: 'fa', map: `if(abs(vWP.x-uWin.x)<uWin.z&&abs(vWP.z-uWin.y)<uWin.z) discard;` + staticMap });
  // Gelände: vier Gewichte (Gras, Feld, Wald, Fels)
  const T = `flat varying float vFL; varying vec4 vSp;\n`;
  M.terrain = base(Std(hi, {}), {
    key: 'te', vert: `attribute vec4 splat; attribute vec4 tint; attribute float fl; varying vec4 vTint; varying vec3 vWP; varying vec3 vWN;\n` + T, frag: `uniform sampler2DArray uAtlas; varying vec4 vTint; varying vec3 vWP; varying vec3 vWN;\n` + T,
    vmain: 'vTint=tint; vSp=splat; vFL=fl; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
    map: `
    vec2 p=vWP.xz; vec4 w=vSp; float e=vns(p*.55)*.5+vns(p*2.1)*.5; w=max(w-.0,0.)*(.6+.8*vec4(e,1.-e,e,1.-e)); w=pow(w,vec4(1.6)); w/=w.x+w.y+w.z+w.w+1e-4;
    vec3 c=vec3(0.); float mc=vns(p*.021)*.6+vns(p*.09)*.4;
    if(w.x>.01){ vec3 g=texture(uAtlas,vec3(p*.52,${LI.gras}.)).rgb; g=mix(vec3(.105,.135,.040),g,.55)*(.72+.56*vns(p*1.3)); c+=w.x*g*mix(vec3(.86,.90,.74),vec3(1.26,1.10,.98),mc); }
    if(w.y>.01) c+=w.y*mix(texture(uAtlas,vec3(p.yx*mat2(.94,-.34,.34,.94)*.13,vFL)).rgb,texture(uAtlas,vec3(p*.03,vFL)).rgb,.3)*(.8+.4*mc);
    if(w.z>.01) c+=w.z*texture(uAtlas,vec3(p*.21,${LI.wald}.)).rgb*(.7+.5*mc);
    if(w.w>.01) c+=w.w*mix(texture(uAtlas,vec3(vWP.xy*.09+vWP.z*.09,${LI.fels}.)).rgb,texture(uAtlas,vec3(p*.023,${LI.fels}.)).rgb,.4)*(.75+.5*mc);
    diffuseColor.rgb*=c*vTint.rgb*2.; float rgh=.95; float road=0.; ${WEATHER}`, emi: LAMP,
  });
  M.farTerrain = base(Std(false, {}), {
    key: 'ft', vert: `attribute vec3 col; varying vec3 vC; varying vec3 vWP; varying vec3 vWN;\n`, frag: `varying vec3 vC; varying vec3 vWP; varying vec3 vWN;\n`, vmain: 'vC=col; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
    map: `if(abs(vWP.x-uWin.x)<uWin.z&&abs(vWP.z-uWin.y)<uWin.z) discard; diffuseColor.rgb*=vC*(.78+.44*vns(vWP.xz*.05)); float rgh=.95; float road=0.; if(uSnow>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.89),uSnow*smoothstep(.5,.8,vWN.y)*.9);`,
  });
  // Laub
  const sway = 'float sw=sin(uTime*1.3+instanceMatrix[3].x*.31+instanceMatrix[3].z*.17+position.y*.4)*.012*position.y; transformed.x+=sw*(1.+uRain); transformed.z+=sw*.6;';
  const leaf = (key, extra) => base(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.42 }), {
    key, vert: 'attribute vec2 auv; varying vec2 vAuv; varying vec3 vWP; varying vec3 vWN; varying vec3 vIC; attribute vec3 icol;\n', vcommon: 'uniform float uTime,uRain;\n', vbegin: extra, vmain: 'vAuv=auv; vIC=icol; vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.); vWP=wp.xyz; vWN=normalize(mat3(instanceMatrix)*objectNormal);',
    frag: 'uniform sampler2D uLeaf; varying vec2 vAuv; varying vec3 vWP; varying vec3 vWN; varying vec3 vIC;\n',
    map: `vec4 tx=texture2D(uLeaf,vAuv); float md=clamp(length(vWP-cameraPosition)*.004,0.,.28); diffuseColor=vec4(tx.rgb*vIC*1.9,smoothstep(.12,.62,tx.a+md)); float rgh=.9; if(uSnow>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.88),uSnow*(.35+.5*smoothstep(-.1,.7,vWN.y))*step(.25,vns(vWP.xy*3.+vWP.z)));`,
    normal: 'normal=normalize((viewMatrix*vec4(vWN,0.)).xyz);', emi: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*uCity*vec3(1.,.74,.42)*(.10+.16*smoothstep(.9,-.6,vWN.y));',
  });
  M.leaf = leaf('lf', sway); M.leafFar = leaf('lr', '');
  for (const k of ['leaf', 'leafFar']) { const m = M[k], f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.uniforms.uLeaf = U.uLeaf; }; }
  // Lack: Grundschicht + Klarlack mit Himmelsspiegelung; tex = Karosseriezeichnung (a: 1 Lack, 0,5 Glas, 0 matt)
  M.paint = (color, tex, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0, side: o.side || THREE.FrontSide }); const P = { uMap: { value: tex }, uArch: { value: o.arch || Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1, 0)) }, uDirt: { value: 0 }, uLights: { value: new THREE.Vector4(0, 0, 0, 0) }, uCol: { value: new THREE.Color(color) }, uZoff: { value: o.zmin || 0 } };
    base(m, {
      key: 'pt' + (hi ? 1 : 0) + (o.inst ? 'i' : ''),
      vert: 'attribute vec2 auv; attribute vec3 ref; attribute float dmg; attribute float lgt; varying float vL; varying vec2 vAuv; varying vec3 vRef; varying float vD; varying vec3 vWP; varying vec3 vWN;\n' + (o.inst ? 'attribute vec4 wc; attribute vec3 iCol; attribute vec4 iLt; attribute vec2 iWh; attribute vec4 iHit; varying vec3 pCol; varying vec4 pLt;\n' : ''),
      vbegin: o.inst ? `float hd=0.; if(wc.w>.5){ vec3 q=transformed-wc.xyz; float a=iWh.x,c=cos(a),n=sin(a); q=vec3(q.x*c+q.y*n,-q.x*n+q.y*c,q.z); if(wc.x>-.5){ c=cos(iWh.y); n=sin(iWh.y); q=vec3(q.x*c-q.z*n,q.y,q.x*n+q.z*c); } transformed=q+wc.xyz; } else if(iHit.w>0.){ vec2 d=transformed.xz-iHit.xy; float r=1.-dot(d,d)/(iHit.w*iHit.w); if(r>0.){ hd=r; vec2 cdir=normalize(vec2(-1.4,0.)-iHit.xy+vec2(.001)); transformed.xz+=cdir*iHit.z*r*(.8+.4*sin(position.x*19.+position.y*27.)); transformed.y-=iHit.z*r*.12; } }` : '',
      vmain: o.inst ? 'vAuv=auv; vRef=ref; vD=hd; vL=lgt; pCol=iCol; pLt=iLt; mat4 iM4=modelMatrix*instanceMatrix; vWP=(iM4*vec4(transformed,1.)).xyz; vWN=normalize(mat3(iM4)*objectNormal);' : 'vAuv=auv; vRef=ref; vD=dmg; vL=lgt; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);',
      frag: 'uniform sampler2D uMap; uniform vec4 uArch[6]; uniform float uDirt,uZoff; varying float vL; varying vec2 vAuv; varying vec3 vRef; varying float vD; varying vec3 vWP; varying vec3 vWN;\n' + (o.inst ? 'varying vec3 pCol; varying vec4 pLt;\n' : 'uniform vec4 uLights; uniform vec3 uCol;\n#define pCol uCol\n#define pLt uLights\n'),
      map: `
      for(int i=0;i<6;i++){ vec4 a=uArch[i]; if(a.z>0.&&abs(vRef.z)>a.w&&length(vRef.xy-a.xy)<a.z&&vRef.y<a.y+a.z) discard; }
      vec4 tx=texture2D(uMap,vAuv); float isP=smoothstep(.78,.90,tx.a), isG=smoothstep(.46,.56,tx.a)*(1.-smoothstep(.76,.86,tx.a)), isC=1.-smoothstep(.06,.18,tx.a); isG=max(isG,step(.5,vL)*(1.-isC));
      vec3 bc=tx.rgb*mix(vec3(1.),pCol,smoothstep(.44,.54,tx.a)); float ds=vns(vRef.xz*7.+vRef.y*9.)*.6+vns(vRef.xy*23.)*.4; float dirt=uDirt*smoothstep(1.3,.15,vRef.y)*(.4+.9*ds)*(1.-isG*.6);
      float scr=smoothstep(.25,.9,vD*(.5+ds)); bc=mix(bc,mix(vec3(.28,.27,.26),vec3(.52,.50,.47),ds),scr*.75*isP); bc=mix(bc,vec3(.30,.25,.19),clamp(dirt,0.,.9));
      if(uSnow>0.) bc=mix(bc,vec3(.8,.85,.9),uSnow*.75*smoothstep(.75,.95,vWN.y)*smoothstep(.3,.6,ds));
      diffuseColor.rgb=bc; float rgh=mix(.82,.34,isP); rgh=mix(rgh,.05,isG); rgh=mix(rgh,.16,isC); rgh=mix(rgh,.7,max(scr,clamp(dirt,0.,1.))); float coat=(isP*.9+isG+isC*.8)*(1.-scr*.8)*(1.-clamp(dirt,0.,1.)*.85);`,
      metal: ' metalnessFactor=isC*.85*(1.-scr);',
      emi: `{ float r=vL; vec3 e=vec3(0.); if(r>.5&&r<1.5) e=vec3(1.,.95,.85)*pLt.x*3.; else if(r<2.5&&r>1.5) e=vec3(1.,.03,.02)*pLt.y*2.2; else if(r>2.5&&r<3.15) e=vec3(1.,.42,.0)*mod(floor(pLt.z+.5),2.)*3.; else if(r>=3.15&&r<3.5) e=vec3(1.,.42,.0)*step(1.5,pLt.z)*3.; else if(r>5.5) e=vec3(1.,.4,.02)*step(.2,pLt.x)*.6; else if(r>3.5) e=vec3(1.)*pLt.w*2.; totalEmissiveRadiance+=e*(.35+tx.rgb); totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.78,.5)*uLampK*(.35+.75*max(vWN.y,0.)); }`,
      after: `{ vec3 vd=normalize(cameraPosition-vWP), n2=normalize(inverseTransformDirection(normal,viewMatrix)); float fr=.045+.955*pow(1.-clamp(dot(vd,n2),0.,1.),5.); vec3 rr=reflect(-vd,n2); vec3 sk=skyEnv(rr,.02); float sp=pow(max(dot(rr,uSunDir),0.),900.)*8.; outgoingLight+=(sk+uSunCol*sp)*fr*coat; }`,
    });
    const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, P); }; m.P = P; return m;
  };
  return M;
}

// Netzbauer: sammelt Vierecke/Dreiecke eines Kartenstücks in einem einzigen Puffer
export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.t = []; this.a = []; this.i = []; this.c = 0; this.lamp = null; this.ox = 0; this.oz = 0; }
  v(x, y, z, nx, ny, nz, u, v, L, tint, seed = 0, flag = 0, road = 0, lampOff) {
    this.p.push(x - this.ox, y, z - this.oz); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.uv.push(u, v);
    this.t.push(tint >> 16 & 255, tint >> 8 & 255, tint & 255, this.lamp && !lampOff ? this.lamp(x, y, z, nx, ny, nz) : 0); this.a.push(L, seed & 255, flag, road); return this.c++;
  }
  // Ecken gegen den Uhrzeigersinn (von außen gesehen)
  quad(a, b, c, d, n, uv, L, tint = 0xffffff, seed = 0, flag = 0, road = 0) {
    const q = [a, b, c, d], k = this.c; for (let j = 0; j < 4; j++) { const e = q[j]; this.v(e[0], e[1], e[2], n[0], n[1], n[2], uv[j * 2], uv[j * 2 + 1], L, tint, seed, flag, road); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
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
    if (!this.c) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('auv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.t), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(this.a), 4)); g.setIndex(new THREE.BufferAttribute(this.c > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
