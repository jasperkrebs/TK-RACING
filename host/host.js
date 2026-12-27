import { makeView, rowsOf } from '../src/render/world.js';
import { Race, SHADOW, SWING, gustReach, gustForce, emptyControls, clamp, wrap } from '../src/sim/race.js';
import { BOATS, boatClass } from '../src/sim/boats.js';
import { COURSES, ROUNDS, DISTANCE, spreadFor, makeRace } from '../src/sim/courses.js';
import { Spin, drawWheels, wheelsHtml, fieldAt, fingerAt } from './wheel.js';
import { themeDraw } from '../src/render/themes.js';
import { hostRoom, sendFast, sendSure, clogged } from '../src/net/room.js';
import { VERSION } from '../src/version.js';
import { L, esc, TEAMS, ROLES, BOAT_TEXT, COURSE_TEXT, THEME_TEXT, WIND_TEXT, SEA_TEXT, HINTS, RULES, time, ordinal } from '../src/text.js';
import { sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
const STEP = 1 / 60, DEG = 180 / Math.PI, KEYS = 'keyboard';
const view = makeView($('view'));
const players = new Map();           // id -> { id, name, conn, last, input, seat: { boat, role } | null, ready }
const MAX = TEAMS.length, help = TEAMS.map(() => 'relaxed');
let teams = 2, autoTeams = true;      // boats in the match; follows the number of people until someone picks a number
let phase = 'lobby', round = 0, race, code = '', online = false, points = TEAMS.map(() => 0), lastResults = null, picked = null, results = 0;
let dial = [null, null], hand = null; // where each wheel stands, and the one being turned by hand
let course = 0, weather = null, spin = null; // the course of this race, where the two wheels stopped, and the wheels while they turn

const nextTheme = themeDraw(), lobbyTheme = themeDraw(); let theme = 'japan';   // every race is somewhere else; nobody gets to choose where
let metres = DISTANCE.usual; try { metres = num(parseFloat(localStorage.getItem('tk-metres')), DISTANCE.min, DISTANCE.max, metres); } catch { /* storage blocked */ }
let kind = 'nacra17'; try { kind = boatClass(localStorage.getItem('tk-boat')).id; } catch { /* storage blocked */ } // the class everyone sails
try { view.glance = localStorage.getItem('tk-view') !== 'ahead'; } catch { /* storage blocked */ }
function switchView() { view.glance = !view.glance; try { localStorage.setItem('tk-view', view.glance ? 'gate' : 'ahead'); } catch { /* storage blocked */ } paint(); }
const spreadText = () => L(`Distance between gates: about ${metres} m`, `Abstand der Tore: etwa ${metres} m`);

// ---------- people and seats
const boatsNow = () => TEAMS.slice(0, teams).map((_, i) => i);
const seatOf = (boat, role) => [...players.values()].find((p) => p.seat?.boat === boat && p.seat.role === role);
const here = (p) => p && (p.id === KEYS || performance.now() - p.last < 2500);
const crewNames = (i) => ['helm', 'sail'].map((r) => seatOf(i, r)?.name).filter(Boolean).join(' & ') || L('Computer', 'Computer');
const matePlayer = (p) => p.seat && seatOf(p.seat.boat, p.seat.role === 'helm' ? 'sail' : 'helm');
const seated = () => [...players.values()].filter((p) => p.seat && here(p));

function sit(p, seat) {
  const other = seat && seatOf(seat.boat, seat.role);
  if (other && other !== p) other.seat = p.seat;
  p.seat = seat; p.ready = false; paint();
}
function freeSeat() { // fill boats one after the other, so partners sit together
  for (const b of boatsNow()) for (const role of ['helm', 'sail']) if (!seatOf(b, role)) return { boat: b, role };
  return null;
}
function setTeams(n) { // more or fewer boats; whoever loses a seat gets another one, or waits
  n = clamp(n, 1, MAX); if (n === teams || phase !== 'lobby') return;
  teams = n; demo();
  for (const p of players.values()) if (p.seat?.boat >= teams) p.seat = null;
  for (const p of players.values()) if (!p.seat) p.seat = freeSeat();
}
const fitTeams = () => { if (autoTeams) setTeams(Math.max(2, Math.ceil(players.size / 2))); };
function drop(id) { players.get(id)?.conn?.close(); players.delete(id); fitTeams(); paint(); }
function shuffle() {
  const all = [...players.values()]; all.forEach((p) => { p.seat = null; });
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  // enough boats for everyone? then one person each, otherwise pairs
  all.forEach((p, i) => { p.seat = all.length <= teams ? { boat: i, role: 'helm' } : freeSeat(); }); paint();
}
function swapJobs(boat) {
  const a = seatOf(boat, 'helm'), b = seatOf(boat, 'sail');
  if (a) a.seat = { boat, role: 'sail' }; if (b) b.seat = { boat, role: 'helm' };
  for (const p of [a, b]) if (p) p.ready = false;
  paint();
}

// ---------- phones
const freshInput = () => ({ steer: 0, sheet: .35, weight: 0, shakes: 0, front: false, q: -1 });
hostRoom({
  code(c) { code = c; paint(); },
  status(ok) { online = ok; paint(); },
  leave(conn) { const p = players.get(conn.player); if (p?.conn === conn) { p.last = 0; paint(); } },
  message(conn, d) {
    if (d.t === 'hello' && typeof d.id === 'string' && d.id !== KEYS) {
      if (d.v > VERSION && phase === 'lobby') window.fresh?.(VERSION); // this page is older than the phone
      conn.player = d.id; let p = players.get(d.id);
      if (!p) { if (players.size >= MAX * 2) return; p = { id: d.id, seat: null }; players.set(d.id, p); fitTeams(); p.seat ??= freeSeat(); }
      if (p.conn && p.conn !== conn) p.conn.close();
      p.input = p.input ? { ...p.input, q: -1 } : freshInput(); // back after a gap: the sail stays where it was
      Object.assign(p, { conn, name: String(d.name || '?').slice(0, 14), last: performance.now(), told: 0 });
      paint(); return;
    }
    const p = players.get(conn.player); if (!p || p.conn !== conn) return;
    const was = here(p); p.last = performance.now(); if (!was) paint();
    if (d.t === 'in' && d.q > p.input.q) { const i = p.input;
      p.input = { q: d.q, steer: num(d.s, -1, 1, i.steer), sheet: num(d.m, 0, 1, i.sheet), weight: num(d.w, -1, 1, i.weight), shakes: num(d.k, 0, 1e6, i.shakes), front: d.f === 1 };
    } else if (d.t === 'spin') startSpin();
    else if (d.t === 'ready' && (phase === 'results' || (phase === 'intro' && weather))) { p.ready = true; paint(); allReady(); }
    else if (d.t === 'swap' && p.seat && phase === 'intro') swapJobs(p.seat.boat);
  },
});
function allReady() {
  const s = seated(); if (!s.length || !s.every((p) => p.ready || p.id === KEYS)) return;
  if (phase === 'intro') { if (weather) go('sail'); } else if (phase === 'results') next();
}
// What the helm sees around the boat, bow up: [angle to the right, metres] of the next gate, the one after it and the others.
function lookout(b) {
  const at = (q) => [short(-wrap(race.headingTo(b, q.x, q.z) - b.h)), Math.round(Math.hypot(q.x - b.x, q.z - b.z))], g = race.gates[b.gate], n = race.gates[b.gate + 1];
  return { tw: short(b.rel), g: g ? [...at(g), short(-wrap(g.heading - b.h)), g.start ? 0 : g.finish ? -1 : b.gate] : 0, a: n ? at(n) : 0, o: race.boats.filter((o) => o !== b && !o.finish).map((o) => [...at(o), o.i]) };
}
// During a race the small boat on the phones moves with the real one: a short message, 30 times a second.
const short = (v) => Math.round(v * 1000) / 1000; let tick = 0; // numbered, so that a phone never shows an older picture after a newer one
setInterval(() => {
  if (phase !== 'sail') return; tick++;
  for (const p of players.values()) { const b = p.seat && p.conn?.open && race.boats[p.seat.boat]; if (b && here(p)) sendFast(p.conn, { t: 'b', n: tick, ...(p.seat.role === 'helm' && lookout(b)), rel: short(b.awa), side: b.side, heel: short(b.heel), front: short(b.front), level: b.level > .6, drive: short(b.drive), luff: short(b.luff), cleans: b.cleans, edge: b.edge > .3, crashes: b.crashes, caught: b.drive > .85 }); }
}, 33);
setInterval(() => { // tell every phone what to show
  for (const p of players.values()) {
    if (!p.conn?.open || clogged(p.conn)) continue; // a phone that cannot keep up gets the next, newer one
    const b = p.seat && phase === 'sail' ? race.boats[p.seat.boat] : null;
    sendSure(p.conn, { t: 's', v: VERSION, mine: { m: p.input.sheet, f: +p.input.front }, boat: kind, phase, seat: p.seat, mate: matePlayer(p)?.name ?? null, ready: !!p.ready, round, spin: weather ? 2 : spin ? 1 : 0,
      points, ...(b && { hint: hint(b), righting: b.capsized ? b.righting : null, rel: b.awa, side: b.side, front: b.front, level: b.level > .6, drive: b.drive, clock: race.clock, place: b.place, finish: b.finish, heel: b.heel }) });
  }
}, 120);
let awayKey = '';
setInterval(() => { const k = [...players.values()].map((p) => +here(p)).join(); if (k !== awayKey) { awayKey = k; paint(); allReady(); } }, 700);

// ---------- keyboard as a player: arrows steer and trim, A/D lean, E front sail, space shakes
const down = new Set();
addEventListener('keydown', (e) => {
  if (e.target.id === 'spread') return; // the arrows move the slider
  if (e.key.startsWith('Arrow') || (e.key === ' ' && phase === 'sail')) e.preventDefault();
  if (!e.repeat) { down.add(e.key.toLowerCase()); const k = players.get(KEYS); if (e.key === ' ' && k) k.input.shakes++; if (e.key === 'e' && k) k.input.front = !k.input.front;
    if (e.key === 'm') sound.mute(); if (e.key === 'f') fullscreen(); if (e.key === 'v' && !e.repeat) switchView(); if (e.key === 'Escape' && phase === 'sail') go('lobby'); }
});
addEventListener('keyup', (e) => down.delete(e.key.toLowerCase())); addEventListener('blur', () => down.clear());
function readKeys(dt) {
  const p = players.get(KEYS); if (!p) return; const i = p.input, on = (k) => +down.has(k);
  i.steer = (on('arrowright') - on('arrowleft')) * .8; i.weight = on('d') - on('a');
  i.sheet = clamp(i.sheet + (on('arrowup') - on('arrowdown')) * dt * .6);
}
const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});

// ---------- game flow
const newRace = () => { race = new Race({ ...makeRace(course, ...(weather ?? [2, 2]), spreadFor(metres)), theme, boat: kind }, { travel: view.travel, height: view.waves.height, teams }); view.load(race, TEAMS.slice(0, teams).map((t) => t.color)); document.body.style.setProperty('--n', teams); const rows = rowsOf(teams); document.body.style.setProperty('--k', rows[0]); document.body.classList.toggle('rows', rows.length > 1); document.body.classList.toggle('odd', rows.length < 2 && teams % 2 === 1); };
const plans = COURSES.map((_, i) => new Race({ ...makeRace(i, 0, 0), gusts: 0 }, { travel: view.travel, teams: 1 })); // for the little maps
function demo() { theme = lobbyTheme(); course = Math.floor(Math.random() * COURSES.length); const k = 1 + Math.floor(Math.random() * 3); weather = [k, k]; newRace(); race.clock = -8; }
function pickBoat(id) { if (phase !== 'lobby' || id === kind) return; kind = boatClass(id).id; try { localStorage.setItem('tk-boat', kind); } catch { /* storage blocked */ } newRace(); race.clock = -8; paint(); }
function pickCourse(i) { if (phase !== 'intro' || i === course) return; course = i; for (const p of players.values()) p.ready = false; newRace(); paint(); }
function startSpin() {
  if (phase !== 'intro' || spin || hand) return;
  sound.start(); weather = null; dial = [null, null]; spin = new Spin(performance.now()); for (const p of players.values()) p.ready = false; paint();
}
function turnWheels(t) {
  if (spin) {
    if (spin.ticks(t)) sound.tick();
    spin.done ??= [0, 0]; spin.done.forEach((d, i) => { if (!d && spin.stopped(i, t)) { spin.done[i] = 1; sound.wheel(spin.picks[i]); } });
    if (spin.stopped(0, t) && spin.stopped(1, t)) { weather = dial = [...spin.picks]; spin = null; newRace(); paint(); }
  }
  drawWheels(spin, dial, t, hand);
}
// Turn a wheel to what you want: drag it round, or click a field.
document.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest?.('[data-wheel]'); if (!svg || phase !== 'intro' || spin || hand) return; e.preventDefault(); sound.start();
  const i = +svg.dataset.wheel, a = fingerAt(svg, e); hand = { i, id: e.pointerId, last: a, moved: 0, angle: -(dial[i] ?? 0) * 72 };
});
addEventListener('pointermove', (e) => {
  const svg = hand?.id === e.pointerId && document.querySelector(`[data-wheel="${hand.i}"]`); if (!svg) return; // looked up anew: the screen is redrawn when someone joins
  const a = fingerAt(svg, e), d = a - hand.last - 360 * Math.round((a - hand.last) / 360), was = fieldAt(hand.angle);
  hand.last = a; hand.moved += Math.abs(d); hand.angle += d; if (fieldAt(hand.angle) !== was) sound.tick();
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => {
  if (hand?.id !== e.pointerId) return; const { i, angle, moved, last } = hand; hand = null; if (phase !== 'intro') return;
  dial = [...dial]; dial[i] = moved < 6 && n === 'pointerup' ? fieldAt(angle - last - 90) : fieldAt(angle); // a click picks the field under the pointer
  for (const p of players.values()) p.ready = false; if (dial.every((v) => v !== null)) { weather = dial; newRace(); } paint();
});
function go(to) {
  if (to === 'lobby') { round = 0; points = TEAMS.map(() => 0); spin = null; demo(); }
  if (to === 'intro') { theme = nextTheme(); course = [0, 1, 3][round] ?? 0; weather = spin = hand = null; dial = [null, null]; newRace(); }
  for (const p of players.values()) p.ready = false;
  phase = to; document.body.dataset.phase = to; $('count').className = 'hide'; document.body.classList.remove('pre'); last10 = 99; results = 0;
  if (to === 'sail') { sound.start(); buildHuds(); for (const p of players.values()) if (p.input) p.input.front = false; } else sound.quiet();
  paint();
}
function startMatch() { sound.start(); if (!document.fullscreenElement) fullscreen(); round = 0; points = TEAMS.map(() => 0); go('intro'); }
function finishRace() {
  lastResults = race.results(); for (const r of lastResults) points[r.boat] += r.points;
  sound.win(); go(round === ROUNDS - 1 ? 'podium' : 'results');
}
function next() {
  round++;
  if (round === 1) for (const b of boatsNow()) if (seatOf(b, 'helm') && seatOf(b, 'sail')) swapJobs(b);
  go('intro');
}
const standings = () => boatsNow().map((boat) => ({ boat, pts: points[boat], last: lastResults.find((r) => r.boat === boat) })).sort((a, b) => b.pts - a.pts || a.last.place - b.last.place);

function controls() {
  return boatsNow().map((i) => {
    const c = emptyControls(), h = seatOf(i, 'helm'), s = seatOf(i, 'sail'); c.help = help[i];
    if (phase !== 'sail') return c;
    if (here(h)) { c.helm = 'human'; c.steer = h.input.steer; }
    if (here(s)) { c.sail = 'human'; c.sheet = s.input.sheet; c.weight = s.input.weight; c.front = s.input.front; }
    c.shakes = (h?.input.shakes ?? 0) + (s?.input.shakes ?? 0);
    return c;
  });
}
function hint(b) {
  if (b.finish) return null;
  if (b.capsized) return 'shake';
  if (Math.abs(b.heel) > .52) return b.heel > 0 ? 'leanL' : 'leanR';
  if (b.off) return 'off';
  if (race.clock < 0 && race.fromStart(b)[0] > 0) return 'over';
  if (b.early && race.clock > 0) return 'early';
  if (race.danger(b)) return 'giveway';
  if (race.t - (b.wrongAt ?? -9) < 4) return 'around';
  if (Math.abs(b.rel) * DEG < 34 && b.v < 2.6) return 'irons';
  if (b.kite < -.05) return 'front';
  if (b.shadow && race.clock > 0) return 'shadow';
  return b.drive > .88 ? 'ok' : b.luff > .45 ? 'flap' : b.good > .85 && b.level < .5 ? 'level' : null;
}
function onEvent(e) {
  if (e.type === 'capsize') view.splash(e.boat);
  if (phase !== 'sail') return;
  if (e.type === 'gust') sound.whoosh(1.4, 1); if (e.flying || e.type === 'clean') { flash[e.boat] = performance.now() + 1500; sour[e.boat] = false; praise[e.boat] = e.type === 'clean' ? L('Clean turn! Boost', 'Saubere Kurve! Schub') : race.kind.fly < .3 ? L('Full speed gate! Boost', 'Tor in voller Fahrt! Schub') : L('Flying gate! Boost', 'Tor im Flug! Schub'); }
  if (e.type === 'clean') sound.clean();
  if (e.type === 'crash') { flash[e.boat] = performance.now() + 1500; sour[e.boat] = true; praise[e.boat] = CRASH; view.slam(e.boat, 1); }
  const tell = (i, text, secs, bad) => { flash[i] = performance.now() + secs * 1000; praise[i] = text; sour[i] = bad; };
  if (e.type === 'smash') { sound.smash(); view.slam(e.boat, 1); view.slam(e.other, 1); why[e.boat] = `${HINTS.fault} ${RULES[e.rule]}`; tell(e.other, L(`You had right of way! ${TEAMS[e.boat].name} is at fault`, `Ihr hattet Vorfahrt! ${TEAMS[e.boat].name} ist schuld`), 3.5); }
  if (e.type === 'shift' && e.big) race.boats.forEach((b, i) => { if (!b.finish && !b.capsized) tell(i, e.left ? L('◀ Big wind shift to the left!', '◀ Großer Winddreher nach links!') : L('Big wind shift to the right! ▶', 'Großer Winddreher nach rechts! ▶'), 2.5, false); });
  if (e.type === 'post') { sound.smash(); view.slam(e.boat, 1); why[e.boat] = HINTS.post; }
  if (e.type === 'back') { sound.gate(false); tell(e.boat, L('Good, now start again!', 'Gut, jetzt neu starten!'), 2.5); }
  if (e.type === 'wrong' || e.type === 'undo') { sound.oops(); tell(e.boat, e.type === 'undo' ? L('Back through the gate: it no longer counts. Go around the outside!', 'Zurück durchs Tor: Es zählt nicht mehr. Außen herum!') : L('Wrong way through! Go around the outside', 'Falsche Richtung! Außen um das Tor herum'), 4, true); }
  if (e.type === 'fill') sound.fill(e.boat, teams); if (e.type === 'foil') sound.takeoff(e.boat, teams); else if (e.type === 'drop') sound.whoosh(.7, -1);
  if (e.type === 'gun') sound.horn(); else if (e.type === 'gate' || e.type === 'started') sound.gate(e.flying); else if (e.type === 'finish') sound.win();
  else if ((e.type === 'capsize' && !race.boats[e.boat].smashed) || e.type === 'early') sound.oops(); else if (e.type === 'bump' || e.type === 'gybe') sound.bump();
  if (e.type === 'over') results = performance.now() + 3500;
}

// ---------- on-screen gauges
view.onSlam = (i, k) => { if (phase === 'sail') sound.slam(k, i, teams); };
let huds = [], last10 = 99; const flash = [], praise = [], sour = [], why = [];  const CRASH = L('The foils let go!', 'Foils abgerissen!');
function buildHuds() {
  $('huds').innerHTML = TEAMS.slice(0, teams).map((t, i) => `<div class="hud" style="--team:${t.color};--on:${t.on};--span:${6 / rowsOf(teams)[i < rowsOf(teams)[0] ? 0 : 1]}">
    <canvas class="strip"></canvas>
    <div class="place"><b></b><span>${esc(crewNames(i))}</span></div>
    <div class="next"><span></span></div><div class="then"><span></span></div>
    <svg class="dial" viewBox="0 0 100 100"><circle class="rim" cx="50" cy="50" r="47"/><path class="nogo" d="M50 50 21 13A47 47 0 0 1 79 13Z"/><g><path class="arrow" d="M50 33 34 10 45 14 45 -8 55 -8 55 14 66 10Z"/></g><path class="hull" d="M50 28Q63 50 58 76L42 76Q37 50 50 28Z"/><path class="boom" d="M50 42V74"/></svg>
    <div class="wind"><b></b><i class="turn"></i><div class="swing"><i></i></div></div>
    <canvas class="map"></canvas><p class="say"><span></span><i></i></p>
    <div class="tag after"></div><div class="tag next1"><b></b><span></span></div><div class="boost"><span class="gust">${L('Gust!', 'Böe!')}</span><span>${race.kind.fly < .3 ? L('Planing', 'Gleiten') : L('Foils', 'Foils')}</span><span>${L('Level', 'Aufrecht')}</span><span${race.kind.front ? '' : ' hidden'}>${L('Front sail', 'Vorsegel')}</span></div>
    <div class="trim"><em style="font-style:normal"></em><b></b><div class="gauge"><i></i></div></div></div>`).join('');
  huds = [...$('huds').children].map((e) => { const q = (s) => e.querySelector(s);
    return { place: q('.place b'), crew: q('.place span'), dist: q('.next span'), next: q('.next'), strip: q('.strip'), dial: q('.dial g'), wind: q('.wind b'), turn: q('.turn'), swing: q('.swing i'), nogo: q('.nogo'), boom: q('.boom'), then: q('.then'), thenT: q('.then span'), after: q('.after'), tag: q('.next1'), tagN: q('.next1 b'), tagD: q('.next1 span'), gust: q('.gust'), boost: [...e.querySelectorAll('.boost span:not(.gust)')], map: q('.map'), say: q('.say'), text: q('.say span'), bar: q('.say i'), trim: q('.trim em'), kn: q('.trim b'), gauge: q('.gauge'), mark: q('.gauge i') }; });
}
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
function hud(t) {
  race.boats.forEach((b, i) => {
    const h = huds[i], g = race.gates[b.gate], hi = hint(b), sailor = help[i] === 'sailor';
    set(h.place, ordinal(b.finish || b.place));
    const gone = ['helm', 'sail'].map((r) => seatOf(i, r)).filter((p) => p && !here(p)).map((p) => p.name).join(' & '); set(h.crew, gone ? `${gone}: ${L('phone away', 'Handy weg')}` : crewNames(i)); h.crew.parentNode.classList.toggle('gone', !!gone);
    h.dial.setAttribute('transform', `rotate(${-b.awa * DEG} 50 50)`); h.nogo.setAttribute('transform', `rotate(${-b.rel * DEG} 50 50)`);
    h.next.hidden = !g;
    const bend = race.bend(b), n = race.gates[b.gate + 1], spot = view.after(i); h.then.hidden = bend === null; h.after.hidden = !n || !spot || race.clock < 0;
    if (n) { const deg = bend * DEG, name = n.finish ? L('Finish', 'Ziel') : `${L('Gate', 'Tor')} ${b.gate + 1}`;
      set(h.thenT, `${L('then', 'danach')} ${name} · ${Math.abs(deg) < 20 ? L('straight on', 'geradeaus') : Math.abs(deg) > 125 ? (deg > 0 ? L('sharp right', 'scharf rechts') : L('sharp left', 'scharf links')) : deg > 0 ? L('right', 'rechts') : L('left', 'links')}`);
      if (spot) { h.after.style.left = `${clamp(spot.x, .12, .68) * 100}%`; h.after.style.top = `${clamp(spot.y, .4, .46) * 100}%`; set(h.after, name); } }
    if (g) {
      const dist = Math.round(Math.hypot(b.x - g.x, b.z - g.z) / 5) * 5, name = g.start ? L('Start', 'Start') : g.finish ? L('Finish', 'Ziel') : `${L('Gate', 'Tor')} ${b.gate}/${race.gates.length - 1}`;
      set(h.dist, race.clock < 0 ? lineTiming(b) : `${name} · ${dist} m`);
      const tag = view.tag(i); h.tag.hidden = !tag;
      if (tag) { h.tag.className = `tag next1${tag.seen ? '' : tag.side > 0 ? ' right' : ' left'}${g.finish ? ' gold' : ''}`; h.tag.style.left = tag.seen ? `${clamp(tag.x, .17, .54) * 100}%` : ''; h.tag.style.top = tag.seen ? `${clamp(tag.y, .31, .34) * 100}%` : '';
        set(h.tagN, tag.seen ? name : tag.side > 0 ? `${name} ▶` : `◀ ${name}`); set(h.tagD, `${dist} m${!g.start && race.past(g, b.x, b.z) > 2 ? ` · ${L('go around', 'außen herum')}` : ''}`); }
    }
    h.v = (h.v ?? b.v) + (b.v - (h.v ?? b.v)) * .15; set(h.kn, `${Math.round(race.knots({ ...b, v: h.v }))} kn`);
    h.w = (h.w ?? b.wind) + (b.wind - (h.w ?? b.wind)) * .06; set(h.wind, `${Math.round(race.windKnots({ wind: h.w }))} kn`); // the wind at this boat: more in a gust, less in dirty air
    const turn = race.turning ?? 0; h.swing.style.left = `${50 - race.shift / SWING * 50}%`; h.turn.className = `turn${turn ? ' on' : ''}`; set(h.turn, turn > 0 ? L('◀ turns left', '◀ dreht links') : turn < 0 ? L('turns right ▶', 'dreht rechts ▶') : L('Wind', 'Wind')); h.mark.style.width = `${clamp(b.drive, .03, 1) * 100}%`; h.mark.style.background = b.drive > .85 ? '#3d7a5c' : b.drive > .45 ? '#e0a030' : '#cf3f2a';
    h.boom.setAttribute('transform', `rotate(${-b.boom * b.swing * DEG} 50 42)`);
    h.gust.hidden = !b.inGust; h.boost[0].style.setProperty('--lift', `${Math.min(1, b.foil / race.kind.fly) * 100}%`); h.boost[0].className = b.edge > .3 ? 'edge' : ''; h.boost[1].className = b.level > .6 ? 'on' : ''; h.boost[2].className = b.front > .05 && b.kite > .05 ? 'on' : b.front > .05 ? 'bad' : '';
    const big = b.finish ? `${ordinal(b.finish)} · ${time(b.time)}` : flash[i] > t && hi !== 'shake' ? praise[i] : hi === 'shake' && b.smashed ? why[i] ?? HINTS.shake : ['shake', 'leanL', 'leanR', 'off', 'over', 'early', 'giveway', 'around', 'irons', 'front'].includes(hi) ? HINTS[hi] : !sailor && b.zigzag && b.gate > 0 && b.gate < 2 && race.clock > 0 && race.clock < 25 ? HINTS.zigzag : '';
    h.say.hidden = !big; set(h.text, big); if (big) h.after.hidden = true; h.say.classList.toggle('calm', !!b.finish || (flash[i] > t && big === praise[i] && !sour[i]) || big === HINTS.zigzag);
    h.bar.hidden = !b.capsized; h.bar.style.setProperty('--p', `${clamp(b.righting) * 100}%`);
    set(h.trim, ['flap', 'ok', 'level', 'shadow'].includes(hi) ? HINTS[hi] : L('Sail power', 'Segelkraft'));
  });
  if (t - (hud.map ?? 0) > 30) { hud.map = t; huds.forEach((h, i) => { drawStrip(h.strip, race, i); drawRadar(h, race, i); }); }
  const c = $('count'), left = Math.ceil(-race.clock), pre = race.clock < 0;
  document.body.classList.toggle('pre', pre);
  if (pre) {
    if (left !== last10 && (left <= 10 || left === 20 || left === 30)) sound.beep(left <= 3 || left > 10);
    last10 = left; c.className = left <= 10 ? 'big' : 'hide'; set(c.firstElementChild, String(left));
    set($('clock'), time(left)); $('fuse').style.transform = `scaleX(${clamp(-race.clock / race.cfg.countdown)})`;
  } else {
    const end = Math.min(race.endAt, race.endAt1 ?? Infinity); c.className = race.clock < 1.8 ? 'big go' : '';
    set(c.firstElementChild, race.clock < 1.8 ? L('GO!', 'LOS!') : race.over ? L('Race over', 'Rennen vorbei') : end < Infinity ? `${L('Ends in', 'Endet in')} ${Math.max(0, Math.ceil(end - race.clock))} s` : time(race.clock));
  }
  sound.wind(race.cfg.wind / 14 + .1 * Math.sin(race.t * .4));
  sound.boats(race.boats.map((b) => ({ speed: b.capsized ? 0 : Math.max(0, b.v), turn: Math.abs(b.steer), drive: b.capsized ? 0 : b.drive, foil: b.foil, edge: b.capsized ? 0 : b.edge, wind: b.wind, gust: b.inGust, flap: b.capsized ? 0 : Math.max(b.luff > .3 ? b.luff : 0, b.kite < -.02 ? b.front : 0) })));
}
// Before the start: would this boat reach the line on time at its present speed?
function lineTiming(b) {
  const u = race.fromStart(b)[0], closing = b.v * Math.cos(wrap(b.h - race.gates[0].heading));
  if (u > 0) return L('Over the line!', 'Über der Linie!');
  if (closing < 1) return `${L('Line', 'Linie')} · ${Math.round(-u)} m`;
  const diff = Math.round(-race.clock - -u / closing);
  return Math.abs(diff) <= 1 ? L('On time for the line!', 'Genau pünktlich!') : diff > 0 ? L(`${diff} s too early`, `${diff} s zu früh`) : L(`${-diff} s too late`, `${-diff} s zu spät`);
}
// The whole course from above, wind from the top: for picking a course.
function drawMap(cv, r) {
  const w = cv.width = cv.clientWidth * 2, h = cv.height = cv.clientHeight * 2, x = cv.getContext('2d'), [u0, u1, c0, c1] = r.cfg.bounds;
  const k = Math.min(w / (c1 - c0 + 30), h / (u1 - u0 + 30)), P = (u, c) => [w / 2 + (c - (c0 + c1) / 2) * k, h / 2 - (u - (u0 + u1) / 2) * k];
  x.fillStyle = '#86adb5'; x.fillRect(...P(u1, c0), (c1 - c0) * k, (u1 - u0) * k);
  x.strokeStyle = '#14243d'; x.lineWidth = w * .025; for (const g of r.gates) { x.beginPath(); for (const p of g.posts) x.lineTo(...P(...r.course(...p))); x.stroke(); }
  x.strokeStyle = '#cf3f2a'; x.lineWidth = w * .014; x.setLineDash([w * .03, w * .025]); x.beginPath(); r.gates.forEach((g, i) => x[i ? 'lineTo' : 'moveTo'](...P(g.u, g.c + (i % 2 ? 7 : -7)))); x.stroke();
}
// The compass at the top of each picture: all around the boat laid out flat. The bow is in the middle, abeam a quarter to either side, astern at the ends.
// It says where things are, never when to turn. Red: too close to the wind.
function drawStrip(cv, r, me) {
  const w = Math.round(cv.clientWidth * 2), h = Math.round(cv.clientHeight * 2), b = view.see(me); if (!w || !h || b.x === undefined) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const x = cv.getContext('2d'), at = (a) => (.5 - wrap(a) / (2 * Math.PI)) * w, to = (q) => at(r.headingTo(b, q.x, q.z) - b.h), g = r.gates[b.gate], n = r.gates[b.gate + 1], mid = h * .5, wind = at(r.windHeading - b.h), no = 42 / 360 * w;
  x.fillStyle = '#efe5c9'; x.fillRect(0, 0, w, h); x.fillStyle = '#cf3f2a44'; for (const k of [-w, 0, w]) x.fillRect(wind - no + k, 0, no * 2, h);
  x.fillStyle = '#14243d'; for (let i = 1; i < 8; i++) { const l = i % 2 ? .22 : .42; x.fillRect(i / 8 * w - h * .02, h * (1 - l), h * .04, h * l); }
  const arrow = (px, s, colour, down) => { x.beginPath(); x.moveTo(px - s, down ? 0 : h); x.lineTo(px + s, down ? 0 : h); x.lineTo(px, down ? s * 1.3 : h - s * 1.3); x.closePath(); x.fillStyle = colour; x.fill(); };
  arrow(wind, h * .3, '#cf3f2a', true); arrow(w / 2, h * .36, '#14243d', false);
  const dot = (px, s, colour, text) => { px = clamp(px, s, w - s); x.beginPath(); x.arc(px, mid, s, 0, 7); x.fillStyle = colour; x.fill(); x.strokeStyle = text ? '#fffaf0' : '#14243d'; x.lineWidth = h * .05; x.stroke();
    if (text) { x.fillStyle = '#fff'; x.font = `800 ${s * 1.45}px "Shippori Mincho B1",Georgia,serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, px, mid + s * .06); } };
  for (const o of r.boats) if (o.i !== me && !o.finish) { const q = view.see(o.i); if (q.x !== undefined) dot(to(q), h * .14, TEAMS[o.i].color); }
  const name = (q, i) => (q.finish ? '⚑' : q.start ? 'S' : String(i)); if (n) dot(to(n), h * .27, '#d9743f', name(n, b.gate + 1)); if (g) dot(to(g), h * .42, '#cf3f2a', name(g, b.gate));
}
// The round map in a race. It never turns: the top gate is at the top, the bottom gate at the bottom, so the wind comes from above.
// It shows your boat and the next gate, as close as the two allow, with some water around them for the gusts.
function drawRadar(ui, r, me) {
  const cv = ui.map, b = view.see(me), size = Math.round(cv.clientWidth * 2); if (!size || b.x === undefined) return;
  if (cv.width !== size) cv.width = cv.height = size;
  const x = cv.getContext('2d'), m = size * clamp(Math.pow(230 / cv.clientWidth, .75), .85, 1.6), R = size / 2, g = r.gates[b.gate], n = r.gates[b.gate + 1], from = r.gates[b.gate - 1], sn = Math.sin(r.upHeading), cs = Math.cos(r.upHeading);
  // m sizes the symbols: on a small map they take up a larger share, so that they stay readable
  const to = g ?? r.gates.at(-1), want = { x: (b.x + to.x) / 2, z: (b.z + to.z) / 2, range: Math.max(130, Math.hypot(b.x - to.x, b.z - to.z) * .58 + 40) };
  if (ui.was !== r) { ui.was = r; ui.mid = { x: want.x, z: want.z }; ui.range = want.range; }
  const now = performance.now(), ease = 1 - Math.exp((ui.at ?? now) / 500 - now / 500); ui.at = now;
  const all = ui.mid; for (const q of ['x', 'z']) all[q] += (want[q] - all[q]) * ease; // glides over to the next gate
  ui.range = Math.max(ui.range + (want.range - ui.range) * ease, Math.hypot(b.x - all.x, b.z - all.z) + 25);
  const k = R / ui.range, P = (px, pz) => { const dx = px - all.x, dz = pz - all.z; return [R + (dx * cs - dz * sn) * k, R + (dx * sn + dz * cs) * k]; }, [bx, by] = P(b.x, b.z);
  const shape = (pts, fill) => { x.beginPath(); for (const p of pts) x.lineTo(...P(...p)); x.closePath(); x.fillStyle = fill; x.fill(); };
  const gate = (q, colour, lw) => { let [p, o] = q.posts.map((v) => P(...v)); const mx = (p[0] + o[0]) / 2, my = (p[1] + o[1]) / 2, half = Math.hypot(p[0] - o[0], p[1] - o[1]) / 2, grow = Math.max(1, m * .034 / half);
    [p, o] = [p, o].map(([a, c]) => [mx + (a - mx) * grow, my + (c - my) * grow]);
    for (const [c, l] of [['#14243d', lw + m * .01], [colour, lw]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(...p); x.lineTo(...o); x.stroke(); } };
  // a small arrowhead in the opening: this way through
  const enter = (q, colour) => { const [px, py] = P(q.x, q.z), nx = q.normal[0] * cs - q.normal[1] * sn, ny = q.normal[0] * sn + q.normal[1] * cs, s = m * .03; if (Math.hypot(px - R, py - R) > R * .95) return; x.beginPath(); for (const [f, c] of [[1.5, 0], [-.7, 1], [-.7, -1]]) x.lineTo(px + (nx * f - ny * c) * s, py + (ny * f + nx * c) * s); x.closePath(); x.fillStyle = colour; x.fill(); x.strokeStyle = '#fffaf0'; x.lineWidth = m * .007; x.stroke(); };
  // the number stands beside its gate, on the far side from your boat; a gate beyond the map is an arrow at the rim
  const label = (q, i, colour, s) => { let [px, py] = P(q.x, q.z); const d = Math.hypot(px - bx, py - by) || 1, ux = (px - bx) / d, uy = (py - by) / d, w = (bx - R) * ux + (by - R) * uy, edge = -w + Math.sqrt(Math.max(0, w * w + (R - m * .02) ** 2 - (bx - R) ** 2 - (by - R) ** 2)); // edge: how far the rim is that way
    if (d > edge) { const big = s / m * 1.9; x.beginPath(); for (const [f, c] of [[0, 0], [-big, big * .72], [-big * .72, 0], [-big, -big * .72]]) x.lineTo(bx + ux * (edge + f * m) - uy * c * m, by + uy * (edge + f * m) + ux * c * m); x.closePath(); x.fillStyle = colour; x.fill(); x.strokeStyle = '#fffaf0'; x.lineWidth = m * .008; x.stroke(); }
    const at = d > edge ? edge - s * 2.9 : d > edge - s * 1.6 ? d - s * 1.5 : d + s * 1.15; px = bx + ux * at; py = by + uy * at;
    x.font = `800 ${s * 1.5}px "Shippori Mincho B1",Georgia,serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const text = q.start ? L('Start', 'Start') : q.finish ? L('Finish', 'Ziel') : i;
    x.strokeStyle = '#fffaf0'; x.lineWidth = s * .5; x.strokeText(text, px, py); x.fillStyle = colour; x.fillText(text, px, py); };
  x.setLineDash([]); x.lineCap = 'round'; x.fillStyle = '#6d929b'; x.fillRect(0, 0, size, size);
  const [u0, u1, c0, c1] = r.cfg.bounds; shape([[u0, c0], [u0, c1], [u1, c1], [u1, c0]].map((p) => r.world(...p)), '#b5d0cf');
  if (r.clock < 0) { const s = r.gates[0], at = (a, c) => [s.normal[0] * a + s.side[0] * c, s.normal[1] * a + s.side[1] * c].map((v, i) => v + (i ? s.z : s.x)); shape([at(0, -90), at(0, 90), at(-120, 90), at(-120, -90)], '#7fb48c'); }
  const down = Math.atan2(r.to[1], r.to[0]); // gusts, in the shape they have on the water; the darker, the stronger
  for (const q of r.gusts) { if (Math.hypot(q.x - all.x, q.z - all.z) - q.r * 1.8 > ui.range) continue;
    const force = gustForce(q), ring = (part) => { x.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI, l = gustReach(q, a) * part * .92, u = Math.cos(a) * l * q.long, v = Math.sin(a) * l; x.lineTo(...P(q.x + Math.cos(down) * u - Math.sin(down) * v, q.z + Math.sin(down) * u + Math.cos(down) * v)); } x.closePath(); };
    for (const part of [1, .62]) { ring(part); x.globalAlpha = force * Math.min(.75, q.k * .95); x.fillStyle = '#17497a'; x.fill(); } }
  // the wind itself: small arrows that run across the course the way it blows right now
  { const wx = Math.sin(r.windHeading), wz = Math.cos(r.windHeading), L2 = ui.range * 2.1, z = m * .024; x.strokeStyle = '#fffaf0'; x.lineWidth = m * .009; x.globalAlpha = .75; x.lineJoin = 'round';
    for (let i = 0; i < 16; i++) { const a = (((i * .618 + r.t * .05) % 1) - .5) * L2, c = ((i + .5) / 16 - .5) * L2, [px, py] = P(all.x + wx * a - wz * c, all.z + wz * a + wx * c), nx = wx * cs - wz * sn, ny = wx * sn + wz * cs;
      x.beginPath(); for (const [f, k2] of [[-3.4, 0], [0, 0], [-1, .8], [0, 0], [-1, -.8]]) x.lineTo(px + (nx * f - ny * k2) * z, py + (ny * f + nx * k2) * z); x.stroke(); } x.globalAlpha = 1; }
  // the dirty air behind every sail: stay out of the others', put yours on them
  x.globalAlpha = .55; for (const o of r.boats) { if (o.capsized || o.finish) continue; const q = o.i === me ? b : view.see(o.i); if (q.x === undefined) continue; const [ax, az] = r.dirty(o), p = (l, c) => [q.x + ax * l - az * c, q.z + az * l + ax * c]; shape([p(0, 2.5), p(SHADOW * .8, 12), p(SHADOW * .8, -12), p(0, -2.5)], '#f3dfb0'); } x.globalAlpha = 1;
  r.gates.forEach((q, i) => { if (i > b.gate + 1 && !(g && q.x === g.x && q.z === g.z) && !(q.x === n.x && q.z === n.z)) { const [p, o] = q.posts.map((v) => P(...v)); x.strokeStyle = '#5f7c84'; x.lineWidth = m * .012; x.beginPath(); x.moveTo(...p); x.lineTo(...o); x.stroke(); } });
  if (g) {
    const way = r.track({ ...r.boats[me], x: b.x, z: b.z }), line = (pts) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...P(...p))); x.stroke(); };
    if (n) { x.strokeStyle = '#c26a3c'; x.lineWidth = m * .007; x.setLineDash([m * .012, m * .02]); x.lineJoin = 'round'; line(way.then); }
    x.setLineDash([m * .026, m * .026]); for (const [c, l] of [['#fffaf0', .022], ['#cf3f2a', .012]]) { x.strokeStyle = c; x.lineWidth = m * l; line(way.now); } x.setLineDash([]); // to the next gate, around a post where the gate has to be entered from the other side; how to get there is up to you
    if (n) { gate(n, n.finish ? '#e0a030' : '#e07a4a', m * .012); label(n, b.gate + 1, n.finish ? '#9a6a10' : '#b8531f', m * .034); }
    gate(g, g.finish ? '#e0a030' : '#cf3f2a', m * .018); enter(g, g.finish ? '#e0a030' : '#cf3f2a'); label(g, b.gate, g.finish ? '#9a6a10' : '#cf3f2a', m * .046);
  }
  for (const o of r.boats) if (o.i !== me) { const q = view.see(o.i); x.beginPath(); x.arc(...P(q.x, q.z), m * .016, 0, 7); x.fillStyle = TEAMS[o.i].color; x.fill(); x.strokeStyle = '#efe5c9'; x.lineWidth = m * .006; x.stroke(); }
  const s = m * .03; x.save(); x.translate(bx, by); x.rotate(r.upHeading - b.h); // your boat, always in view, turned the way it sails
  x.beginPath(); x.moveTo(0, -s * 1.5); x.quadraticCurveTo(s * 1.1, 0, s * .6, s); x.lineTo(-s * .6, s); x.quadraticCurveTo(-s * 1.1, 0, 0, -s * 1.5); x.restore();
  x.fillStyle = TEAMS[me].color; x.fill(); // smaller than life on the water, so that the course stays readable
  x.strokeStyle = '#efe5c9'; x.lineWidth = m * .009; x.stroke();
}

// ---------- lobby, intro and results
const chip = (p) => `<button type="button" draggable="true" class="chip${picked === p.id ? ' sel' : ''}${here(p) ? '' : ' away'}" data-player="${esc(p.id)}">${esc(p.name)}${p.ready ? ' ✓' : ''}</button>${here(p) ? '' : `<button type="button" class="x" data-drop="${esc(p.id)}" aria-label="${L('Remove', 'Entfernen')} ${esc(p.name)}">×</button>`}`;
const joinUrl = () => { const u = new URL('../play/', location.href); u.search = location.search; u.hash = code; return u.href; };
let sliding = false; // the slider is being dragged: rebuild the panel once it is let go
function paint() {
  if (phase === 'sail' || (sliding && phase === 'lobby') || hand) return;
  const focused = document.activeElement?.id === 'spread';
  const pool = [...players.values()].filter((p) => !p.seat), n = players.size;
  $('boats').innerHTML = TEAMS.slice(0, teams).map((t, i) => `<div class="boat" style="--team:${t.color}"><div class="card"><h2>${t.name}
    <button type="button" data-help="${i}" title="${L('How much the boat helps', 'Wie viel das Boot hilft')}">${help[i] === 'sailor' ? L('Sailor: no help', 'Segler: ohne Hilfe') : L('Relaxed: with help', 'Entspannt: mit Hilfe')}</button></h2>
    ${['helm', 'sail'].map((r) => { const p = seatOf(i, r); return `<div class="seat${p ? ' full' : ''}" data-boat="${i}" data-role="${r}"><b>${ROLES[r]}</b>${p ? chip(p) : `<em>${L('Computer', 'Computer')}</em>`}</div>`; }).join('')}</div></div>`).join('');
  const el = $('panel');
  if (phase === 'lobby') {
    let qr = ''; if (code) { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    el.innerHTML = `<div id="qr">${qr}</div><div><h1>TK Racing</h1><p>${L('Scan with your phone, or enter this code:', 'Mit dem Handy scannen oder Code eingeben:')}</p>
      <p class="code">${code || '····'}</p>${online ? '' : `<p class="warn">${L('Connecting to the internet…', 'Verbinde mit dem Internet…')}</p>`}
      <div class="pool" data-pool>${pool.map(chip).join('') || `<span class="hint">${n ? L('Drag names onto a seat, or click a name and then a seat.', 'Namen auf einen Platz ziehen, oder Name und dann Platz anklicken.') : L('Nobody here yet. Empty seats are played by the computer.', 'Noch niemand da. Leere Plätze spielt der Computer.')}</span>`}</div>
      <h2 class="pickboat">${L('Boat for everyone', 'Boot für alle')}</h2><div class="kinds">${BOATS.map((b) => `<button type="button" data-kind="${b.id}" aria-pressed="${b.id === kind}"><b>${BOAT_TEXT[b.id][0]}</b><small>${BOAT_TEXT[b.id][1]}</small></button>`).join('')}</div></div>
      <div class="acts"><button type="button" class="go" data-act="start">${L('Start the match', 'Los geht’s')}</button>
      <div class="count"><button type="button" data-teams="-1" aria-label="${L('Fewer boats', 'Weniger Boote')}" ${teams === 1 ? 'disabled' : ''}>−</button><b>${teams} ${teams === 1 ? L('boat', 'Boot') : L('boats', 'Boote')}</b><button type="button" data-teams="1" aria-label="${L('More boats', 'Mehr Boote')}" ${teams === MAX ? 'disabled' : ''}>+</button></div><button type="button" data-act="shuffle">${L('Shuffle teams', 'Teams mischen')}</button>
      <label class="spread"><span>${spreadText()}</span><input type="range" id="spread" min="${DISTANCE.min}" max="${DISTANCE.max}" step="${DISTANCE.step}" value="${metres}"></label>
      <button type="button" data-act="view">${view.glance ? L('View: turns to the gate', 'Blick: dreht sich zum Tor') : L('View: straight ahead', 'Blick: geradeaus')}</button>
      <button type="button" data-act="keys">${players.has(KEYS) ? L('Remove keyboard', 'Tastatur entfernen') : L('Add keyboard player', 'Tastatur mitspielen')}</button><small>F ${L('full screen', 'Vollbild')} · M ${L('sound', 'Ton')} · V ${L('view', 'Blick')}</small></div>`;
    if (focused) $('spread').focus();
  } else if (phase === 'intro') {
    const s = seated(), k = s.filter((p) => p.ready || p.id === KEYS).length;
    el.innerHTML = `<header><h1>${L('Race', 'Rennen')} ${round + 1} / ${ROUNDS} · <span class="place">${THEME_TEXT[theme]}</span></h1><button type="button" data-act="lobby">${L('Back to lobby', 'Zur Lobby')}</button></header>
      <div class="two"><div><h2>${L('1. Pick a course', '1. Kurs wählen')}</h2><div class="courses">${COURSES.map((c, i) => `<button type="button" data-course="${i}" aria-pressed="${i === course}"><canvas></canvas><b>${COURSE_TEXT[c.id][0]}</b><small>${COURSE_TEXT[c.id][1]}</small></button>`).join('')}</div></div>
      <div><h2>${L('2. Weather: spin, or turn a wheel by hand', '2. Wetter: drehen oder von Hand einstellen')}</h2><div class="wheels">${wheelsHtml()}</div></div></div>
      <div class="row">${weather ? `<button type="button" class="go" data-act="sail">${L('Start now', 'Jetzt starten')}</button><button type="button" data-act="spin">${L('Spin again', 'Nochmal drehen')}</button><p>${L('Tap “Ready” on your phone. The race starts when everyone is ready.', 'Tippt auf dem Handy auf „Bereit“. Wenn alle bereit sind, geht es los.')} <b>${k}/${s.length}</b></p>`
        : `<button type="button" class="go" data-act="spin" ${spin ? 'disabled' : ''}>${spin ? L('Spinning…', 'Dreht …') : L('Spin the wheels!', 'Räder drehen!')}</button><p>${L('Anyone can spin, on the phone too. Or turn the wheels by hand to what you like.', 'Jeder kann drehen, auch auf dem Handy. Oder dreht die Räder von Hand, wohin ihr wollt.')}</p>`}</div>`;
    el.querySelectorAll('[data-course] canvas').forEach((cv, i) => drawMap(cv, plans[i], null)); drawWheels(spin, dial, performance.now(), hand);
  } else {
    const pod = phase === 'podium', list = standings();
    el.innerHTML = `<h1>${pod ? L(`${TEAMS[list[0].boat].name} wins!`, `${TEAMS[list[0].boat].name} gewinnt!`) : `${L('After race', 'Nach Rennen')} ${round + 1}`}</h1>
      <ol>${list.map((r, i) => `<li style="--team:${TEAMS[r.boat].color};--on:${TEAMS[r.boat].on}"><b>${i + 1}</b><span>${TEAMS[r.boat].name} · ${esc(crewNames(r.boat))}</span><span>+${r.last.points} (${r.last.time ? time(r.last.time) : '–'})</span><strong>${r.pts} ${r.pts === 1 ? L('point', 'Punkt') : L('points', 'Punkte')}</strong></li>`).join('')}</ol>
      <div class="row">${pod ? `<button type="button" class="go" data-act="lobby">${L('Play again', 'Nochmal')}</button>` : `<button type="button" class="go" data-act="next">${L('Next race', 'Nächstes Rennen')}</button><span class="hint">${round === 0 ? L('Partners now swap jobs.', 'Partner tauschen jetzt die Aufgaben.') : L('You can swap jobs on your phone.', 'Ihr könnt am Handy die Aufgaben tauschen.')}</span>`}</div>`;
  }
}
document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act, h = e.target.closest('[data-help]'), c = e.target.closest('[data-player]'), seat = e.target.closest('[data-boat]');
  const plus = e.target.closest('[data-teams]'), gone = e.target.closest('[data-drop]');
  const k1 = e.target.closest('[data-kind]'); if (k1) return pickBoat(k1.dataset.kind);
  const c1 = e.target.closest('[data-course]'); if (c1) return pickCourse(+c1.dataset.course);
  if (act === 'spin') return startSpin();
  if (plus) { autoTeams = false; setTeams(teams + +plus.dataset.teams); paint(); }
  else if (gone) drop(gone.dataset.drop);
  else if (act === 'view') switchView(); else if (act === 'start') startMatch(); else if (act === 'shuffle') shuffle(); else if (act === 'lobby' || act === 'sail') go(act); else if (act === 'next') next();
  else if (act === 'keys') { if (players.has(KEYS)) players.delete(KEYS); else players.set(KEYS, { id: KEYS, name: L('Keyboard', 'Tastatur'), last: 0, input: freshInput(), seat: null });
    fitTeams(); const k = players.get(KEYS); if (k) k.seat ??= freeSeat(); paint(); }
  else if (h) { const i = +h.dataset.help; help[i] = help[i] === 'sailor' ? 'relaxed' : 'sailor'; paint(); }
  else if (picked && (seat || e.target.closest('[data-pool]'))) { const p = players.get(picked); picked = null; if (p) sit(p, seat ? { boat: +seat.dataset.boat, role: seat.dataset.role } : null); }
  else if (c) { picked = c.dataset.player; paint(); }
  else if (picked) { picked = null; paint(); }
});
// moving the slider only changes the number; the water behind it follows once you let go
document.addEventListener('input', (e) => { if (e.target.id !== 'spread') return; metres = num(+e.target.value, DISTANCE.min, DISTANCE.max, DISTANCE.usual); e.target.previousElementSibling.textContent = spreadText(); try { localStorage.setItem('tk-metres', metres); } catch { /* storage blocked */ } });
document.addEventListener('pointerdown', (e) => { sliding = e.target.id === 'spread'; });
for (const up of ['pointerup', 'pointercancel']) document.addEventListener(up, () => { if (sliding) { sliding = false; setTimeout(paint); } });
document.addEventListener('change', (e) => { if (e.target.id === 'spread' && phase === 'lobby') { newRace(); race.clock = -8; } });
const dropOf = (e) => e.target.closest?.('[data-boat],[data-pool]');
document.addEventListener('dragstart', (e) => { const c = e.target.closest?.('[data-player]'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.player); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', (e) => { const d = dropOf(e); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', (e) => dropOf(e)?.classList.remove('over'));
document.addEventListener('drop', (e) => { const d = dropOf(e), p = players.get(e.dataTransfer.getData('text/plain')); if (d && p) { e.preventDefault(); sit(p, d.dataset.boat ? { boat: +d.dataset.boat, role: d.dataset.role } : null); } });

$('stay').textContent = L('to the start. Stay in the green box, behind the red line', 'bis zum Start. Bleibt im grünen Feld, hinter der roten Linie');
// ---------- main loop
let before = 0, owed = 0;
function advance(dt) {
  owed = Math.min(owed + dt, .2);
  readKeys(dt);
  const c = controls(), moving = phase === 'sail' || phase === 'lobby';
  while (owed >= STEP) { owed -= STEP; if (moving) race.step(STEP, c); else { race.remember(); race.t += STEP; } race.takeEvents().forEach(onEvent); }
  view.update(dt, owed / STEP);
}
view.renderer.setAnimationLoop((t) => {
  const ms = t - before, dt = Math.min(ms / 1000, .1); before = t;
  advance(dt); view.draw(ms < 500 ? ms : 0, phase !== 'sail');
  if (phase === 'sail') { hud(t); if (results && t > results) finishRace(); }
  if (phase === 'intro') turnWheels(performance.now());
  if (phase === 'lobby' && race.over) go('lobby');
});
addEventListener('resize', () => phase === 'intro' && paint());
go('lobby');
navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
window.tk = { view, get race() { return race; }, players, get phase() { return phase; }, get teams() { return teams; }, jump(i, c = i, w = [i + 1, i + 1]) { round = i; go('intro'); course = c; weather = dial = w; newRace(); paint(); }, place(t) { theme = t; newRace(); }, skip(s) { const c = controls(); for (let i = 0; i < s * 60 && !race.over; i++) race.step(STEP, c); race.takeEvents().forEach(onEvent); } }; // for tests
