// The whole race without any graphics: wind, boats, rules, bots.
// Headings: forward = (-sin h, -cos h) in world x/z, so a growing h turns left.
import { GATE_HALF, START_HALF } from './courses.js';
import { boatClass } from './boats.js';

const PI = Math.PI, DEG = PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const GUST_HIT = 1.95;             // how hard a gust knocks the boat over
const SHOVE = 1.6;                 // how directly the boat answers when the crew moves
export const NO_GO = 38 * DEG;   // no drive closer to the wind than this
const TIP = .56;                 // radians of heel where the boat starts to fall by itself
const CAPSIZE = 1.0;             // no way back
const LEVEL = .1;                // the best heel: nearly upright, the upwind hull just light
const WEIGHT = .8;               // heel the crew can add or take away by leaning all the way
const SMASH = 5;                 // boats that meet faster than this (m/s) both go over
const TOUCH = 5.5;               // boats closer than this bump

// Speed by angle to the wind, 0..1
const POLAR = [[0, 0], [30, 0], [40, .6], [48, .8], [70, .93], [95, 1], [135, .98], [150, .82], [165, .64], [180, .54]];
export function polar(twa) {
  const d = Math.abs(twa) / DEG;
  for (let i = 1; i < POLAR.length; i++) if (d <= POLAR[i][0]) {
    const [a, x] = POLAR[i - 1], [b, y] = POLAR[i]; return lerp(x, y, (d - a) / (b - a));
  }
  return POLAR.at(-1)[1];
}

// The sail is set as an angle: 0 = boom along the boat, 90 degrees = square across it.
// Sweet spot by angle to the wind: close-hauled nearly in, wind from the side about half, from behind wide open.
const BEST = [[0, 10], [42, 11], [60, 22], [90, 43], [120, 62], [150, 78], [180, 88]];
export function bestBoom(twa) {
  const d = Math.abs(twa) / DEG;
  for (let i = 1; i < BEST.length; i++) if (d <= BEST[i][0]) { const [a, x] = BEST[i - 1], [b, y] = BEST[i]; return lerp(x, y, (d - a) / (b - a)) * DEG; }
  return 88 * DEG;
}
export const bestSheet = (twa) => bestBoom(twa) / (PI / 2); // the same as 0..1, as the controls send it
// How much of the wind a sail angle turns into drive, 0..1. Full in the sweet spot, fading smoothly to nothing:
// let out too far the sail just streams in the wind, pulled in too far it only pushes sideways.
export function sailPower(boom, twa, slack = 0) {
  const best = bestBoom(twa), err = boom - best, off = Math.max(0, Math.abs(err) - slack);
  const reach = err > 0 ? Math.max(27 * DEG, Math.abs(twa) - best) : Math.max(40 * DEG, best * .85);
  return off >= reach - 1e-6 ? 0 : Math.cos(off / reach * PI / 2) ** 2;
}

// Speed is kinder than the power bar: half the power still gives about 70% of the speed.
const pull = (good) => Math.pow(good, .5);

// Crew position -1..1: up to about 0.6 they move across the deck to the rail, beyond that they hang outside it.
// The further out, the longer the lever.
export const lever = (w) => w * (.5 + .5 * Math.abs(w));
const unlever = (m) => Math.sign(m) * (Math.sqrt(.25 + 2 * Math.min(1, Math.abs(m))) - .5);
// The wind the sail feels: true wind plus (a softened share of) the boat's own headwind. It moves forward as you speed up.
export const apparent = (rel, wind, v) => Math.atan2(wind * Math.sin(rel), wind * Math.cos(rel) + v * .25);

export const emptyControls = () => ({
  helm: 'bot', sail: 'bot',        // 'human' or 'bot'
  steer: 0, sheet: .3, weight: 0,  // -1..1, 0..1, -1..1 (right is +)
  shakes: 0, front: false, help: 'relaxed',
});

const GLIDE = ['edge', 'x', 'z', 'h', 'heel', 'foil', 'boom', 'swing', 'steer', 'weight', 'waveRoll', 'v', 'front', 'drive', 'luff'];
export class Race {
  // travel: direction the wind blows to, as an angle in x/z. height(x, z, t): sea level.
  constructor(cfg, { travel, height = () => 0, random = Math.random, teams = 3 }) {
    Object.assign(this, { cfg, kind: boatClass(cfg.boat), height, random, t: 0, clock: -cfg.countdown, over: false, events: [] });
    this.to = [Math.cos(travel), Math.sin(travel)];
    this.up = [-this.to[0], -this.to[1]];
    this.upHeading = Math.atan2(-this.up[0], -this.up[1]);
    this.right = [Math.cos(this.upHeading), -Math.sin(this.upHeading)];
    this.windHeading = this.upHeading; // where the wind comes from
    this.gates = [{ u: 0, c: 0, dir: (cfg.start ?? 0) * DEG, half: START_HALF, start: true }, ...cfg.gates.map(([u, c, d], i) =>
      ({ u, c, dir: d * DEG, half: GATE_HALF, finish: i === cfg.gates.length - 1 }))]
      .map((g) => {
        const pos = this.world(g.u, g.c), h = this.upHeading - g.dir, side = [Math.cos(h), -Math.sin(h)];
        return { ...g, x: pos[0], z: pos[1], heading: h, normal: [-Math.sin(h), -Math.cos(h)], side,
          posts: [-1, 1].map((s) => [pos[0] + side[0] * g.half * s, pos[1] + side[1] * g.half * s]) };
      });
    this.gusts = Array.from({ length: cfg.gusts }, () => this.newGust(true));
    this.finished = 0; this.endAt = Infinity;
    this.boats = Array.from({ length: teams }, (_, i) => {
      const mid = i - (teams - 1) / 2, c = mid * Math.min(34, 100 / teams), g = this.gates[0], back = -62 - (i % 3) * 16, x = g.normal[0] * back + g.side[0] * c, z = g.normal[1] * back + g.side[1] * c, h = wrap(g.heading + PI);
      return { i, x, z, h, v: 3, heel: 0, heelV: 0, side: 1, sheet: .4, weight: 0, steer: 0, gate: 0, place: i + 1, finish: 0, time: null,
        early: 0, capsized: false, righting: 0, tipping: 0, safe: 0, lastShakes: null, off: false, wind: cfg.wind, luff: 0, trim: 0, boom: .5, swing: 1, drive: 0, front: 0, frontWanted: false, kite: 0, foil: 0, foiling: false, level: 0, good: 0, stuck: 0, arc: 0, arcWay: 0, fv: 0, edge: 0, crash: 0, crashes: 0, crashAt: -9, arcFoil: 0, arcWind: 9, cleanAt: -9, cleans: 0,
        lane: c, aim: mid * Math.min(3, 12 / teams), going: false, boost: 0, tack: 1, wobble: random() * 9, topSpeed: 0, capsizes: 0, rel: PI / 2, awa: PI / 2, zig: 48 * DEG, gustK: 1, inGust: false, waveRoll: 0, route: h, zigzag: false };
    });
    this.rank();
  }

  world(u, c) { return [this.up[0] * u + this.right[0] * c, this.up[1] * u + this.right[1] * c]; }
  course(x, z) { return [x * this.up[0] + z * this.up[1], x * this.right[0] + z * this.right[1]]; }

  // Metres past the start line (minus = before it) and to the right of its middle.
  fromStart(b) { const g = this.gates[0]; return [b.x * g.normal[0] + b.z * g.normal[1], b.x * g.side[0] + b.z * g.side[1]]; }

  newGust(anywhere) {
    const [u0, u1, c0, c1] = this.cfg.bounds, r = this.random, u = anywhere ? lerp(u0, u1, r()) : u1 + 50;
    const [x, z] = this.world(u, lerp(c0, c1, r()));
    return { x, z, r: 38 + r() * 22, k: this.cfg.gust * (.9 + r() * .2), age: anywhere ? 9 : 0 };
  }

  // Wind strength at a boat: base, gusts, and the shadow of other boats' sails.
  windAt(x, z, me) {
    let k = 0; // gusts are long patches that drift downwind; two of them do not add up
    for (const g of this.gusts) { const dx = x - g.x, dz = z - g.z, a = (dx * this.to[0] + dz * this.to[1]) / 1.6, c = dx * this.to[1] - dz * this.to[0];
      k = Math.max(k, g.k * Math.min(1, g.age / 3) * (1 - smooth(.6, 1, Math.hypot(a, c) / g.r))); }
    let shadow = 1;
    if (me) for (const o of this.boats) {
      if (o === me || o.capsized || o.finish) continue;
      const dx = x - o.x, dz = z - o.z, along = dx * this.to[0] + dz * this.to[1], cross = Math.abs(dx * this.to[1] - dz * this.to[0]);
      if (along > 3 && along < 42 && cross < 4 + along * .1) shadow = Math.min(shadow, .68 + .32 * along / 42);
    }
    if (me) { me.shadow = shadow < 1; me.gustK = 1 + k; }
    return this.cfg.wind * (1 + k) * shadow;
  }

  // where every boat was one step ago, so the picture can glide between two steps
  remember() { for (const b of this.boats) { b.was ??= {}; for (const k of GLIDE) b.was[k] = b[k]; } }

  step(dt, controls) {
    this.remember();
    this.t += dt; this.clock += dt;
    this.windHeading = this.upHeading + this.cfg.shift * DEG * (Math.sin(this.t * .045) + .5 * Math.sin(this.t * .11 + 1));
    this.gusts.forEach((g, i) => {
      g.age += dt; g.x += this.to[0] * this.cfg.wind * .5 * dt; g.z += this.to[1] * this.cfg.wind * .5 * dt;
      if (this.course(g.x, g.z)[0] < this.cfg.bounds[0] - 50) this.gusts[i] = this.newGust(false);
    });
    if (this.clock >= 0 && this.clock - dt < 0) {
      this.events.push({ type: 'gun' });
      for (const b of this.boats) { const past = this.fromStart(b)[0];
        if (past > 0) { b.gate = 1; b.early = clamp(2 + past / 12, 2, 6); this.events.push({ type: 'early', boat: b.i }); } }
    }
    for (const b of this.boats) this.sail(b, controls[b.i], dt);
    this.bump(dt);
    this.rank();
    const n = this.boats.filter((b) => b.finish).length;
    const all = this.boats.length;
    if (n >= 2 && n >= all - 1 && this.endAt === Infinity) this.endAt = this.clock + 60;
    if (n >= 1) this.endAt1 ??= this.clock + 120;
    if (!this.over && (n === all || this.clock > this.endAt || this.clock > (this.endAt1 ?? Infinity) || this.clock > 480)) {
      this.over = true; this.events.push({ type: 'over' });
    }
  }

  sail(b, ctl, dt) {
    const sailor = ctl.help === 'sailor', K = this.kind;
    b.human = ctl.helm === 'human' || ctl.sail === 'human';
    b.wind = this.windAt(b.x, b.z, b);
    const inGust = b.gustK > 1.2; if (inGust && !b.inGust && this.clock > 0 && !b.capsized) { this.events.push({ type: 'gust', boat: b.i }); b.heelV += b.side * GUST_HIT * K.hit * (sailor ? .75 : 1) * Math.min(1.4, Math.pow(b.wind / 12, 2.2)); } b.inGust = inGust; // a gust arrives with a blow
    let rel = wrap(this.windHeading - b.h);              // + : wind from the left
    const twa = Math.abs(rel);
    if (twa > 4 * DEG && twa < 174 * DEG && Math.sign(rel) !== b.side) { // the wind takes the sail to the other side
      b.side = Math.sign(rel);
      if (twa > 110 * DEG && !b.capsized) { // with the wind behind, it slams across: a gybe
        b.heelV += b.side * (b.wind / 8) ** 2 * (.3 + b.sheet * .7) * (sailor ? .8 : .35);
        this.events.push({ type: 'gybe', boat: b.i });
      }
    }
    b.swing += clamp(b.side - b.swing, -dt * 3.4, dt * 3.4);
    b.route = this.route(b);

    // --- helm
    let steer = ctl.helm === 'human' ? clamp(ctl.steer, -1, 1) : this.botSteer(b);
    if (ctl.helm === 'human' && !sailor && twa < NO_GO + 5 * DEG && Math.abs(steer) < .22) steer += b.side * .4; // ease away from the wind
    if (ctl.helm === 'human' && !sailor && Math.abs(steer) < .4 && !b.finish) { // hands nearly still: settle onto the way to the gate
      const err = -wrap(b.route - b.h); if (Math.abs(err) < 35 * DEG) steer += clamp(err * 1.1, -.22, .22) * (1 - Math.abs(steer) / .4);
    }
    const [u, c] = this.course(b.x, b.z), [u0, u1, c0, c1] = this.cfg.bounds;
    const out = Math.max(u0 - u, u - u1, c0 - c, c - c1, 0);
    if (!b.off && out > 0) this.events.push({ type: 'off', boat: b.i });
    b.off = out > 0;
    if (out > 35) steer = clamp(-wrap(this.headingTo(b, ...this.world((u0 + u1) / 2, (c0 + c1) / 2)) - b.h) * 2, -1, 1);
    b.steer += (steer - b.steer) * (1 - Math.exp(-dt * 14));
    const turn = b.capsized ? 0 : b.steer * (.34 + .66 * clamp(b.v / 6)) * (.82 - .16 * b.foil) * K.turn;
    // weather helm: a boat that lies over pulls towards the wind
    const pullUp = b.capsized ? 0 : clamp(b.heel, -.7, .7) * clamp(b.v / 6) * (1 - .4 * b.foil) * (sailor ? .16 : .04);
    b.h = wrap(b.h - (turn - pullUp) * dt);
    // a long turn that keeps its height is a clean one: the boat gets a push on the way out.
    // Through the wind every boat sinks; there it has to be brisk enough not to come off the foils.
    const way = b.capsized || Math.abs(b.steer) < .18 ? 0 : Math.sign(b.steer);
    if (way !== b.arcWay) {
      if (b.arcWay && b.human && !b.capsized && b.arc > 55 * DEG && b.arcFoil > (b.arcWind < 12 * DEG ? .2 : .6) * K.fly && this.t - b.cleanAt > 5) { b.cleanAt = this.t; b.cleans++; b.boost = Math.max(b.boost, 1.2); this.events.push({ type: 'clean', boat: b.i }); }
      b.arcWay = way; b.arc = 0; b.arcFoil = b.foil; b.arcWind = twa;
    }
    b.arc += Math.abs(turn) * dt; b.arcFoil = Math.min(b.arcFoil, b.foil); b.arcWind = Math.min(b.arcWind, twa);

    // --- sail trim, by the wind the moving boat feels
    b.awa = apparent(rel, b.wind, b.v); const awa = Math.abs(b.awa), best = bestSheet(awa);
    const wish = ctl.sail === 'human' ? clamp(ctl.sheet) : clamp(best + Math.sin(this.t * .37 + b.wobble) * .05 + Math.max(0, Math.abs(b.heel) - .4) * 2.2);
    b.sheet += clamp(wish - b.sheet, -dt * 3.6, dt * 3.6);
    b.trim = b.sheet - best;                             // - too tight, + too loose
    const set = b.sheet * PI / 2;
    b.boom = Math.min(set, Math.max(awa, 4 * DEG));      // it cannot be blown further than the wind points
    const good = sailPower(set, awa, sailor ? 2 * DEG : 7 * DEG) * Math.abs(b.swing); // no push while it swings across
    b.good = twa < NO_GO - 6 * DEG ? 0 : good;           // the sail angle alone
    b.drive = b.good * (.65 + .35 * b.level);            // an upright sail catches more wind than one lying over
    b.luff = clamp(Math.max(b.trim > 0 ? 1.15 - good * 1.6 : 0, twa < NO_GO ? 1 - twa / NO_GO + .25 : 0), 0, 1);

    // --- front sail: 2 seconds to set, 5 to roll in; pulls hard downwind, only brakes towards the wind
    const wantFront = b.capsized ? false : !K.front ? false : ctl.sail === 'human' ? ctl.front : this.botFront(b, twa);
    b.front = clamp(b.front + (wantFront ? dt / 2 : -dt / 5)); b.frontWanted = !!wantFront;
    b.kite = K.run * smooth(98 * DEG, 125 * DEG, twa) + b.front * (.36 * K.front * smooth(98 * DEG, 125 * DEG, twa) - .4 * (1 - smooth(62 * DEG, 98 * DEG, twa)));

    // --- heel: wind pushes the top over, crew weight pulls it back
    const power = (b.trim > 0 ? good : 1 + .15 * (1 - good)) * smooth(18 * DEG, 42 * DEG, twa);
    const q = b.wind / 8;
    const HOLD = WEIGHT * K.weight, push = .7 * K.push * Math.pow(q, 1.5) * Math.pow(b.gustK, -.6) * Math.sin(Math.max(twa, 35 * DEG)) * power * (1 + b.front * .3) * (sailor ? .98 : .76)
      * (1 - .5 * smooth(.3, .8, b.side * b.heel)); // a sail that lies over spills its wind
    const ideal = unlever(b.side * (LEVEL - push) / HOLD);
    // in relaxed mode the crew also shifts a little by itself, against the way the boat is tipping
    const lean = ctl.sail === 'human' ? clamp(ctl.weight - (sailor ? 0 : Math.sign(b.heel) * .2 * smooth(.38, .7, Math.abs(b.heel))), -1, 1) : ideal;
    // people need a moment to cross the boat, but the boat feels their push right away
    const stood = lever(b.weight); b.weight += (lean - b.weight) * (1 - Math.exp(-dt * 8));
    const shove = (lever(b.weight) - stood) * HOLD * Math.cos(b.heel) * SHOVE;
    if (!b.capsized) b.heelV += shove * (shove * b.heel < 0 ? 1 : .15);   // in full only where it helps the boat up: a mistake leaves time to react
    const f = [-Math.sin(b.h), -Math.cos(b.h)], r = [Math.cos(b.h), -Math.sin(b.h)], H = (a, s) => this.height(b.x + f[0] * a + r[0] * s, b.z + f[1] * a + r[1] * s, this.t);
    b.waveRoll = Math.atan2(H(0, -2.2) - H(0, 2.2), 4.4);
    const slope = (H(5, 0) - H(-4.5, 0)) / 9.5;
    b.safe = Math.max(0, b.safe - dt);

    if (b.capsized) {
      const shakes = Math.max(0, ctl.shakes - (b.lastShakes ?? ctl.shakes)); b.lastShakes = ctl.shakes;
      b.righting += shakes * .065 + dt * (b.human ? .055 : .16);
      b.heel += (b.fell * (1.5 - .35 * clamp(b.righting)) + Math.sin(this.t * 2) * .04 - b.heel) * (1 - Math.exp(-dt * 4));
      b.v *= Math.exp(-dt * 1.6); b.foil = Math.max(0, b.foil - dt * 3); b.fv = b.edge = b.crash = 0; b.level = 0;
      if (b.righting >= 1) { b.capsized = b.smashed = false; b.safe = 4; b.heelV = 0; b.tipping = 0; this.events.push({ type: 'upright', boat: b.i }); }
    } else {
      // past the balance point the boat wants to keep falling
      const falling = Math.sign(b.heel) * Math.max(0, Math.abs(b.heel) - TIP) * (sailor ? 1.9 : 1.55);
      const target = b.side * push + lever(b.weight) * HOLD * Math.cos(b.heel) + b.waveRoll * .2 * K.wave * (1 - b.foil * .7) + falling;
      b.heelV += ((target - b.heel) * 3 - b.heelV * 3.1) * dt;
      b.heel += b.heelV * dt;
      if (b.safe > 0) b.heel = clamp(b.heel, -.55, .55);
      if (Math.abs(b.heel) > CAPSIZE) {
        Object.assign(b, { capsized: true, fell: Math.sign(b.heel), righting: 0, lastShakes: ctl.shakes, capsizes: b.capsizes + 1 });
        this.events.push({ type: 'capsize', boat: b.i });
      }

      // --- upright boat: the whole sail stands in the wind. The wind keeps pushing it over, so the crew has to earn this
      const lift = Math.abs(b.heel);
      const lean = b.side * b.heel; b.level = smooth(-.2, -.04, lean) * (1 - smooth(.2, .42, lean));
      // --- foils: the faster, the higher. The boat starts to lift early and rises bit by bit; it also sinks slowly,
      // so a turn or a badly set sail costs some height before it costs the flight.
      const turning = Math.abs(b.steer);
      // In the air it floats like on a soft spring: it swings a little above its height and settles, and a gust lifts it.
      b.crash = Math.max(0, b.crash - dt);
      const height = b.crash > 0 ? 0 : K.fly * smooth(b.foil > .3 * K.fly ? 5.6 : 7, 14, b.v) * (1 - .6 * smooth(.6, 1, turning)) * (1 - .8 * smooth(.6, .85, lift)) * (1 + .1 * clamp((b.gustK - 1) * 2.5));
      b.fv += ((height - b.foil) * 6.5 - b.fv * 2.5) * dt; b.fv = clamp(b.fv, b.crash > 0 ? -1.7 : -.36, .34);
      const roof = 1.14 * K.fly; b.foil = clamp(b.foil + b.fv * dt, 0, roof); if (b.foil === 0 || b.foil === roof) b.fv = 0;
      // High and fast is the edge: leaning over far, or a hard rudder, lets air down to the foils. First they hiss, then they let go.
      const risk = b.safe > 0 || this.t - b.crashAt < 6 ? 0 : smooth(.68, .85, b.foil) * smooth(12, 17, b.v) * (smooth(.34, .56, lift) + smooth(.85, 1, turning) * .45);
      b.edge = clamp(b.edge + (risk > .05 ? risk * (sailor ? .45 : .7) : -1.3) * dt);
      if (b.edge >= 1) {
        b.edge = 0; b.crash = 1.1; b.crashes++; b.crashAt = this.t; b.v *= .72; b.heelV += (Math.abs(b.heel) > .15 ? Math.sign(b.heel) : b.side) * (sailor ? 1.2 : 1.35);
        this.events.push({ type: 'crash', boat: b.i });
      }
      if (!b.foiling && b.foil > .6 * K.fly) { b.foiling = true; this.events.push({ type: 'foil', boat: b.i }); }
      if (b.foiling && b.foil < .15 * K.fly) { b.foiling = false; this.events.push({ type: 'drop', boat: b.i }); }

      // --- speed
      const flat = 1 - .4 * smooth(.6, .95, lift);
      let goal = 10.4 * K.speed * Math.pow(q, .5) * Math.pow(b.gustK, .35) * polar(rel) * pull(good) * flat * (1.05 + .3 * b.level) * (1 + b.kite) * (1 + .56 * Math.min(1, b.foil));
      // pointing into the wind: the way comes off, and after a moment the wind pushes the boat backwards.
      // A tack is through before that, so it only costs those who stop there.
      b.stuck = twa < NO_GO ? Math.min(3, b.stuck + dt) : Math.max(0, b.stuck - dt * 3);
      const irons = twa < NO_GO ? smooth(1.2, 2.6, b.stuck) : 0;
      if (irons) goal -= irons * 3.2 * Math.sqrt(q) * smooth(NO_GO, NO_GO * .5, twa);
      if (!b.human) { goal *= this.botPace(b);
        const back = -this.fromStart(b)[0]; if (this.clock < 0 && b.going && b.gate === 0) goal = Math.min(goal, Math.max(1.5, (back - 4) / Math.max(.6, -this.clock))); } // not over the line early
      b.early = this.clock > 0 ? Math.max(0, b.early - dt) : b.early;
      if (b.early > 0 || b.off) goal *= .55;
      if (b.finish) goal *= .55;
      // an empty sail that fills again catches with a jolt and shoves the boat forward
      if (good < .45) b.slack = Math.min(1, (b.slack ?? 0) + dt);
      else if (good > .75) { if (b.slack > .4) { b.kick = .9; this.events.push({ type: 'fill', boat: b.i }); } b.slack = 0; }
      b.kick = Math.max(0, (b.kick ?? 0) - dt);
      b.boost = Math.max(0, b.boost - dt);
      if (b.boost > 0) goal = Math.max(goal, b.v) * 1.12;
      // quick to gather speed, slow to lose it: a boat in the air has hardly any drag
      b.v += (goal - b.v) * (1 - Math.exp(-dt * (goal > b.v ? K.gain * ((inGust ? 1 : .7) + .5 * (1 - smooth(3, 9, b.v)) + (b.kick > 0 ? .7 : 0)) : K.coast * (.26 - .12 * Math.min(1, b.foil)) + .6 * irons)));
      b.v -= b.v * turning * turning * .075 * dt;                  // sharp turns cost a little speed
      b.v = clamp(b.v - slope * 2.2 * K.wave * (1 - b.foil * .85) * dt, irons ? -4 : Math.min(.15, b.v + dt * 2), 29);
    }
    b.topSpeed = Math.max(b.topSpeed, b.v); b.rel = rel;
    const px = b.x, pz = b.z;
    // the boat carves: it slides a little to the outside before it follows its bow
    b.way = wrap((b.way ?? b.h) + wrap(b.h - (b.way ?? b.h)) * (1 - Math.exp(-dt * (4.5 - 1.7 * Math.min(1, b.foil)))));
    b.x -= Math.sin(b.way) * b.v * dt; b.z -= Math.cos(b.way) * b.v * dt;
    this.pass(b, px, pz);
  }

  pass(b, px, pz) {
    const g = this.gates[b.gate];
    if (!g || this.clock < 0) return;
    const d = (x, z) => (x - g.x) * g.normal[0] + (z - g.z) * g.normal[1];
    const a = d(px, pz), e = d(b.x, b.z);
    if ((a < 0) === (e < 0) || Math.abs((b.x - g.x) * g.side[0] + (b.z - g.z) * g.side[1]) > g.half) return;
    if (g.start && e < 0) return;
    b.gate++;
    if (g.finish) { b.finish = ++this.finished; b.time = this.clock; this.events.push({ type: 'finish', boat: b.i, place: b.finish }); }
    else {
      const flying = !g.start && b.foil > .5 * this.kind.fly; if (flying) b.boost = 1.6;  // through a gate in the air: a short burst
      this.events.push({ type: g.start ? 'started' : 'gate', boat: b.i, flying });
    }
  }

  bump(dt) {
    const n = this.boats.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = this.boats[i], b = this.boats[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01;
      if (d > TOUCH) continue;
      const go = (s) => [-Math.sin(s.h) * s.v, -Math.cos(s.h) * s.v], [ax, az] = go(a), [bx, bz] = go(b), closing = ((ax - bx) * dx + (az - bz) * dz) / d;
      if (closing > SMASH && this.clock > 8 && ![a, b].some((s) => s.capsized || s.finish || s.safe > 0)) { // a real crash: both crews swim, and have to shake. The crowd at the start only bumps
        const over = Math.sign(Math.cos(a.h) * dx - Math.sin(a.h) * dz) || 1, across = Math.sign(-(Math.cos(b.h) * dx - Math.sin(b.h) * dz)) || 1;
        for (const [s, way] of [[a, -over], [b, -across]]) { Object.assign(s, { capsized: true, smashed: true, fell: way, righting: 0, lastShakes: null, capsizes: s.capsizes + 1, hit: this.t }); s.v *= .5; this.events.push({ type: 'capsize', boat: s.i }); }
        this.events.push({ type: 'smash', boat: a.i, other: b.i });
      }
      const k = (TOUCH - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
      for (const s of [a, b]) { if (this.t - (s.hit ?? -9) > 2.5) { s.v *= .8; s.heelV += (this.random() - .5) * 1.2; if (s === a) this.events.push({ type: 'bump', boat: a.i, other: b.i }); s.hit = this.t; } }
    }
    for (const b of this.boats) for (const g of this.gates) for (const [x, z] of g.posts) {
      const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || .01;
      if (d < 3.6) { b.x = x + dx / d * 3.6; b.z = z + dz / d * 3.6; 
        // slide around the post instead of sticking to it
        const tx = -dz / d, tz = dx / d, way = -Math.sin(b.h) * tx - Math.cos(b.h) * tz >= 0 ? 1 : -1;
        b.x += tx * way * 2.5 * dt; b.z += tz * way * 2.5 * dt;
        if (this.t - (b.postHit ?? -9) > 2.5) { b.v *= .7; this.events.push({ type: 'bump', boat: b.i }); b.postHit = this.t; } }
    }
  }

  headingTo(b, x, z) { return Math.atan2(-(x - b.x), -(z - b.z)); }

  // Where to steer right now: straight at the mark, or along a zigzag if it lies too close to the wind.
  route(b) {
    const g = this.gates[b.gate];
    if (!g) return b.h;
    let tx, tz;
    if (this.clock < 0 && b.gate === 0) {
      // sail away from the line, turn, and come back at full speed
      const back = Math.max(0, -this.fromStart(b)[0]), away = Math.abs(wrap(b.h - g.heading)) > PI / 2;
      const beat = Math.cos(wrap(this.windHeading - g.heading)) > .7; // a start into the wind takes a zigzag: turn back sooner
      if (!b.going && -this.clock < back / (beat ? 6.5 : 11) + (away ? 6 : 1)) b.going = true;
      if (back > (beat ? 105 : 190)) b.going = true;
      const d = b.going ? 8 : -260, s = b.going ? b.lane * .7 : b.lane; // ahead of and beside the middle of the line
      tx = g.x + g.normal[0] * d + g.side[0] * s; tz = g.z + g.normal[1] * d + g.side[1] * s;
    } else {
      const across = (b.x - g.x) * g.side[0] + (b.z - g.z) * g.side[1], along = (b.x - g.x) * g.normal[0] + (b.z - g.z) * g.normal[1];
      const lateral = clamp(across, b.aim - 5.4, b.aim + 5.4);
      // aim just through it; when beside it, first back up to the near side
      const ahead = Math.abs(across) > g.half - 3 && Math.abs(along) < 22 ? (g.start ? -26 : along < 0 ? -26 : 26) : g.start ? 5 : along < 0 ? 5 : -5;
      tx = g.x + g.side[0] * lateral + g.normal[0] * ahead; tz = g.z + g.side[1] * lateral + g.normal[1] * ahead;
    }
    const direct = this.headingTo(b, tx, tz), off = wrap(this.windHeading - direct), dist = Math.hypot(tx - b.x, tz - b.z);
    // too close to the wind, or straight downwind, where a zigzag at a better angle is faster too
    const was = b.zigzag && b.zig > PI / 2;
    const upwind = Math.abs(off) < 45 * DEG && dist > 6, run = !upwind && Math.abs(off) > (was ? 146 : 160) * DEG && dist > 45;
    b.zigzag = upwind || run; b.zig = (run ? 142 : 48) * DEG;
    if (!b.zigzag) { b.tack = Math.sign(off) || 1; return direct; }
    b.tackAge = (b.tackAge ?? 0) + 1;
    const c = this.course(b.x, b.z)[1], go = -b.tack; // wind from the left (+) carries you to the right
    const [, , c0, c1] = this.cfg.bounds;
    if ((b.tack > 0 && c > c1 - 40) || (b.tack < 0 && c < c0 + 40)) b.tack = go;
    return this.windHeading - b.tack * b.zig;
  }
  // Pure bot boats wait a little for the people they are ahead of.
  botPace(b) {
    const people = this.boats.filter((o) => o.human && !o.finish);
    return people.length && people.every((o) => o.place > b.place) ? .74 : .86;
  }
  botSteer(b) {
    let s = -wrap(b.route - b.h) * 2.2;
    for (const o of this.boats) { // keep clear of a boat alongside or just ahead
      // where the two will be closest within the next three seconds
      const vx = -Math.sin(o.h) * o.v + Math.sin(b.h) * b.v, vz = -Math.cos(o.h) * o.v + Math.cos(b.h) * b.v, px = o.x - b.x, pz = o.z - b.z, soon = clamp(-(px * vx + pz * vz) / (vx * vx + vz * vz + .01), 0, 3), miss = Math.hypot(px + vx * soon, pz + vz * soon);
      if (o !== b && soon > 0 && miss < 9 && Math.hypot(px, pz) < 70) s -= (Math.sign(Math.cos(b.h) * (px + vx * soon) - Math.sin(b.h) * (pz + vz * soon)) || o.i - b.i) * (1 - miss / 9) * (1 - soon / 4) * 1.3;
      const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), ahead = -Math.sin(b.h) * dx - Math.cos(b.h) * dz;
      if (o !== b && d < 14 && ahead > -3) s -= Math.sign(Math.cos(b.h) * dx - Math.sin(b.h) * dz || o.i - b.i) * (1 - d / 14) * .9;
    }
    const g = this.gates[b.gate], wide = b.foil > .5 * this.kind.fly && g && Math.hypot(b.x - g.x, b.z - g.z) > 50 ? .6 : 1; // keep height in turns
    return clamp(s, -wide, wide);
  }
  // Angle to the wind on the straight line from gate i to the next one.
  legWind(i) { const a = this.gates[i], b = this.gates[i + 1]; return a && b ? Math.abs(wrap(this.windHeading - this.headingTo(a, b.x, b.z))) : 0; }
  // Set the front sail with the wind behind, roll it in in time for the turn.
  botFront(b, twa) {
    const g = this.gates[b.gate]; if (!g || this.clock < 0 || (b.zigzag && b.zig < PI / 2)) return false;
    const soon = Math.hypot(b.x - g.x, b.z - g.z) < b.v * 5 + 15 && this.legWind(b.gate) < 108 * DEG;
    return !soon && twa > (b.frontWanted ? 106 : 114) * DEG;
  }
  // Which way the course bends at the next gate, in radians: + right, - left. null after the last one.
  bend(b) {
    const g = this.gates[b.gate], n = this.gates[b.gate + 1]; if (!g || !n) return null;
    return -wrap(this.headingTo(g, n.x, n.z) - (Math.hypot(b.x - g.x, b.z - g.z) > 25 ? this.headingTo(b, g.x, g.z) : b.h));
  }
  // The way to the next mark as points on the water: straight, or one zigzag corner.
  path(b) {
    const g = this.gates[b.gate]; if (!g || b.capsized) return [];
    const a = [b.x, b.z], e = [g.x, g.z];
    if (!b.zigzag) return [a, e];
    const dir = (s) => { const h = this.windHeading - s * b.zig; return [-Math.sin(h), -Math.cos(h)]; }, p = dir(b.tack), q = dir(-b.tack);
    const dx = e[0] - a[0], dz = e[1] - a[1], det = p[0] * q[1] - p[1] * q[0];
    let k = (dx * q[1] - dz * q[0]) / det;
    const c = this.course(...a)[1], dc = p[0] * this.right[0] + p[1] * this.right[1], edge = dc > 0 ? this.cfg.bounds[3] - 40 : this.cfg.bounds[2] + 40;
    k = clamp(k, 0, Math.max(0, (edge - c) / dc));
    return [a, [a[0] + p[0] * k, a[1] + p[1] * k], e];
  }

  rank() {
    const score = (b) => { if (b.finish) return 1e9 - b.finish; const g = this.gates[b.gate]; return b.gate * 1e5 - (g ? Math.hypot(b.x - g.x, b.z - g.z) : 0); };
    [...this.boats].sort((a, b) => score(b) - score(a)).forEach((b, i) => { b.place = i + 1; });
  }
  results() { return [...this.boats].sort((a, b) => a.place - b.place).map((b) => ({ boat: b.i, place: b.place, time: b.time, points: this.boats.length + 1 - b.place })); }
  takeEvents() { return this.events.splice(0); }
}
