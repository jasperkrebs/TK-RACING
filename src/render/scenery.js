import * as THREE from 'three';
import { flat, outline } from './materials.js';

// ---------- a pot for simple shapes: everything of one colour becomes one mesh, so a whole coast costs a few draw calls
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
export function pot() {
  const parts = {}; let frame = new THREE.Matrix4();
  return {
    at(x, y, z, turn = 0) { frame = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z); },
    add(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))); g.applyMatrix4(frame);
      (parts[color] ??= []).push(g);
    },
    // paints: ready-made materials by name; the rest are colours
    pour(shared, ink, paints = {}) {
      const group = new THREE.Group(), all = [];
      const join = (list) => { const out = new THREE.BufferGeometry(); for (const name of ['position', 'normal']) { const a = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0)); let k = 0;
        for (const g of list) { a.set(g.attributes[name].array, k); k += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, 3)); } return out; };
      for (const [color, list] of Object.entries(parts)) { group.add(new THREE.Mesh(join(list), paints[color] ?? flat(shared, color))); all.push(...list); }
      group.add(new THREE.Mesh(join(all), outline(shared, ink))); return group;
    },
  };
}
const hard = (g) => { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
const ROCK = new THREE.IcosahedronGeometry(1, 1), BALL = new THREE.SphereGeometry(1, 12, 8), BOX = new THREE.BoxGeometry(1, 1, 1), POLE = new THREE.CylinderGeometry(1, 1, 1, 10), TAPER = new THREE.CylinderGeometry(.62, 1, 1, 14);
const CONE = new THREE.ConeGeometry(1, 1, 12), CRAG = hard(new THREE.ConeGeometry(1, 1, 7, 3)), DOME = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), HULL = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const ROOF = hard(new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).translate(0, .5, 0).scale(1 / 1.732, 1 / 1.5, 1)); // a gable, 1 x 1 x 1, standing on y = 0
const SAIL = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1, .08); s.quadraticCurveTo(.55, .5, 0, 1); s.lineTo(0, 0); return new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }); })();
const CLAW = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(-.62, .5, -.5, 1); s.quadraticCurveTo(0, .55, .5, 1); s.quadraticCurveTo(.62, .5, 0, 0); return new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }); })();
const CREAM = '#f3e8cc', DARK = '#2a3950', WHITE = '#faf4e4', RED = '#b8402f', SAND = '#ecd6a0', WOOD = '#7a4b34';

// ---------- things that stand on islands
function palm(p, x, y, z, h, lean, turn) {
  let px = x, py = y, pz = z; const c = Math.cos(turn), s = Math.sin(turn);
  for (let k = 0; k < 4; k++) { const a = lean * (1 - k * .2), len = h / 4; // the trunk bends back up
    p.add(POLE, '#8a6446', px + Math.sin(a) * len / 2 * c, py + Math.cos(a) * len / 2, pz - Math.sin(a) * len / 2 * s, .42 - k * .06, len * 1.12, .42 - k * .06, 0, turn, -a); px += Math.sin(a) * len * c; pz -= Math.sin(a) * len * s; py += Math.cos(a) * len; }
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + turn, d = .32 + (k % 2) * .4, r = 2.5, col = k % 2 ? '#2f7050' : '#4a9160';
    p.add(BALL, col, px + Math.cos(a) * r * Math.cos(d), py + .35 - Math.sin(d) * r, pz - Math.sin(a) * r * Math.cos(d), 2.9, .2, .62, 0, a, -d); }
  for (let k = 0; k < 3; k++) p.add(BALL, '#6b4a3a', px + Math.cos(k * 2.1) * .55, py - .3, pz + Math.sin(k * 2.1) * .55, .42, .42, .42);
}
function house(p, x, y, z, w, h, d, turn, wall, roof, legs = 0) {
  p.add(BOX, wall, x, y + legs + h / 2, z, w, h, d, 0, turn); p.add(ROOF, roof, x, y + legs + h, z, w * 1.22, w * .55, d * 1.12, 0, turn);
  const c = Math.cos(turn), s = Math.sin(turn), on = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  for (const e of [-1, 1]) { const [wx, wz] = on(0, e * d / 2); p.add(BOX, wall === RED ? WHITE : DARK, wx, y + legs + h * .55, wz, w * .24, h * .36, .16, 0, turn); }
  if (legs) for (const a of [-1, 1]) for (const b of [-1, 1]) { const [lx, lz] = on(a * w * .4, b * d * .4); p.add(POLE, WOOD, lx, y + legs / 2 - 1, lz, .2, legs + 2, .2); }
}
function mill(p, x, y, z, h, body, cap) {
  p.add(TAPER, body, x, y + h / 2, z, h * .3, h, h * .3); p.add(CONE, cap, x, y + h * 1.14, z, h * .27, h * .32, h * .27);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .5; p.add(BOX, CREAM, x + Math.cos(a) * h * .3, y + h * .98 + Math.sin(a) * h * .3, z + h * .3, h * .56, h * .11, .2, 0, 0, a); }
}
function lighthouse(p, x, y, z, h, paint = RED) {
  for (let k = 0; k < 5; k++) { const r = h * (.125 - k * .011); p.add(POLE, k % 2 ? WHITE : paint, x, y + h * (.09 + k * .165), z, r, h * .167, r); }
  p.add(POLE, DARK, x, y + h * .85, z, h * .11, h * .025, h * .11); p.add(POLE, '#f0c050', x, y + h * .9, z, h * .055, h * .09, h * .055); p.add(CONE, DARK, x, y + h * .98, z, h * .085, h * .08, h * .085);
}

// ---------- the places. island(p, s, rnd, i): s is the size. ship(p, i): a boat of spectators. gate(p, half): 'paint' takes the colour of the gate
export const SCENERY = {
  japan: {
    island(p, s, rnd) {
      p.add(ROCK, '#4a5563', 0, 0, 0, s, s * .8, s * .75); p.add(ROCK, '#5d6871', s * .8, -1, s * .2, s * .55, s * .45, s * .5); p.add(ROCK, '#5f7f5c', 0, s * .5, 0, s * .72, s * .38, s * .55);
      for (let k = 0; k < 4; k++) { const x = (k - 1.5) * s * .28, z = (rnd() - .5) * s * .4, h = 6 + rnd() * 6, y = s * .72; p.add(TAPER, '#6b4a3a', x, y + h / 2, z, .6, h, .6);
        for (let j = 0; j < 3; j++) p.add(BALL, '#2f5a4a', x + (rnd() - .5) * 2.5, y + h * (.62 + j * .24), z, 4.4 - j * 1.1, 1.1, 3.4 - j * .8); }
    },
    ship(p) { p.add(HULL, WOOD, 0, 1.5, 0, 6, 2.4, 1.9); p.add(BOX, '#e6d3a6', -.6, 2.7, 0, 4.4, 2.2, 2.6); p.add(POLE, '#3a3f4a', 3.6, 3.8, 0, .14, 5, .14); p.add(BALL, '#e0a030', 3.6, 6.2, 0, .8, 1, .8); },
    // a torii gate
    gate(p, half) {
      for (const s of [-1, 1]) { p.add(TAPER, 'paint', s * half, 9, 0, 1.2, 30, 1.2, 0, 0, s * .02); p.add(POLE, DARK, s * half, .6, 0, 1.65, 3.5, 1.65); }
      const beam = (w, h, d, lift) => { const b = new THREE.BoxGeometry(w, h, d, 24, 1, 1), v = b.attributes.position; for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) + lift * Math.pow(Math.abs(v.getX(i)) / (w / 2), 2.6)); b.computeVertexNormals(); return b; };
      p.add(BOX, 'paint', 0, 20.4, 0, half * 2 + 3, 1.3, 1.1); p.add(beam(half * 2 + 11, 1.6, 1.9, 2.1), 'paint', 0, 24.2, 0); p.add(beam(half * 2 + 12.5, .7, 2.6, 2.3), DARK, 0, 25.35, 0); p.add(BOX, CREAM, 0, 22.4, 0, 3.4, 3.6, .5);
    },
  },
  // Diamond Head on the horizon, palm beaches, outrigger canoes with claw sails, carved tiki posts with a flower garland
  hawaii: {
    island(p, s, rnd, i) {
      p.add(BALL, SAND, 0, -.6, 0, s * 1.25, 2.2, s);
      if (i % 3 === 0) { p.add(CRAG, '#4f7f52', 0, s * .62, 0, s * .95, s * 1.7, s * .75, 0, i); p.add(CRAG, '#3f6d4c', s * .5, s * .4, s * .15, s * .6, s * 1.1, s * .5, 0, 2); p.add(CRAG, '#5f8d58', -s * .5, s * .3, 0, s * .55, s * .9, s * .5, 0, 1); }
      else { p.add(ROCK, '#4f3f3a', -s * .2, 0, 0, s * .5, s * .34, s * .45); p.add(ROCK, '#5f8d58', -s * .2, s * .16, 0, s * .46, s * .25, s * .4); house(p, s * .45, .8, 0, 5, 2.6, 6, i, '#c79a5e', '#b98a45'); }
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + rnd(), r = s * (.68 + rnd() * .25); palm(p, Math.cos(a) * r * 1.1, .8, Math.sin(a) * r * .85, 10 + rnd() * 6, .25 + rnd() * .3, -a); }
    },
    ship(p, i) { p.add(HULL, WOOD, 0, 1.4, 0, 7.5, 1.9, .8); p.add(HULL, '#c98a45', 0, 1, 4.2, 5, .9, .4); for (const x of [-2.4, 2.4]) p.add(POLE, '#c98a45', x, 1.8, 2, .13, 4.8, .13, Math.PI / 2);
      p.add(POLE, WOOD, .6, 4.5, 0, .14, 7, .14); p.add(CLAW, i % 2 ? RED : '#e0a030', .6, 2.2, 0, 7, 8.5, 1); for (const x of [-4, -2, 3.4]) p.add(BALL, '#8a5a40', x, 2.4, 0, .55, .9, .5); },
    gate(p, half) {
      for (const s of [-1, 1]) { const x = s * half;
        p.add(POLE, 'paint', x, 9.4, 0, 2, 23, 2); p.add(TAPER, 'paint', x, 22.8, 0, 3, 4, 3, Math.PI);
        for (const y of [4, 12.4, 20.6]) p.add(POLE, DARK, x, y, 0, 2.35, .8, 2.35);
        for (const f of [-1, 1]) for (const y of [6.2, 14.6]) { for (const e of [-1, 1]) { p.add(BALL, CREAM, x + e * .85, y + 3.3, f * 1.75, .72, .8, .5); p.add(BALL, DARK, x + e * .85, y + 3.2, f * 2.15, .3, .36, .24); }
          p.add(BOX, 'paint', x, y + 2.1, f * 2.05, .8, 1.7, .8); p.add(BOX, CREAM, x, y + .6, f * 1.95, 2.3, 1.1, .5); }
        for (let k = 0; k < 7; k++) p.add(BALL, k % 2 ? '#4a9160' : '#3a7a52', x + Math.cos(k * .9) * 2.2, 25.6, Math.sin(k * .9) * 2.2, .6, 2.2, .6, Math.sin(k * .9) * .5, 0, -Math.cos(k * .9) * .5); }
      p.add(POLE, '#c98a45', 0, 24.6, 0, .55, half * 2, .55, 0, 0, Math.PI / 2);
      for (let k = 1; k < 26; k++) { const t = k / 13 - 1; p.add(BALL, k % 3 === 0 ? CREAM : 'paint', t * half, 21.4 + 2.6 * t * t, 0, 1.25, 1.25, 1.1); }
    },
  },
  // Santorini: red cliffs with white houses and blue domes, windmills, a temple front as the gate
  greece: {
    island(p, s, rnd, i) {
      const top = s * .72; p.add(CRAG, '#8a4f40', 0, top * .5 - 2, 0, s * 1.5, top * 2.2, s * 1.15, 0, i); p.add(ROCK, '#a86a52', 0, top * .3, 0, s * .98, top * .72, s * .78); p.add(POLE, '#c79a78', 0, top * .84, 0, s * .8, top * .3, s * .62);
      for (let k = 0; k < 9; k++) { const x = (k % 5 - 2) * s * .27, z = (k < 5 ? 1 : -1) * s * .24, h = 2.2 + rnd() * 2.6, w = 2.6 + rnd() * 1.4; p.add(BOX, WHITE, x, top + h / 2, z, w, h, w); p.add(BOX, '#2f6fb0', x, top + h * .4, z + w / 2, .7, 1.3, .2); if (k % 4 === 1) p.add(DOME, '#2f6fb0', x, top + h, z, w * .46, w * .46, w * .46); }
      if (i % 2) mill(p, 0, top, 0, 8, WHITE, '#b98a55'); else { p.add(BOX, WHITE, 0, top + 2.6, 0, 5.4, 5.2, 5); p.add(DOME, '#2f6fb0', 0, top + 5.2, 0, 2.5, 2.8, 2.5); p.add(BOX, WHITE, 0, top + 8.6, 0, .25, 1.5, .25); p.add(BOX, WHITE, 0, top + 8.8, 0, .9, .25, .25); }
    },
    ship(p, i) { p.add(HULL, i % 2 ? '#2f6fb0' : WHITE, 0, 1.9, 0, 6, 2.6, 2); p.add(BOX, i % 2 ? WHITE : '#2f6fb0', 0, 1.9, 0, 9.6, .4, 3); p.add(BOX, WHITE, -1.8, 3.3, 0, 2.6, 2.5, 2); p.add(POLE, WOOD, 1.4, 4.8, 0, .13, 6, .13); p.add(BOX, '#e0a030', 1.4, 3.6, 0, 3.4, .5, .9); },
    gate(p, half) {
      for (const s of [-1, 1]) { const x = s * half; p.add(POLE, 'paint', x, 9, 0, 1.7, 22, 1.7); for (let k = 0; k < 10; k++) p.add(BOX, 'paint', x + Math.cos(k * .628) * 1.7, 9, Math.sin(k * .628) * 1.7, .5, 22, .5, 0, -k * .628);
        p.add(BOX, WHITE, x, .4, 0, 5.4, 2.4, 5.4); p.add(TAPER, WHITE, x, 20, 0, 2.9, 1.6, 2.9, Math.PI); p.add(BOX, WHITE, x, 21, 0, 5.6, 1, 5.2); }
      const w = half * 2 + 8; p.add(BOX, WHITE, 0, 22.4, 0, w, 1.8, 4); for (let k = 0; k < 15; k++) p.add(BOX, '#2f6fb0', (k - 7) * w / 15.5, 22.4, 0, 1.5, 1.2, 4.3);
      p.add(BOX, 'paint', 0, 23.9, 0, w + 2, 1.2, 4.6); p.add(ROOF, 'paint', 0, 24.5, 0, w + 2, 7.2, 3.6); p.add(BALL, WHITE, 0, 27, 0, 1.5, 1.5, 2.2);
    },
  },
  // Lofoten: jagged peaks, red fishing huts on stilts, a carved gable with dragon heads
  norway: {
    island(p, s, rnd, i) {
      p.add(ROCK, '#56616b', 0, -1, 0, s * 1.1, s * .3, s * .9);
      for (let k = 0; k < 3; k++) { const x = (k - 1) * s * .5, h = s * (k === 1 ? 2 : 1.25) * (.85 + rnd() * .3), r = s * (k === 1 ? .62 : .46), y = h * .42, t = i + k * 2; p.add(CRAG, k === 1 ? '#5b6b78' : '#4a5a68', x, y, -s * .2, r, h, r, 0, t); p.add(CRAG, '#f1efe4', x, y + h * .5 - h * .165, -s * .2, r * .37, h * .35, r * .37, 0, t); p.add(ROCK, '#6d8558', x, s * .1, s * .05, r * .95, s * .22, r); }
      for (let k = 0; k < 4; k++) house(p, (k - 1.5) * s * .48, .6, s * .85 + (k % 2) * 2, 4, 3, 5.4, (rnd() - .5) * .7, k === 2 ? '#d9a441' : RED, '#4b545e', 1.8);
    },
    ship(p, i) { p.add(HULL, i % 2 ? RED : '#2f5f7a', 0, 2.2, 0, 6.6, 3, 2.2); p.add(BOX, WHITE, 0, 2.3, 0, 10.4, .45, 3.3); p.add(BOX, WHITE, -2, 4.2, 0, 3.2, 3.4, 2.4); p.add(BOX, DARK, -2, 4.9, 0, 3.4, .8, 2.5); p.add(POLE, DARK, 2.4, 5.4, 0, .14, 6.4, .14); p.add(POLE, DARK, .9, 6.8, 0, .1, 4.4, .1, 0, 0, 1.1); },
    gate(p, half) {
      for (const s of [-1, 1]) { const x = s * half; p.add(BOX, 'paint', x, 9.5, 0, 2.6, 25, 2.6); p.add(BOX, DARK, x, .6, 0, 3.8, 3.4, 3.8); for (const y of [7, 13]) p.add(BOX, DARK, x, y, 0, 2.95, .6, 2.95);
        for (const f of [-1, 1]) { p.add(POLE, CREAM, x, 16.8, f * 1.55, 2, .5, 2, Math.PI / 2); p.add(POLE, 'paint', x, 16.8, f * 1.7, 1.25, .5, 1.25, Math.PI / 2); p.add(BALL, DARK, x, 16.8, f * 2, .45, .45, .4); }
        const L = Math.hypot(half + 6, 9), a = Math.atan2(9, half + 6); p.add(BOX, 'paint', s * (half + 6) / 2, 26, 0, L, 1.7, 2, 0, 0, -s * a); p.add(BOX, DARK, s * (half + 6) / 2, 27.1, 0, L, .6, 2.8, 0, 0, -s * a);
        // dragon heads look outwards from the ends of the gable
        const hx = s * (half + 6); for (let k = 0; k < 4; k++) p.add(BALL, 'paint', hx + s * (1 + Math.sin(k * .7) * 1.6), 21.6 + k * 1.5, 0, 1.15 - k * .06, 1.2, .9); p.add(BALL, 'paint', hx + s * 3.6, 27, 0, 2, .95, .85); p.add(CONE, CREAM, hx + s * 1.6, 28.5, 0, .35, 1.6, .35, 0, 0, s * .5); }
      p.add(BOX, 'paint', 0, 21.4, 0, half * 2 + 3, 1.4, 1.6); p.add(BOX, 'paint', 0, 26, 0, 1.4, 8, 1.4); for (let k = -4; k <= 4; k++) if (k) p.add(BOX, CREAM, k * 5, 22.6, 0, .8, 1.2, 1.2);
    },
  },
  // the German coast: a striped lighthouse between two houses, dunes with beach chairs, windmills, shrimp boats, two beacons with signal flags
  northsea: {
    island(p, s, rnd, i) {
      p.add(BALL, SAND, 0, -.8, 0, s * 1.35, 3, s); p.add(BALL, '#7f9a5c', 0, 0, -s * .1, s * .95, 3.4, s * .68); const y = 3;
      if (i % 3 === 0) { lighthouse(p, 0, y - .4, 0, 27); house(p, -7, y - 1, 1, 5, 3, 6, .2, WHITE, '#cc6a3c'); house(p, 7, y - 1, 1, 5, 3, 6, -.2, WHITE, '#cc6a3c'); }
      else if (i % 3 === 1) { mill(p, 0, y - .4, 0, 13, '#7a5a44', '#4b545e'); house(p, 8, y - 1, 0, 6, 2.8, 8, .5, '#b5583c', '#b99a62'); }
      else { house(p, -4, y - .6, 0, 6, 2.8, 9, 1.3, WHITE, '#b99a62'); for (let k = 0; k < 6; k++) p.add(BALL, WHITE, 3 + rnd() * s * .5, y - .1, (rnd() - .5) * 6, .95, .7, .6); }
      for (let k = 0; k < 4; k++) { const x = (k - 1.5) * s * .42, z = s * .8, c = ['#2f6fb0', RED][k % 2]; p.add(BOX, CREAM, x, 1.9, z, 2.2, 1.5, 1.8); for (let j = 0; j < 3; j++) p.add(BOX, j % 2 ? CREAM : c, x + (j - 1) * .74, 3.3, z - .3, .72, 2, 1.5, -.25); }
      for (let k = 0; k < 7; k++) p.add(CONE, '#a3ac6c', (rnd() - .5) * s * 1.7, 1.8, (rnd() - .5) * s, .5, 2.2, .5);
    },
    ship(p, i) { p.add(HULL, i % 2 ? '#2f6fb0' : '#3d7a5c', 0, 2.3, 0, 6.4, 3, 2.2); p.add(BOX, RED, 0, 2.4, 0, 10, .45, 3.3); p.add(BOX, WHITE, -2.4, 4.3, 0, 2.8, 3.4, 2.3); p.add(POLE, WOOD, .8, 6, 0, .15, 7.6, .15);
      for (const s of [-1, 1]) { p.add(POLE, WOOD, .8, 6.4, s * 2.6, .1, 6.6, .1, s * .9); p.add(CONE, '#5b6b5c', .8, 5.6, s * 4.9, 1.1, 5, 1.1); } },
    gate(p, half) {
      for (const s of [-1, 1]) { const x = s * half; p.add(POLE, DARK, x, .4, 0, 3, 3.6, 3); for (let k = 0; k < 6; k++) { const r = 2.5 - k * .16; p.add(POLE, k % 3 === 1 ? CREAM : 'paint', x, 3.8 + k * 3.4, 0, r, 3.42, r); }
        p.add(POLE, DARK, x, 22.9, 0, 2.6, .7, 2.6); p.add(POLE, '#f0c050', x, 24.4, 0, 1.2, 2.4, 1.2); p.add(DOME, 'paint', x, 25.6, 0, 1.9, 1.9, 1.9); p.add(POLE, DARK, x, 28.4, 0, .12, 2.6, .12); }
      for (let k = 0; k < 14; k++) { const t = (k + .5) / 7 - 1, y = 21.4 + 3.4 * t * t; p.add(BOX, k % 3 === 1 ? CREAM : 'paint', t * (half - 2), y, 0, 2.7, 3, .3, 0, 0, t * .24); }
      const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => { const t = k / 4 - 1; return new THREE.Vector3(t * half, 23.1 + 3.4 * t * t, 0); })), 24, .16, 5); p.add(line, DARK, 0, 0, 0);
    },
  },
  // the two Pitons, sand islets with bright huts, wooden sloops, a painted carnival arch
  caribbean: {
    island(p, s, rnd, i) {
      p.add(BALL, '#f6e6bc', 0, -.6, 0, s * 1.35, 2.2, s);
      if (i % 3 === 0) { p.add(CRAG, '#3f8058', -s * .25, s * .8, 0, s * .6, s * 2.1, s * .55, 0, 1); p.add(CRAG, '#357050', s * .4, s * .55, -s * .1, s * .5, s * 1.5, s * .48, 0, 3); p.add(ROCK, '#57985f', 0, .5, 0, s * .95, s * .3, s * .7); }
      else for (let k = 0; k < 3; k++) house(p, (k - 1) * s * .5, .6, (k % 2) * -4, 4.6, 3, 5.4, (rnd() - .5) * .8, ['#f2a58c', '#f0cf68', '#8fd0c4'][(k + i) % 3], ['#d8563f', '#2f8a92', '#f6ecd2'][(k + i) % 3], .8);
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + rnd(), r = s * (.78 + rnd() * .22); palm(p, Math.cos(a) * r * 1.15, .7, Math.sin(a) * r * .85, 9 + rnd() * 6, .3 + rnd() * .35, -a); }
      p.add(BOX, WOOD, s * .3, 1.3, s * 1.15, 1.8, .3, s * .7);
    },
    ship(p, i) { p.add(HULL, ['#2f8a92', '#d8563f', '#e0a030'][i % 3], 0, 1.8, 0, 6, 2.4, 1.8); p.add(BOX, WHITE, 0, 1.8, 0, 9.4, .4, 2.8); p.add(POLE, WOOD, .8, 6.6, 0, .16, 10, .16); p.add(SAIL, WHITE, .5, 2.8, 0, -6, 8.4, 1); p.add(SAIL, ['#f0cf68', WHITE][i % 2], 1.1, 2.6, 0, 4.4, 6.8, 1); },
    gate(p, half) {
      for (const s of [-1, 1]) { const x = s * half; p.add(POLE, CREAM, x, .5, 0, 3, 3.4, 3); p.add(POLE, 'paint', x, 9, 0, 1.75, 15, 1.75); for (const y of [5, 9, 13]) p.add(POLE, CREAM, x, y, 0, 2, 1.1, 2);
        for (let k = 0; k < 6; k++) p.add(BALL, k % 2 ? '#2f7050' : '#4a9160', x + Math.cos(k * 1.05) * 2.6, 17, Math.sin(k * 1.05) * 2.6, 2.6, .35, .8, 0, -k * 1.05, -.5); }
      // a flat arch, in blocks of two colours
      const N = 17; for (let k = 0; k < N; k++) { const a = (k + .5) / N * Math.PI, R = 11, x = Math.cos(a) * half, y = 16.5 + Math.sin(a) * R, len = Math.PI / N * Math.hypot(Math.sin(a) * half, Math.cos(a) * R); p.add(BOX, k % 4 === 2 ? CREAM : 'paint', x, y, 0, len * 1.08, 3, 2.6, 0, 0, Math.atan2(-Math.cos(a) * R, Math.sin(a) * half)); }
      p.add(BALL, '#f0c050', 0, 30.4, 0, 2.3, 2.3, 1.3); for (let k = 0; k < 10; k++) p.add(CONE, '#f0c050', Math.cos(k * .628) * 3.1, 30.4 + Math.sin(k * .628) * 3.1, 0, .6, 1.7, .5, 0, 0, k * .628 - Math.PI / 2);
    },
  },
};
