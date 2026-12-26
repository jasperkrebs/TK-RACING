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

for (const [c, course] of COURSES.entries()) for (const [w, sea] of [[0, 0], [1, 4], [2, 2], [4, 0], [4, 4]]) test(`bots finish the ${course.id} course in wind ${w}, sea ${sea}`, () => {
  for (const seed of [1, 2, 3]) {
    const cfg = makeRace(c, w, sea), r = run(new Race(cfg, { travel, height: waves(cfg.sea), random: seeded(seed) }), [0, 1, 2].map(emptyControls), (r) => r.over);
    const times = r.boats.map((b) => Math.round(b.time ?? -1));
    console.log(course.id, w, sea, seed, times, 'capsizes', r.boats.map((b) => b.capsizes), 'early/off', r.takeEvents().filter((e) => ['early', 'off'].includes(e.type)).length);
    assert.ok(times.every((t) => t > 60 && t < 330), `finish times ${times}`);
    assert.deepEqual(r.results().map((x) => x.points), [3, 2, 1]);
  }
});
