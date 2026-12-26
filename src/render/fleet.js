import * as THREE from 'three';

// How the four classes of src/sim/boats.js look, by id. Bow at -z, 1 unit is about a metre (small boats are drawn larger than life).
// hulls: lofted bodies, t runs from the stern (0) to the bow (1). half: half the width, deck and keel: heights, rake: how far the foot of the bow reaches forward.
// sail.edge(v): front and back edge of the main sail at height v (0 foot .. 1 head). rail: where the crew sits. wet: how far apart the foam lines run.
const BALL = new THREE.SphereGeometry(1, 16, 10), BOX = new THREE.BoxGeometry(1, 1, 1), POLE = new THREE.CylinderGeometry(1, 1, 1, 12);
export const CARBON = '#2b323d', WHITE = '#f4f1e8', GREY = '#8d98a5', SIDES = [-1, 1], H = Math.PI / 2;
// a second colour that belongs to the place, for stripes on hull and sail
export const ACCENT = ['#e58a9a', '#ffb52e', '#3f8fe0', '#54d6b0', '#f2c230', '#25c4c0'];
const square = (foot, head, roach, height) => ({ edge: (v) => [0, foot + (head - foot) * v + roach * Math.sin(Math.PI * v)], y: (u, v) => v * height - u * v * v * .55 }); // the wide, slightly sloping head of a modern sail
const bar = (p, colour, a, b, r) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  p.add(POLE, colour, ...a.map((v, i) => (v + b[i]) / 2), r, d.length(), r, e.x, e.y, e.z); };

export const LOOKS = {
  ac40: { // America's Cup: a flying wedge without a boom, two foil arms, the crew down in the cockpits
    print: 0, wet: 1.1, rail: 1, crew: 'pod', mast: 18.4, foot: 1.12, sail: square(5.3, 2.5, .8, 17), bottom: CARBON, deck: WHITE, float: .5,
    hulls: [
      { x: 0, z: [5.7, -6.6], half: (t) => 1.5 * Math.pow(1 - Math.pow(t, 2.3), .85) * (.84 + .16 * Math.min(1, t * 4)), deck: (t) => .95 + .12 * t, keel: (t) => .02 + .62 * Math.pow(t, 5), rake: -.3 },
      { x: 0, z: [4.4, -4.6], half: (t) => .36 * Math.pow(Math.sin(Math.PI * Math.min(1, .12 + t * .87)), .6), deck: () => .3, keel: (t) => -.62 + .5 * Math.pow(t, 4), rake: 0 }],
    jib: { y: 1.1, z: -6.1, h: 13.6, foot: 3.7 },
    decor(p, team, accent) {
      for (const s of SIDES) { p.add(BALL, team, s * .92, 1, 2.1, .5, .34, 3); p.add(BALL, CARBON, s * .92, 1.2, 2, .33, .2, 2); p.add(BOX, accent, s * .5, 1.12, -2.4, .1, .05, 3.6, 0, s * .1); }
      p.add(BOX, CARBON, 0, 1.03, 3.6, .7, .1, 3.2); p.add(BALL, CARBON, 0, 1.15, -1.6, .34, .2, .9); },
  },
  nacra17: { // the Olympic catamaran: two knife-thin hulls, black trampoline, both crew on the wire
    print: 1, wet: 2.1, rail: 2.4, crew: 'wire', mast: 16.4, foot: 2, boom: false, sail: square(4.7, 2, .55, 14.6), bottom: WHITE, deck: CARBON, float: 1.7,
    hulls: SIDES.map((s) => ({ x: s * 2.1, z: [4.9, -5.3], half: (t) => .4 * Math.pow(1 - Math.pow(t, 3), .7) * (.7 + .3 * Math.min(1, t * 4)), deck: (t) => .82 - .1 * t * t, keel: (t) => -.45 + .3 * Math.pow(t, 5) + .25 * Math.pow(1 - t, 4), rake: .75 })),
    jib: { y: 1.5, z: -4.9, h: 10.6, foot: 2.9 }, kite: { y: 1.35, z: -7.1, h: 14.2, foot: 6.2 },
    decor(p, team, accent) {
      for (const z of [-1.7, 3.3]) p.add(POLE, CARBON, 0, .92, z, .13, 4.5, .13, 0, 0, H);
      p.add(BOX, '#394250', 0, .88, .8, 3.7, .04, 4.7); for (const s of SIDES) p.add(BOX, accent, s * 1.7, .92, .8, .08, .04, 4.6);
      bar(p, CARBON, [0, .95, -1.7], [0, 1.3, -7.2], .08); for (const s of SIDES) { bar(p, GREY, [s * 2.05, .8, -4.6], [0, 1.2, -5.9], .025); p.add(BOX, accent, s * 2.1, .86, -3.1, .3, .05, 2); }
      bar(p, GREY, [0, 1, 3.3], [0, 1.25, 5.4], .05); p.add(POLE, CARBON, 0, 1, 4.9, .05, 4.2, .05, 0, 0, H); },
  },
  '49er': { // the Olympic skiff: a slim open hull between two wide wings, big square-topped sail
    print: 2, wet: .85, rail: 2.75, crew: 'wire', mast: 15.6, foot: 2.1, sail: square(4.8, 2.1, .4, 13.6), bottom: WHITE, deck: '#dfe4e6', float: .7,
    hulls: [{ x: 0, z: [4.9, -5.3], half: (t) => 1.02 * Math.pow(1 - Math.pow(t, 2.7), .8) * (.9 + .1 * Math.min(1, t * 4)), deck: (t) => .72 + .2 * t * t, keel: (t) => -.12 + .02 * t + .45 * Math.pow(t, 5) - .22 * Math.sin(Math.PI * t), rake: -.12 }],
    jib: { y: 1.05, z: -4.8, h: 10.6, foot: 3 }, kite: { y: 1.05, z: -7.4, h: 14, foot: 6.9 },
    decor(p, team, accent) {
      for (const s of SIDES) { p.add(BOX, WHITE, s * 1.75, .98, 1.9, 1.75, .1, 4.3, 0, 0, s * .16); p.add(BOX, team, s * 1.8, 1.05, 1.9, 1.1, .03, 3.6, 0, 0, s * .16); p.add(BALL, WHITE, s * 2.62, 1.13, 1.9, .17, .14, 2.2);
        p.add(BOX, WHITE, s * 1.3, .9, -.75, .9, .1, 1.5, 0, -s * .55, s * .14); }
      p.add(BOX, '#aab4bc', 0, .84, 2.2, 1.35, .04, 5); p.add(BOX, accent, 0, .95, -2.6, .22, .05, 3.4); bar(p, CARBON, [0, .95, -3], [0, 1, -7.5], .08);
      bar(p, GREY, [0, .95, 4.8], [.5, 1.35, 2.7], .04); bar(p, CARBON, [0, 1.1, -1.45], [0, 1.95, .1], .05); },
  },
  '470': { // the Olympic two-person dinghy: rounded white hull, pointed white sails, a ball of a spinnaker; one on the wire, the other sits on the rail
    print: 1, wet: .95, rail: 1.55, crew: 'one', mast: 14.8, foot: 2, sail: { edge: (v) => [0, 4.5 * (1 - v) + .28 + .5 * Math.sin(Math.PI * v)], y: (u, v) => v * 12.6 }, bottom: WHITE, deck: WHITE, float: .7,
    hulls: [{ x: 0, z: [4.6, -4.9], half: (t) => 1.55 * Math.pow(1 - Math.pow(t, 2.5), .75) * (.8 + .2 * Math.min(1, t * 3)), deck: (t) => .82 + .25 * t * t, keel: (t) => -.1 + .6 * Math.pow(t, 5) - .24 * Math.sin(Math.PI * t), rake: -.25 }],
    jib: { y: 1.1, z: -4.5, h: 9.4, foot: 2.9 }, kite: { y: 2.2, z: -4.9, h: 11.8, foot: 6.6, round: true },
    decor(p, team, accent) {
      p.add(BOX, '#b9c3c8', 0, .85, 1.7, 1.7, .05, 4.8); for (const s of SIDES) { p.add(BALL, WHITE, s * 1.12, .92, 1.5, .4, .24, 2.7); p.add(BOX, team, s * 1.14, 1.15, 1.5, .4, .03, 3.6); }
      p.add(BOX, WHITE, 0, 1, .7, 2, .16, .4); p.add(BOX, accent, 0, 1.03, -2.7, .3, .05, 2.4);
      bar(p, GREY, [0, 1, 4.5], [.5, 1.35, 2.6], .04); bar(p, CARBON, [0, 1.15, -1.45], [0, 1.95, .1], .05); },
  },
  imoca: { // the ocean racer: broad and powerful, long curved foils, crew under a hard roof
    print: 3, wet: 1.75, rail: 1.95, crew: 'rail', mast: 18.6, foot: 2.75, sail: square(5.9, 2.1, 1, 15.6), bottom: CARBON, deck: WHITE, float: .5,
    hulls: [{ x: 0, z: [6.3, -7], half: (t) => 2.25 * Math.pow(1 - Math.pow(t, 3.6), .72) * (.93 + .07 * Math.min(1, t * 4)), deck: (t) => 1.25 + .35 * t * t, keel: (t) => -.15 - .3 * Math.sin(Math.PI * t) + .85 * Math.pow(t, 6), rake: -.1 }],
    jib: { y: 1.75, z: -5.9, h: 13.2, foot: 4 }, kite: { y: 1.8, z: -8.4, h: 15.6, foot: 6.8 },
    decor(p, team, accent) {
      p.add(BALL, team, 0, 1.35, 1, 1.35, .95, 2.9); p.add(BALL, CARBON, 0, 1.62, .25, 1.28, .44, 2.35); p.add(BOX, CARBON, 0, 1.5, 4.7, 2.6, .12, 2.5); p.add(BOX, accent, 0, 1.62, -4, .5, .06, 3.2);
      bar(p, CARBON, [0, 1.6, -5.6], [0, 1.8, -8.5], .11);
      for (const s of SIDES) { bar(p, CARBON, [s * .3, 1.4, -1.6], [s * 2.9, 2.5, -1.2], .08); bar(p, GREY, [s * 2.9, 2.5, -1.2], [0, 14, -1.7], .022); // the arms that hold the mast up sideways
        bar(p, GREY, [s * 1.9, 1.3, 5.9], [s * 1.9, 2.3, 5.9], .04); bar(p, GREY, [s * 1.9, 2.25, 5.9], [s * 2.1, 2.25, 3], .03); }
      bar(p, WHITE, [-1.2, 1.4, 5.8], [-1.2, 3.6, 5.8], .05); p.add(BALL, WHITE, -1.2, 3.7, 5.8, .24, .16, .24); },
  },
};
