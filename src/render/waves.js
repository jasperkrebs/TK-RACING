// One wave function, written twice: GLSL draws the sea, JS floats the boats on it.
// Both read the same uniform array, so boats always sit exactly on the drawn water.
import * as THREE from 'three';

export const WAVE_COUNT = 6;
export const TRAVEL = Math.atan2(0.82, 0.57); // main direction the waves travel (xz angle)

// angle offset, wavelength (m), amplitude (m) at sea state 1
const SPEC = [
  [0.0, 58, 1.55], [0.42, 37, 0.82], [-0.5, 25, 0.5],
  [0.8, 15, 0.25], [-0.95, 10.5, 0.15], [0.2, 7, 0.09],
];

export function makeWaves() {
  const a = SPEC.map(() => new THREE.Vector4()); // dir.x, dir.z, k, amp
  const waves = { uniform: { value: a }, total: { value: 1 }, set(sea) {
    let sum = 0;
    SPEC.forEach(([off, len, amp], i) => {
      const t = TRAVEL + off, A = amp * sea;
      a[i].set(Math.cos(t), Math.sin(t), (Math.PI * 2) / len, A);
      sum += A;
    });
    waves.total.value = sum;
  } };
  waves.set(1);

  const displace = (x, z, t, out) => {
    let dx = 0, dy = 0, dz = 0;
    for (const w of a) {
      const ph = w.z * (w.x * x + w.y * z) - Math.sqrt(9.81 * w.z) * t * 0.8;
      const c = Math.cos(ph) * w.w * 0.85;
      dx += w.x * c; dz += w.y * c; dy += Math.sin(ph) * w.w;
    }
    return out.set(dx, dy, dz);
  };
  const v = new THREE.Vector3();
  // Height of the surface at a world position (undo the sideways motion by iteration).
  waves.height = (x, z, t) => {
    let px = x, pz = z;
    for (let i = 0; i < 3; i++) { displace(px, pz, t, v); px = x - v.x; pz = z - v.z; }
    return displace(px, pz, t, v).y;
  };
  return waves;
}

export const WAVES_GLSL = /* glsl */`
uniform vec4 uWaves[${WAVE_COUNT}];
uniform float uTotal, uTime;
vec3 waveOffset(vec2 p){
  vec3 o = vec3(0.);
  for(int i=0;i<${WAVE_COUNT};i++){
    vec4 w = uWaves[i];
    float ph = w.z*dot(w.xy,p) - sqrt(9.81*w.z)*uTime*.8;
    float c = cos(ph)*w.w*.85;
    o += vec3(w.x*c, sin(ph)*w.w, w.y*c);
  }
  return o;
}
// xyz = normal, w = how pinched the surface is (1 flat, towards 0 at sharp crests)
vec4 waveNormal(vec2 p){
  vec3 n = vec3(0.,1.,0.); float j = 1.;
  for(int i=0;i<${WAVE_COUNT};i++){
    vec4 w = uWaves[i];
    float ph = w.z*dot(w.xy,p) - sqrt(9.81*w.z)*uTime*.8, ka = w.z*w.w;
    n.xz -= w.xy*ka*cos(ph); n.y -= .85*ka*sin(ph); j -= .85*ka*sin(ph);
  }
  return vec4(normalize(n), j);
}`;

export const NOISE_GLSL = /* glsl */`
float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ float n=hash(p); return vec2(n,hash(p+n*7.3+1.7)); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
// distance to nearest cell point (x) and second nearest (y): scalloped foam
vec2 cells(vec2 p,float t){ vec2 i=floor(p),f=fract(p); vec2 d=vec2(9.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=hash2(i+g);
    o=.5+.4*sin(t+6.283*o); float r=length(g+o-f);
    if(r<d.x) d=vec2(r,d.x); else if(r<d.y) d.y=r; } return d; }
float aa(float v){ float w=fwidth(v)*.75+1e-5; return smoothstep(-w,w,v); }
vec3 paper(vec3 c, vec2 px, float k){
  float g = noise(px*vec2(.9,.12))*.5 + noise(px*vec2(.1,.8))*.3 + hash(floor(px))*.2;
  return c*(1.+(g-.5)*k);
}`;
