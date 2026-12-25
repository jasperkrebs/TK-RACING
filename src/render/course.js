import * as THREE from 'three';
import { flat, outline, rgb } from './materials.js';
import { makeBuoy } from './boat.js';

const NEXT = '#cf3f2a', AFTER = '#e8a184', FINISH = '#e0a030', OTHER = '#6f8790', CREAM = '#f3e8cc', DARK = '#2a3950';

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
  const red = rgb(NEXT), gold = rgb(FINISH), other = rgb(OTHER), after = rgb(AFTER);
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
  const scenery = makeScenery(style, shared, race, height); group.add(scenery.group);
  // a big arrow floating over the next gate
  const marker = new THREE.Group(), markPaint = flat(shared, NEXT), markInk = outline(shared, .16);
  for (const [g, y] of [[new THREE.ConeGeometry(4.2, 6.5, 4).rotateX(Math.PI), 0], [new THREE.BoxGeometry(2.6, 5, 2.6), 5.4]]) for (const m of [markPaint, markInk]) { const o = new THREE.Mesh(g, m); o.position.y = y; marker.add(o); }
  group.add(marker); let now = 0;
  const last = race.gates.length - 1;
  return { group,
    step(t) { now = t; scenery.step(t); floats.forEach((f, i) => { f.o.position.set(f.x, height(f.x, f.z, t) + (f.line ? .1 : .3), f.z); if (!f.line) f.o.rotation.set(Math.sin(t * 1.3 + i) * .12, 0, Math.cos(t * 1.1 + i) * .14); }); },
    // colour the gates as one boat sees them
    view(next) { const n = race.gates[next]; marker.visible = !!n;
      if (n) { marker.position.set(n.x, (n.start ? 15 : 34) + Math.sin(now * 3) * 1.6, n.z); marker.rotation.y = now * 1.2; markPaint.uniforms.uColor.value = next === last ? gold : red; }
      for (const g of gates) g.paint.uniforms.uColor.value = g.ids.includes(next) ? (next === last ? gold : red) : g.ids.includes(next + 1) ? (next + 1 === last ? gold : after) : other; } };
}

// Pine islands around the course, fishing boats with lanterns, and gulls. Always the same for a race, never in the way.
function makeScenery(style, shared, race, height) {
  const group = new THREE.Group(), ink = outline(shared, .12), paints = {}, boats = [], gulls = [];
  let seed = 11 + race.cfg.id.length * 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const mesh = (parent, geo, color, x, y, z, sx = 1, sy = 1, sz = 1, line = ink) => { for (const m of [paints[color] ??= flat(shared, color), line]) { if (!m) continue; const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); } };
  const rock = new THREE.IcosahedronGeometry(1, 1), trunk = new THREE.CylinderGeometry(.35, .6, 1, 7), crown = new THREE.SphereGeometry(1, 12, 8);
  const [u0, u1, c0, c1] = race.cfg.bounds, um = (u0 + u1) / 2, cm = (c0 + c1) / 2;
  for (let i = 0; i < 9; i++) {
    const a = (i + rnd() * .6) / 9 * Math.PI * 2, far = 1 + (55 + rnd() * 90) / 300, [x, z] = race.world(um + Math.cos(a) * (u1 - um) * 1.12 * far, cm + Math.sin(a) * (c1 - cm) * 1.12 * far);
    const o = new THREE.Group(), s = 9 + rnd() * 12; o.position.set(x, 0, z); o.rotation.y = rnd() * 6;
    mesh(o, rock, '#4a5563', 0, 0, 0, s, s * .8, s * .75); mesh(o, rock, '#5d6871', s * .8, -1, s * .2, s * .55, s * .45, s * .5); mesh(o, rock, '#5f7f5c', 0, s * .5, 0, s * .72, s * .38, s * .55);
    for (let k = 0; k < 4; k++) { const px = (k - 1.5) * s * .28, pz = (rnd() - .5) * s * .4, h = 6 + rnd() * 6, y = s * .72; mesh(o, trunk, '#6b4a3a', px, y + h / 2, pz, 1, h, 1);
      for (let j = 0; j < 3; j++) mesh(o, crown, '#2f5a4a', px + (rnd() - .5) * 2.5, y + h * (.62 + j * .24), pz, 4.4 - j * 1.1, 1.1, 3.4 - j * .8); }
    group.add(o);
  }
  const hull = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), box = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 6; i++) { // spectators outside the course edge
    const s = i % 2 ? 1 : -1, [x, z] = race.world(u0 + (u1 - u0) * (.15 + i * .14), s > 0 ? c1 + 28 + rnd() * 25 : c0 - 28 - rnd() * 25), o = new THREE.Group();
    mesh(o, hull, '#7a4b34', 0, 1.5, 0, 6, 2.4, 1.9); mesh(o, box, '#e6d3a6', -.6, 2.7, 0, 4.4, 2.2, 2.6); mesh(o, trunk, '#3a3f4a', 3.6, 3.8, 0, .3, 5, .3); mesh(o, crown, '#e0a030', 3.6, 6.2, 0, .8, 1, .8);
    o.rotation.y = rnd() * 6; group.add(o); boats.push({ o, x, z });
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
