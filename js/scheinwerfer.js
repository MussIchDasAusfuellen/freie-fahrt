// Zwei Scheinwerfer aus einer Lichtquelle: Der Schattierer rechnet für jeden Punkt den Anteil des linken und des rechten Lichtkegels aus.
// Abblendlicht mit Hell-Dunkel-Grenze, die nach rechts ansteigt; Fernlicht darüber hinaus. So bleibt der Rechenaufwand bei einer Leuchte.
import * as THREE from './three.js';
const C = THREE.ShaderChunk, a = C.lights_pars_begin.indexOf('void getSpotLightInfo'), b = C.lights_pars_begin.indexOf('#endif', a);
if (a > 0 && b > a) C.lights_pars_begin = C.lights_pars_begin.slice(0, a) + `
  void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
    vec3 D=-spotLight.direction, R=normalize(cross(D,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)), O=cross(R,D), m=spotLight.position-geometryPosition;
    float w=spotLight.coneCos*2., fern=step(.99,spotLight.penumbraCos), sum=0.;
    for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec3 q=-m-R*s*w; float x=dot(q,D); if(x<.02) continue; float h=dot(q,R)/x-s*.035, v=dot(q,O)/x, cut=-.011+clamp(h*.2,0.,.04), t=max(0.,cut-v);
      float k=(.80*exp(-h*h*52.)+.20*exp(-h*h*3.2))*smoothstep(cut+.012,cut-.010,v)/(1.+t*t*150.)*clamp(x*.05,.42,1.);
      k+=.012*exp(-h*h*4.-v*v*9.); k+=fern*exp(-h*h*46.-v*v*60.)*1.1;
      sum+=k*smoothstep(.1,1.8,x)*getDistanceAttenuation(length(q),spotLight.distance,spotLight.decay); }
    light.direction=normalize(m); light.color=spotLight.color*sum; light.visible=sum>0.;
  }
` + C.lights_pars_begin.slice(b);
// w: Abstand der Scheinwerfer von der Fahrzeugmitte, fern: Fernlicht. Beides reist in den Winkelangaben der Leuchte mit
export function strahl(spot, w, fern) { spot.angle = Math.acos(Math.min(0.95, w / 2)); spot.penumbra = fern ? 1 : 0; }
