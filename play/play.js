import { joinRoom, cleanCode } from '../src/net/room.js';
import { L, TEAMS, ROLES, HINTS, ordinal } from '../src/text.js';
import { tilt, askTilt, wheelAngle, leanAngle, shape, STEERING } from './tilt.js';

const $ = (id) => document.getElementById(id), all = (s) => document.querySelectorAll(s);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const id = store.get('tk-id') || Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36)).join(''); store.set('tk-id', id);

$('lname').textContent = L('Your name', 'Dein Name'); $('lcode').textContent = L('Code on the TV', 'Code vom Fernseher');
$('enter').textContent = L('Join', 'Mitspielen'); $('ready').textContent = L('Ready', 'Bereit'); $('swap').textContent = L('Swap jobs with partner', 'Aufgaben tauschen');
$('shake').querySelector('h1').textContent = L('Shake!', 'Schütteln!'); $('shake').querySelector('p').textContent = L('You capsized. Shake the phone, or tap fast.', 'Gekentert! Handy schütteln oder schnell tippen.');
$('name').value = store.get('tk-name') || ''; $('code').value = cleanCode(location.hash.slice(1));
addEventListener('hashchange', () => { $('code').value = cleanCode(location.hash.slice(1)); });

// A touch you feel: vibration where the phone can (Android), otherwise a flash and a short sound (iPhone).
let audio; const wakeAudio = () => { if (navigator.vibrate) return; try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound then */ } };
function nudge(ms, kind = 'good') {
  if (navigator.vibrate) navigator.vibrate(ms);
  else if (audio?.state === 'running') { const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain(), f = kind === 'bad' ? 170 : 520; o.type = kind === 'bad' ? 'square' : 'sine';
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (kind === 'bad' ? .6 : 1.5), t + .1); g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .14); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .15); }
  const b = $('blink'); b.className = ''; void b.offsetWidth; b.className = kind;
}
let steering = store.get('tk-steering') === 'calm' ? 'calm' : 'direct';
const showSteering = () => { $('feel').textContent = steering === 'calm' ? L('Steering: calm', 'Lenkung: ruhig') : L('Steering: direct', 'Lenkung: direkt'); };
$('feel').onclick = () => { steering = steering === 'calm' ? 'direct' : 'calm'; store.set('tk-steering', steering); showSteering(); }; showSteering();

let room, state = null, touch = false, q = 0;
const out = { steer: 0, sheet: .35, weight: 0, front: false }, centre = { helm: null, sail: null }, held = { steer: 0, weight: 0 };

$('join').onsubmit = async (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), code = cleanCode($('code').value);
  if (!name || code.length < 4) return;
  document.activeElement?.blur(); store.set('tk-name', name);
  wakeAudio(); await askTilt();                       // first thing in the tap, or iPhones refuse
  setTouch(!tilt.allowed); setTimeout(() => { if (!tilt.up) setTouch(true); }, 1500);
  awake();
  room?.stop();
  room = joinRoom(code, () => ({ t: 'hello', id, name }), { message: (d) => { if (d?.t === 'b') live(d); else if (d?.t === 's') { state = d; render(); } }, status });
  document.body.dataset.screen = 'wait'; $('title').textContent = L('Joining…', 'Verbinde…');
  for (const x of ['ready', 'swap', 'feel', 'team', 'how']) $(x).hidden = true;
};
function status(s) {
  $('net').hidden = s === 'open';
  $('net').textContent = { connecting: L('Connecting…', 'Verbinde…'), lost: L('Connection lost. Reconnecting…', 'Verbindung weg. Verbinde neu…'),
    noroom: L('No race with this code yet. Still trying…', 'Kein Rennen mit diesem Code. Versuche weiter…'), offline: L('No connection to the internet. Still trying…', 'Keine Internetverbindung. Versuche weiter…') }[s] ?? '';
  if (s === 'noroom' && !state) document.body.dataset.screen = 'join';
}
let lock; const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && room) awake(); });

function setTouch(v) { touch = v; document.body.classList.toggle('touch', v); for (const b of all('.mode')) b.textContent = v ? L('Use tilt instead of buttons', 'Kippen statt Tasten') : L('Use buttons instead of tilt', 'Tasten statt Kippen'); }
for (const b of all('.mode')) b.onclick = async () => { if (touch) { await askTilt(); setTimeout(() => setTouch(!tilt.up), 300); } else setTouch(true); };
setTouch(false);

const recentre = () => { centre.helm = wheelAngle() ?? centre.helm; centre.sail = leanAngle() ?? centre.sail; };
let mustSpin = false; // before a race the same button first turns the wheels on the TV
$('ready').onclick = () => { if (mustSpin) return room?.send({ t: 'spin' }); recentre(); room?.send({ t: 'ready' }); };
$('swap').onclick = () => room?.send({ t: 'swap' });
for (const b of all('[data-hold]')) {
  const k = b.dataset.hold, on = (v) => (e) => { e.preventDefault(); held[k] = v ? +b.dataset.v : 0; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', on(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, on(false));
}
// The sail: drag the boom around the mast. Only the angle counts, on whichever side the wind holds it.
let grab = null;
const boat = { rel: 1.5, side: 1, swing: 1, heel: 0, front: 0, drive: 0, full: 0, luff: 0 };
$('front').addEventListener('pointerdown', (e) => { e.preventDefault(); out.front = !out.front; nudge(30); });
const fingerAngle = (e) => { // 0 = straight back, 1 = square to the boat
  const m = $('mast').getBoundingClientRect(), x = e.clientX - m.x - m.width / 2, y = e.clientY - m.y - m.height / 2;
  return Math.hypot(x, y) < 24 ? null : Math.min(1.3, Math.atan2(Math.abs(x), y) / (Math.PI / 2));
};
$('sheet').addEventListener('pointerdown', (e) => { $('sheet').setPointerCapture(e.pointerId); grab = { id: e.pointerId, a: fingerAngle(e) }; });
$('sheet').addEventListener('pointermove', (e) => {
  if (grab?.id !== e.pointerId) return;
  const a = fingerAngle(e); if (a === null) return;
  if (grab.a !== null) out.sheet = Math.max(0, Math.min(1, out.sheet + a - grab.a));
  grab.a = a;
});
for (const n of ['pointerup', 'pointercancel']) $('sheet').addEventListener(n, (e) => { if (grab?.id === e.pointerId) grab = null; });
function drawSail() {
  const near = (from, to) => from + (to - 2 * Math.PI * Math.round((to - from) / (2 * Math.PI)) - from) * .3;
  boat.seen = near(boat.seen ?? boat.rel, boat.rel); boat.swing += Math.max(-.12, Math.min(.12, boat.side - boat.swing));
  $('wind').setAttribute('transform', `rotate(${-boat.seen * 180 / Math.PI})`);
  $('boom').setAttribute('transform', `rotate(${-out.sheet * 90 * boat.swing})`);
  $('cloth').setAttribute('d', `M0 0Q${boat.swing * (6 + 34 * boat.full) + Math.sin(performance.now() / 38) * 16 * boat.luff} 50 0 98`); // full when it pulls, shaking when it is empty
  boat.lean = (boat.lean ?? 0) + (boat.heel - (boat.lean ?? 0)) * .45; boat.full += (boat.drive - boat.full) * .3;
  $('hulls').setAttribute('transform', `rotate(${boat.lean * 57.3})`); $('hulls').style.fill = Math.abs(boat.lean) > .5 ? '#ffb4a6' : boat.level ? '#9be0a8' : '';
  const f = $('front'); f.firstElementChild.style.transform = `scaleX(${boat.front})`; f.classList.toggle('bad', boat.brakes);
  const text = out.front ? (boat.front < .98 ? L('Front sail opening…', 'Vorsegel geht auf…') : L('Roll in front sail (5 s)', 'Vorsegel einrollen (5 s)')) : boat.front > .02 ? L('Rolling in…', 'Rollt ein…') : L('Set front sail (2 s)', 'Vorsegel setzen (2 s)');
  if (f.lastElementChild.textContent !== text) f.lastElementChild.textContent = text;
}
$('shake').addEventListener('pointerdown', () => { tilt.shakes++; });
for (const n of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => { if (['helm', 'sail', 'shake'].includes(document.body.dataset.screen)) e.preventDefault(); }, { passive: false });

const HOW = {
  helm: L('You steer: turn the phone like a steering wheel. Turn wide and early to stay high on the foils, and pass gates in the air for a boost. Dark, streaky water is a gust: aim for it.', 'Du steuerst: Dreh das Handy wie ein Lenkrad. Fahr weite Kurven, dann bleibt ihr oben auf den Foils, und nimm Tore im Flug für extra Schub. Dunkles Wasser mit Streifen ist eine Böe: hindurch!'),
  sail: L('Sail: drag the boom to the angle where the power bar on the TV fills up. Weight: tilt the phone against the wind to keep the boat upright. An upright sail catches much more wind; the little boat turns green. Tilt past the marks and the crew hangs outside the boat, with much more leverage. The faster you go, the further in the sail belongs. Front sail: only with the wind from behind, and roll it in before you turn.', 'Segel: Zieh den Baum in den Winkel, bei dem der Kraftbalken im Fernseher voll wird. Gewicht: Kipp das Handy gegen den Wind und halte das Boot aufrecht. Ein aufrechtes Segel fängt viel mehr Wind; das kleine Boot wird grün. Über die Striche hinaus hängt die Crew im Trapez und hat viel mehr Hebel. Je schneller ihr seid, desto dichter muss das Segel. Vorsegel: nur bei Wind von hinten, und vor der Kurve einrollen.'),
};
// what does not fit the chosen boat is left out or said differently
const how = (role, kind) => { let t = HOW[role];
  if (kind === 'ac40') t = t.replace(/ (Front sail:|Vorsegel:) .*$/, '').replace('the crew hangs outside the boat, with much more leverage', 'the raised foil swings out to the side, with much more leverage').replace('hängt die Crew im Trapez und hat viel mehr Hebel', 'schwenkt der hochgeklappte Foil nach außen und hat viel mehr Hebel');
  if (kind === 'imoca') t = t.replace('hängt die Crew im Trapez', 'lehnt sich die Crew weit hinaus');
  if (kind === '49er') t = t.replace('to stay high on the foils, and pass gates in the air for a boost', 'to keep your speed, and pass gates at full speed for a boost').replace('dann bleibt ihr oben auf den Foils, und nimm Tore im Flug für extra Schub', 'dann bleibt ihr schnell, und nimm Tore in voller Fahrt für extra Schub');
  return t; };
$('wheel').firstElementChild.innerHTML = Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45})"><path d="M-4 0H4V-88H-4Z"/><rect x="-7" y="-98" width="14" height="30" rx="7"/></g>`).join('') + '<circle r="62" fill="none" stroke="currentColor" stroke-width="15"/><circle r="17"/><path d="M-6-62H6V-46H-6Z" fill="#cf3f2a"/>';
$('wheel').style.fill = 'currentColor';

let lastSeat = '', buzzed = null, caught = false, cleans = null, crashes = null, edge = false;
function live(d) { // the boat right now, 30 times a second
  if (document.body.dataset.screen === 'sail') { if (d.caught && !caught) nudge(35); caught = d.caught || (caught && d.drive > .7); }
  if (d.cleans > (cleans ?? d.cleans)) nudge(60); cleans = d.cleans;
  if (d.crashes > (crashes ?? d.crashes)) nudge(200, 'bad'); else if (d.edge && !edge) nudge([25, 40, 25], 'bad'); crashes = d.crashes; edge = d.edge; // the foils hiss: ease off
  Object.assign(boat, { rel: d.rel, side: d.side, heel: d.heel, level: d.level, front: d.front, drive: Math.max(0, Math.min(1, d.drive)), luff: Math.min(1, d.luff) });
}
function render() {
  const s = state, seat = s.seat, t = seat && TEAMS[seat.boat], key = seat ? seat.boat + seat.role : '';
  document.body.style.setProperty('--team', t ? t.color : '#173a66'); document.body.style.setProperty('--on', t ? t.on : '#efe5c9');
  if (key !== lastSeat) { lastSeat = key; out.sheet = .35; out.front = false; recentre(); }
  if (s.phase === 'sail' && seat && !s.finish) {
    const screen = s.righting != null ? 'shake' : seat.role;
    if (document.body.dataset.screen !== screen) { document.body.dataset.screen = screen; if (centre[seat.role] === null) recentre(); if (screen === 'shake') nudge(300, 'bad'); }
    $('bar').firstElementChild.style.width = `${(s.righting ?? 0) * 100}%`;
    const bad = ['leanL', 'leanR', 'off', 'over', 'irons', 'early', 'front'].includes(s.hint), mine = bad || seat.role === 'sail';
    if (bad && buzzed !== s.hint) nudge(80, 'bad'); buzzed = bad ? s.hint : null;
    for (const h of all('.hint')) { h.textContent = mine && s.hint ? HINTS[s.hint] : ''; h.classList.toggle('bad', bad); }
    for (const h of all('.top')) h.textContent = `${t.name} · ${ROLES[seat.role]} · ${s.clock < 0 ? `${L('Start in', 'Start in')} ${Math.ceil(-s.clock)}` : ordinal(s.place)}`;
    boat.brakes = s.hint === 'front'; $('front').hidden = s.boat === 'ac40';
    $('hull').setAttribute('d', !s.boat || s.boat === 'nacra17' ? 'M-34-6H-20V2Q-27 9-34 2ZM20-6H34V2Q27 9 20 2Z' : 'M-28-8H28Q22 9 0 9 -22 9-28-8Z'); // two hulls or one
    if (s.righting != null) out.front = false;
    return;
  }
  document.body.dataset.screen = 'wait'; out.front = false;
  for (const x of ['team', 'how']) $(x).hidden = false;
  $('team').textContent = t ? `${t.name}${s.mate ? ` · ${L('with', 'mit')} ${s.mate}` : ''}` : '';
  $('title').textContent = s.finish ? `${ordinal(s.finish)}!` : !t ? L('You are in!', 'Du bist dabei!') : s.phase === 'podium' ? `${s.points[seat.boat]} ${L('points', 'Punkte')}` : ROLES[seat.role];
  $('how').textContent = s.finish ? L('Finished! Watch the others.', 'Im Ziel! Schau den anderen zu.') : !t ? L('Waiting for a seat on a boat.', 'Warte auf einen Platz im Boot.') : s.phase === 'podium' ? L('Thanks for sailing!', 'Danke fürs Mitsegeln!')
    : how(seat.role, s.boat) + (mustSpin ? ` ${L('First, someone spins for wind and waves.', 'Erst dreht jemand für Wind und Wellen.')}` : s.phase === 'intro' ? ` ${L('Hold it comfortably, then tap Ready.', 'Halte es bequem und tippe dann auf Bereit.')}` : '');
  const askReady = !!t && (s.phase === 'intro' || s.phase === 'results');
  mustSpin = s.phase === 'intro' && s.spin < 2; $('ready').disabled = mustSpin && s.spin === 1;
  $('ready').hidden = !askReady; $('ready').textContent = mustSpin ? (s.spin ? L('Spinning…', 'Dreht …') : L('Spin the wheels!', 'Räder drehen!')) : s.ready ? L('Waiting for the others…', 'Warte auf die anderen…') : s.phase === 'intro' ? L('Ready', 'Bereit') : L('Next race', 'Nächstes Rennen');
  $('swap').hidden = !(t && s.phase === 'intro'); $('feel').hidden = touch || seat?.role !== 'helm' || s.phase !== 'intro';
}

setInterval(() => { // 60 times a second: read the phone, tell the computer
  if (!room) return;
  const ease = (from, to) => from + (to - from) * .2;
  const w = wheelAngle(), l = leanAngle();
  out.steer = touch ? ease(out.steer, held.steer) : w === null || centre.helm === null ? out.steer * .95 : shape(w, centre.helm, ...STEERING[steering]);
  out.weight = touch ? ease(out.weight, held.weight) : l === null || centre.sail === null ? out.weight * .95 : out.weight + (shape(l, centre.sail, 52, 1.2, .035) - out.weight) * .5;
  const r = (v) => Math.round(v * 1000) / 1000;
  room.send({ t: 'in', q: ++q, s: r(out.steer), m: r(out.sheet), w: r(out.weight), k: tilt.shakes, f: +out.front });
  $('wheel').firstElementChild.setAttribute('transform', `rotate(${out.steer * 80})`);
  if (document.body.dataset.screen === 'sail') drawSail();
  $('lean').firstElementChild.style.left = `${50 + out.weight * 44}%`;
}, 16);
