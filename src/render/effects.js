import * as THREE from 'three';
import { COMMON, rgb } from './materials.js';

// Spray thrown up by the bows.
export function makeSpray(style, shared, count = 420) {
  const pos = new Float32Array(count * 3).fill(-99), size = new Float32Array(count), vel = [], life = new Float32Array(count);
  for (let i = 0; i < count; i++) vel.push([0, 0, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const scale = { value: 600 };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...shared, uScale: scale, uColor: { value: rgb(style.sea4[3]) } },
    vertexShader: `attribute float size; uniform float uScale; varying float vD; void main(){ vec4 v=viewMatrix*vec4(position,1.); vD=-v.z;
      gl_Position=projectionMatrix*v; gl_PointSize=size*uScale/max(1.,-v.z); }`,
    fragmentShader: `${COMMON} uniform vec3 uColor; varying float vD; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard;
      gl_FragColor=vec4(finish(mix(uColor,uInk,step(.41,r)*step(.01,uPaper)*.75),vD),1.); }` }));
  m.frustumCulled = false;
  let next = 0;
  return { mesh: m, scale,
    emit(x, y, z, vx, vy, vz) { const i = next = (next + 1) % count; pos.set([x, y, z], i * 3); vel[i] = [vx, vy, vz]; life[i] = 1; size[i] = .1 + Math.random() * .24; },
    step(dt) { for (let i = 0; i < count; i++) if (life[i] > 0) { life[i] -= dt * .8; vel[i][1] -= 9 * dt;
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i][k] * dt; if (life[i] <= 0) pos[i * 3 + 1] = -99; }
      g.attributes.position.needsUpdate = g.attributes.size.needsUpdate = true; } };
}

// Wind you can see: strokes that run downwind and curl over.
export function makeWind(style, shared, travel) {
  const N = 60, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = Math.max(0, t - .68) / .32 * Math.PI * 1.9, r = 1.7 * (1 - Math.max(0, t - .68));
    const x = t < .68 ? (t - .68) * 26 : Math.sin(a) * r, y = t < .68 ? Math.sin(t * 9) * .35 : (1 - Math.cos(a)) * r;
    pos.push(x, y, 0, x, y, 0); uv.push(t, 0, t, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const group = new THREE.Group(), list = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { ...shared, uColor: { value: rgb(style.wind) }, uP: { value: 0 } },
      vertexShader: `uniform float uP; varying vec2 vU; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(position,1.);
        float w=.15*sin(3.14159*clamp((uv.x-uP+.5)/.5,0.,1.)); v.y+=(uv.y-.5)*2.*w; v.x+=(uv.y-.5)*w; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uP; varying vec2 vU; void main(){ float a=step(uP-.5,vU.x)*step(vU.x,uP); if(a<.5) discard; gl_FragColor=vec4(uColor,.9); }` });
    const m = new THREE.Mesh(g, mat); m.rotation.y = -travel; m.frustumCulled = false; group.add(m);
    list.push({ m, mat, p: Math.random() * 1.6, i });
  }
  return { group, step(dt, boats) { for (const w of list) { w.p += dt * .55;
    if (w.p > 1.6 || !w.placed) { if (w.placed) w.p = 0; w.placed = true; const b = boats[w.i % 3];
      w.m.position.set(b.x + (Math.random() - .5) * 20, 4 + Math.random() * 12, b.z - 4 - Math.random() * 26); }
    w.mat.uniforms.uP.value = w.p; } } };
}
