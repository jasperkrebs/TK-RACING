import * as THREE from 'three';
import { COMMON, rgb } from './materials.js';

// Water in the air: drops that stretch along their flight and tear at the edge like the claws of the great wave.
export function makeSpray(style, shared, count = 420) {
  const pos = new Float32Array(count * 3).fill(-99), vel = new Float32Array(count * 3), size = new Float32Array(count), full = new Float32Array(count), life = new Float32Array(count);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('vel', new THREE.BufferAttribute(vel, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const scale = { value: 600 };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...shared, uScale: scale, uColor: { value: rgb(style.sea4[3]) }, uMid: { value: rgb(style.sea4[2]) } },
    vertexShader: `attribute float size; attribute vec3 vel; uniform float uScale; varying float vD,vS,vR,vB; varying vec2 vF;
      void main(){ vB=smoothstep(.2,.32,size); vec4 v=viewMatrix*vec4(position,1.), e=viewMatrix*vec4(position+vel*.05,1.); vD=-v.z; vec2 d=e.xy/max(1.,-e.z)-v.xy/max(1.,-v.z); float l=length(d);
      vF=l>1e-5?d/l:vec2(0.,1.); vS=1.+min(1.1,l*max(1.,-v.z)*1.6); vR=fract(size*91.7)*6.; gl_Position=projectionMatrix*v; gl_PointSize=size*uScale*vS/max(1.,-v.z); }`,
    fragmentShader: `${COMMON} uniform vec3 uColor,uMid; varying float vD,vS,vR,vB; varying vec2 vF;
      void main(){ vec2 q=gl_PointCoord-.5; q.y=-q.y; q=vec2(dot(q,vec2(vF.y,-vF.x))*vS*vS,dot(q,vF)); q.x*=1.+q.y*.7;
      float r=length(q)+.014*sin(atan(q.y,q.x)*4.+vR); if(r>.46) discard;
      vec3 c=mix(uColor,uMid,step(.3,r)*step(q.y,-.05)*.7*vB);
      gl_FragColor=vec4(finish(mix(c,uInk,step(.41,r)*step(.01,uPaper)*.6*vB),vD),1.); }` }));
  m.frustumCulled = false;
  let next = 0;
  return { mesh: m, scale, drift: [0, 0],
    emit(x, y, z, vx, vy, vz, big = .1 + Math.random() * .24) { big *= 1.35; const i = next = (next + 1) % count, k = i * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; vel[k] = vx; vel[k + 1] = vy; vel[k + 2] = vz; life[i] = 1; full[i] = big; },
    step(dt) { const drag = Math.exp(-dt * .7);
      for (let i = 0; i < count; i++) if (life[i] > 0) { const k = i * 3; life[i] -= dt * .7;
        vel[k] = (vel[k] - this.drift[0]) * drag + this.drift[0]; vel[k + 1] -= 9.8 * dt; vel[k + 2] = (vel[k + 2] - this.drift[1]) * drag + this.drift[1]; // the wind carries it off
        for (let j = 0; j < 3; j++) pos[k + j] += vel[k + j] * dt;
        size[i] = full[i] * Math.min(1, life[i] * 2.4, (1 - life[i]) * 14 + .4); if (life[i] <= 0) pos[k + 1] = -99; }
      g.attributes.position.needsUpdate = g.attributes.vel.needsUpdate = g.attributes.size.needsUpdate = true; } };
}

// The bow wave: on both sides of each hull a sheet of water peels off, arcs over and breaks into foam.
export function makeBowWave(style, shared, waves, waveGlsl, hull = 2.1, single = false) {
  const A = 26, V = 9, pos = [], side = [], idx = [];
  for (const hull of [-1, 1]) for (const out of single ? [hull] : [-1, 1]) for (let i = 0; i <= A; i++) for (let j = 0; j <= V; j++) {
    const n = pos.length / 3; pos.push(hull, i / A, j / V); side.push(out);
    if (i < A && j < V) idx.push(n, n + 1, n + V + 1, n + 1, n + V + 2, n + V + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx);
  const power = new THREE.Vector2(), run = { value: 0 };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    uniforms: { ...shared, uWaves: waves.uniform, uTotal: waves.total, uPower: { value: power }, uRun: run, uBody: { value: rgb(style.sea4[1]) }, uMid: { value: rgb(style.sea4[2]) }, uColor: { value: rgb(style.sea4[3]) } },
    vertexShader: `${waveGlsl} uniform vec2 uPower; uniform float uRun; attribute float side; varying vec3 vU; varying float vK; varying vec3 vW;
      void main(){ float a=position.y,v=position.z,k=position.x<0.?uPower.x:uPower.y; vK=k; vU=vec3(a,v,position.x*7.+side*3.);
      float beat=.82+.18*sin(a*11.-uRun*.9+side*1.7+position.x), e=pow(sin(3.14159*pow(a,.85)),1.1)*beat;
      vec3 p=vec3(position.x*${hull.toFixed(2)}+side*(.22+min(a*3.,1.)*.2+v*(.6+3.1*a)*k), e*k*2.3*sin(v*2.6)-.12, -4.7+a*(5.5+4.5*k)+v*k*.7);
      vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz+vec3(0.,waveOffset(w.xz).y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `${COMMON} uniform vec3 uBody,uMid,uColor; uniform float uRun; varying vec3 vU; varying float vK; varying vec3 vW;
      void main(){ if(vK<.04) discard; float a=vU.x,v=vU.y; vec2 q=vec2(a*8.-uRun*.55,v*3.2+vU.z); vec2 c=cells(q,uRun*.12);
      float f=1.12-v*.85-c.x*.62-a*a*.62-(1.-min(1.,vK*1.5))*.55; if(f<-.05) discard;
      float claw=v*1.15+c.x*.45+a*.35-.62, st=aa(.3-abs(fract(v*3.+a*2.2-uRun*.12)-.5));
      vec3 col=mix(mix(uBody,uMid,st),uColor,aa(claw)); col=mix(uInk,col,aa(f));
      gl_FragColor=vec4(finish(col,distance(vW,cameraPosition)),1.); }` }));
  m.frustumCulled = false;
  return { mesh: m, power, run };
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
export function makeTrails(style, shared, waves, waveGlsl, boats = 3, hull = 2.1, points = 46, gap = 2) {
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
        vec2 c2=cells(vW.xz*2.1+7.,uTime*.7); float f=e*1.25+.2-c.x*.72-c2.x*.3*vU.x-vU.x*.8-(1.-vK)*.8; if(f<-.07) discard;
        vec3 col=mix(uInk,uColor,aa(f)); col=mix(col,uMid,aa(c.x-.52)*aa(.3-f)*.8);
        gl_FragColor=vec4(finish(col,distance(vW,cameraPosition)),1.); }` }));
  m.frustumCulled = false;
  const hist = Array.from({ length: boats }, () => []);
  return { mesh: m, step(list) {
    list.forEach((b, n) => {
      const h = hist[n], f = [-Math.sin(b.h), -Math.cos(b.h)], now = { x: b.x - f[0] * 3.5, z: b.z - f[1] * 3.5, rx: Math.cos(b.h), rz: -Math.sin(b.h), k: Math.max(0, Math.min(1, b.v / 5)) * (1 - (b.foil ?? 0) * .3) };
      if (!h.length || Math.hypot(now.x - h[0].x, now.z - h[0].z) > gap) { h.unshift(now); if (h.length > points) h.pop(); }
      // the newest piece grows from nothing to one full gap; every point ages evenly with it, so the foam never jumps
      const part = Math.min(1, Math.hypot(now.x - h[0].x, now.z - h[0].z) / gap);
      for (let s = 0; s < 2; s++) for (let i = 0; i < points; i++) {
        const old = i ? i - 1 + part : 0, p = i === 0 ? now : h[Math.min(i - 1, h.length - 1)], side = s ? hull : -hull, w = .4 + old * .038;
        for (let k = 0; k < 2; k++) { const o = side + (k ? w : -w), v = (((n * 2 + s) * points + i) * 2 + k) * 3;
          pos[v] = p.x + p.rx * o; pos[v + 1] = p.k; pos[v + 2] = p.z + p.rz * o; age[((n * 2 + s) * points + i) * 4 + k * 2] = Math.min(1, old / (points - 2)); }
      }
    });
    g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
  } };
}

// What floats through the air of a place: petals, blossoms, snow, spume or confetti. It fills a box that travels with the camera.
const AIR = [ // colours, size, how fast it falls, shape: 0 petal, 1 flake, 2 paper
  [['#f6a9b8', '#fbd3d6', '#ee8ba0'], .3, 1.1, 0], [['#ff6f61', '#ffd23f', '#fff3dc'], .34, 1, 0], [['#d63f8c', '#f06fae', '#fff'], .28, 1, 0], [['#ffffff', '#f2f6f6', '#dfeaee'], .24, 2.2, 1], [['#fffaf0', '#f3ecd6', '#ffffff'], .2, .3, 1], [['#ffd23f', '#ff5d5d', '#35c4c4'], .3, 1.5, 2]];
export function makeAir(style, shared, drift) {
  const [colours, size, fall, shape] = AIR[style.shape ?? 0], N = shape === 1 ? 420 : 240, g = new THREE.BufferGeometry(), scale = { value: 800 };
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: N * 3 }, () => Math.random()), 3));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { FORM: shape }, uniforms: { ...shared, uAir: { value: colours.map((c) => new THREE.Color(c)) }, uSize: { value: size }, uScale: scale, uDrift: { value: new THREE.Vector3(drift[0], -fall, drift[1]) } },
    vertexShader: `uniform float uTime,uSize,uScale; uniform vec3 uDrift,uAir[3]; varying vec3 vC; varying float vR,vA;
      void main(){ const vec3 B=vec3(76.,24.,76.); vec3 s=position, p=s*B+uDrift*uTime+vec3(sin(uTime*1.3+s.y*40.),0.,cos(uTime*1.1+s.x*40.))*1.1;
        p.xz=mod(p.xz-cameraPosition.xz+B.xz*.5,B.xz)-B.xz*.5+cameraPosition.xz; p.y=mod(p.y,B.y)+.5;
        vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; vA=smoothstep(5.,11.,d)*(1.-smoothstep(30.,38.,d)); vC=uAir[int(mod(s.x*97.,3.))]; vR=uTime*(1.5+s.z*2.)+s.y*20.;
        gl_Position=projectionMatrix*v; gl_PointSize=uSize*(.7+s.z*.7)*uScale/max(d,1.)*2.; }`,
    fragmentShader: `varying vec3 vC; varying float vR,vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float c=cos(vR),s=sin(vR); q=vec2(c*q.x-s*q.y,s*q.x+c*q.y); q.y/=.35+.65*abs(sin(vR*.7));
      #if FORM==1
        q=gl_PointCoord*2.-1.; float m=.55-length(q);
      #elif FORM==2
        float m=min(.7-abs(q.x),.4-abs(q.y));
      #else
        float m=.62-length(vec2(q.x*1.05,q.y*1.7+q.x*q.x*.5));
      #endif
        if(m<0.||vA<.02) discard; gl_FragColor=vec4(vC,vA*smoothstep(0.,.08,m)); }` });
  const mesh = new THREE.Points(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, scale };
}

// A grey squall cloud over every gust, with streaks of wind down to the water, so you see from far away where it blows.
export function makeSqualls(style, shared, count) {
  const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', at); g.instanceCount = count; // x, z, radius, force
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared },
    vertexShader: `attribute vec4 at; varying vec2 vQ; varying vec3 vI; void main(){ vec2 e=at.xy-cameraPosition.xz; float d=length(e); vec2 s=vec2(-e.y,e.x)/max(1.,d);
      vQ=position.xy; vI=vec3(at.w*smoothstep(70.,170.,d),d,floor(fract(at.z*7.31)*40.)); vec3 w=vec3(at.x,position.y*(62.+at.z*.35),at.y); w.xz+=s*position.x*at.z*1.35; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(vI.x<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `${COMMON} uniform float uTime; varying vec2 vQ; varying vec3 vI;
      void main(){ float m=-1., x=vQ.x*4.2, id=floor(vI.z+.5); for(int i=0;i<7;i++){ float k=float(i)-3., r=.62+.4*hash(vec2(k,id))-abs(k)*.09; vec2 c=vec2(k*1.05,3.2+.3*hash(vec2(id,k))); m=max(m,r-length(vec2(x,vQ.y*4.6)-c)); }
        float base=vQ.y*4.6-2.95-.06*sin(x*3.+id); m=min(m,base); float body=aa(m), a=body*.86;
        vec3 dark=mix(uInk,uFog,.42), c=mix(dark,mix(uInk,uFog,.68),aa(base-.42-.12*noise(vec2(x*1.5,id)))); c=mix(uInk,c,aa(m-.05));
        // slanting strokes under the cloud, broken and moving
        float u=vQ.x*13.+vQ.y*5., l=abs(fract(u)-.5), br=noise(vec2(floor(u)*3.7,vQ.y*7.+uTime*1.6)); float st=(1.-smoothstep(.09,.09+fwidth(u),l))*step(.5,br)*step(vQ.y,.66)*(1.-smoothstep(.62,.9,abs(vQ.x)));
        a=max(a,st*(1.-body)*.5); if(a<.02) discard;
        gl_FragColor=vec4(finish(c,vI.y*.8),a*vI.x); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  return { mesh, at };
}
