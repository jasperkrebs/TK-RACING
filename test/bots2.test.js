import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, emptyControls, polar, bestSheet, sailPower, wrap, lever, apparent, gustReach, gustForce } from '../src/sim/race.js';
import { THEMES, themeStyle, themeDraw } from '../src/render/themes.js';
import { shape, STEERING, wheelAngle } from '../play/tilt.js';
import { newest } from '../src/net/room.js';
import { readFileSync } from 'node:fs';
import { BOATS } from '../src/sim/boats.js';
import { COURSES, DISTANCE, spreadFor, legLength, makeRace } from '../src/sim/courses.js';

// easy, medium and hard, on three courses
const RACES = [makeRace(0, 1, 1), makeRace(2, 2, 2), makeRace(3, 3, 3)];

const travel = Math.atan2(.94, .34), DEG = Math.PI / 180;
const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
const waves = (k) => (x, z, t) => k * 1.5 * Math.sin((x * .34 + z * .94) * .11 - t);
const make = (i, seed = 1) => new Race(RACES[i], { travel, height: waves(RACES[i].sea), random: seeded(seed) });
const run = (race, ctl, until, each) => { while (!until(race) && race.t < 1500) { race.step(1 / 60, ctl); each?.(race); } return race; };

for (const { id, fly, front } of BOATS) for (const [c, w, sea] of [[0, 0, 0], [3, 2, 2], [1, 4, 4]]) test(`the ${id} finishes course ${c} in wind ${w}, sea ${sea}`, () => {
  let high = 0, sail = 0;
  for (const seed of [1, 2]) {
    const cfg = { ...makeRace(c, w, sea), boat: id }, r = run(new Race(cfg, { travel, height: waves(cfg.sea), random: seeded(seed) }), [0, 1, 2].map(emptyControls), (r) => r.over, (r) => { for (const b of r.boats) { high = Math.max(high, b.foil); sail = Math.max(sail, b.front); } });
    assert.ok(r.boats.every((b) => b.time > 60 && b.time < 330), `finish times ${r.boats.map((b) => b.time)}`);
  }
  assert.ok(high > fly * .8 && high <= fly * 1.14 + 1e-9, `rises to ${high}`); assert.ok(front ? sail > .5 : sail === 0, `front sail ${sail}`);
});
