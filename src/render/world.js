import * as THREE from 'three';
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

  return { waves, travel: TRAVEL, renderer,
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
        const s = views[i], k = 1 - Math.exp(-dt * 6), f = [-Math.sin(b.h), -Math.cos(b.h)], r = [Math.cos(b.h), -Math.sin(b.h)];
        const at = (a, c) => waves.height(b.x + f[0] * a + r[0] * c, b.z + f[1] * a + r[1] * c, t), bow = at(5, 0), stern = at(-4.5, 0);
        const y = (bow + stern + at(0, -2.2) + at(0, 2.2)) / 4;
        if (!s.ready) { s.y = y; s.ready = true; }
        s.y += (y - s.y) * k * 1.0; s.pitch += (Math.atan2(bow - stern, 9.5) * .75 - s.pitch) * k;
        s.h ??= b.h; const turn = b.h - s.h; s.h += (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * (1 - Math.exp(-dt * 3.2));
        // on its side, the boat floats on one hull
        const over = Math.min(1, Math.max(0, (Math.abs(b.heel) - .5) / .9)), boat = world.boats[i];
        boat.root.position.set(b.x, s.y + .12 + Math.sin(Math.min(Math.abs(b.heel), 1.57)) * 1.3 * (1 - over * .55), b.z); boat.root.rotation.y = b.h;
        boat.pose({ heel: b.heel + b.waveRoll * .35, pitch: s.pitch, sheet: b.boom, side: b.swing, luff: b.capsized ? 0 : b.luff, weight: b.capsized ? 0 : b.weight, hike: Math.abs(b.weight) * .9 });
        world.ocean.boats[i].set(b.x, b.z, b.h, b.capsized ? 0 : Math.min(1, b.v / 6));
        if (!b.capsized && dt) for (const c of [-2.1, 2.1]) if (Math.random() < (b.v / 14) * (.3 + race.cfg.sea * .5)) {
          const x = b.x + f[0] * 4.6 + r[0] * c, z = b.z + f[1] * 4.6 + r[1] * c, q = Math.sign(c) * (1 + Math.random() * 2.4), p = b.v * (.4 + Math.random() * .3);
          world.spray.emit(x, waves.height(x, z, t) + .2, z, r[0] * q + f[0] * p, 1.2 + Math.random() * (1.5 + race.cfg.sea * 2.4), r[1] * q + f[1] * p);
        }
      });
      race.gusts.forEach((g, i) => world.ocean.gusts[i].set(g.x, g.z, g.r, Math.min(1, g.age / 3) * Math.min(1, g.k * 2.6)));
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
        cam.aspect = vw / h; cam.fov = THREE.MathUtils.clamp(58 * Math.pow(.6 / cam.aspect, .35), 56, 78); cam.updateProjectionMatrix();
        const back = wide ? 58 : 23;
        cam.position.set(b.x + sn * back, 0, b.z + cs * back);
        cam.position.y = Math.max(s.y * .6 + 8, waves.height(cam.position.x, cam.position.z, world.race.t) + 3);
        cam.lookAt(look.set(b.x - sn * 14, s.y * .5 + (wide ? 5.5 : 4.6), b.z - cs * 14)); cam.updateMatrixWorld();
        // a rival between the camera and your boat would block the view: leave it out here
        world.race.boats.forEach((o, j) => { const dx = o.x - cam.position.x, dz = o.z - cam.position.z, depth = -dx * sn - dz * cs;
          world.boats[j].root.visible = wide || j === i || depth < -8 || depth > 19 || Math.abs(dx * cs - dz * sn) > 13; });
        world.ocean.center(b.x, b.z); world.course.view(b.gate);
        world.spray.scale.value = h * ratio / (2 * Math.tan(cam.fov * Math.PI / 360));
        renderer.clear(); renderer.render(world.scene, cam);
      });
    } };
}
