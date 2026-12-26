import * as THREE from 'three';
import { flat, outline, rgb } from './materials.js';
import { makeBuoy } from './boat.js';
import { SCENERY, pot } from './scenery.js';

const NEXT = '#cf3f2a', AFTER = '#e8a184', FINISH = '#e0a030', OTHER = '#6f8790', CREAM = '#f3e8cc';


// A gate standing in the sea, built like the place. The one you head for is red (gold for the finish), the others stay grey.
function makeGate(place, shared, half) { const p = pot(), paint = flat(shared, OTHER); place.gate(p, half); return { g: p.pour(shared, .07, { paint }), paint }; }

export function makeCourse(style, shared, race, height) {
  const group = new THREE.Group(), gates = [], floats = [], place = SCENERY[race.cfg.theme] ?? SCENERY.japan;
  const red = rgb(NEXT), gold = rgb(FINISH), other = rgb(OTHER), after = rgb(AFTER), dull = rgb('#7c4a46');
  race.gates.forEach((gate, i) => {
    if (gate.start) { // the start: two flagged buoys and a line of floats
      gate.posts.forEach(([x, z]) => { const b = makeBuoy(style, shared, NEXT); b.scale.setScalar(1.5); floats.push({ o: b, x, z }); });
      const geo = new THREE.SphereGeometry(.55, 12, 8), a = flat(shared, CREAM), r = flat(shared, NEXT);
      for (let k = 1; k < 30; k++) { const t = k / 30, o = new THREE.Mesh(geo, k % 2 ? a : r);
        floats.push({ o, x: gate.posts[0][0] + (gate.posts[1][0] - gate.posts[0][0]) * t, z: gate.posts[0][1] + (gate.posts[1][1] - gate.posts[0][1]) * t, line: true }); }
      return;
    }
    const twin = gates.find((t) => t.x === gate.x && t.z === gate.z);
    if (twin) { twin.ids.push(i); return; }                 // passed more than once
    const t = makeGate(place, shared, gate.half); t.g.position.set(gate.x, 0, gate.z); t.g.rotation.y = gate.heading;
    group.add(t.g); gates.push({ ...t, x: gate.x, z: gate.z, ids: [i] });
  });
  // edge of the course
  const wide = Math.max(1, race.cfg.spread ?? 1), gap = 26 * wide;
  const [u0, u1, c0, c1] = race.cfg.bounds, geo = new THREE.ConeGeometry(1.1, 3.2, 10), mat = flat(shared, FINISH), ink = outline(shared, .05);
  const edge = (u, c) => { const [x, z] = race.world(u, c), o = new THREE.Group(); o.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, ink)); floats.push({ o, x, z }); };
  for (let u = u0; u <= u1; u += gap) { edge(u, c0); edge(u, c1); }
  for (let c = c0 + gap; c < c1; c += gap) { edge(u0, c); edge(u1, c); }
  for (const f of floats) group.add(f.o);
  const scenery = makeScenery(place, shared, race, height); group.add(scenery.group);
  const last = race.gates.length - 1;
  return { group,
    step(t) { scenery.step(t); floats.forEach((f, i) => { f.o.position.set(f.x, height(f.x, f.z, t) + (f.line ? .1 : .3), f.z); if (!f.line) f.o.rotation.set(Math.sin(t * 1.3 + i) * .12, 0, Math.cos(t * 1.1 + i) * .14); }); },
    // colour the gates as one boat sees them
    view(next, wrongSide) { // dull while you are on its wrong side
      for (const g of gates) g.paint.uniforms.uColor.value = g.ids.includes(next) ? (wrongSide ? dull : next === last ? gold : red) : g.ids.includes(next + 1) ? (next + 1 === last ? gold : after) : other; } };
}

// Islands around the course, boats that watch, and gulls. Always the same for a race, never in the way.
function makeScenery(place, shared, race, height) {
  const group = new THREE.Group(), coast = pot(), boats = [], gulls = [];
  let seed = 11 + race.cfg.id.length * 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const [u0, u1, c0, c1] = race.cfg.bounds, um = (u0 + u1) / 2, cm = (c0 + c1) / 2;
  for (let i = 0; i < 9; i++) { // just outside the edge, all the way round, and big enough to see where you are
    const a = (i + rnd() * .6) / 9 * Math.PI * 2, size = (15 + rnd() * 14) * Math.min(1.7, Math.max(1, race.cfg.spread ?? 1) ** .5), out = size * 1.5 + 14 + rnd() * 30, cu = Math.cos(a), cc = Math.sin(a), m = Math.max(Math.abs(cu), Math.abs(cc));
    const [x, z] = race.world(um + cu / m * (u1 - um + out), cm + cc / m * (c1 - cm + out)), [mx, mz] = race.world(um, cm); coast.at(x, 0, z, Math.atan2(mx - x, mz - z) + (rnd() - .5) * .8); place.island(coast, size, rnd, i); // its front faces the course
  }
  group.add(coast.pour(shared, .12));
  for (let i = 0; i < 6; i++) { // spectators outside the course edge
    const s = i % 2 ? 1 : -1, [x, z] = race.world(u0 + (u1 - u0) * (.15 + i * .14), s > 0 ? c1 + 28 + rnd() * 25 : c0 - 28 - rnd() * 25), p = pot(); place.ship(p, i);
    const o = p.pour(shared, .12); o.rotation.y = rnd() * 6; group.add(o); boats.push({ o, x, z });
  }
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.55, 0, 0, .5, 2.6, .25, .55], 3)); wing.computeVertexNormals();
  const white = flat(shared, CREAM, { side: THREE.DoubleSide }), body = new THREE.SphereGeometry(.42, 8, 6).scale(1, .8, 2.4);
  for (let i = 0; i < 14; i++) { const o = new THREE.Group(), l = new THREE.Mesh(wing, white), r = new THREE.Mesh(wing, white); l.scale.x = -1; o.add(l, r, new THREE.Mesh(body, white));
    const g = race.gates[1 + i % (race.gates.length - 1)]; group.add(o); gulls.push({ o, l, r, x: g.x, z: g.z, a: rnd() * 6, q: 26 + rnd() * 40, y: 30 + rnd() * 22, v: .22 + rnd() * .15 }); }
  return { group, step(t) {
    for (const b of boats) { b.o.position.set(b.x, height(b.x, b.z, t) - .3, b.z); b.o.rotation.z = Math.sin(t * .9 + b.x) * .06; }
    for (const g of gulls) { const a = g.a + t * g.v, f = Math.sin(t * 5 + g.a * 9) * (.25 + .3 * Math.max(0, Math.sin(t * .6 + g.a))); g.o.position.set(g.x + Math.cos(a) * g.q, g.y + Math.sin(t * .7 + g.a) * 3, g.z + Math.sin(a) * g.q); g.o.rotation.set(0, -a + Math.PI, .25, 'YXZ'); g.l.rotation.z = -f; g.r.rotation.z = f; }
  } };
}
