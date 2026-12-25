import * as THREE from 'three';
import { makeWaves, TRAVEL } from '../src/render/waves.js';
import { STYLES } from '../src/render/styles.js';
import { sharedUniforms } from '../src/render/materials.js';
import { makeOcean, makeGreatWave } from '../src/render/ocean.js';
import { makeSky } from '../src/render/sky.js';
import { makeBoat, makeBuoy } from '../src/render/boat.js';
import { makeSpray, makeWind } from '../src/render/effects.js';

THREE.ColorManagement.enabled = false;
const $ = (id) => document.getElementById(id);
const ABOUT = {
  living: 'Real light and see-through crests, drawn with the print’s colours, lines and foam.',
  print: 'Closest to the old prints: flat blues, ink lines, paper grain, striped wave faces.',
  toon: 'Bright, clean and cheerful: turquoise water, a web of foam, puffy clouds.',
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
const cams = [0, 1, 2].map(() => new THREE.PerspectiveCamera(60, 1, .5, 4000));
const waves = makeWaves(), worlds = {};
let key, world, time = 20, paused = calm;

// Not the game's physics: a scripted demo sail, just enough to judge the look.
const START = [{ x: -2, z: 0, h: -.06 }, { x: 34, z: -13, h: .02 }, { x: 72, z: 9, h: .1 }];

function build(name) {
  const style = STYLES[name], shared = sharedUniforms(style), scene = new THREE.Scene();
  shared.uTime = clock;
  const ocean = makeOcean(style, shared, waves), sky = makeSky(style, shared);
  const boats = style.teams.map(([, color], i) => makeBoat(style, shared, color, i));
  const buoys = [0, 1, 2, 3].map((i) => makeBuoy(style, shared, i < 2 ? '#e8632b' : style.teams[1][1]));
  const spray = makeSpray(style, shared), wind = makeWind(style, shared, TRAVEL), great = makeGreatWave(style, shared);
  scene.add(sky, ocean.mesh, great, spray.mesh, wind.group, ...boats.map((b) => b.root), ...buoys);
  return { style, scene, ocean, boats, buoys, spray, wind, great, marks: [[-9, -46], [13, -52], [48, -74], [66, -60]] };
}
const clock = { value: time };
const sail = START.map((s) => ({ ...s, trim: 0, heel: 0, speed: 1 }));

function step(dt) {
  time += dt; clock.value = time;
  const W = (x, z) => waves.height(x, z, time), sea = +$('sea').value;
  sail.forEach((s, i) => {
    s.h = START[i].h + Math.sin(time * .23 + i * 2.1) * .07;
    s.speed = .82 + .18 * Math.sin(time * .31 + i * 1.7);
    s.x += (-Math.sin(s.h) * 8 * s.speed - (s.x - START[i].x) * .15) * dt; s.z -= Math.cos(s.h) * 8.5 * dt * (.97 + .03 * s.speed);
    s.trim = Math.sin(time * .5 + i * 2.4) * .33 * (i === 1 ? 1.6 : .55);
    const b = world.boats[i], sn = Math.sin(s.h), cs = Math.cos(s.h);
    const at = (f, r) => W(s.x - sn * f + cs * r, s.z - cs * f - sn * r);
    const bow = at(5, 0), stern = at(-4.5, 0), l = at(0, -2.2), r = at(0, 2.2), y = (bow + stern + l + r) / 4;
    const k = dt ? 1 - Math.exp(-dt * 5) : 1, target = .2 + .12 * Math.sin(time * .6 + i * 1.9) + Math.atan2(l - r, 4.4) * .45;
    s.y = s.y === undefined ? y : s.y + (y - s.y) * k; s.heel += (target - s.heel) * k;
    s.pitch = (s.pitch ?? 0) + (Math.atan2(bow - stern, 9.5) * .75 - (s.pitch ?? 0)) * k;
    b.root.position.set(s.x, s.y + .12, s.z); b.root.rotation.y = s.h;
    b.pose({ heel: s.heel, pitch: s.pitch, sheet: .42 + s.trim * .3, luff: Math.max(0, s.trim - .28) * 2, hike: .4 + s.heel });
    world.ocean.boats[i].set(s.x, s.z, s.h, .75 + .25 * s.speed);
    if (dt) for (const side of [-2.1, 2.1]) if (Math.random() < .25 + sea * .3) {
      const bx = s.x - sn * 4.6 + cs * side, bz = s.z - cs * 4.6 - sn * side, q = Math.sign(side);
      world.spray.emit(bx, W(bx, bz) + .2, bz, q * (1 + Math.random() * 2.4), 1.5 + Math.random() * 3.6 * (.5 + sea * .5), -5 + Math.random() * 3);
    }
  });
  const mid = sail[1];
  world.buoys.forEach((g, i) => { const m = world.marks[i]; if (m[1] > mid.z + 40) m[1] -= 190;
    g.position.set(m[0], W(m[0], m[1]) * .9, m[1]); g.rotation.set(Math.sin(time * 1.3 + i) * .12, 0, Math.cos(time * 1.1 + i) * .14); });
  world.great.position.set(-14, -1.6, mid.z - 165); world.great.rotation.y = .06;
  world.great.scale.set(27, 36 + Math.sin(time * .5), 24);
  world.spray.step(dt); world.wind.step(dt, sail);
}

const look = new THREE.Vector3();
function draw() {
  const el = $('stage'), w = el.clientWidth, h = el.clientHeight;
  const size = renderer.getSize(new THREE.Vector2()), dpr = Math.min(devicePixelRatio, 2);
  if (size.x !== w || size.y !== h || renderer.getPixelRatio() !== dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); }
  renderer.setScissorTest(true);
  sail.forEach((s, i) => {
    const x = Math.round(w * i / 3), vw = Math.round(w * (i + 1) / 3) - x, cam = cams[i], sn = Math.sin(s.h), cs = Math.cos(s.h);
    renderer.setViewport(x, 0, vw, h); renderer.setScissor(x, 0, vw, h);
    cam.aspect = vw / h; cam.fov = THREE.MathUtils.clamp(58 * Math.pow(.6 / cam.aspect, .35), 46, 78); cam.updateProjectionMatrix();
    const back = 23, side = 1.8;
    cam.position.set(s.x + sn * back + cs * side, 0, s.z + cs * back - sn * side);
    cam.position.y = Math.max(s.y * .6 + 8, waves.height(cam.position.x, cam.position.z, time) + 3);
    cam.lookAt(look.set(s.x - sn * 14, s.y * .5 + 4.6, s.z - cs * 14)); cam.updateMatrixWorld();
    world.ocean.center(s.x, s.z);
    world.spray.scale.value = h * dpr / (2 * Math.tan(cam.fov * Math.PI / 360));
    renderer.clear(); renderer.render(world.scene, cam);
    const n = Math.abs(s.trim) < .12 ? 'Sail is just right' : s.trim > 0 ? 'Pull the sail in' : 'Let the sail out';
    const hud = huds[i]; if (hud.t.textContent !== n) hud.t.textContent = n;
    hud.s.textContent = Math.round(14 + s.speed * 9) + ' kn'; hud.g.style.left = THREE.MathUtils.clamp(50 + s.trim * 80, 4, 96) + '%';
    hud.w.style.transform = `rotate(${(Math.PI / 2 + TRAVEL + s.h) * 180 / Math.PI}deg)`;
  });
}

let huds = [];
function choose(name) {
  key = name; world = worlds[name] ??= build(name);
  document.body.dataset.style = name; $('about').textContent = ABOUT[name];
  for (const b of $('pick').children) b.setAttribute('aria-pressed', b.dataset.k === name);
  $('sea').value = world.sea ?? world.style.sea; waves.set(+$('sea').value);
  $('huds').innerHTML = world.style.teams.map(([n, c], i) => `<div class="hud" style="--team:${c}">
    <div class="place"><b>${[2, 1, 3][i]}</b><span>${n}</span></div>
    <svg class="wind" viewBox="0 0 60 60" role="img" aria-label="Wind direction"><circle cx="30" cy="30" r="27"/><path d="M30 8 42 34 33 31 33 51 27 51 27 31 18 34Z" style="transform-origin:30px 30px"/></svg>
    <div class="trim"><em></em><span></span><div class="gauge"><i></i></div></div></div>`).join('');
  huds = [...$('huds').children].map((e) => ({ t: e.querySelector('em'), s: e.querySelector('.trim span'), g: e.querySelector('i'), w: e.querySelector('path') }));
  world.buoys.forEach((_, i) => { world.marks[i][1] = sail[1].z + [-46, -52, -74, -60][i] + 13; });
  step(0); draw();
}
$('pick').innerHTML = ['living', 'print', 'toon'].map((k) => `<button type="button" id="style-${k}" data-k="${k}">${STYLES[k].name}</button>`).join('');
$('pick').onclick = (e) => { const b = e.target.closest('button'); if (b) location.hash = b.dataset.k; };
const route = () => choose(STYLES[location.hash.slice(1)] ? location.hash.slice(1) : 'living');
addEventListener('hashchange', route);
addEventListener('resize', () => draw());
$('sea').oninput = () => { world.sea = +$('sea').value; waves.set(world.sea); if (paused) { step(0); draw(); } };
const label = () => { $('pause').textContent = paused ? 'Play' : 'Pause'; };
$('pause').onclick = () => { paused = !paused; label(); };
label(); route(); $('load').remove();
let last = 0;
renderer.setAnimationLoop((t) => { const dt = Math.min(.05, (t - last) / 1000); last = t; if (!paused) { step(dt); draw(); } });
window.study = { advance(s) { for (let i = 0; i < s * 30; i++) step(1 / 30); draw(); }, pause() { paused = true; label(); } };
