// Fassaden mit Tiefe: Fenster sitzen in der Wand, dahinter Rahmen, Rollläden, Vorhänge und eingerichtete Räume.
// Alles entsteht je Bildpunkt aus dem Blickstrahl; Maße der Fenster wie in der Fassadenzeichnung (textures.js, 512er Raster).
import * as THREE from './three.js';
import { LAYERS, LI, DI } from './textures.js';

// Fenster x, y, Breite, Höhe | Spalten, Oberlicht (Anteil), Rahmen (m), Laibung (m) | Jochbreite, Geschosshöhe (m), Art (0 Wohnen, 1 Büro, 2 Laden, 3 Glasfront), Wiederholung je Joch
const F = {
  fach: [176, 150, 160, 190, 2, 0.5, 0.055, 0.10, 2.9, 3.0, 0, 1], altbau: [166, 120, 180, 262, 2, 0.32, 0.06, 0.18, 2.7, 3.2, 0, 1], gruender: [164, 100, 184, 292, 2, 0.30, 0.065, 0.22, 2.8, 3.4, 0, 1], wohn: [130, 140, 252, 210, 2, 0, 0.07, 0.16, 3.3, 2.9, 0, 1],
  balkon: [60, 90, 392, 330, 3, 0, 0.07, 0.14, 4.2, 2.9, 0, 1], platte: [110, 130, 292, 220, 2, 0, 0.07, 0.12, 3.4, 2.9, 0, 1], buero: [12, 154, 488, 254, 1, 0, 0.05, 0.16, 1.6, 3.5, 1, 2], haus: [150, 130, 212, 226, 2, 0, 0.07, 0.16, 3.3, 2.9, 0, 1],
  dorf: [142, 128, 228, 222, 2, 0, 0.075, 0.17, 3.25, 2.75, 0, 1], dorf2: [176, 118, 160, 236, 2, 0, 0.07, 0.15, 3.25, 2.75, 0, 1], laden: [28, 104, 456, 344, 3, 0, 0.055, 0.12, 4.2, 3.2, 2, 1], glas: [4, 36, 504, 476, 1, 0, 0.045, 0.07, 1.5, 3.6, 3, 2], glas2: [8, 90, 496, 422, 1, 0, 0.05, 0.16, 1.2, 3.6, 3, 3],
};
// Tabelle je Bodenart/Wandart: drei Zeilen Fenstermaße, eine Zeile Oberflächenrelief. Als Textur, weil Konstantenfelder im
// Shader auf Intel-Grafik die Rechenzeit der ganzen Fläche fast verdoppeln.
export function tabelle(DT) {
  const n = LAYERS.length, a = new Float32Array(n * 4 * 4); for (let i = 0; i < n; i++) { a[(2 * n + i) * 4] = a[(2 * n + i) * 4 + 1] = a[(2 * n + i) * 4 + 2] = a[(2 * n + i) * 4 + 3] = 1; a.set(DT[i], (3 * n + i) * 4); }
  for (const k in F) { const f = F[k], i = LI[k]; a.set([f[0] / 512, f[1] / 512, (f[0] + f[2]) / 512, (f[1] + f[3]) / 512], i * 4); a.set(f.slice(4, 8), (n + i) * 4); a.set(f.slice(8, 12), (2 * n + i) * 4); }
  const t = new THREE.DataTexture(a, n, 4, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
export const FAS_V = `flat varying vec4 vFw,vFk,vFs; flat varying vec3 vDt; uniform highp sampler2D uTab;\n`;
export const FAS_VM = ` { int li=int(aux.x+.5); vFw=texelFetch(uTab,ivec2(li,0),0); vFk=texelFetch(uTab,ivec2(li,1),0); vFs=texelFetch(uTab,ivec2(li,2),0); vDt=abs(aux.z-8.)<.5?vec3(${DI.backstein}.,.56,1.1):texelFetch(uTab,ivec2(li,3),0).xyz; }`;
export const FAS_F = `flat varying vec4 vFw,vFk,vFs; flat varying vec3 vDt; float fG=0.,fSonne=1.; vec3 fL=vec3(0.);
vec3 raum(vec2 q,vec2 pm,vec2 S,float sd,float art,float hell,out float an){ // Zimmer hinter dem Fenster: Rückwand, Seiten, Decke, Boden
  float Dp=art>1.5&&art<2.5?5.5:art>.5?7.:3.8+1.6*h21(vec2(sd,3.)); vec2 e=(step(vec2(0.),pm)-q)/(abs(pm)+1e-4)*sign(pm+1e-6); float t=min(Dp,min(e.x,e.y)); vec3 h=vec3(q+pm*t,t); float r0=h21(vec2(sd,1.7)),r1=h21(vec2(sd,5.1)),r2=h21(vec2(sd,9.3));
  vec3 wand=mix(mix(vec3(.62,.56,.46),vec3(.70,.70,.66),r0),mix(vec3(.40,.47,.50),vec3(.58,.40,.28),r1),step(.72,r2)); vec3 c;
  if(art>1.5&&art<2.5){ vec2 g=vec2(h.x*7.,h.y*5.); float y=fract(g.y); vec2 b=floor(vec2(g.x*3.,g.y)); float rr=h21(b+sd); c=t>=Dp-.01?(y>.88?vec3(.30,.24,.18):y<1.-.88*(.45+.5*h21(b*1.7+sd))?vec3(.16,.14,.12):mix(vec3(.65,.22,.15),mix(vec3(.18,.35,.55),vec3(.75,.66,.42),step(.6,rr)),step(.35,rr))*(.6+.6*h21(b+3.))):e.y<=e.x?(pm.y>0.?vec3(.42,.36,.30):vec3(.85)):mix(vec3(.72,.69,.63),vec3(.55,.49,.42),step(.92,fract(h.y*5.))*step(.3,h.y)); }
  else if(t>=Dp-.01){ c=wand; vec2 b=vec2(h.x,h.y); vec2 p0=vec2(.18+.3*r1,.28),p1=p0+vec2(.20+.12*r2,.26); if(b.x>p0.x&&b.x<p1.x&&b.y>p0.y&&b.y<p1.y) c=mix(vec3(.16,.13,.10),vec3(.55,.42,.25)*(.5+.8*vns(b*31.+sd)),step(.02,min(min(b.x-p0.x,p1.x-b.x),min(b.y-p0.y,p1.y-b.y)))); if(b.y>.62&&abs(b.x-.62)<.24+.1*r0) c=mix(vec3(.26,.17,.11),vec3(.23,.26,.30),step(.5,r1)); if(b.x>.86) c=vec3(.42,.36,.28); }
  else if(e.y<=e.x) c=pm.y>0.?mix(vec3(.30,.20,.12),vec3(.40,.38,.35),step(.6,r2))*(.8+.3*step(.5,fract(h.x*9.))):vec3(.80,.79,.76); else { c=wand*.88; if(h.z>1.2&&h.z<2.8&&h.y>.30) c=mix(vec3(.34,.24,.16),vec3(.60,.57,.52),r0)*(.75+.35*step(.08,fract(h.z*2.3))); }
  an=hell; float tag=exp(-h.z*.42)*(.55+.45*smoothstep(0.,.5,h.y)); return c*(tag*(uHor*.34+uZen*.12)*(1.-uNight*.9)+an*mix(vec3(1.,.70,.40),vec3(.92,.95,1.),step(.72,fract(r0*7.7)))*(1.15-.10*h.z)*(.35+.9*uNight)); }
void fassade(inout vec3 col,inout float rgh,inout vec3 N2,vec3 putz,float sg,vec2 aw){ // col: Farbe der Wandzeichnung
  vec2 uv=vAuv; float rep=vFs.w; vec4 R=vFw; float art=vFs.z; vec2 f0=fract(uv); vec2 S=vFs.xy; if(rep>1.5){ uv.x*=rep; aw.x*=rep; R=vec4(.035,R.y,.965,R.w); } vec2 cell=floor(uv),f=uv-cell; if(art>1.5&&art<2.5&&f.x>.65) f.x=f.x;
  vec3 N=normalize(vWN),T0=vec3(-N.z,0.,N.x),V=vWP-cameraPosition; float D=length(V); V/=D; float near=1.-smoothstep(.045,.095,max(aw.x,aw.y)); if(near<=0.) return;
  vec2 i0=smoothstep(R.xy-aw*.5,R.xy+aw*.5,f)*(1.-smoothstep(R.zw-aw*.5,R.zw+aw*.5,f)); float drin=i0.x*i0.y*near; if(drin<=.003) return;
  float sd=h21(cell+vAux.y*7.13)*97.+vAux.y; vec2 pm=clamp(vec2(dot(V,T0)*sg/S.x,-V.y/S.y)/max(-dot(V,N),.04),-5.,5.); vec3 Ls=vec3(dot(uSunDir,T0)*sg/S.x,-uSunDir.y/S.y,dot(uSunDir,N)); float tief=vFk.w; vec2 q=f+pm*tief,sz=(R.zw-R.xy)*S; vec3 c=putz; float so=1.;
  if(q.x<R.x||q.x>R.z||q.y<R.y||q.y>R.w){ // Laibung und Fensterbank
    vec2 tt=(mix(R.xy,R.zw,step(vec2(0.),pm))-f)/(pm+sign(pm+1e-6)*1e-4); float t=min(tt.x,tt.y); bool seite=tt.x<tt.y; vec3 n=seite?T0*sg*-sign(pm.x):vec3(0.,sign(pm.y),0.); if(!seite&&pm.y>0.) c=mix(c,vec3(.55,.54,.51),.8); if(art>.5) c=vec3(.10,.11,.12); vec2 h=f+pm*t; c*=mix(.95,.55,clamp(t/tief,0.,1.)); N2=n; rgh=.85; if(Ls.z>0.){ vec2 l=h+Ls.xy/Ls.z*t; so=step(R.x,l.x)*step(l.x,R.z)*step(R.y,l.y)*step(l.y,R.w); } }
  else {
    if(Ls.z>0.){ vec2 l=q+Ls.xy/Ls.z*tief; vec2 k=smoothstep(R.xy-.008,R.xy+.008,l)*(1.-smoothstep(R.zw-.008,R.zw+.008,l)); so=k.x*k.y; } vec2 g=(q-R.xy)/(R.zw-R.xy),gm=g*sz,am=aw*S*.6+.001; float nx=vFk.x,rt=vFk.z; float r3=h21(vec2(sd,11.)),r4=h21(vec2(sd,23.)); vec3 rf=art>.5?mix(vec3(.05,.055,.06),vec3(.22,.23,.24),step(.6,fract(vAux.y*.37))):fract(vAux.y*.173)<.72?vec3(.86,.86,.84):vec3(.17,.10,.06);
    if(art>1.5&&art<2.5) nx=1.; float cw=sz.x/nx; float kx=min(gm.x,sz.x-gm.x)-rt,ki=nx>1.5?abs(fract(g.x*nx+.5)-.5)*cw-rt*.62:9.; float ky=min(gm.y,sz.y-gm.y)-rt; if(vFk.y>0.) ky=min(ky,abs(gm.y-vFk.y*sz.y)-rt*.6); if(art>1.5&&art<2.5) ki=abs(g.x-.665)*sz.x-.05; if(art>2.5&&g.y<.0) ky=0.; float kante=min(min(kx,ki),ky); float glas=smoothstep(-am.x,am.x,kante);
    float zu=art<.5?(r3<.16?.25+.75*r4:r3<.42?.05+.12*r4:0.):0.; vec2 ro=vec2(gm.x,gm.y); float roll=step(g.y,zu); vec3 rc=mix(vec3(.72,.71,.67),vec3(.42,.36,.30),step(.6,fract(vAux.y*.61)));
    vec3 Nf=N; float innen=smoothstep(.03,0.,kante); vec3 fc=rf*(1.-.35*innen); if(roll>.5){ float s=fract(gm.y/.052); fc=rc*(.62+.38*smoothstep(0.,.35,s)*smoothstep(1.,.8,s)); Nf=normalize(N+vec3(0.,(.5-s)*.7,0.)); glas=0.; } fc*=1.-.45*smoothstep(.10,0.,min(min(gm.x,sz.x-gm.x),gm.y)); c=fc; N2=Nf; rgh=.45;
    if(glas>.01){ vec2 sc=vec2(floor(g.x*nx),step(vFk.y,g.y)); vec3 Ng=normalize(N+T0*(h21(cell+sc*3.1)-.5)*.018+vec3(0.,(h21(cell*1.7+sc)-.5)*.014,0.)+.0035*(vec3(vns(gm*3.+sd),vns(gm*3.+sd+9.),vns(gm*3.+sd+17.))-.5)); float cs=max(-dot(V,Ng),0.),Fr=min(.075+.925*pow(1.-cs,4.6),1.); if(art>2.5) Fr=min(Fr*1.7+.16,1.);
      float an=art>1.5&&art<2.5?1.:art>.5?step(1.-uWinLit*.9,h21(cell+vAux.y*7.13))*max(uNight,.35):step(1.-uWinLit,h21(cell+vAux.y*7.13))*uNight; float hl; vec3 ra=raum(q+pm*.05,pm,S,sd,art,an,hl); 
      if(art<.5){ vec2 v2=q+pm*.14,gv=(v2-R.xy)/(R.zw-R.xy); float br=r4<.35?1.:.10+.24*r3; float vor=step(min(gv.x,1.-gv.x),br)*step(.14,r3); float fal=.72+.28*sin(gv.x*sz.x*62.+3.*sin(gv.x*sz.x*17.+sd)); float dicht=br>.9?.62:.90; vec3 vc=mix(vec3(.80,.78,.73),vec3(.70,.58,.42),step(.8,r4))*fal; vec3 vl=vc*((uHor*.30+uZen*.10)*(1.-uNight*.9)+max(Ls.z,0.)*so*uSunCol*.22+an*vec3(1.,.72,.42)*.42); ra=mix(ra,vl,vor*dicht); float bl=step(.80,gv.y)*step(.55,r4)*step(abs(fract(gv.x*3.)-.5),.30); ra=mix(ra,vec3(.05,.11,.025)*(uHor*.6)*(.5+vns(gv*vec2(60.,40.))),bl*step(1.-vns(vec2(gv.x*34.,sd))*.18,gv.y)); }
      if(art>1.5&&art<2.5){ for(int k=1;k>=0;k--){ float dz=k==1?1.25:.5; vec2 v2=q+pm*dz; vec2 a=vec2(v2.x*S.x*(k==1?1.1:1.7)+float(k)*.5+sd,(R.w-v2.y)*S.y); float id2=floor(a.x),rn=h21(vec2(id2,sd+float(k))),r8=fract(rn*17.3); float hh=rn<(k==1?.45:.30)?0.:k==1?.55+.75*r8:.12+.38*r8, br=.22+.24*fract(rn*7.7); float w=abs(fract(a.x)-.5); float in2=step(a.y,hh)*step(w,br)*step(0.,a.y); float f4=fract(rn*13.7); vec3 pc=f4<.3?vec3(.62,.60,.55):f4<.5?vec3(.30,.20,.12):f4<.65?vec3(.08,.09,.11):f4<.8?vec3(.34,.10,.08):f4<.9?vec3(.10,.18,.27):vec3(.45,.36,.18); float rand=step(min(br-w,min(hh-a.y,a.y)),.022); pc*=mix(1.,.45,rand)*(.75+.35*vns(a*vec2(6.,7.)+rn*40.)); if(k==1&&f4>.3) pc=mix(pc,vec3(.55,.52,.46),step(abs(a.y-hh*.62),hh*.16)*step(w,br*.7)); // Aufsteller und Ware
          ra=mix(ra,pc*((uHor*.36+uZen*.12)*(1.-uNight*.9)+max(Ls.z,0.)*so*uSunCol*.16+vec3(1.,.86,.66)*(.14+.70*uNight)),in2*step(R.x+.02,v2.x)*step(v2.x,R.z-.02)); } ra=mix(ra,ra*.72,1.-uNight); Fr=max(Fr,.13); }
      vec3 rr=reflect(V,Ng); vec3 sp=skyEnv(rr,.03); if(uEnvOn>.5) sp=mix(sp,textureLod(uEnv,vec3(-rr.x,rr.yz),.4).rgb,smoothstep(130.,40.,D)); sp+=uSunCol*pow(max(dot(rr,uSunDir),0.),2600.)*60.*so; if(art>2.5) ra=mix(ra,vec3(.045,.07,.085)*(uHor+uZen),.55);
      fL=ra*(1.-Fr)*.92+sp*Fr; fG=glas*drin; } }
  col=mix(col,c,drin); fSonne=mix(1.,so,drin); }
`;
