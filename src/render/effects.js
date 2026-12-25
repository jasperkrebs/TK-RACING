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
export function makeWind(style, shared, travel, count = 14) {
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
  for (let i = 0; i < count; i++) {
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { ...shared, uColor: { value: rgb(style.wind) }, uP: { value: 0 } },
      vertexShader: `uniform float uP; varying vec2 vU; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(position,1.);
        float w=.15*sin(3.14159*clamp((uv.x-uP+.5)/.5,0.,1.)); v.y+=(uv.y-.5)*2.*w; v.x+=(uv.y-.5)*w; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uP; varying vec2 vU; void main(){ float a=step(uP-.5,vU.x)*step(vU.x,uP); if(a<.5) discard; gl_FragColor=vec4(uColor,.9); }` });
    const m = new THREE.Mesh(g, mat); m.rotation.y = -travel; m.frustumCulled = false; group.add(m);
    list.push({ m, mat, p: Math.random() * 1.6, i });
  }
  return { group, step(dt, boats, rate = 1, angle = travel) { for (const w of list) { w.p += dt * .55 * rate; w.m.rotation.y = -angle;
    if (w.p > 1.6 || !w.placed) { if (w.placed) w.p = 0; w.placed = true; const b = boats[w.i % boats.length];
      w.m.position.set(b.x + (Math.random() - .5) * 20, 4 + Math.random() * 12, b.z - 4 - Math.random() * 26); }
    w.mat.uniforms.uP.value = w.p; } } };
}

// Two foam ribbons per boat that stay on the water where the boat really went.
export function makeTrails(style, shared, waves, waveGlsl, boats = 3, points = 46, gap = 2) {
  const strips = boats * 2, verts = strips * points * 2, pos = new Float32Array(verts * 3), age = new Float32Array(verts * 2), idx = [];
  for (let s = 0; s < strips; s++) for (let i = 0; i < points; i++) for (let k = 0; k < 2; k++) {
    const v = (s * points + i) * 2 + k; age[v * 2] = i / (points - 1); age[v * 2 + 1] = k;
    if (i < points - 1 && k === 0) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(age, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40,
    uniforms: { ...shared, uWaves: waves.uniform, uTotal: waves.total, uColor: { value: rgb(style.sea4[3]) }, uMid: { value: rgb(style.sea4[2]) } },
    // position.y carries the strength (0 where the boat stood still)
    vertexShader: `${waveGlsl} varying vec2 vU; varying vec3 vW; varying float vK; void main(){ vU=uv; vK=position.y; vec2 p=position.xz;
      for(int i=0;i<3;i++) p=position.xz-waveOffset(p).xz; vW=vec3(position.x,waveOffset(p).y+.1,position.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `${COMMON} uniform vec3 uColor,uMid; uniform float uTime; varying vec2 vU; varying vec3 vW; varying float vK;
      void main(){ vec2 c=cells(vW.xz*.85,uTime*.5); float e=1.-abs(vU.y-.5)*2.;
        float f=e*1.1+.25-c.x*.75-vU.x*.85-(1.-vK)*.8; if(f<-.07) discard;
        vec3 col=mix(uInk,uColor,aa(f)); col=mix(col,uMid,aa(c.x-.52)*aa(.3-f)*.8);
        gl_FragColor=vec4(finish(col,distance(vW,cameraPosition)),1.); }` }));
  m.frustumCulled = false;
  const hist = Array.from({ length: boats }, () => []);
  return { mesh: m, step(list) {
    list.forEach((b, n) => {
      const h = hist[n], f = [-Math.sin(b.h), -Math.cos(b.h)], now = { x: b.x - f[0] * 3.5, z: b.z - f[1] * 3.5, rx: Math.cos(b.h), rz: -Math.sin(b.h), k: Math.min(1, b.v / 5) };
      if (!h.length || Math.hypot(now.x - h[0].x, now.z - h[0].z) > gap) { h.unshift(now); if (h.length > points) h.pop(); }
      for (let s = 0; s < 2; s++) for (let i = 0; i < points; i++) {
        const p = i === 0 ? now : h[Math.min(i - 1, h.length - 1)], side = s ? 2.1 : -2.1, w = .45 + i * .035;
        for (let k = 0; k < 2; k++) { const o = side + (k ? w : -w), v = (((n * 2 + s) * points + i) * 2 + k) * 3;
          pos[v] = p.x + p.rx * o; pos[v + 1] = p.k; pos[v + 2] = p.z + p.rz * o; }
      }
    });
    g.attributes.position.needsUpdate = true;
  } };
}
