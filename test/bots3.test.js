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

for (const teams of [1, 2, 4, 5, 6]) test(`every race works with ${teams} boat${teams > 1 ? 's' : ''}`, () => {
  RACES.forEach((cfg, i) => {
    const r = run(new Race(cfg, { travel, height: waves(cfg.sea), random: seeded(7 + i), teams }), Array.from({ length: teams }, emptyControls), (r) => r.over);
    console.log('teams', teams, cfg.id, r.boats.map((b) => Math.round(b.time ?? -1)).join(' '));
    assert.ok(r.boats.every((b) => b.time > 60 && b.time < 330));
    assert.deepEqual(r.results().map((x) => x.points), Array.from({ length: teams }, (_, k) => teams - k));
  });
});
test('the gate distance stretches every course and bots still finish', () => {
  for (const [i] of COURSES.entries()) for (const spread of [DISTANCE.min, DISTANCE.max].map(spreadFor)) {
    const cfg = makeRace(i, 2, 2, spread), r = run(new Race(cfg, { travel, random: seeded(3) }), [0, 1, 2].map(emptyControls), (r) => r.over), [u0, u1, c0, c1] = cfg.bounds;
    assert.ok(Math.abs(cfg.gates[1][0] - COURSES[i].gates[1][0] * spread) < 1e-9);
    assert.ok(cfg.gates.every(([u, c]) => u > u0 + 40 && u < u1 - 40 && c > c0 + 40 && c < c1 - 40), `${cfg.id} ${spread}`);
    const times = r.boats.map((b) => Math.round(b.time ?? -1)); console.log(cfg.id, 'spread', spread, times); assert.ok(times.every((t) => t > 45 && t < 260 * Math.max(1, spread) + 100), `${times}`);
  }
});
