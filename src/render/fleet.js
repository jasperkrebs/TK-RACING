import * as THREE from 'three';

// The boats of every place, in the order of the skylines in sky.js. They all sail the same; only the looks differ,
// and the team's colour always leads. sail.edge(v): front and back edge of the main sail at height v (0 foot .. 1 head);
// sail.y(u, v): height of the cloth. decor(p, team): things on board. hat(add, i, team): what the crew wears, around the head at y 1.32, as geometry, colour, y, x, z and roll.
const BALL = new THREE.SphereGeometry(1, 12, 8), BOX = new THREE.BoxGeometry(1, 1, 1), POLE = new THREE.CylinderGeometry(1, 1, 1, 12), CONE = new THREE.ConeGeometry(1, 1, 12), CAP = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), RING = new THREE.TorusGeometry(1, .28, 8, 18);
const CREAM = '#f3e8cc', DARK = '#2a3950', WOOD = '#8a5a3c', GOLD = '#e8b53c', SIDES = [-1, 1], X = 2.1, H = Math.PI / 2;
const brim = (add, colour, r) => add(new THREE.CylinderGeometry(r, r, .06, 16), colour, 1.42);
const flag = (p, x, z, stripes) => { p.add(POLE, WOOD, x, 2.1, z, .05, 2.8, .05); stripes.forEach((c, k) => p.add(BOX, c, x, 3.4 - k * .22, z + .75, .05, .23, 1.5)); };

export const FLEET = [
  { // Japan: a junk with a battened sail, curled bows and paper lanterns
    bottom: '#5b4034', deck: '#b98f5c', spar: '#4a3830', bow: .9, stern: .5, mast: 17,
    sail: { edge: (v) => [-.55, 5 - 1.5 * v + .42 * Math.abs(Math.sin(Math.PI * v * 7))], y: (u, v) => v * 14.8 }, spars: [[[-.55, 14.8], [3.5, 14.8]]],
    decor(p) { for (const s of SIDES) { for (let k = 0; k < 4; k++) p.add(BALL, GOLD, s * X, 1.9 + Math.sin(k * .9) * .4, -5.35 + Math.cos(k * .9) * .4, .17, .17, .17);
      p.add(POLE, WOOD, s * X, 1.9, 4.8, .06, 2.4, .06); p.add(BALL, '#f7a94a', s * X, 3.1, 4.8, .42, .5, .42); for (const y of [2.62, 3.58]) p.add(POLE, DARK, s * X, y, 4.8, .22, .1, .22); } },
    hat(add) { add(new THREE.ConeGeometry(.62, .42, 16), '#e0c07a', 1.62); } },
  { // Hawaii: a voyaging canoe with a claw sail, garlands and a surfboard
    bottom: '#6b3f2a', deck: '#c79a5e', spar: '#8a5a3c', bow: 1.25, stern: 1.1, mast: 13, boom: false,
    sail: { edge: (v) => [-1.1 * Math.sin(Math.PI * v) - .2, .3 + 6 * Math.pow(v, .72)], y: (u, v) => v * 15.2 - 5.2 * Math.sin(Math.PI * u) * Math.pow(v, 4) },
    spars: [0, .2, .4, .6, .8].flatMap((v) => [0, 1].map((e) => [v, v + .2].map((q) => [e ? .3 + 6 * Math.pow(q, .72) : -1.1 * Math.sin(Math.PI * q) - .2, q * 15.2]))),
    decor(p, team) { for (const s of SIDES) { for (let k = 0; k < 10; k++) p.add(BALL, ['#ff8fa3', CREAM, '#ffd23f'][k % 3], s * X + Math.cos(k * .628) * .5, 1.05 + Math.sin(k * .628) * .5, -4.2, .19, .19, .19);
      for (let k = -1; k < 2; k++) p.add(BALL, '#3f8f5a', s * X + k * .3, 2.5, 4.9 + Math.abs(k) * .1, .13, .85, .3, 0, 0, -k * .5); }
      p.add(BALL, team, -.9, 1.12, 1.2, .42, .08, 2.1); p.add(BALL, CREAM, -.9, 1.17, 1.2, .1, .07, 1.9); p.add(BALL, '#6b8f3a', .9, 1.2, 2.5, .28, .34, .28); },
    hat(add, i) { add(new THREE.SphereGeometry(.31, 14, 8, 0, Math.PI * 2, 0, H), '#3a2a26', 1.4); add(new THREE.TorusGeometry(.33, .1, 6, 14).rotateX(H), i ? '#ffd23f' : '#ff8fa3', 1); add(new THREE.SphereGeometry(.13, 8, 6), '#ff8fa3', 1.55); } },
  { // Greece: a white caique with a lateen sail, painted eyes and a striped flag
    bottom: '#2f6fb0', deck: '#d9b27c', spar: '#a8794a', bow: .95, stern: .7, mast: 14, rim: '#faf4e4',
    sail: { edge: (v) => [-2.6 + 4.6 * v, 5.4 - 3.3 * v - .7 * Math.sin(Math.PI * v)], y: (u, v) => v * 15.6 }, spars: [[[-2.8, -.7], [2.2, 16.2]]], boom: false,
    decor(p) { for (const s of SIDES) { p.add(BALL, '#faf4e4', s * (X + .36), .72, -3.4, .09, .24, .42); p.add(BALL, '#2f6fb0', s * (X + .43), .72, -3.45, .07, .17, .2); p.add(BALL, DARK, s * (X + .48), .72, -3.45, .05, .08, .1); p.add(BALL, '#faf4e4', s * X, 1.95, -5.3, .18, .3, .18); }
      p.add(BALL, '#b8623c', .7, 1.35, 2.2, .3, .42, .3); p.add(POLE, '#b8623c', .7, 1.8, 2.2, .13, .3, .13); p.add(BALL, '#b8623c', 1.3, 1.3, 2.4, .26, .36, .26);
      flag(p, X, 4.7, ['#2f6fb0', '#faf4e4', '#2f6fb0', '#faf4e4', '#2f6fb0']); },
    hat(add, i) { if (i) { brim(add, '#efd9a0', .52); add(new THREE.CylinderGeometry(.27, .3, .3, 14), '#efd9a0', 1.56); } else { add(new THREE.CylinderGeometry(.36, .3, .22, 14), DARK, 1.56); add(new THREE.BoxGeometry(.3, .05, .35), DARK, 1.46, 0, -.32); } } },
  { // Norway: a longship with dragon heads, round shields and a striped square sail
    bottom: '#4b3a34', deck: '#9a7450', spar: '#5a4236', bow: 1.5, stern: 1.5, mast: 15,
    sail: { edge: (v) => [-1.1, 5.5 - .3 * v], y: (u, v) => v * 12.6 + (1 - v) * .8 * Math.sin(Math.PI * u) }, spars: [[[-1.6, 12.7], [5.8, 12.7]]],
    decor(p, team) { for (const s of SIDES) {
      for (let k = 0; k < 5; k++) p.add(BALL, team, s * X, 1.8 + k * .42, -5.35 - Math.sin(k * .8) * .45, .27 - k * .015, .34, .3); p.add(BALL, team, s * X, 3.75, -5.75, .3, .3, .62); p.add(BALL, CREAM, s * X + .24, 3.9, -5.75, .1, .1, .1); p.add(BALL, CREAM, s * X - .24, 3.9, -5.75, .1, .1, .1); for (const e of SIDES) p.add(CONE, GOLD, s * X + e * .16, 4.15, -5.4, .07, .42, .07, .4);
      for (let k = 0; k < 5; k++) p.add(BALL, team, s * X, 1.7 + Math.sin(k * .75) * 1.1, 5.2 + .5 - Math.cos(k * .75) * .5, .2, .26, .24);
      for (let k = 0; k < 5; k++) { const z = -2.7 + k * 1.55, c = k % 2 ? CREAM : team; p.add(POLE, DARK, s * (X + .5), .72, z, .6, .1, .6, 0, 0, H); p.add(POLE, c, s * (X + .56), .72, z, .53, .1, .53, 0, 0, H); p.add(BALL, GOLD, s * (X + .63), .72, z, .1, .17, .17); } } },
    hat(add) { add(new THREE.SphereGeometry(.33, 14, 7, 0, Math.PI * 2, 0, H), '#8c97a3', 1.38); for (const s of SIDES) add(new THREE.ConeGeometry(.1, .5, 8), CREAM, 1.66, s * .36, 0, -s * .5); } },
  { // North Sea: a tarred fishing boat with a gaff sail, leeboards, a life ring and yellow oilskins
    bottom: '#26313d', deck: '#a98a62', spar: '#b07a45', bow: .45, stern: .35, mast: 15.5, rim: '#faf4e4', coat: '#f0b92e',
    sail: { edge: (v) => [0, 5.4 - 1.3 * v], y: (u, v) => v * (9.6 + u * 4.8) }, spars: [[[-.2, 9.5], [4.4, 14.8]]],
    decor(p, team) { for (const s of SIDES) { p.add(BALL, WOOD, s * (X + .6), .35, .8, .1, .85, 1.15); p.add(BALL, team, s * (X + .66), .75, .5, .08, .22, .22); p.add(RING, '#faf4e4', s * X, 1.55, 5.05, .42, .42, .42); for (let k = 0; k < 4; k++) p.add(BOX, '#e2512f', s * X + Math.cos(k * H + .78) * .42, 1.55 + Math.sin(k * H + .78) * .42, 5.05, .2, .2, .3, 0, 0, k * H + .78); }
      p.add(BOX, '#3f8fa8', .8, 1.2, 2.3, 1, .5, .8); for (let k = 0; k < 4; k++) p.add(BALL, '#c9d6d8', .5 + k * .2, 1.5, 2.3 + (k % 2) * .2, .1, .1, .34); p.add(BALL, '#e2512f', -.8, 1.25, 2.6, .34, .34, .34); flag(p, 0, 3.6, [team, CREAM, team]); },
    hat(add) { brim(add, '#f0b92e', .5); add(new THREE.SphereGeometry(.32, 14, 7, 0, Math.PI * 2, 0, H), '#f0b92e', 1.42); } },
  { // Caribbean: a pirate ship with a ragged sail, cannons, a treasure chest and the black flag
    bottom: '#4a2f2a', deck: '#b07a4a', spar: '#4a3026', bow: .6, stern: 1.2, mast: 16.5, rim: GOLD,
    sail: { edge: (v) => [0, 5.5 - 2 * v - .55 * Math.abs(Math.sin(v * 19)) * (.4 + .6 * Math.abs(Math.sin(v * 47)))], y: (u, v) => v * (13.4 + u * 1.8) }, spars: [[[-.2, 13.3], [3.7, 15.4]]],
    decor(p) { for (const s of SIDES) { for (let k = 0; k < 3; k++) { p.add(POLE, DARK, s * (X + .6), .72, -1.6 + k * 1.9, .17, .8, .17, 0, 0, H); p.add(POLE, GOLD, s * (X + .98), .72, -1.6 + k * 1.9, .21, .1, .21, 0, 0, H); } p.add(POLE, WOOD, s * X, 2.2, 4.8, .06, 1.2, .06); p.add(BOX, '#ffd86b', s * X, 3, 4.8, .4, .5, .4); p.add(CONE, GOLD, s * X, 3.4, 4.8, .36, .3, .36); }
      p.add(BOX, '#7a4526', .3, 1.25, 2.2, 1.3, .62, .8); p.add(BOX, '#7a4526', .3, 1.75, 1.85, 1.3, .12, .8, -.9); for (let k = 0; k < 9; k++) p.add(BALL, GOLD, -.15 + (k % 5) * .22, 1.6 + (k % 2) * .08, 2.1 + (k % 3) * .16, .15, .1, .15); p.add(BOX, GOLD, .3, 1.3, 2.62, .24, .3, .06); flag(p, 0, 3.6, [DARK, DARK, DARK, DARK]); p.add(BALL, CREAM, 0, 3.12, 4.35, .09, .26, .26); },
    hat(add, i) { if (i) { add(new THREE.SphereGeometry(.32, 14, 7, 0, Math.PI * 2, 0, H), '#cf3f2a', 1.38); add(new THREE.SphereGeometry(.12, 8, 6), '#cf3f2a', 1.4, 0, .32); } else { add(new THREE.ConeGeometry(.6, .34, 3), DARK, 1.6); add(new THREE.SphereGeometry(.26, 12, 6, 0, Math.PI * 2, 0, H), DARK, 1.6); add(new THREE.SphereGeometry(.09, 8, 6), GOLD, 1.72, .3); } } },
];
