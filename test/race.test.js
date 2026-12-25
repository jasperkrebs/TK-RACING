import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, emptyControls, polar, bestSheet, sailPower, wrap } from '../src/sim/race.js';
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
test('the sail has a sweet spot that moves with the wind, fades beside it and dies far off', () => {
  const at = (boom, twa) => sailPower(boom * DEG, twa * DEG);
  for (const [twa, boom] of [[45, 13], [90, 43], [180, 88]]) {
    assert.ok(at(boom, twa) > .98); assert.ok(at(boom - 12, twa) < at(boom - 6, twa) && at(boom - 6, twa) < at(boom, twa));
  }
  assert.equal(at(60, 45), 0);                       // wide open towards the wind: only flaps
  assert.equal(at(90, 90), 0);                       // streams with the wind
  assert.equal(at(0, 180), 0);                       // pulled in with wind from behind: no push
  assert.ok(at(43, 180) > .1 && at(43, 180) < .8);   // half open downwind: some push
});
test('a sail left alone after a turn loses its push, and the boom changes sides when tacking', () => {
  const r = make(0), c = crew(), b = r.boats[0], go = (deg, secs) => { for (let k = 0; k < secs * 60; k++) { b.h = r.windHeading - deg * DEG; r.step(1 / 60, c); } };
  c[0].sheet = bestSheet(45 * DEG); go(45, 6); const fast = b.v; assert.ok(b.drive > .95); assert.equal(b.swing, 1);
  go(150, 8); assert.ok(b.drive < .1); assert.ok(b.v < fast);
  c[0].sheet = bestSheet(150 * DEG); go(150, 8); assert.ok(b.drive > .95);
  go(-45, .2); assert.ok(b.swing < 1); c[0].sheet = bestSheet(45 * DEG); go(-45, 5); assert.equal(b.swing, -1); assert.ok(b.drive > .95);
});
for (const teams of [1, 2, 4, 5, 6]) test(`every race works with ${teams} boat${teams > 1 ? 's' : ''}`, () => {
  RACES.forEach((cfg, i) => {
    const r = run(new Race(cfg, { travel, height: sea(cfg.sea), random: seeded(7 + i), teams }), Array.from({ length: teams }, emptyControls), (r) => r.over);
    console.log('teams', teams, cfg.id, r.boats.map((b) => Math.round(b.time ?? -1)).join(' '));
    assert.ok(r.boats.every((b) => b.time > 60 && b.time < 330));
    assert.deepEqual(r.results().map((x) => x.points), Array.from({ length: teams }, (_, k) => teams - k));
  });
});

// --- foils, hull flying, tipping and the front sail
function hold(raceIndex, angle, set = {}, secs = 25) {
  const race = new Race({ ...RACES[raceIndex], gusts: 0, shift: 0, bounds: [-1e4, 1e4, -1e4, 1e4] }, { travel: 1.2, teams: 1 }), b = race.boats[0];
  const c = { ...emptyControls(), helm: 'human', sail: 'human', ...set };
  for (let k = 0; k < secs * 60 && !b.capsized; k++) {
    b.h = race.windHeading - angle * DEG; c.sheet = bestSheet(b.rel);
    if (set.lean) c.weight = set.lean(b);
    race.step(1 / 60, [c]);
  }
  return { b, race, c, t: race.t };
}
const balance = (b) => Math.max(-1, Math.min(1, b.weight * .9 - b.side * (Math.abs(b.heel) - .3) * 6));

test('a fast boat rises onto its foils; a wide turn keeps it there, a sharp one drops it', () => {
  const turn = (steer) => { const { b, race, c } = hold(1, 120, { sail: 'bot' }); assert.ok(b.foiling, 'foils on a reach'); const v = b.v; c.steer = steer; for (let k = 0; k < 170; k++) race.step(1 / 60, [c]); return { foil: b.foil, kept: b.v / v }; };
  const wide = turn(.4), sharp = turn(1);
  assert.ok(wide.foil > .9 && sharp.foil < .1, `${wide.foil} ${sharp.foil}`);
  assert.ok(wide.kept > sharp.kept + .1, `${wide.kept} ${sharp.kept}`);
});
test('weight matters: one hull just out of the water is faster than flat, the wrong side tips', () => {
  assert.ok(hold(0, 90, { lean: balance }).b.v > hold(0, 90, { weight: -1, lean: (b) => -b.side }).b.v * 1.08);
  const wrong = hold(0, 90, { lean: (b) => b.side });
  assert.ok(wrong.b.capsized && wrong.t < 3, `tipped after ${wrong.t}`);
});
test('without anyone balancing, a strong wind tips a boat in both modes, Sailor sooner', () => {
  const relaxed = hold(2, 90), sailor = hold(2, 90, { help: 'sailor' });
  assert.ok(relaxed.b.capsized && sailor.b.capsized && sailor.t < relaxed.t);
});
test('the front sail pulls downwind, brakes upwind, sets in 2 s and rolls in in 5 s', () => {
  const v = (angle, front) => hold(0, angle, { front, lean: balance }).b.v;
  assert.ok(v(140, true) > v(140, false) * 1.2);
  assert.ok(v(50, true) < v(50, false) * .8);
  const { b, race, c } = hold(0, 140, { front: true, lean: balance }, 1.9);
  assert.ok(b.front > .9 && b.front < 1); for (let k = 0; k < 12; k++) race.step(1 / 60, [c]); assert.equal(b.front, 1);
  c.front = false; for (let k = 0; k < 294; k++) race.step(1 / 60, [c]); assert.ok(b.front > 0 && b.front < .05); for (let k = 0; k < 12; k++) race.step(1 / 60, [c]); assert.equal(b.front, 0);
});
