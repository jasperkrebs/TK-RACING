import * as THREE from 'three';
import { START_HALF } from '../sim/courses.js';
import { makeWaves, WAVES_GLSL, TRAVEL } from './waves.js';
import { MOODS } from './styles.js';
import { sharedUniforms } from './materials.js';
import { makeOcean, makeGreatWave } from './ocean.js';
import { makeSky } from './sky.js';
import { makeBoat } from './boat.js';
import { makeCourse } from './course.js';
import { makeSpray, makeTrails, makeWind } from './effects.js';

THREE.ColorManagement.enabled = false;
const MAX_PIXELS = 1920 * 1080 * 2;

// Draws a race on one canvas as one tall view per boat.
export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false;
  const cams = Array.from({ length: 6 }, () => new THREE.PerspectiveCamera(60, 1, .5, 4000)), waves = makeWaves(), look = new THREE.Vector3();
  let world = null, scale = 1, slow = 0;

  const dispose = () => world?.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });

  function paint(b, wide) {
    const { race, ocean: { paint: u } } = world, g = race.gates[b.gate], path = wide || b.finish ? [] : race.path(b), [p, q = p, e = q] = path;
    u.uBox.value.set(...race.cfg.bounds);
    u.uStart.value.set(race.clock < 0 ? 1 : b.gate === 0 || race.clock < 6 ? 2 : 0, START_HALF, ...race.gates[0].normal);
    const n = race.gates[b.gate + 1]; if (g && n && !wide) u.uAfter.value.set(g.x, g.z, n.x, n.z); else u.uAfter.value.set(0, 0, 0, 0);
    if (g && !g.start) { u.uGate.value.set(g.x, g.z, ...g.side); u.uGateInfo.value.set(g.half, g.finish ? 2 : 1); } else u.uGateInfo.value.set(0, 0);
    if (p && (race.clock > 0 || b.gate > 0)) { u.uPath.value.set(...p, ...q); u.uEnd.value.set(...e); } else { u.uPath.value.set(0, 0, 0, 0); u.uEnd.value.set(0, 0); }
  }
  return { waves, travel: TRAVEL, renderer, tag: (i) => world.look[i].tag, after: (i) => world.look[i].after,
    load(race, colors) {
      dispose();
      const style = MOODS[race.cfg.look], shared = sharedUniforms(style), scene = new THREE.Scene();
      waves.set(race.cfg.sea);
      const ocean = makeOcean(style, shared, waves, { wake: 13, gusts: true, boats: colors.length }), spray = makeSpray(style, shared, 300 * colors.length), wind = makeWind(style, shared, TRAVEL, 5 * colors.length);
      const boats = colors.map((color, i) => makeBoat(style, shared, color, i)), trails = makeTrails(style, shared, waves, WAVES_GLSL, colors.length);
      const course = makeCourse(style, shared, race, waves.height);
      scene.add(makeSky(style, shared, true), ocean.mesh, trails.mesh, spray.mesh, wind.group, course.group, ...boats.map((b) => b.root));
      let great = null;
      if (race.cfg.greatWave) { great = makeGreatWave(style, shared); const [x, z] = race.world(race.cfg.bounds[1] + 130, race.cfg.bounds[2] * .5);
        great.position.set(x, -1.6, z); great.rotation.y = race.upHeading + .06; scene.add(great); }
      world = { race, shared, scene, ocean, spray, wind, boats, trails, course, great,
        look: race.boats.map((b) => ({ h: b.h, y: 0, pitch: 0 })) };
    },
    update(dt) {
      const { race, look: views } = world, t = race.t;
      world.shared.uTime.value = t;
      race.boats.forEach((b, i) => {
        const s = views[i]; s.lead = (s.lead ?? 0) + (b.steer * .2 - (s.lead ?? 0)) * (1 - Math.exp(-dt * 2.5)); const k = 1 - Math.exp(-dt * 6), f = [-Math.sin(b.h), -Math.cos(b.h)], r = [Math.cos(b.h), -Math.sin(b.h)];
        const at = (a, c) => waves.height(b.x + f[0] * a + r[0] * c, b.z + f[1] * a + r[1] * c, t), bow = at(5, 0), stern = at(-4.5, 0);
        const y = (bow + stern + at(0, -2.2) + at(0, 2.2)) / 4;
        if (!s.ready) { s.y = y; s.ready = true; }
        s.y += (y * (1 - b.foil * .65) - s.y) * k; s.speed = (s.speed ?? b.v) + (b.v - (s.speed ?? b.v)) * (1 - Math.exp(-dt * 1.5)); s.pitch += (Math.atan2(bow - stern, 9.5) * .75 * (1 - b.foil * .8) + b.foil * .02 - s.pitch) * k;
        s.h ??= b.h; const turn = b.h - s.h; s.h += (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * (1 - Math.exp(-dt * 3.2));
        // on its side, the boat floats on one hull
        const over = Math.min(1, Math.max(0, (Math.abs(b.heel) - .5) / .9)), boat = world.boats[i];
        boat.root.position.set(b.x, s.y + .12 + b.foil * 2.05 + Math.sin(t * 1.7 + i) * .1 * b.foil + Math.sin(Math.min(Math.abs(b.heel), 1.57)) * 1.7 * (1 - over * .6), b.z); boat.root.rotation.y = b.h;
        boat.pose({ heel: b.heel + b.waveRoll * .35 * (1 - b.foil * .6) + (b.capsized ? 0 : b.steer * b.foil * .1), pitch: s.pitch, sheet: b.boom, side: b.swing, luff: b.capsized ? 0 : b.luff, weight: b.capsized ? 0 : b.weight, front: b.front, fill: b.capsized ? .3 : b.drive, foil: b.foil, kiteLuff: b.kite < .02 ? 1 : 0, hike: Math.abs(b.weight) * .9 });
        world.ocean.boats[i].set(b.x, b.z, b.h, b.capsized ? 0 : Math.min(1, b.v / 6) * (1 - b.foil * .75));
        if (!b.capsized && dt) for (const c of [-2.1, 2.1]) if (Math.random() < (b.v / 14) * (.3 + race.cfg.sea * .5)) {
          const x = b.x + f[0] * 4.6 + r[0] * c, z = b.z + f[1] * 4.6 + r[1] * c, q = Math.sign(c) * (1 + Math.random() * 2.4), p = b.v * (.3 + Math.random() * .3);
          world.spray.emit(x, waves.height(x, z, t) + .2, z, r[0] * q + f[0] * p, 1.2 + Math.random() * (1.5 + race.cfg.sea * 2.4), r[1] * q + f[1] * p);
        }
        // foils cut a fine plume; hard turns throw a sheet of water to the outside
        const n = (b.foil * b.v / 16 + Math.abs(b.steer) * b.v / 11) * dt * 60;
        if (!b.capsized && dt) for (let j = 0; j < 3; j++) if (Math.random() < n * .4) { const c = Math.random() < .5 ? -2.1 : 2.1, x = b.x - f[0] * 3.5 + r[0] * c, z = b.z - f[1] * 3.5 + r[1] * c, o = -b.steer * (4 + Math.random() * 6);
          world.spray.emit(x, waves.height(x, z, t) + .1, z, r[0] * o - f[0] * 2, 1.5 + Math.random() * (2 + Math.abs(b.steer) * 5), r[1] * o - f[1] * 2); }
      });
      race.gusts.forEach((g, i) => world.ocean.gusts[i]?.set(g.x, g.z, g.r, Math.min(1, g.age / 3) * Math.min(1, g.k * 2.6)));
      world.trails.step(race.boats); world.spray.step(dt); world.course.step(t);
      world.wind.step(dt, race.boats, .6 + race.cfg.wind / 14, Math.atan2(Math.cos(race.windHeading), Math.sin(race.windHeading)));
      if (world.great) world.great.scale.set(34, 46 + Math.sin(t * .5) * 1.5, 34);
    },
    splash(i) { const b = world.race.boats[i]; for (let k = 0; k < 130; k++) { const a = Math.random() * 6.28, q = Math.random() * 9, s = 1 + Math.random() * 5;
      world.spray.emit(b.x + Math.cos(a) * q, .8, b.z + Math.sin(a) * q, Math.cos(a) * s, 3 + Math.random() * 7, Math.sin(a) * s); } },
    draw(frameMs = 0, wide = false) { // wide: the whole boat fits between the lobby's panels
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      // If the computer cannot keep up, draw fewer pixels.
      slow = frameMs > 24 ? slow + 1 : Math.max(0, slow - .5);
      if (slow > 50 && scale > .45) { scale *= .82; slow = 0; }
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (w * h))) * scale, size = renderer.getSize(new THREE.Vector2());
      if (size.x !== w || size.y !== h || Math.abs(renderer.getPixelRatio() - ratio) > .001) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); }
      renderer.setScissorTest(true);
      world.race.boats.forEach((b, i) => {
        const s = world.look[i], n = world.race.boats.length, x = Math.round(w * i / n), vw = Math.round(w * (i + 1) / n) - x, cam = cams[i], sn = Math.sin(s.h), cs = Math.cos(s.h);
        renderer.setViewport(x, 0, vw, h); renderer.setScissor(x, 0, vw, h);
        cam.aspect = vw / h; cam.fov = THREE.MathUtils.clamp(58 * Math.pow(.6 / cam.aspect, .35), 56, 78) + (wide ? 0 : Math.min(16, Math.max(0, s.speed - 5) * 1.05)); cam.updateProjectionMatrix(); // faster looks faster
        const back = wide ? 58 : 23;
        cam.position.set(b.x + sn * back, 0, b.z + cs * back);
        cam.position.y = Math.max(s.y * .6 + 8 + b.foil * 1.6, waves.height(cam.position.x, cam.position.z, world.race.t) + 3);
        cam.lookAt(look.set(b.x - Math.sin(s.h - s.lead) * 14, s.y * .5 + (wide ? 5.5 : 4.6), b.z - Math.cos(s.h - s.lead) * 14)); cam.updateMatrixWorld();
        // a rival between the camera and your boat would block the view: leave it out here
        world.race.boats.forEach((o, j) => { const dx = o.x - cam.position.x, dz = o.z - cam.position.z, depth = -dx * sn - dz * cs;
          world.boats[j].root.visible = wide || j === i || depth < -8 || depth > 19 || Math.abs(dx * cs - dz * sn) > 13; });
        world.ocean.center(b.x, b.z); world.course.view(b.gate); paint(b, wide);
        world.spray.scale.value = h * ratio / (2 * Math.tan(cam.fov * Math.PI / 360));
        renderer.clear(); renderer.render(world.scene, cam);
        // where the next gate is on this screen, for the label
        const g = world.race.gates[b.gate];
        if (g) { look.set(g.x, g.start ? 27 : 46, g.z).project(cam); const side = (g.x - b.x) * cs - (g.z - b.z) * sn, front = -(g.x - b.x) * sn - (g.z - b.z) * cs; s.tag = { x: look.x / 2 + .5, y: .5 - look.y / 2, seen: front > 0 && Math.abs(look.x) < .98, side: Math.sign(side) }; } else s.tag = null;
        const n2 = world.race.gates[b.gate + 1]; s.after = null;
        if (n2) { look.set(n2.x, 34, n2.z).project(cam); if (look.z < 1 && Math.abs(look.x) < .9) s.after = { x: look.x / 2 + .5, y: .5 - look.y / 2 }; }
      });
    } };
}
