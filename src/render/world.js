import { gustForce } from '../sim/race.js';
import * as THREE from 'three';
import { START_HALF } from '../sim/courses.js';
import { makeWaves, WAVES_GLSL, TRAVEL } from './waves.js';
import { themeStyle } from './themes.js';
import { sharedUniforms } from './materials.js';
import { makeOcean, makeGreatWave } from './ocean.js';
import { makeSky } from './sky.js';
import { makeBoat } from './boat.js';
import { LOOKS } from './fleet.js';
import { makeCourse } from './course.js';
import { makeAir, makeBowWave, makeSpray, makeTrails, makeWind } from './effects.js';

THREE.ColorManagement.enabled = false;
const GLANCE = .66; // radians: how far the view turns towards the next gate
// Where each boat's picture is, as shares of the screen: [left, top, width, height]. In a race four boats and more get two rows:
// a wide picture shows much more of what lies beside the boat than a tall, narrow one.
export const rowsOf = (n, race = true) => (race && n > 3 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n]);
const cell = (i, n, race) => { const rows = rowsOf(n, race), row = i < rows[0] ? 0 : 1; return [(i - row * rows[0]) / rows[row], row / rows.length, 1 / rows[row], 1 / rows.length]; };
const MAX_PIXELS = 1920 * 1080 * 2;

// Draws a race on one canvas as one tall view per boat.
export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false;
  const cams = Array.from({ length: 6 }, () => new THREE.PerspectiveCamera(60, 1, .5, 4000)), waves = makeWaves(), look = new THREE.Vector3();
  let world = null, scale = 1, slow = 0;

  const dispose = () => world?.scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose?.()); });

  function paint(b) {
    const { race, ocean: { paint: u } } = world, g = race.gates[b.gate];
    u.uBox.value.set(...race.cfg.bounds);
    const { gusts, shapes } = world.ocean, near = race.gusts.map((q) => [Math.hypot(q.x - b.x, q.z - b.z) - q.r, q]).sort((p, q) => p[0] - q[0]), last = near[gusts.length]?.[0] ?? Infinity; // the ones closest to this boat; where there are more, the furthest fade in and out
    gusts.forEach((v, i) => { const q = near[i]?.[1]; if (q) { v.set(q.x, q.z, q.r, gustForce(q) * Math.min(1, .15 + q.k * 1.35) * Math.max(0, Math.min(1, (last - near[i][0]) / 120))); shapes[i].set(...q.p, q.long); } else v.w = 0; });
    u.uStart.value.set(race.clock < 0 ? 1 : b.gate === 0 || race.clock < 6 ? 2 : 0, START_HALF, ...race.gates[0].normal);
    if (g && !g.start) { u.uGate.value.set(g.x, g.z, ...g.side); u.uGateInfo.value.set(g.half, g.finish ? 2 : 1); } else u.uGateInfo.value.set(0, 0);
  }
  return { waves, travel: TRAVEL, renderer, see: (i) => world.look[i].see, tag: (i) => world.look[i].tag, after: (i) => world.look[i].after,
    load(race, colors) {
      dispose();
      const look = themeStyle(race.cfg.theme, race.cfg.look), style = { ...look, fogDist: look.fogDist * Math.min(2.6, Math.max(1, race.cfg.spread ?? 1)) }, shared = sharedUniforms(style), scene = new THREE.Scene();
      waves.set(race.cfg.sea); const kind = race.kind, body = LOOKS[kind.id], single = kind.hulls === 1;
      const ocean = makeOcean(style, shared, waves, { wake: 13, gusts: true, hull: body.wet, boats: colors.length }), spray = makeSpray(style, shared, 700 * colors.length), wind = makeWind(style, shared, TRAVEL, 5 * colors.length);
      const boats = colors.map((color, i) => makeBoat(style, shared, color, i, kind.id)), trails = makeTrails(style, shared, waves, WAVES_GLSL, colors.length, body.wet);
      const bows = colors.map(() => makeBowWave(style, shared, waves, WAVES_GLSL, single ? .15 + body.wet * .25 : body.wet, single)), course = makeCourse(style, shared, race, waves.height);
      scene.add(makeSky(style, shared, true), ocean.mesh, trails.mesh, spray.mesh, wind.group, course.group, ...boats.map((b) => b.root), ...bows.map((b) => b.mesh));
      const air = makeAir(style, shared, [race.to[0] * race.cfg.wind * .5, race.to[1] * race.cfg.wind * .5]);
      scene.add(air.mesh);
      let great = null;
      if (race.cfg.greatWave) { great = makeGreatWave(style, shared); const [x, z] = race.world(race.cfg.bounds[1] + 130, race.cfg.bounds[2] * .5);
        great.position.set(x, -1.6, z); great.rotation.y = race.upHeading + .06; scene.add(great); }
      world = { race, body, shared, scene, ocean, spray, wind, boats, trails, course, great, bows, air,
        look: race.boats.map((b) => ({ h: b.h, y: 0, vy: 0, pitch: 0, vp: 0, fill: 0, vf: 0, acc: 0, back: 0, shake: 0, pulse: 0, air: 0, ring: 9, rush: 0, see: {} })) };
    },
    // part: how far we are between the last two steps of the race (0..1)
    update(dt, part = 1) {
      const { race, look: views, spray } = world, t = race.t - (1 - part) / 60, near = (rate) => 1 - Math.exp(-dt * rate), many = (n) => Math.floor(n * dt + Math.random());
      const turnTo = (a, b) => b - a - 2 * Math.PI * Math.round((b - a) / (2 * Math.PI));
      world.shared.uTime.value = t; spray.drift[0] = Math.sin(race.windHeading) * race.cfg.wind * .45; spray.drift[1] = Math.cos(race.windHeading) * race.cfg.wind * .45;
      race.boats.forEach((real, i) => {
        const s = views[i], b = s.see, was = real.was; Object.assign(b, real);
        if (was && !real.capsized) for (const k in was) b[k] = k === 'h' ? was.h + turnTo(was.h, real.h) * part : was[k] + (real[k] - was[k]) * part;
        else if (was) for (const k of ['x', 'z', 'heel']) b[k] = was[k] + (real[k] - was[k]) * part;
        s.rush = s.rush + ((b.boost > 0 ? 1 : 0) - s.rush) * near(b.boost > 0 ? 7 : 2); s.lead = (s.lead ?? 0) + (b.steer * .32 - (s.lead ?? 0)) * near(4); const f = [-Math.sin(b.h), -Math.cos(b.h)], r = [Math.cos(b.h), -Math.sin(b.h)];
        const at = (a, c) => waves.height(b.x + f[0] * a + r[0] * c, b.z + f[1] * a + r[1] * c, t), bow = at(5, 0), stern = at(-4.5, 0), y = (bow + stern + at(0, -2.2) + at(0, 2.2)) / 4 * (1 - Math.min(1, b.foil) * (.92 - .2 * Math.min(1.6, race.cfg.sea)));  // in the air the waves pass underneath
        if (!s.ready) { s.y = s.eye = y; s.v = b.v; s.ready = true; }
        // the boat has weight: it bounces on the water, lifts its bows when it surges and digs them in when it slows down
        if (dt) s.acc += (Math.max(-6, Math.min(9, (b.v - s.v) / dt)) - s.acc) * near(5); s.v = b.v;
        const lift = Math.atan2(bow - stern, 9.5) * .8 * (1 - b.foil * .8) + b.foil * .02 + Math.max(-.07, Math.min(.11, s.acc * .03));
        for (let n = Math.ceil(dt / .01), h = dt / n; n > 0; n--) {
          s.vy += ((y - s.y) * 52 - s.vy * 8.5) * h; s.y += s.vy * h; s.vp += ((lift - s.pitch) * 44 - s.vp * 7.5) * h; s.pitch += s.vp * h;
          s.vf += (((b.capsized ? .3 : b.drive) - s.fill) * 130 - s.vf * 9) * h; s.fill += s.vf * h;   // the cloth snaps full and springs back
        }
        s.speed = (s.speed ?? b.v) + (b.v - (s.speed ?? b.v)) * near(1.5); s.h += turnTo(s.h, b.h) * near(3.8); s.eye += (s.y - s.eye) * near(3);
        s.back += (Math.max(-2, Math.min(4, s.acc * .8)) - s.back) * near(2.2); s.shake *= Math.exp(-dt * 5); s.pulse *= Math.exp(-dt * 3); s.ring += dt;
        // on its side, the boat floats on one hull
        const over = Math.min(1, Math.max(0, (Math.abs(b.heel) - .5) / .9)), boat = world.boats[i], base = s.y + .12 + b.foil * 2.15 + (Math.sin(t * 1.3 + i) * .09 + Math.sin(t * 2.1 + i * 2) * .05) * b.foil;
        boat.root.position.set(b.x, base + Math.sin(Math.min(Math.abs(b.heel), 1.57)) * world.body.float * (1 - over * .6), b.z); boat.root.rotation.y = b.h;
        boat.pose({ heel: b.heel + b.waveRoll * .35 * (1 - b.foil * .6) + (b.capsized ? 0 : b.steer * b.foil * .24 + Math.sin(t * .9 + i * 2) * .022 * b.foil + Math.sin(t * 31) * .035 * Math.max(0, (b.edge ?? 0) - .25)), pitch: s.pitch + (b.capsized ? 0 : (b.fv ?? 0) * .13 + Math.sin(t * 1.1 + i) * .012 * b.foil), sheet: b.boom, side: b.swing, luff: b.capsized ? 0 : b.luff, weight: b.capsized ? 0 : b.weight, front: b.front, fill: Math.max(.05, Math.min(1.3, s.fill)), foil: b.foil, kiteLuff: b.kite < .02 ? 1 : 0, hike: Math.abs(b.weight) * .9 });
        world.ocean.boats[i].set(b.x, b.z, b.h, b.capsized ? 0 : Math.max(0, Math.min(1, b.v / 6)) * (1 - b.foil * .75));
        // bows that left the water and come back down hit it hard
        const gap = base + Math.sin(s.pitch) * 5 - bow, fall = dt ? Math.max(0, (s.gap ?? gap) - gap) / dt : 0; s.gap = gap; if (b.capsized) s.air = 0; else s.air = Math.max(s.air, gap);
        if (s.air > .75 && gap < .22) { const hit = Math.min(1, fall / 5.5) * Math.min(1, b.v / 7); s.air = 0; if (hit > .15) this.slam(i, hit); }
        world.ocean.rings[i].set(s.rx ?? 0, s.rz ?? 0, s.ring, s.ring < 1.7 ? s.rk : 0);

        const wet = b.capsized ? 0 : Math.max(0, 1 - b.foil * 1.3), sheet = world.bows[i], way = wet * Math.min(1.15, Math.max(0, b.v - 2) / 9) + s.pulse * .8 * (b.capsized ? 0 : 1);
        sheet.mesh.position.set(b.x, 0, b.z); sheet.mesh.rotation.y = b.h; sheet.run.value += dt * (3 + Math.max(0, b.v) * 1.1);
        sheet.power.set(way * Math.max(.1, 1 - b.heel * 1.3), way * Math.max(.1, 1 + b.heel * 1.3));
        if (b.capsized || !dt) return;
        const drop = (a, c, vo, vf, vu, big) => { const x = b.x + f[0] * a + r[0] * c, z = b.z + f[1] * a + r[1] * c; spray.emit(x, waves.height(x, z, t) + .15, z, r[0] * vo + f[0] * vf, vu, r[1] * vo + f[1] * vf, big); }, R = Math.random;
        for (const c of [-world.body.wet, world.body.wet]) { // off the edge of the bow wave, more on the hull that carries the boat
          const load = Math.max(.1, 1 + Math.sign(c) * b.heel * 1.3);
          for (let n = many(b.v * wet * load * (2.4 + race.cfg.sea * 2.2)); n > 0; n--) { const o = R() < .7 ? Math.sign(c) : -Math.sign(c); drop(4.4 - R() * 3, c + o * .5, o * (1 + R() * 3), b.v * (.35 + R() * .3), 1.4 + R() * (1.8 + race.cfg.sea * 2.2), .08 + R() * R() * .34); }
          // foils: a fine plume rises behind every strut
          for (let n = many(b.foil * b.v * (2.2 + 9 * Math.max(0, (b.edge ?? 0) - .2)) * load); n > 0; n--) drop(R() < .5 ? .4 : -5.2, c, (R() - .5) * 1.6, b.v * (.25 + R() * .25), 1.6 + R() * (1 + b.v * .14), .06 + R() * .13);
        }
        // hard turns throw a wall of water to the outside
        const carve = Math.max(0, Math.abs(b.steer) - .25) * b.v; for (let n = many(carve * 13); n > 0; n--) drop(-3 - R() * 3, -Math.sign(b.steer) * world.body.wet, -Math.sign(b.steer) * (3 + R() * 6), b.v * (.2 + R() * .4), 1.5 + R() * (2 + Math.abs(b.steer) * 4.5), .1 + R() * R() * .4);
      });
      const seen = views.map((s) => s.see);
      world.trails.step(seen); spray.step(dt); world.course.step(t);
      world.wind.step(dt, seen, .6 + race.cfg.wind / 14, Math.atan2(Math.cos(race.windHeading), Math.sin(race.windHeading)));
      if (world.great) world.great.scale.set(34, 46 + Math.sin(t * .5) * 1.5, 34);
    },
    glance: true, // the view turns towards the next gate; false: always straight ahead
    onSlam: null, // (boat, strength 0..1): the bows hit the water
    slam(i, k) {
      const s = world.look[i]; if (!s.ready) return; // nothing drawn yet
      const b = s.see, f = [-Math.sin(b.h), -Math.cos(b.h)], r = [Math.cos(b.h), -Math.sin(b.h)], R = Math.random;
      Object.assign(s, { shake: Math.max(s.shake, k), pulse: Math.max(s.pulse, k), ring: 0, rx: b.x + f[0] * 3, rz: b.z + f[1] * 3, rk: .35 + k * .65 });
      for (let n = Math.round(30 + k * 90); n > 0; n--) { const o = R() < .5 ? -1 : 1, a = 5 - R() * 6, c = o * (1.6 + R() * 1.2), v = b.v * (.3 + R() * .5), q = o * (1.5 + R() * 6 * k + R()), x = b.x + f[0] * a + r[0] * c, z = b.z + f[1] * a + r[1] * c;
        world.spray.emit(x, s.y + .2, z, r[0] * q + f[0] * v, 2 + R() * (2.5 + 4.5 * k), r[1] * q + f[1] * v, .1 + R() * R() * .5); }
      this.onSlam?.(i, k);
    },
    splash(i) { const s = world.look[i], b = world.race.boats[i]; Object.assign(s, { shake: 1, ring: 0, rx: b.x, rz: b.z, rk: 1 });
      for (let k = 0; k < 220; k++) { const a = Math.random() * 6.28, q = Math.random() * 9, v = 1 + Math.random() * 6;
        world.spray.emit(b.x + Math.cos(a) * q, s.y + .5, b.z + Math.sin(a) * q, Math.cos(a) * v, 3 + Math.random() * 8, Math.sin(a) * v, .12 + Math.random() ** 2 * .6); } },
    draw(frameMs = 0, wide = false) { // wide: the whole boat fits between the lobby's panels
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      // If the computer cannot keep up, draw fewer pixels.
      slow = frameMs > 24 ? slow + 1 : Math.max(0, slow - .5);
      if (slow > 50 && scale > .45) { scale *= .82; slow = 0; }
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (w * h))) * scale, size = renderer.getSize(new THREE.Vector2());
      if (size.x !== w || size.y !== h || Math.abs(renderer.getPixelRatio() - ratio) > .001) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); }
      renderer.setScissorTest(true);
      world.look.forEach((s, i) => {
        const b = s.see, n = world.race.boats.length, [left, top, wide1, tall] = cell(i, n, !wide), x = Math.round(w * left), vw = Math.round(w * (left + wide1)) - x, y = Math.round(h * (1 - top - tall)), vh = Math.round(h * (1 - top)) - y, cam = cams[i];
        renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh);
        cam.aspect = vw / vh; cam.fov = THREE.MathUtils.clamp(58 * Math.pow(.6 / cam.aspect, .35), 56, 78) + (wide ? 0 : Math.min(16, Math.max(0, s.speed - 5) * 1.05) + s.rush * 7); cam.updateProjectionMatrix(); // faster looks faster
        // you cannot turn your head in a game, so the view does it: when the next gate is beside the picture, it looks that way, as far as the boat stays in the middle
        { const q = world.race.gates[b.gate], to = q ? Math.atan2(b.x - q.x, b.z - q.z) - s.h : 0, a = wide || b.capsized || !this.glance ? 0 : Math.atan2(Math.sin(to), Math.cos(to)), far = Math.abs(a), half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * .6;
          const most = far > (q?.start ? 2 : 2.9) ? 0 : GLANCE, now = world.race.t, want = Math.sign(a) * Math.min(most, Math.max(0, far - half));
          s.glance = (s.glance ?? 0) + (want - (s.glance ?? 0)) * (1 - Math.exp(-Math.max(0, Math.min(.1, now - (s.glanced ?? now))) * 1.8)); s.glanced = now; }
        const yaw = s.h + (wide ? 0 : s.glance), sn = Math.sin(yaw), cs = Math.cos(yaw), back = wide ? 58 : 23 + s.back, jolt = wide ? 0 : s.shake * Math.sin(world.race.t * 38) * .22;
        cam.position.set(b.x + sn * back, 0, b.z + cs * back);
        cam.position.y = Math.max(s.eye * .6 + 8 + b.foil * 1.6, waves.height(cam.position.x, cam.position.z, world.race.t) + 3) + jolt;
        cam.lookAt(look.set(b.x - Math.sin(yaw - s.lead) * 14, s.eye * .5 + (wide ? 5.5 : 4.6) + jolt * .5, b.z - Math.cos(yaw - s.lead) * 14)); if (!wide) cam.rotateZ(-s.lead * .19); cam.updateMatrixWorld();
        // a rival between the camera and your boat would block the view: leave it out here
        world.look.forEach(({ see: o }, j) => { const dx = o.x - cam.position.x, dz = o.z - cam.position.z, depth = -dx * sn - dz * cs;
          world.bows[j].mesh.visible = world.boats[j].root.visible = wide || j === i || depth < -8 || depth > 19 || Math.abs(dx * cs - dz * sn) > 13; });
        world.ocean.center(b.x, b.z); { const g = world.race.gates[b.gate]; world.course.view(b.gate, !!g && !g.start && world.race.past(g, b.x, b.z) > 1); } paint(b);
        world.air.scale.value = world.spray.scale.value = vh * ratio / (2 * Math.tan(cam.fov * Math.PI / 360));
        renderer.clear(); renderer.render(world.scene, cam);
        // where the next gate is on this screen, for the label
        const g = world.race.gates[b.gate];
        if (g) { look.set(g.x, g.start ? 27 : 46, g.z).project(cam); const side = (g.x - b.x) * Math.cos(b.h) - (g.z - b.z) * Math.sin(b.h); s.tag = { x: look.x / 2 + .5, y: .5 - look.y / 2, seen: look.z < 1 && Math.abs(look.x) < .98, side: Math.sign(side) }; } else s.tag = null;
        const n2 = world.race.gates[b.gate + 1]; s.after = null;
        if (n2) { look.set(n2.x, 34, n2.z).project(cam); if (look.z < 1 && Math.abs(look.x) < .9) s.after = { x: look.x / 2 + .5, y: .5 - look.y / 2 }; }
      });
    } };
}
