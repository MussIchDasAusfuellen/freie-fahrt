// Himmel, Sonnenstand (50° N), Mond, Wolken, Wetter, Niederschlag, Wasserfläche
import { ORT } from './world.js';
import * as THREE from './three.js';
import { clamp, lerp, smooth } from './util.js';
import { U, COMMON } from './material.js';

export const WEATHER = {
  sonne: { n: 'Sonnig', cloud: 0.18, wet: 0, snow: 0, ice: 0, rain: 0, flakes: 0, fog: 0.00011, light: 1 },
  wolken: { n: 'Bewölkt', cloud: 0.72, wet: 0, snow: 0, ice: 0, rain: 0, flakes: 0, fog: 0.00022, light: 0.5 },
  regen: { n: 'Regen', cloud: 0.95, wet: 1, snow: 0, ice: 0, rain: 0.7, flakes: 0, fog: 0.0007, light: 0.24 },
  gewitter: { n: 'Gewitter', cloud: 1, wet: 1, snow: 0, ice: 0, rain: 1, flakes: 0, fog: 0.0011, light: 0.14, storm: 1 },
  nebel: { n: 'Nebel', cloud: 0.85, wet: 0.25, snow: 0, ice: 0, rain: 0, flakes: 0, fog: 0.0095, light: 0.35 },
  schnee: { n: 'Schneefall', cloud: 0.95, wet: 0, snow: 1, ice: 0, rain: 0, flakes: 1, fog: 0.0016, light: 0.4 },
  eis: { n: 'Glatteis', cloud: 0.4, wet: 0, snow: 0.22, ice: 1, rain: 0, flakes: 0, fog: 0.0005, light: 0.75 },
};
const C = (r, g, b) => new THREE.Color(r, g, b);
// Sonnenhöhe (Grad) → Zenit, Horizont, Sonnenlicht, Stärke, Umgebungslicht
const TAB = [
  [-14, C(0.004, 0.007, 0.018), C(0.012, 0.017, 0.032), C(0.35, 0.45, 0.8), 0.22, 0.16], [-7, C(0.015, 0.03, 0.085), C(0.07, 0.075, 0.12), C(0.4, 0.45, 0.7), 0.16, 0.25], [-2, C(0.05, 0.10, 0.25), C(0.55, 0.30, 0.20), C(1, 0.42, 0.18), 0.15, 0.5],
  [2, C(0.10, 0.20, 0.44), C(0.95, 0.55, 0.32), C(1, 0.52, 0.24), 1.5, 0.8], [8, C(0.14, 0.30, 0.62), C(0.88, 0.74, 0.60), C(1, 0.75, 0.50), 2.8, 1.05], [20, C(0.12, 0.31, 0.72), C(0.62, 0.74, 0.88), C(1, 0.88, 0.70), 4.1, 1.22], [60, C(0.085, 0.27, 0.70), C(0.52, 0.69, 0.89), C(1, 0.94, 0.83), 4.8, 1.32],
];

// Sonnenlicht mit zwei Schattenkarten: scharf um das Fahrzeug, grob bis zum Rand der nahen Landschaft
function kaskade() {
  const k = 'lights_fragment_begin', s = THREE.ShaderChunk[k], a = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;'; if (!s.includes(a) || s.includes('KASKADE')) return;
  THREE.ShaderChunk[k] = s.replace(a, `// KASKADE
		#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
		if ( directLight.visible && receiveShadow ) { vec3 kc = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w; vec2 ke = abs( kc.xy - .5 ); float kk = smoothstep( .40, .485, max( ke.x, ke.y ) ), ks = 1.;
			if ( kk < 1. ) ks = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
			if ( kk > 0. ) { vec3 wc = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w; vec2 we = abs( wc.xy - .5 ); float wk = smoothstep( .495, .44, max( we.x, we.y ) ); float ws = getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ); ks = mix( ks, mix( 1., ws, wk ), kk ); }
			directLight.color *= ks; }
		#elif UNROLLED_LOOP_INDEX == 1
		directLight.color *= 0.;
		#else
		` + a + `
		#endif`);
}

// Wasserbild; feld: bewegtes Wellenfeld rund um ein Boot (boot.js), sonst die ruhige Fläche bis zum Horizont
export const wasserFrag = feld => COMMON + `varying vec3 vW; uniform vec3 fogC; uniform float fogD; uniform vec4 uLoch; ${feld ? 'varying vec2 vG; varying float vK;' : ''} void main(){ ${feld ? '' : 'if(uLoch.w>.5&&max(abs(vW.x-uLoch.x),abs(vW.z-uLoch.y))<uLoch.z) discard;'} vec3 v=vW-cameraPosition; float D=length(v); v/=D; float k=smoothstep(900.,20.,D); vec2 p=vW.xz; vec2 g=vec2(0.); for(int i=0;i<3;i++){ float s=.13*pow(2.3,float(i)); vec2 q=p*s+uTime*vec2(.22,.17)*(1.+float(i)*.5); float a=vns(q); g+=vec2(vns(q+vec2(.35,0.))-a,vns(q+vec2(0.,.35))-a)*(.9-float(i)*.2); } ${feld ? 'vec3 n=normalize(vec3(g.x*.42*k-vG.x,1.,g.y*.42*k-vG.y));' : 'vec3 n=normalize(vec3(g.x*.42*k,1.,g.y*.42*k));'} float f=.03+.97*pow(1.-max(dot(-v,n),0.),5.); vec3 r=reflect(v,n); r.y=abs(r.y); vec3 deep=mix(vec3(.012,.05,.055),uZen*.10,.4)*(.25+dot(uHor,vec3(.33))); ${ORT ? '' : 'float fl=p.y>3880.?smoothstep(4095.,3930.,p.y):0.; deep=mix(deep,mix(vec3(.030,.190,.190),vec3(.16,.34,.29),fl*fl)*(.30+.95*dot(uHor,vec3(.33))),fl*.85);'} vec3 c=mix(deep,skyEnv(r,.05),f); c+=uSunCol*pow(max(dot(r,uSunDir),0.),260.)*3.; ${feld ? 'c=mix(c,vec3(.80,.86,.88)*(.25+dot(uHor,vec3(.5))),smoothstep(.55,1.05,vK+.35*(vns(p*1.9+uTime*.3)-.5))*.55);' : ''} float fg=1.-exp(-fogD*fogD*D*D); c=mix(c,fogC,fg); gl_FragColor=vec4(c,mix(${ORT ? '.86' : 'mix(.90,.50,fl*fl)'},1.,f));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; this.q = q; this.time = 13; this.mode = 'sync'; this.speed = 1; this.w = 'sonne'; this.auto = false; this.cur = { ...WEATHER.sonne }; this.fade = 1; this.flash = 0; this.surf = { wet: 0, snow: 0, ice: 0 };
    this.sun = new THREE.DirectionalLight(0xffffff, 3); scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.hemi); scene.fog = new THREE.FogExp2(0xaabbcc, 0.0002);
    if (q.shadow) { this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(q.shadow, q.shadow); const d = q.shadowD; s.camera.left = -d; s.camera.right = d; s.camera.top = d; s.camera.bottom = -d; s.camera.near = 1; s.camera.far = 900; s.bias = -0.0011; s.normalBias = 0.22;
      if (q.weit) { this.sun2 = new THREE.DirectionalLight(0x000000, 0); scene.add(this.sun2, this.sun2.target); this.sun2.castShadow = true; const w = this.sun2.shadow, e = q.weit; w.mapSize.set(q.weitN || 2048, q.weitN || 2048); w.camera.left = -e; w.camera.right = e; w.camera.top = e; w.camera.bottom = -e; w.camera.near = 1; w.camera.far = 1500; w.bias = -0.0016; w.normalBias = 0.5 + 1.8 * e / (q.weitN || 2048); w.autoUpdate = false; w.needsUpdate = true; kaskade(); } }
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uSunC: { value: C(1, 1, 1) }, uStar: { value: 0 }, uCl: { value: 0.3 }, uClC: { value: C(1, 1, 1) }, uFl: { value: 0 }, uMoon: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
      fragmentShader: '#define FEINWOLK\n' + COMMON + `uniform vec3 uSunC,uClC,uMoon; uniform float uStar,uCl,uFl; varying vec3 vD;
      float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<${q.clouds};i++){ s+=a*vns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(h,.42)); float sd=max(dot(d,uSunDir),0.); float vis=1.-uCl*.93;
        c+=uSunC*(pow(sd,6.)*.10+pow(sd,48.)*.22+pow(sd,420.)*.8)*vis; c+=uSunC*smoothstep(.99985,.99993,sd)*14.*vis*step(-.02,d.y);
        if(uStar>0.&&d.y>0.){ vec3 g=floor(d*190.); float s=h21(g.xy+g.z*17.3); float t=step(.9972,s)*smoothstep(.55,.1,length(fract(d*190.)-.5)); c+=vec3(.8,.88,1.)*t*uStar*(.4+fract(s*991.))*(1.-uCl); }
        float md=dot(d,uMoon); c+=vec3(.9,.92,.85)*smoothstep(.99990,.99994,md)*uStar*1.3*(1.-uCl*.9)*(.7+.3*vns(d.xy*240.)); c+=vec3(.25,.3,.4)*pow(max(md,0.),300.)*uStar*.35;
        c=wolkMix(c,d,uClC*.95); if(uWolkAn<.5&&d.y>.01){ vec2 p=d.xz/(d.y+.09)*1.25+uTime*vec2(.0045,.002); float n=fb(p), n2=fb(p+uSunDir.xz*.13+.02); float cv=smoothstep(1.-uCl*.93-.18,1.-uCl*.80+.14,n*1.22); float lit=clamp(.55+(n-n2)*2.6,0.,1.4);
          vec3 cc=mix(uHor*.62+uZen*.12,uClC,lit); cc=mix(cc,uHor*.72,smoothstep(.75,1.,uCl)*.55); cc+=uSunC*pow(sd,12.)*.22*vis; c=mix(c,cc,cv*smoothstep(.01,.16,d.y)*.96); }
        c+=uFl*vec3(.7,.78,1.)*(.4+.6*vns(d.xz*3.)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.dome.renderOrder = 10; this.dome.frustumCulled = false; scene.add(this.dome);
    // Niederschlag: Würfel aus Strichen/Flocken, der mit der Kamera wandert
    const n = q.drops, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, v: { value: new THREE.Vector3() }, col: { value: C(1, 1, 1) }, a: { value: 0 } }, vertexShader: 'attribute float e; uniform float t; uniform vec3 c,v; varying float vA; void main(){ vec3 B=vec3(34.,20.,34.); vec3 o=position*B+vec3(1.5,-11.-fract(position.x*37.)*3.,.6)*t; vec3 q=mod(o-c,B)-B*.5; vec3 d=(vec3(1.5,-11.,.6)-v)*.028; vA=(1.-e)*smoothstep(17.,6.,length(q)); gl_Position=projectionMatrix*viewMatrix*vec4(c+q+d*e,1.); }', fragmentShader: 'uniform vec3 col; uniform float a; varying float vA; void main(){ gl_FragColor=vec4(col,a*(.12+vA*.5)); }' })); this.rain.frustumCulled = false; scene.add(this.rain);
    const m = q.drops, f = new Float32Array(m * 3); for (let i = 0; i < f.length; i++) f[i] = Math.random(); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(f, 3));
    this.snow = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, col: { value: C(1, 1, 1) }, a: { value: 0 }, h: { value: 600 } }, vertexShader: 'uniform float t,h; uniform vec3 c; varying float vA; void main(){ vec3 B=vec3(40.,22.,40.); vec3 o=position*B+vec3(sin(t*.8+position.y*40.)*.7+t*.9,-1.7*t,cos(t*.6+position.x*30.)*.7); vec3 q=mod(o-c,B)-B*.5; vec4 m=viewMatrix*vec4(c+q,1.); vA=smoothstep(20.,8.,length(q)); gl_Position=projectionMatrix*m; gl_PointSize=clamp(h*.028*(.6+position.z)/-m.z,1.,14.); }', fragmentShader: 'uniform vec3 col; uniform float a; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(col,a*vA*smoothstep(.5,.15,d)); }' })); this.snow.frustumCulled = false; scene.add(this.snow);
    // Wasser
    const wg = new THREE.PlaneGeometry(18000, 18000, 1, 1).rotateX(-Math.PI / 2); this.water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, fogC: { value: scene.fog.color }, fogD: { value: 0 }, uLoch: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: wasserFrag(0) })); this.water.renderOrder = 2; scene.add(this.water);
    this.zen = C(0, 0, 0); this.hor = C(0, 0, 0); this.sc = C(0, 0, 0); this.sunDir = new THREE.Vector3(0, 1, 0);
  }
  set(w) { this.auto = w === 'auto'; if (!this.auto) this.w = w; else this.nextT = 0; }
  get hours() { return this.time; }
  update(dt, cam, world, focus) {
    const now = new Date(); let doy = 135;
    if (this.mode === 'sync') { this.time = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600; } else this.time = (this.time + dt * this.speed / 3600) % 24;
    if (this.auto) { this.nextT = (this.nextT || 0) - dt; if (this.nextT <= 0) { this.nextT = 120 + Math.random() * 180; const k = ['sonne', 'sonne', 'wolken', 'wolken', 'regen', 'gewitter', 'nebel', 'schnee', 'eis']; this.w = k[Math.random() * k.length | 0]; } }
    const T = WEATHER[this.w], c = this.cur, k = 1 - Math.exp(-dt * 0.55); for (const q of ['cloud', 'rain', 'flakes', 'fog', 'light']) c[q] += (T[q] - c[q]) * k; const s = this.surf; for (const q of ['wet', 'snow', 'ice']) { const r = T[q] > s[q] ? 0.16 : 0.10; s[q] += clamp(T[q] - s[q], -r * dt, r * dt); world.weather[q] = s[q]; }
    // Sonnenstand
    const dst = 2, H = (this.time - dst + 0.63 - 12) * Math.PI / 12, de = -0.4093 * Math.cos(2 * Math.PI * (doy + 10) / 365), la = 0.8727, sE = Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), el = Math.asin(sE), ex = -Math.cos(de) * Math.sin(H), nz = Math.cos(la) * Math.sin(de) - Math.sin(la) * Math.cos(de) * Math.cos(H);
    const d = this.sunDir.set(ex, sE, -nz).normalize(), deg = el * 57.3; this.el = deg; let i = 1; while (i < TAB.length - 1 && TAB[i][0] < deg) i++; const a = TAB[i - 1], b = TAB[i], t = clamp((deg - a[0]) / (b[0] - a[0]), 0, 1);
    this.zen.lerpColors(a[1], b[1], t); this.hor.lerpColors(a[2], b[2], t); this.sc.lerpColors(a[3], b[3], t); let I = lerp(a[4], b[4], t), am = lerp(a[5], b[5], t);
    const oc = smooth(0.45, 1, c.cloud), g = (this.hor.r + this.hor.g + this.hor.b) / 3 * (0.55 + 0.35 * c.light), gz = (this.zen.r + this.zen.g + this.zen.b) / 3 * (0.7 + 0.4 * c.light) + g * 0.25; const G1 = C(g * 0.95, g, g * 1.06), G2 = C(gz * 0.95, gz, gz * 1.08); this.hor.lerp(G1, oc * 0.92); this.zen.lerp(G2, oc * 0.94);
    // Gewitter: Blitz
    if (T.storm && this.surf.wet > 0.3) { this.fl = (this.fl === undefined ? 5 : this.fl) - dt; if (this.fl < 0) { this.fl = 5 + Math.random() * 14; this.flash = 1; this.thunder = 0.6 + Math.random() * 3; } } this.flash = Math.max(0, this.flash - dt * (Math.random() < 0.2 ? 1 : 4)); if (this.thunder > 0) { this.thunder -= dt; if (this.thunder <= 0 && this.onThunder) this.onThunder(); }
    const night = smooth(3, -5, deg), vis = Math.pow(c.light, 0.9); U.uNight.value = Math.max(smooth(4, -3, deg), smooth(0.4, 0.12, c.light) * 0.6 * smooth(20, 6, deg)); this.night = night; this.dark = Math.max(smooth(6, 0, deg), smooth(0.36, 0.2, c.light) * 0.9); // dunkel genug für Abblendlicht
    const sd = deg > -3 ? d : this.moon || (this.moon = new THREE.Vector3(0.45, 0.62, 0.3).normalize()); this.sun.color.copy(this.sc); this.sun.intensity = I * vis * (deg > -3 ? 1 : 1 - c.cloud * 0.8) + this.flash * 3; this.hemi.intensity = (this.q.post ? 1.16 : 1) * am * (0.92 + 0.36 * oc) * lerp(1, 0.75 + 0.3 * c.light, oc) + this.flash * 2;
    const snowUp = s.snow * 0.35; this.hemi.color.copy(this.zen).lerp(this.hor, 0.86).multiplyScalar(1.5 / Math.max(0.12, this.zen.g + this.hor.g)); this.hemi.groundColor.setRGB(0.40 + snowUp, 0.37 + snowUp, 0.31 + snowUp).multiplyScalar(0.9);
    // Schatten folgt dem Fahrzeug, auf Texel gerastet
    const f = focus, D = this.q.shadowD || 60, tx = 2 * D / (this.q.shadow || 1024); const px = Math.round(f.x / tx) * tx, pz = Math.round(f.z / tx) * tx; this.sun.target.position.set(px, f.y, pz); this.sun.position.set(px + sd.x * 400, f.y + Math.max(sd.y, 0.06) * 400, pz + sd.z * 400); this.sun.target.updateMatrixWorld();
    if (this.sun2) { const L = this.l2, E = this.q.weit, t2 = 2 * E / (this.q.weitN || 2048); this.t2 = (this.t2 || 0) + dt; if (!L || Math.hypot(f.x - L.x, f.z - L.z) > E * 0.16 || this.t2 > (this.weitNeu ? 0.5 : 9) || Math.abs(sd.x - L.sx) + Math.abs(sd.y - L.sy) > 0.006) { this.t2 = 0; this.weitNeu = false; const ax = Math.round(f.x / t2) * t2, az = Math.round(f.z / t2) * t2; this.sun2.target.position.set(ax, f.y, az); this.sun2.position.set(ax + sd.x * 700, f.y + Math.max(sd.y, 0.06) * 700, az + sd.z * 700); this.sun2.target.updateMatrixWorld(); this.sun2.shadow.needsUpdate = true; this.l2 = { x: f.x, z: f.z, sx: sd.x, sy: sd.y }; } }
    this.scene.fog.color.copy(this.hor).multiplyScalar(0.94); this.scene.fog.density = c.fog + (this.q.fogMin || 0);
    U.uZen.value.copy(this.zen); U.uHor.value.copy(this.hor); U.uGndC.value.setRGB(0.19, 0.19, 0.17).lerp(C(0.7, 0.74, 0.8), s.snow * 0.8).multiplyScalar((this.hor.g + this.zen.g) * 0.75); U.uSunDir.value.copy(sd); U.uSunCol.value.copy(this.sc).multiplyScalar(this.sun.intensity * 0.8); U.uTime.value = (U.uTime.value + dt) % 3600; U.uWet.value = s.wet; U.uSnow.value = s.snow; U.uIce.value = s.ice; U.uRain.value = c.rain; U.uCloud.value = c.cloud; const hh = this.time; U.uWinLit.value = hh > 17 && hh < 23 ? 0.52 : hh >= 23 ? lerp(0.45, 0.2, hh - 23) : hh < 5 ? 0.07 : 0.28;
    U.uCity.value += (smooth(1300, 850, Math.hypot(f.x, f.z)) - U.uCity.value) * Math.min(1, dt);
    const u = this.dome.material.uniforms; u.uSunC.value.copy(this.sc).multiplyScalar(deg > -6 ? 1 : 0); u.uStar.value = smooth(-3, -9, deg); u.uCl.value = c.cloud; u.uFl.value = this.flash; u.uMoon.value.set(0.45, 0.62, 0.3).normalize(); u.uClC.value.copy(this.sc).lerp(C(1, 1, 1), 0.45).multiplyScalar(lerp(0.02, 1.05, smooth(-6, 14, deg)) * (0.45 + 0.6 * c.light)); if (deg > -4) u.uSunDir.value = U.uSunDir.value; this.dome.position.copy(cam.position);
    const cp = cam.position, cv = this.cv || (this.cv = { x: cp.x, y: cp.y, z: cp.z, v: new THREE.Vector3() }); if (dt > 0) { const jump = Math.hypot(cp.x - cv.x, cp.z - cv.z) > 40; if (!jump) cv.v.set((cp.x - cv.x) / dt, (cp.y - cv.y) / dt, (cp.z - cv.z) / dt); cv.x = cp.x; cv.y = cp.y; cv.z = cp.z; }
    const lum = 0.25 + (this.hor.g) * 0.9; this.rain.visible = c.rain > 0.03 && !this.innen; this.snow.visible = c.flakes > 0.03 && !this.innen; const ru = this.rain.material.uniforms; ru.t.value = (ru.t.value + dt) % 600; ru.c.value.copy(cp); ru.v.value.copy(cv.v).clampLength(0, 45); ru.a.value = c.rain; ru.col.value.setRGB(lum * 0.9, lum * 0.95, lum); const su = this.snow.material.uniforms; su.t.value = (su.t.value + dt) % 600; su.c.value.copy(cp); su.a.value = c.flakes; su.col.value.setScalar(Math.min(1, lum)); su.h.value = this.ih || this.r.domElement.height;
    this.water.position.set(Math.round(cp.x / 50) * 50, 0, Math.round(cp.z / 50) * 50); this.water.material.uniforms.fogD.value = this.scene.fog.density; this.water.visible = true;
    this.r.toneMappingExposure = lerp(this.q.post ? 0.94 : 0.82, 1.25, night) * lerp(1, 1.18, oc * (1 - night));
  }
}
