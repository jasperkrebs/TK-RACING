import * as THREE from 'three';
import { flat, outline, rgb } from './materials.js';
import { makeBuoy } from './boat.js';

const NEXT = '#cf3f2a', FINISH = '#e0a030', OTHER = '#6f8790', CREAM = '#f3e8cc', DARK = '#2a3950';

// A gate standing in the sea. The one you head for is red (gold for the finish), the others stay grey.
function torii(style, shared, half) {
  const g = new THREE.Group(), ink = outline(shared, .07), paint = flat(shared, OTHER), dark = flat(shared, DARK);
  const put = (geo, m, x, y, rz = 0) => { for (const mat of [m, ink]) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, 0); o.rotation.z = rz; g.add(o); } };
  const post = new THREE.CylinderGeometry(.85, 1.15, 30, 14), foot = new THREE.CylinderGeometry(1.6, 1.7, 3.5, 14);
  for (const s of [-1, 1]) { put(post, paint, s * half, 9, s * .02); put(foot, dark, s * half, .6); }
  put(new THREE.BoxGeometry(half * 2 + 3, 1.3, 1.1), paint, 0, 20.4);
  // the top beam sweeps up at both ends
  const beam = (w, h, d, lift) => { const b = new THREE.BoxGeometry(w, h, d, 24, 1, 1), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + lift * Math.pow(Math.abs(p.getX(i)) / (w / 2), 2.6)); b.computeVertexNormals(); return b; };
  put(beam(half * 2 + 11, 1.6, 1.9, 2.1), paint, 0, 24.2); put(beam(half * 2 + 12.5, .7, 2.6, 2.3), dark, 0, 25.35);
  put(new THREE.BoxGeometry(3.4, 3.6, .5), flat(shared, CREAM), 0, 22.4);
  return { g, paint };
}

export function makeCourse(style, shared, race, height) {
  const group = new THREE.Group(), gates = [], floats = [];
  const red = rgb(NEXT), gold = rgb(FINISH), other = rgb(OTHER);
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
    const t = torii(style, shared, gate.half); t.g.position.set(gate.x, 0, gate.z); t.g.rotation.y = gate.heading;
    group.add(t.g); gates.push({ ...t, x: gate.x, z: gate.z, ids: [i] });
  });
  // edge of the course
  const [u0, u1, c0, c1] = race.cfg.bounds, geo = new THREE.ConeGeometry(1.1, 3.2, 10), mat = flat(shared, FINISH), ink = outline(shared, .05);
  const edge = (u, c) => { const [x, z] = race.world(u, c), o = new THREE.Group(); o.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, ink)); floats.push({ o, x, z }); };
  for (let u = u0; u <= u1; u += 26) { edge(u, c0); edge(u, c1); }
  for (let c = c0 + 26; c < c1; c += 26) { edge(u0, c); edge(u1, c); }
  for (const f of floats) group.add(f.o);
  // a big arrow floating over the next gate
  const marker = new THREE.Group(), markPaint = flat(shared, NEXT), markInk = outline(shared, .16);
  for (const [g, y] of [[new THREE.ConeGeometry(4.2, 6.5, 4).rotateX(Math.PI), 0], [new THREE.BoxGeometry(2.6, 5, 2.6), 5.4]]) for (const m of [markPaint, markInk]) { const o = new THREE.Mesh(g, m); o.position.y = y; marker.add(o); }
  group.add(marker); let now = 0;
  const last = race.gates.length - 1;
  return { group,
    step(t) { now = t; floats.forEach((f, i) => { f.o.position.set(f.x, height(f.x, f.z, t) + (f.line ? .1 : .3), f.z); if (!f.line) f.o.rotation.set(Math.sin(t * 1.3 + i) * .12, 0, Math.cos(t * 1.1 + i) * .14); }); },
    // colour the gates as one boat sees them
    view(next) { const n = race.gates[next]; marker.visible = !!n;
      if (n) { marker.position.set(n.x, (n.start ? 15 : 34) + Math.sin(now * 3) * 1.6, n.z); marker.rotation.y = now * 1.2; markPaint.uniforms.uColor.value = next === last ? gold : red; }
      for (const g of gates) g.paint.uniforms.uColor.value = g.ids.includes(next) ? (next === last ? gold : red) : other; } };
}
