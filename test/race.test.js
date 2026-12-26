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

test('no drive into the wind, good drive from the side', () => {
  assert.equal(polar(10 * DEG), 0); assert.equal(polar(-95 * DEG), 1);
});
// Human sail master who follows the wind; tests what weight and sheet do.
const crew = (over) => { const c = [0, 1, 2].map(emptyControls); c[0].sail = 'human'; c[0].drive = over; return c; };
const sailHalf = (over, secs = 30, i = 2) => { const r = make(i), c = crew(); let worst = 0;
  run(r, c, (r) => r.t > secs, (r) => { const b = r.boats[0]; Object.assign(c[0], over(b)); worst = Math.max(worst, Math.abs(b.heel)); }); return { b: r.boats[0], worst, r, c }; };
test('leaning into the wind keeps the boat flatter; leaning the wrong way tips it over', () => {
  const good = sailHalf((b) => ({ sheet: bestSheet(b.awa), weight: -b.side })), bad = sailHalf((b) => ({ sheet: bestSheet(b.awa), weight: b.side }));
  assert.ok(good.worst < bad.worst); assert.equal(good.b.capsizes, 0); assert.ok(bad.b.capsizes > 0);
});
test('letting the sail out saves the boat but costs speed', () => {
  const loose = sailHalf((b) => ({ sheet: 1, weight: 0 }), 12), trimmed = sailHalf((b) => ({ sheet: bestSheet(b.awa), weight: -b.side }), 12);
  assert.equal(loose.b.capsizes, 0); assert.ok(loose.b.topSpeed < trimmed.b.topSpeed);
});
test('shaking rights a capsized boat faster', () => {
  const time = (shake) => { const { r, c } = sailHalf((b) => ({ sheet: bestSheet(b.awa), weight: b.side }), 0); const b = r.boats[0];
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
  const r = make(0), c = crew(), b = r.boats[0], go = (deg, secs, trim) => { for (let k = 0; k < secs * 60; k++) { b.h = r.windHeading - deg * DEG; c[0].weight = balance(b); if (trim) c[0].sheet = bestSheet(b.awa); r.step(1 / 60, c); } };
  go(45, 6, true); const fast = b.v; assert.ok(b.good > .95); assert.equal(b.swing, 1);
  go(150, 8); assert.ok(b.good < .1); assert.ok(b.v < fast);
  go(150, 8, true); assert.ok(b.good > .95);
  go(-45, .2); assert.ok(b.swing < 1); go(-45, 5, true); assert.equal(b.swing, -1); assert.ok(b.good > .95);
});

// --- foils, hull flying, tipping and the front sail
function hold(raceIndex, angle, set = {}, secs = 25) {
  const race = new Race({ ...RACES[raceIndex], gusts: 0, shift: 0, bounds: [-1e4, 1e4, -1e4, 1e4] }, { travel: 1.2, teams: 1 }), b = race.boats[0];
  const c = { ...emptyControls(), helm: 'human', sail: 'human', ...set };
  for (let k = 0; k < secs * 60 && !b.capsized; k++) {
    b.h = race.windHeading - angle * DEG; c.sheet = bestSheet(b.awa);
    if (set.lean) c.weight = set.lean(b);
    race.step(1 / 60, [c]);
  }
  return { b, race, c, t: race.t };
}
const balance = (b) => Math.max(-1, Math.min(1, b.weight * .9 - b.side * (b.side * b.heel - .1) * 5));

test('a fast boat rises onto its foils; a wide turn keeps it there, a sharp one drops it', () => {
  const turn = (steer, from = 125, dir = 1) => { const { b, race, c } = hold(1, 120, { sail: 'bot' }); assert.ok(b.foiling, 'foils on a reach'); const v = b.v; c.steer = steer; for (let k = 0; k < 170; k++) race.step(1 / 60, [c]); return { foil: b.foil, kept: b.v / v }; };
  const wide = turn(.4), sharp = turn(1);
  assert.ok(wide.foil > .8 && sharp.foil < wide.foil - .25 && sharp.foil > .1, // a sharp turn costs height, not the whole flight
    `${wide.foil} ${sharp.foil}`);
  assert.ok(wide.kept > sharp.kept + .1, `${wide.kept} ${sharp.kept}`);
});
test('keeping the boat upright is clearly faster than letting it lean, and lets the sail reach full power', () => {
  for (const [i, angle] of [[0, 60], [0, 90], [1, 60], [1, 130]]) {
    const level = hold(i, angle, { lean: balance }).b, idle = hold(i, angle).b;
    assert.ok(level.v > idle.v * 1.12, `${i} ${angle}: ${level.v} ${idle.v}`); assert.ok(level.drive > .9 && idle.drive < level.drive - .1);
  }
});
test('a boat close downwind of another gets less wind and loses speed', () => {
  const r = new Race({ ...RACES[0], gusts: 0 }, { travel, teams: 2 }), [a, b] = r.boats; b.x = a.x + r.to[0] * 15; b.z = a.z + r.to[1] * 15;
  assert.ok(r.windAt(b.x, b.z, b) < r.windAt(a.x, a.z, a) * .85); assert.ok(b.shadow && !a.shadow);
});
test('weight matters: upright is faster than tipping to windward, the wrong side tips', () => {
  assert.ok(hold(0, 90, { lean: balance }).b.v > hold(0, 90, { weight: -1, lean: (b) => -b.side }).b.v * 1.08);
  const wrong = hold(0, 90, { lean: (b) => b.side });
  assert.ok(wrong.b.capsized && wrong.t < 9, `tipped after ${wrong.t}`);
});
test('leaning the wrong way in strong wind tips a boat in both modes, Sailor sooner; there is time to react', () => {
  const lean = (b) => b.side, relaxed = hold(2, 90, { lean }), sailor = hold(2, 90, { lean, help: 'sailor' });
  assert.ok(relaxed.b.capsized && sailor.b.capsized && sailor.t < relaxed.t); assert.ok(relaxed.t > 1.5, `only ${relaxed.t} s`);
});
test('the boat rises bit by bit, and half the sail power still gives good speed', () => {
  const race = new Race({ ...RACES[0], gusts: 0, bounds: [-1e4, 1e4, -1e4, 1e4] }, { travel: 1.2, teams: 1 }), b = race.boats[0], c = { ...emptyControls(), helm: 'human' };
  let low = 0; for (let k = 0; k < 1200; k++) { b.h = race.windHeading - 100 * DEG; const was = b.foil; race.step(1 / 60, [c]); assert.ok(b.foil - was < .01); if (b.foil > .1 && b.foil < .7) low++; }
  assert.ok(b.foil > .8 && low > 100, `${b.foil} ${low}`);
  const full = b.v; for (let k = 0; k < 1500; k++) { b.h = race.windHeading - 100 * DEG; c.sail = 'human'; c.sheet = bestSheet(b.awa) + .28; c.weight = -b.side * .3; race.step(1 / 60, [c]); }
  assert.ok(b.drive < .75 && b.v > full * .6, `${b.drive} ${b.v} ${full}`);
});
test('the courses are what they say, and every gate lies well inside', () => {
  const kinds = { updown: [[0, 10], [170, 181]], triangle: [[0, 10], [115, 150], [115, 150]], winding: [[0, 45], [60, 115], [115, 181]], slalom: [[0, 45], [60, 115], [115, 181]] };
  for (const cfg of COURSES) {
    const r = new Race({ ...cfg, gusts: 0 }, { travel }), legs = r.gates.slice(1).map((g, i) => Math.abs(wrap(r.upHeading - Math.atan2(-(g.x - r.gates[i].x), -(g.z - r.gates[i].z)))) / DEG);
    assert.ok(cfg.start ? legs[0] > 80 && legs[0] < 110 : legs[0] < 10); for (const [a, b] of kinds[cfg.id]) assert.ok(legs.some((l) => l >= a && l < b), `${cfg.id} ${legs.map(Math.round)}`);
    assert.ok(r.gates.every((g) => { const [u, c] = r.course(g.x, g.z), [u0, u1, c0, c1] = cfg.bounds; return u > u0 + 40 && u < u1 - 40 && c > c0 + 40 && c < c1 - 40; }));
  }
});
test('the front sail pulls downwind, brakes upwind, sets in 2 s and rolls in in 5 s', () => {
  const v = (angle, front) => hold(0, angle, { front, lean: balance }).b.v;
  assert.ok(v(140, true) > v(140, false) * 1.2);
  assert.ok(v(50, true) < v(50, false) * .8);
  const { b, race, c } = hold(0, 140, { front: true, lean: balance }, 1.9);
  assert.ok(b.front > .9 && b.front < 1); for (let k = 0; k < 12; k++) race.step(1 / 60, [c]); assert.equal(b.front, 1);
  c.front = false; for (let k = 0; k < 294; k++) race.step(1 / 60, [c]); assert.ok(b.front > 0 && b.front < .05); for (let k = 0; k < 12; k++) race.step(1 / 60, [c]); assert.equal(b.front, 0);
});

test('real sailing pays: hanging out has a longer lever, speed pulls the wind forward, gybing beats running dead downwind', () => {
  assert.ok(lever(1) > 2 * lever(.5) * 1.2 && lever(-1) === -1);
  assert.ok(apparent(90 * DEG, 8, 16) < 70 * DEG && apparent(90 * DEG, 8, 0) > 89 * DEG);
  const made = (deg) => hold(1, deg, { sail: 'bot' }).b.v * Math.cos((180 - deg) * DEG);
  assert.ok(made(142) > made(179) * 1.1, `${made(142)} ${made(179)}`);
});
test('hanging outside the rail holds a boat that sitting on deck cannot', () => {
  const at = (w) => hold(2, 90, { help: 'sailor', lean: (b) => -b.side * w });
  assert.ok(at(.1).b.capsized && !at(1).b.capsized);
});

test('an empty sail that is pulled in catches: a "fill" event and a quick shove forward', () => {
  const r = new Race({ ...RACES[0], gusts: 0 }, { travel, teams: 1 }), b = r.boats[0], c = [{ ...emptyControls(), ...{ helm: 'human', sail: 'human', help: 'sailor', sheet: 1 } }];
  const run = (secs) => { for (let k = 0; k < secs * 60; k++) { b.h = r.windHeading - 70 * DEG; c[0].weight = balance(b); r.step(1 / 60, c); } };
  run(12); r.takeEvents(); const slow = b.v; c[0].sheet = b.sheet - b.trim; run(2);
  assert.ok(r.takeEvents().some((e) => e.type === 'fill')); assert.ok(b.v > slow + 5, `${slow} -> ${b.v}`);
});
test('remember() keeps the last step, so the picture can glide between two steps', () => {
  const r = new Race(RACES[0], { travel, teams: 2 }), x = r.boats[0].x; r.step(1 / 60, [emptyControls(), emptyControls()]);
  assert.equal(r.boats[0].was.x, x); assert.notEqual(r.boats[0].x, x);
});

test('the two wheels set the weather: more wind field by field, higher waves, a matching sky', () => {
  const all = [0, 1, 2, 3, 4].map((i) => makeRace(0, i, i));
  for (let i = 1; i < 5; i++) assert.ok(all[i].wind > all[i - 1].wind && all[i].sea > all[i - 1].sea);
  assert.equal(makeRace(1, 0, 4).sea, all[4].sea); assert.equal(makeRace(1, 0, 4).wind, all[0].wind); assert.equal(makeRace(1, 0, 4).look, 'storm');
});
test('boats get back to a start into the wind in time and without leaving the course', () => {
  for (const c of [0, 1]) for (const w of [0, 2, 4]) for (const seed of [1, 2, 3]) {
    const r = new Race(makeRace(c, w, 1), { travel, random: seeded(seed) }), ctl = [0, 1, 2].map(emptyControls), seen = [];
    run(r, ctl, (r) => r.boats.every((b) => b.gate > 0) || r.clock > 30, (r) => seen.push(...r.takeEvents().map((e) => e.type)));
    assert.ok(!seen.includes('off') && !seen.includes('early'), `course ${c} wind ${w}: ${seen}`); assert.ok(r.clock < 9, `course ${c} wind ${w}: last start at ${r.clock}`);
  }
});

test('stopping with the bow in the wind pushes the boat backwards, turning away gets it going again', () => {
  for (const help of ['relaxed', 'sailor']) {
    const r = new Race({ ...RACES[0], gusts: 0, shift: 0 }, { travel, teams: 1 }), b = r.boats[0], c = [{ ...emptyControls(), helm: 'human', sail: 'human', help, sheet: .3 }];
    const hold = (deg, secs) => { for (let k = 0; k < secs * 60; k++) { b.h = r.windHeading - deg * DEG; c[0].sheet = bestSheet(b.awa); c[0].weight = balance(b); r.step(1 / 60, c); } };
    hold(60, 12); hold(5, 9); assert.ok(b.v < -1.5, `speed ${b.v}`);
    const u = r.course(b.x, b.z)[0]; hold(5, 3); assert.ok(r.course(b.x, b.z)[0] < u - 4, 'moves away from the wind');
    hold(70, 5); assert.ok(b.v > 4, `speed after bearing away ${b.v}`);
  }
});
test('a brisk tack still keeps the boat moving forwards', () => {
  const r = new Race({ ...RACES[0], gusts: 0, shift: 0 }, { travel, teams: 1 }), b = r.boats[0], c = [{ ...emptyControls(), helm: 'human', help: 'sailor' }];
  for (let k = 0; k < 720; k++) { b.h = r.windHeading - 48 * DEG; r.step(1 / 60, c); }
  c[0].steer = b.rel > 0 ? -1 : 1; let least = 99, k = 0; const side = Math.sign(b.rel);
  while ((Math.sign(b.rel) === side || Math.abs(b.rel) < 48 * DEG) && k++ < 600) { r.step(1 / 60, c); least = Math.min(least, b.v); }
  assert.ok(k < 400 && least > 4, `${k} steps, slowest ${least}`);
});

test('every place comes up once before one repeats, and never twice in a row', () => {
  const draw = themeDraw(seeded(5)), got = Array.from({ length: THEMES.length * 20 }, draw);
  for (let i = 0; i < 20; i++) assert.equal(new Set(got.slice(i * THEMES.length, (i + 1) * THEMES.length)).size, THEMES.length);
  assert.ok(got.every((t, i) => t !== got[i - 1]));
});
test('every place has complete colours in every weather', () => {
  for (const t of THEMES) for (const look of ['morning', 'afternoon', 'storm']) { const s = themeStyle(t, look); for (const c of [...s.sky, ...s.sea4, s.fog, s.land, s.sun, s.tint]) assert.match(c, /^#[0-9a-f]{6}$/, `${t} ${look}`); }
});

test('a boat that drifts backwards can steer itself free', () => {
  for (const help of ['relaxed', 'sailor']) {
    const r = new Race({ ...RACES[0], gusts: 0, shift: 0 }, { travel, teams: 1 }), b = r.boats[0], c = [{ ...emptyControls(), helm: 'human', help }];
    for (let k = 0; k < 900; k++) r.step(1 / 60, [emptyControls()]);
    for (let k = 0; k < 600; k++) { b.h = r.windHeading - 3 * DEG; r.step(1 / 60, c); }
    assert.ok(b.v < -1, `drifting ${b.v}`); let k = 0;
    while (b.v < 4 && k++ < 900) { c[0].steer = Math.abs(b.rel) < 65 * DEG ? .8 * Math.sign(b.rel || 1) : 0; r.step(1 / 60, c); }
    assert.ok(k < 720, `${help}: free after ${k / 60} s`);
  }
});

test('small turns of the phone already steer, a trembling hand does not', () => {
  const at = (deg, kind) => shape(deg * DEG, ...STEERING[kind]);
  assert.ok(at(10, 'direct') > .15 && at(10, 'direct') > at(10, 'calm') && at(10, 'calm') > .08);
  for (const kind of ['direct', 'calm']) { assert.equal(at(1, kind), 0); assert.equal(at(60, kind), 1); assert.equal(at(-60, kind), -1); }
});
test('the boat answers at once when the crew moves to level it', () => {
  const r = new Race({ ...makeRace(0, 2, 0), gusts: 0, shift: 0 }, { travel, teams: 1 }), b = r.boats[0], c = [{ ...emptyControls(), sail: 'human', help: 'sailor' }];
  const hold = () => { b.h = r.windHeading - 90 * DEG; c[0].sheet = bestSheet(b.awa); r.step(1 / 60, c); };
  c[0].weight = balance(b); for (let k = 0; k < 900; k++) { c[0].weight = balance(b) * .6; hold(); }
  const from = Math.abs(b.heel); c[0].weight = Math.sign(c[0].weight) * Math.min(1, Math.abs(c[0].weight) + .35); for (let k = 0; k < 30; k++) hold();
  assert.ok(from - Math.abs(b.heel) > 5 * DEG, `${(from - Math.abs(b.heel)) / DEG} degrees in half a second`);
});
test('a wide turn that stays on the foils is a clean one and gives a push, yanking the wheel does not', () => {
  const turn = (steer, from = 125, dir = 1) => { const r = new Race({ ...makeRace(0, 3, 0), gusts: 0, shift: 0, bounds: [-1e4, 1e4, -1e4, 1e4] }, { travel, teams: 1 }), b = r.boats[0], c = [{ ...emptyControls(), helm: 'human', help: 'sailor' }]; let clean = 0, turned = 0;
    for (let k = 0; k < 1200; k++) { b.h = r.windHeading - from * DEG; r.step(1 / 60, c); } r.takeEvents(); const way = Math.sign(b.rel);
    c[0].steer = way * dir * steer; let last = b.h; for (let k = 0; k < 900 && turned < 110; k++) { r.step(1 / 60, c); turned += Math.abs(Math.atan2(Math.sin(b.h - last), Math.cos(b.h - last))) / DEG; last = b.h; }
    c[0].steer = 0; for (let k = 0; k < 30; k++) r.step(1 / 60, c); clean = r.takeEvents().filter((e) => e.type === 'clean').length; return { clean, boost: b.boost, rel: b.rel / DEG, foil: b.foil }; };
  const wide = turn(.5); assert.equal(wide.clean, 1); assert.ok(wide.boost > 0); assert.equal(turn(1).clean, 0);
  assert.equal(turn(.9, 50, -1).clean, 1, 'a brisk tack'); assert.equal(turn(.35, 50, -1).clean, 0, 'a slow tack');
});
test('in the air the boat floats: it swings above its height and settles, and a gust hits with a blow', () => {
  const { b, race, c } = hold(1, 100, { sail: 'bot' }, 30); assert.ok(b.foil > .8); b.foil = .5; b.fv = 0; let top = 0;
  for (let k = 0; k < 480; k++) { b.h = race.windHeading - 100 * DEG; race.step(1 / 60, [c]); top = Math.max(top, b.foil); }
  assert.ok(top > b.foil + .03 && top <= 1.14, `${top} then ${b.foil}`);
  const r = hold(1, 100, { sail: 'bot' }, 20), lean = r.b.side * r.b.heel; r.race.gusts = [{ x: r.b.x, z: r.b.z, r: 400, k: .4, age: 5, life: 99, long: 1, p: [0, 0, 0] }]; r.race.clock = 5; let far = lean;
  for (let k = 0; k < 90; k++) { r.b.h = r.race.windHeading - 100 * DEG; r.race.step(1 / 60, [r.c]); far = Math.max(far, r.b.side * r.b.heel); }
  assert.ok(far > lean + 4 * DEG, `${far / DEG} ${lean / DEG}`);
});
test('flying high while leaning over makes the foils let go, but not at once, and levelling out in time saves it', () => {
  const fly = (secs) => { const { b, race, c } = hold(2, 110, { sail: 'bot' }, 30); let at = null; for (let k = 0; k < 360; k++) { b.h = race.windHeading - 110 * DEG; b.foil = b.crash ? b.foil : 1; b.v = 21; if (k < secs * 60 && !b.crash) { b.heel = .6 * b.side; b.heelV = 0; } race.step(1 / 60, [c]); if (at === null && race.takeEvents().some((e) => e.type === 'crash')) at = k / 60; } return at; };
  const at = fly(6); assert.ok(at > .8 && at < 3, `after ${at} s`); assert.equal(fly(.6), null);
});
test('a real crash tips the boat at fault and shaking rights it; a gentle touch does not, nor one in the crowd at the start', () => {
  const meet = (va, vb, turn, clock = 20) => { const r = new Race({ ...RACES[0], gusts: 0 }, { travel, teams: 2 }), [a, b] = r.boats; r.clock = clock; for (const s of [a, b]) { s.h = 0; s.x = s === a ? 0 : .5; s.z = s === a ? 0 : -5.2; s.gate = 1; } b.h = turn; a.v = va; b.v = vb;
    const c = [emptyControls(), emptyControls()]; for (const k of c) { k.helm = k.sail = 'human'; } r.step(1 / 60, c); return { r, a, b, c, e: r.takeEvents().map((x) => x.type) }; };
  const hard = meet(10, 3, Math.PI / 2); assert.ok(hard.a.capsized !== hard.b.capsized); assert.equal(hard.e.filter((x) => x === 'smash').length, 1);
  let k = 0; while ((hard.a.capsized || hard.b.capsized) && ++k < 900) { if (k % 15 === 0) hard.c.forEach((x) => x.shakes++); hard.r.step(1 / 60, hard.c); }
  assert.ok(k > 60 && k < 420, `${k / 60} s`); assert.ok(!hard.a.smashed && !hard.b.smashed);
  assert.ok(!hard.r.takeEvents().some((x) => x.type === 'smash'), 'no second crash right away');
  for (const soft of [meet(8, 7, 0), meet(10, 3, Math.PI / 2, 3)]) assert.ok(!soft.a.capsized && !soft.b.capsized);
});

// --- rules: right of way, gates, pillars, early starts
const duel = () => { const r = new Race({ ...makeRace(0, 1, 0), gusts: 0, shift: 0 }, { travel, teams: 2 }), [a, b] = r.boats; r.clock = 30;
  const put = (s, u, c, deg) => { [s.x, s.z] = r.world(u, c); s.h = r.windHeading - deg * DEG; s.rel = deg * DEG; s.side = Math.sign(deg); s.gate = 1; s.v = 9; s.tacking = false; }; return { r, a, b, put }; };
test('who has to give way follows the racing rules', () => {
  const { r, a, b, put } = duel(), who = () => { const w = r.giveWay(a, b), v = r.giveWay(b, a); assert.equal(w.boat, v.boat); assert.equal(w.rule, v.rule); return [w.boat.i, w.rule].join(); };
  put(a, 100, 0, 48); put(b, 100, 5, -48); assert.equal(who(), '0,10', 'wind from the left is port tack');
  put(a, 105, 0, 90); put(b, 100, 0, 90); assert.equal(who(), '0,11', 'the windward boat');
  put(a, 100, 0, 90); put(b, 100, 5.4, 90); assert.equal(who(), '0,12', 'sailing right, a is behind');
  put(a, 100, 0, -48); put(b, 100, 5, 48); a.tacking = true; assert.equal(who(), '0,13');
  put(a, 100, 0, -48); put(b, 100, 5, 48); a.early = true; assert.equal(who(), '0,21'); a.early = false;
  const g = r.gates[1], [pu, pc] = r.course(...g.posts[1]); put(a, pu - 4, pc + 8, 60); put(b, pu - 4, pc + 13, 60); a.h = b.h = r.windHeading; assert.equal(who(), '1,18', 'the inside boat gets room');
});
test('a gate counts from the right side only, and going back through it undoes it', () => {
  const { r, a, put } = duel(); put(a, 0, 0, 60); const g = r.gates[1], cross = (from, to, side = 0) => { const at = (n) => [g.x + g.normal[0] * n + g.side[0] * side, g.z + g.normal[1] * n + g.side[1] * side], [px, pz] = at(from); [a.x, a.z] = at(to); r.pass(a, px, pz); return r.takeEvents().map((e) => e.type).join(); };
  assert.equal(cross(3, -3), 'wrong'); assert.equal(a.gate, 1);
  assert.equal(cross(-3, 3, g.half + 5), ''); assert.equal(a.gate, 1);
  assert.equal(cross(-3, 3), 'gate'); assert.equal(a.gate, 2);
  assert.equal(cross(3, -3, g.half + 5), ''); assert.equal(a.gate, 2, 'around the outside is fine');
  assert.equal(cross(3, -3), 'undo'); assert.equal(a.gate, 1);
});
test('every gate can be entered the way the course comes', () => {
  for (const [i] of COURSES.entries()) { const r = new Race({ ...makeRace(i, 0, 0), gusts: 0 }, { travel });
    r.gates.forEach((g, k) => { if (!k) return; const p = r.gates[k - 1]; assert.ok(r.past(g, p.x, p.z) < -20, `${COURSES[i].id} gate ${k}`);
      for (const [n, q] of r.gates.entries()) if (n !== k && !(q.x === g.x && q.z === g.z)) assert.ok(Math.hypot(q.x - g.x, q.z - g.z) > (q.start || g.start ? 75 : 75), `${COURSES[i].id}: gates ${n} and ${k} too close`);
      for (const q of r.gates) if (q.x === g.x && q.z === g.z) assert.ok(Math.abs(Math.sin(q.heading - g.heading)) < 1e-6, 'the same gate stands the same way'); }); }
});
test('hitting a pillar tips the boat over, a start buoy does not', () => {
  for (const [k, falls] of [[1, true], [0, false]]) { const { r, a, b, put } = duel(), g = r.gates[k], [x, z] = g.posts[1]; put(b, -100, -150, 90); put(a, 0, 0, 60); a.x = x + Math.sin(a.h) * 9; a.z = z + Math.cos(a.h) * 9; a.way = a.h; const c = [emptyControls(), emptyControls()]; c[0].helm = 'human'; c[0].help = 'sailor';
    for (let i = 0; i < 60; i++) r.step(1 / 60, c); assert.equal(a.capsized, falls); }
});
test('over the line at the gun: the boat has to go back and start again', () => {
  const { r, a, b, put } = duel(); r.clock = -.01; put(b, -80, 0, 60); put(a, 12, 0, 60); a.gate = b.gate = 0; r.step(1 / 60, [emptyControls(), emptyControls()]);
  assert.ok(a.early && !b.early); let k = 0; while (a.gate === 0 && k++ < 60 * 90) r.step(1 / 60, [emptyControls(), emptyControls()]);
  const e = r.takeEvents().filter((x) => x.boat === 0).map((x) => x.type); assert.ok(e.includes('back') && e.includes('started'), `${e}`); assert.ok(!a.early && r.clock > 5 && r.clock < 60, `${r.clock}`);
});
test('the 470 is fastest to a mark dead downwind by sailing straight at it, the others by zigzagging', () => {
  const made = (id, deg) => { const race = new Race({ ...makeRace(0, 1, 0), boat: id, gusts: 0, shift: 0, bounds: [-1e4, 1e4, -1e4, 1e4] }, { travel: 1.2, teams: 1 }), b = race.boats[0], c = { ...emptyControls(), helm: 'human', sail: 'human', front: true, help: 'sailor' };
    for (let k = 0; k < 1500; k++) { b.h = race.windHeading - deg * DEG; c.sheet = bestSheet(b.awa); c.weight = balance(b); race.step(1 / 60, [c]); } return b.v * Math.cos((180 - deg) * DEG); };
  assert.ok(made('470', 176) > made('470', 142) * 1.08, `${made('470', 176)} ${made('470', 142)}`); assert.ok(made('nacra17', 176) < made('nacra17', 142));
});
test('gusts are uneven patches that push hard', () => {
  const r = make(0, 4), g = r.gusts[0], reach = Array.from({ length: 24 }, (_, i) => gustReach(g, i / 24 * 6.28)); assert.ok(Math.max(...reach) > Math.min(...reach) * 1.25);
  const v = (k) => { const h = hold(0, 90, { sail: 'bot' }, 20); h.race.gusts = [{ x: h.b.x, z: h.b.z, r: 4000, k, age: 9, life: 999, long: 1, p: [0, 0, 0] }]; for (let i = 0; i < 480; i++) { h.b.h = h.race.windHeading - 90 * DEG; h.race.step(1 / 60, [h.c]); } return h.b.v; };
  assert.ok(v(.5) > v(0) * 1.25, `${v(.5)} ${v(0)}`);
});
test('an upright phone steers straight, however flat it is held, and there is no jump in between', () => {
  const up = (turn, back) => { const t = turn * DEG, f = back * DEG; return [-Math.sin(t) * Math.cos(f), Math.cos(t) * Math.cos(f), Math.sin(f)]; };
  for (let back = 0; back <= 90; back += 5) assert.ok(Math.abs(wheelAngle(up(0, back))) < 1e-9);
  for (const back of [0, 30, 45]) assert.ok(Math.abs(wheelAngle(up(40, back)) / DEG - 40) < 6, `${back}: ${wheelAngle(up(40, back)) / DEG}`);
  let last = null; for (let back = 0; back <= 85; back++) { const a = wheelAngle(up(30, back)); assert.ok(a >= 0 && (last === null || Math.abs(a - last) < 3 * DEG)); last = a; }
  assert.ok(wheelAngle(up(90, 0)) / DEG > 89 && wheelAngle(up(120, 0)) / DEG > 89);
});
test('a message that comes late is dropped', () => { const ok = newest(); assert.deepEqual([3, 5, 4, 5, 6].map(ok), [true, true, false, false, true]); });
test('a phone that updates itself fetches every file it uses', () => {
  const read = (f) => readFileSync(new URL(`../play/${f}`, import.meta.url), 'utf8'), list = read('play.js').match(/const FILES = \[(.*?)\]/)[1];
  for (const f of ['play.js', 'tilt.js', '../src/text.js', '../src/net/room.js', '../src/version.js']) { assert.ok(list.includes(`'${f}'`), f); for (const [, dep] of read(f).matchAll(/from '(.*?)'/g)) assert.ok(list.includes(dep.replace(/^\.\//, '')), dep); }
});
test('dirty air trails along the apparent wind: a 470 downwind blankets the boat ahead, a foiling AC40 the boat behind, upwind it goes to leeward', () => {
  const pair = (boat, deg, v, ahead, across = 0) => { const r = new Race({ ...makeRace(0, 2, 0), gusts: 0, shift: 0, boat }, { travel, teams: 2 }), [a, b] = r.boats; a.h = b.h = r.windHeading - deg * DEG; a.v = b.v = v;
    b.x = a.x - Math.sin(a.h) * ahead + Math.cos(a.h) * across; b.z = a.z - Math.cos(a.h) * ahead - Math.sin(a.h) * across; return [r.windAt(b.x, b.z, b) / r.cfg.wind, r.windAt(a.x, a.z, a) / r.cfg.wind]; };
  const [front, back] = pair('470', 178, 13, 20); assert.ok(front < .75 && back === 1, `470 ${front} ${back}`);
  const [d0, d1] = pair('ac40', 140, 21, 0); assert.ok(d0 === 1 && d1 === 1);
  const r = new Race({ ...makeRace(0, 2, 0), gusts: 0, boat: 'ac40' }, { travel, teams: 2 }), o = r.boats[0]; o.h = r.windHeading - 140 * DEG; o.v = 21; const [x, z] = r.dirty(o);
  assert.ok(x * -Math.sin(o.h) + z * -Math.cos(o.h) < -.5, 'behind the boat'); assert.ok(r.windAt(o.x + x * 20, o.z + z * 20, r.boats[1]) < r.cfg.wind * .75);
  const u = new Race({ ...makeRace(0, 2, 0), gusts: 0, boat: 'nacra17' }, { travel, teams: 2 }), p = u.boats[0]; p.h = u.windHeading - 48 * DEG; p.v = 11; const [ux, uz] = u.dirty(p); assert.ok(ux * -Math.sin(p.h) + uz * -Math.cos(p.h) < -.5 && ux * u.to[0] + uz * u.to[1] > .5);
});
test('gusts drift with the wind from top to bottom and never appear or vanish on the course', () => {
  for (const [w, spread] of [[2, 1.5], [4, 3.8]]) { const r = new Race({ ...makeRace(3, w, 0, spread) }, { travel, teams: 1 }), [u0, u1] = r.cfg.bounds, on = (g) => { const [u] = r.course(g.x, g.z); return u > u0 && u < u1; }; let born = 0, seen = r.gusts.map((g) => [g, gustForce(g)]);
    for (const g of r.gusts) assert.ok(!on(g) || g.force === 1);
    for (let i = 0; i < 60 * 300; i++) { const at = r.gusts.map((g) => [g.x, g.z]), h = r.windHeading; r.step(1 / 60, [emptyControls()]);
      r.gusts.forEach((g, n) => { const [was, force] = seen[n]; if (g !== was) { born++; assert.ok(!on(g) && !on(was) && gustForce(g) < .01 && force < .01, 'only beyond the edges'); }
        else { assert.ok(Math.abs(gustForce(g) - force) < .01, 'no jump'); assert.ok(((g.x - at[n][0]) * Math.sin(r.windHeading) + (g.z - at[n][1]) * Math.cos(r.windHeading)) * 60 > r.cfg.wind * .7, 'downwind'); } });
      seen = r.gusts.map((g) => [g, gustForce(g)]); }
    assert.ok(born > 3, `${born}`); }
});

test('the wind turns within 30 degrees, smoothly, more in a storm, and sometimes from one end to the other', () => {
  const run = (wind) => { let sum = 0, n = 0, big = 0, swings = 0; for (let seed = 0; seed < 6; seed++) { const r = new Race({ ...makeRace(0, wind, 0), gusts: 0 }, { travel, teams: 1 });
    for (let i = 0; i < 60 * 400; i++) { const was = r.windHeading; r.step(1 / 60, [emptyControls()]); const off = wrap(r.windHeading - r.upHeading) / DEG;
      assert.ok(Math.abs(off) <= 15.01, 'never further than 15 to either side'); assert.ok(Math.abs(wrap(r.windHeading - was)) / DEG < .15, 'no jump'); sum += Math.abs(off); n++; for (const e of r.takeEvents()) if (e.type === 'shift') { swings++; if (e.big) big++; } } } return { mean: sum / n, big, swings }; };
  const calm = run(0), storm = run(4); assert.ok(storm.mean > calm.mean * 1.4, `${calm.mean} ${storm.mean}`); assert.ok(storm.swings > calm.swings); assert.ok(storm.big + calm.big > 0);
});
test('the speed display shows what such a boat really does', () => {
  const top = { ac40: [30, 46], nacra17: [18, 30], '49er': [14, 25], 470: [8, 16], imoca: [16, 30] };
  for (const [boat, [lo, hi]] of Object.entries(top)) { let best = 0; for (const wind of [0, 2, 4]) for (const deg of [48, 90, 120, 145]) { const r = new Race({ ...makeRace(0, wind, 0), boat, gusts: 0, shift: 0, bounds: [-1e5, 1e5, -1e5, 1e5] }, { travel, teams: 1 }), b = r.boats[0], c = { ...emptyControls(), helm: 'human', sail: 'bot' };
    for (let k = 0; k < 1200; k++) { b.h = r.windHeading - deg * DEG; r.step(1 / 60, [c]); if (!b.capsized) best = Math.max(best, r.knots(b)); } } assert.ok(best > lo && best < hi, `${boat} ${best}`); }
});
test('the turn signal tells the truth: a helm who knows nothing else and turns on it gets through the gate', () => {
  for (const boat of ['nacra17', '470', 'ac40', '49er', 'imoca']) for (const way of [1, -1]) {
    const r = new Race({ ...makeRace(0, 1, 0), gusts: 0, shift: 0, boat }, { travel, teams: 1 }), b = r.boats[0], c = { ...emptyControls(), helm: 'human', sail: 'bot' }, g = r.gates[1];
    r.clock = 1; b.gate = 1; [b.x, b.z] = r.world(20, 0); b.h = r.windHeading - way * 50 * DEG; b.v = 9; let said = false, soon = false;
    for (let k = 0; k < 60 * 120 && b.gate === 1; k++) { if (b.cue && b.cue.in > 0) soon = true; if (b.cue?.in === 0 && !said) { said = true; assert.equal(b.cue.turn, -way, 'back towards the gate'); }
      const to = said ? r.headingTo(b, g.x - g.normal[0] * 6, g.z - g.normal[1] * 6) : r.windHeading - way * 50 * DEG; c.steer = Math.max(-1, Math.min(1, -wrap(to - b.h) * 2.2)); r.step(1 / 60, [c]); }
    assert.ok(soon && said, `${boat}: announced, then given`); assert.equal(b.gate, 2, `${boat} ${way}: through the gate`);
  }
});
