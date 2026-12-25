import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, emptyControls, polar, bestSheet, wrap } from '../src/sim/race.js';
import { RACES } from '../src/sim/courses.js';

const travel = Math.atan2(.94, .34), DEG = Math.PI / 180;
const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
const sea = (k) => (x, z, t) => k * 1.5 * Math.sin((x * .34 + z * .94) * .11 - t);
const make = (i, seed = 1) => new Race(RACES[i], { travel, height: sea(RACES[i].sea), random: seeded(seed) });
const run = (race, ctl, until, each) => { while (!until(race) && race.t < 700) { race.step(1 / 60, ctl); each?.(race); } return race; };

for (const [i, cfg] of RACES.entries()) test(`bots finish the ${cfg.id} race`, () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const r = run(make(i, seed), [0, 1, 2].map(emptyControls), (r) => r.over);
    const times = r.boats.map((b) => Math.round(b.time ?? -1));
    console.log(cfg.id, seed, times, 'capsizes', r.boats.map((b) => b.capsizes), 'early', r.takeEvents().filter((e) => ['early', 'off'].includes(e.type)).length);
    assert.ok(times.every((t) => t > 60 && t < 330), `finish times ${times}`);
    assert.deepEqual(r.results().map((x) => x.points), [3, 2, 1]);
  }
});
test('no drive into the wind, good drive from the side', () => {
  assert.equal(polar(10 * DEG), 0); assert.equal(polar(-95 * DEG), 1);
});
// Human sail master who follows the wind; tests what weight and sheet do.
const crew = (over) => { const c = [0, 1, 2].map(emptyControls); c[0].sail = 'human'; c[0].drive = over; return c; };
const sailHalf = (over, secs = 30, i = 2) => { const r = make(i), c = crew(); let worst = 0;
  run(r, c, (r) => r.t > secs, (r) => { const b = r.boats[0]; Object.assign(c[0], over(b)); worst = Math.max(worst, Math.abs(b.heel)); }); return { b: r.boats[0], worst, r, c }; };
test('leaning into the wind keeps the boat flatter; leaning the wrong way tips it over', () => {
  const good = sailHalf((b) => ({ sheet: bestSheet(b.rel), weight: -b.side })), bad = sailHalf((b) => ({ sheet: bestSheet(b.rel), weight: b.side }));
  assert.ok(good.worst < bad.worst); assert.equal(good.b.capsizes, 0); assert.ok(bad.b.capsizes > 0);
});
test('letting the sail out saves the boat but costs speed', () => {
  const loose = sailHalf((b) => ({ sheet: 1, weight: 0 }), 12), trimmed = sailHalf((b) => ({ sheet: bestSheet(b.rel), weight: -b.side }), 12);
  assert.equal(loose.b.capsizes, 0); assert.ok(loose.b.topSpeed < trimmed.b.topSpeed);
});
test('shaking rights a capsized boat faster', () => {
  const time = (shake) => { const { r, c } = sailHalf((b) => ({ sheet: bestSheet(b.rel), weight: b.side }), 0); const b = r.boats[0];
    Object.assign(b, { capsized: true, fell: 1, righting: 0 }); const t0 = r.t; let k = 0;
    run(r, c, () => !b.capsized, () => { if (shake && ++k % 15 === 0) c[0].shakes++; }); return r.t - t0; };
  assert.ok(time(true) < 6); assert.ok(time(false) < 20 && time(false) > 10);
});
test('steering right turns right, and nobody gets stuck head to wind in relaxed mode', () => {
  const r = make(0), c = [0, 1, 2].map(emptyControls); c[0].helm = 'human'; c[0].steer = 1;
  const h = r.boats[0].h; for (let k = 0; k < 30; k++) r.step(1 / 60, c); assert.ok(wrap(r.boats[0].h - h) < 0);
  r.boats[0].h = r.windHeading; r.boats[0].v = 0; c[0].steer = 0; for (let k = 0; k < 600; k++) r.step(1 / 60, c);
  assert.ok(r.boats[0].v > 2.5, `speed ${r.boats[0].v}`);
});
