import { joinRoom, cleanCode, newest } from '../src/net/room.js';
import { VERSION } from '../src/version.js';
import { L, TEAMS, ROLES, HINTS, ordinal } from '../src/text.js';
import { tilt, askTilt, mustAsk, wheelAngle, leanAngle, shape, STEERING } from './tilt.js';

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

let room, state = null, touch = false, auto = false, q = 0, lastLive = 0, isNew = newest(), restored = false;
const out = { steer: 0, sheet: .35, weight: 0, front: false }, held = { steer: 0, weight: 0 };
const page = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* private mode */ } } }; // remembered until this tab is closed

$('join').onsubmit = async (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), code = cleanCode($('code').value);
  if (!name || code.length < 4) return;
  document.activeElement?.blur(); store.set('tk-name', name);
  wakeAudio(); const asked = askTilt(); hold(); await asked; // first thing in the tap, or phones refuse
  startTilt(); awake(); connect(code, name);
};
function startTilt() { setTouch(!tilt.allowed); auto = touch; setTimeout(() => { if (!tilt.up && !touch) { setTouch(true); auto = true; } }, 1500); }
// Android: fill the screen and keep it upright. iPhones cannot, there straighten() turns the picture back.
const hold = () => { if (/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('portrait')).catch(() => { /* not on this phone */ }); };
function connect(code, name) {
  page.set('tk-room', code); room?.stop(); restored = false; isNew = newest(); lastLive = 0;
  room = joinRoom(code, () => { isNew = newest(); lastLive = performance.now(); return { t: 'hello', id, name, v: VERSION }; }, { message: (d) => {
    if (d?.t === 'b') { if (isNew(d.n)) { lastLive = performance.now(); live(d); } } else if (d?.t === 's') { if (d.v === VERSION) $('old').hidden = true; else if (outdated(d.v)) return; state = d;
      if (d.rel !== undefined && performance.now() - lastLive > 400) Object.assign(boat, { rel: d.rel, side: d.side, heel: d.heel, level: d.level, front: d.front, drive: Math.max(0, Math.min(1, d.drive)) }); // the fast line is silent: never show an old wind
      render(); } }, status });
  document.body.dataset.screen = 'wait'; $('title').textContent = L('Joining…', 'Verbinde…');
  for (const x of ['ready', 'swap', 'feel', 'team', 'how']) $(x).hidden = true;
}
// The computer has a newer version than this page: fetch every file afresh, once, and carry on.
const FILES = ['./', 'play.css', 'play.js', 'tilt.js', '../src/version.js', '../src/text.js', '../src/net/room.js', '../vendor/peerjs.min.js'];
function outdated(theirs) {
  if (!(theirs > VERSION)) { $('old').hidden = false; $('old').textContent = L('The computer still has the old version. Press Ctrl + F5 there.', 'Der Computer hat noch die alte Version. Dort Strg + F5 drücken.'); return false; }
  if (page.get('tk-fresh') === String(theirs)) return false;
  page.set('tk-fresh', String(theirs)); Promise.allSettled(FILES.map((f) => fetch(f, { cache: 'reload' }))).then(() => location.reload()); return true;
}
function status(s) {
  $('net').hidden = s === 'open';
  $('net').textContent = { connecting: L('Connecting…', 'Verbinde…'), lost: L('Connection lost. Reconnecting…', 'Verbindung weg. Verbinde neu…'),
    noroom: L('No race with this code yet. Still trying…', 'Kein Rennen mit diesem Code. Versuche weiter…'), offline: L('No connection to the internet. Still trying…', 'Keine Internetverbindung. Versuche weiter…') }[s] ?? '';
  if (s === 'noroom' && !state) document.body.dataset.screen = 'join';
}
let lock; const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && room) awake(); });

function setTouch(v) { touch = v; document.body.classList.toggle('touch', v); for (const b of all('.mode')) b.textContent = v ? L('Tilt instead of a slider', 'Kippen statt Schieberegler') : L('Slider instead of tilt', 'Schieberegler statt Kippen'); }
for (const b of all('.mode')) b.onclick = async () => { auto = false; if (touch) { await askTilt(); setTimeout(() => setTouch(!tilt.up), 300); } else setTouch(true); };
setTouch(false);

let mustSpin = false; // before a race the same button first turns the wheels on the TV
$('ready').onclick = () => { room?.sure({ t: mustSpin ? 'spin' : 'ready' }); };
$('swap').onclick = () => room?.sure({ t: 'swap' });
// The display always stands upright on the phone, also when the phone turns its screen while someone steers.
let turned = 0;
function straighten() {
  const a = screen.orientation?.angle ?? window.orientation ?? 0, on = ['helm', 'sail', 'shake'].includes(document.body.dataset.screen) && innerWidth > innerHeight, s = document.body.style;
  turned = on && Math.abs(a) % 180 === 90 ? (a + 360) % 360 : 0;
  if (turned) Object.assign(s, { inset: 'auto', left: '50%', top: '50%', width: `${innerHeight}px`, height: `${innerWidth}px`, transform: `translate(-50%,-50%) rotate(${-turned}deg)` });
  else for (const k of ['inset', 'left', 'top', 'width', 'height', 'transform']) s[k] = '';
}
addEventListener('resize', straighten); screen.orientation?.addEventListener?.('change', straighten);
const show = (name) => { if (name !== 'helm') { cued = false; document.body.classList.remove('turn'); } if (document.body.dataset.screen !== name) { document.body.dataset.screen = name; straighten(); } };
// where a finger is, seen from the middle of something on the (possibly turned) display
function from(el, e) { const m = el.getBoundingClientRect(), x = e.clientX - m.x - m.width / 2, y = e.clientY - m.y - m.height / 2, c = Math.cos(turned * Math.PI / 180), s = Math.sin(turned * Math.PI / 180); return [x * c - y * s, x * s + y * c]; }
// Sliders: the knob goes where the finger is, from one end to the other in one move. The weight stays there, the rudder springs back.
for (const b of all('.slide')) {
  const k = b.dataset.hold; let finger = null;
  const put = (e) => { const span = b.offsetWidth / 2 - 40; let v = Math.max(-1, Math.min(1, from(b, e)[0] / span)); if (Math.abs(v) < .05) v = 0; held[k] = v; };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); finger = e.pointerId; try { b.setPointerCapture(finger); } catch { /* gone already */ } put(e); });
  b.addEventListener('pointermove', (e) => { if (e.pointerId === finger) put(e); });
  for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, (e) => { if (e.pointerId === finger) { finger = null; if (k === 'steer') held.steer = 0; } });
}
// The sail: drag the boom around the mast. Only the angle counts, on whichever side the wind holds it.
let grab = null;
const boat = { rel: 1.5, side: 1, swing: 1, heel: 0, front: 0, drive: 0, full: 0, luff: 0 };
// Counts when the finger lifts on the button again, each finger on its own: a thumb that slides over from the weight does not touch it.
let press = null;
$('front').addEventListener('pointerdown', (e) => { e.preventDefault(); press = e.pointerId; });
for (const n of ['pointerup', 'pointercancel']) $('front').addEventListener(n, (e) => { if (e.pointerId !== press) return; press = null; const [x, y] = from($('front'), e);
  if (n === 'pointerup' && Math.abs(x) < $('front').offsetWidth / 2 && Math.abs(y) < $('front').offsetHeight / 2) { out.front = !out.front; nudge(30); } });
const fingerAngle = (e) => { // 0 = straight back, 1 = square to the boat
  const [x, y] = from($('mast'), e);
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
  helm: L('You steer: turn the phone like a steering wheel. Turn wide and early to stay high on the foils, and pass gates in the air for a boost. Dark, streaky water is a gust: aim for it. The phone shows where the next gate is. It turns green when you can reach the gate directly: turn at the latest then.', 'Du steuerst: Dreh das Handy wie ein Lenkrad. Fahr weite Kurven, dann bleibt ihr oben auf den Foils, und nimm Tore im Flug für extra Schub. Dunkles Wasser mit Streifen ist eine Böe: hindurch! Das Handy zeigt, wo das nächste Tor liegt. Wird es grün, erreicht ihr das Tor direkt: spätestens dann drehen.'),
  sail: L('Sail: drag the boom to the angle where the power bar on the TV fills up. Weight: tilt the phone against the wind to keep the boat upright. An upright sail catches much more wind; the little boat turns green. Tilt past the marks and the crew hangs outside the boat, with much more leverage. The faster you go, the further in the sail belongs. Front sail: only with the wind from behind, and roll it in before you turn.', 'Segel: Zieh den Baum in den Winkel, bei dem der Kraftbalken im Fernseher voll wird. Gewicht: Kipp das Handy gegen den Wind und halte das Boot aufrecht. Ein aufrechtes Segel fängt viel mehr Wind; das kleine Boot wird grün. Über die Striche hinaus hängt die Crew im Trapez und hat viel mehr Hebel. Je schneller ihr seid, desto dichter muss das Segel. Vorsegel: nur bei Wind von hinten, und vor der Kurve einrollen.'),
};
// what does not fit the chosen boat is left out or said differently
const how = (role, kind) => { let t = HOW[role];
  if (kind === 'ac40') t = t.replace(/ (Front sail:|Vorsegel:) .*$/, '').replace('the crew hangs outside the boat, with much more leverage', 'the raised foil swings out to the side, with much more leverage').replace('hängt die Crew im Trapez und hat viel mehr Hebel', 'schwenkt der hochgeklappte Foil nach außen und hat viel mehr Hebel');
  if (kind === 'imoca') t = t.replace('hängt die Crew im Trapez', 'lehnt sich die Crew weit hinaus');
  if (kind === '49er' || kind === '470') t = t.replace('to stay high on the foils, and pass gates in the air for a boost', 'to keep your speed, and pass gates at full speed for a boost').replace('dann bleibt ihr oben auf den Foils, und nimm Tore im Flug für extra Schub', 'dann bleibt ihr schnell, und nimm Tore in voller Fahrt für extra Schub');
  return t; };
// The helm's lookout: what lies around the boat, bow up. Left on the phone is left of the boat, and it stays level while the phone turns.
let see = null, cued = false;
function drawLook() {
  const cv = $('look'), size = Math.round(Math.min(cv.clientWidth, cv.clientHeight) * 2); if (!see || !size) return; if (cv.width !== size) cv.width = cv.height = size;
  const x = cv.getContext('2d'), R = size / 2, u = size / 200, w = touch ? 0 : wheelAngle() ?? 0; see.level = (see.level ?? 0) + (w - (see.level ?? 0)) * .3;
  const at = (a, d) => { const r = R * (.2 + .62 * Math.min(1, Math.sqrt(d / 400))); return [Math.sin(a) * r, -Math.cos(a) * r]; };
  const dot = ([a, d], r, fill) => { const [px, py] = at(a, d); x.beginPath(); x.arc(px, py, r * u, 0, 7); x.fillStyle = fill; x.fill(); x.strokeStyle = '#fffaf0'; x.lineWidth = 2 * u; x.stroke(); };
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, size, size); x.translate(R, R); x.rotate(-see.level); x.lineJoin = x.lineCap = 'round';
  x.beginPath(); x.arc(0, 0, R - 3 * u, 0, 7); x.fillStyle = '#b5d0cf'; x.fill(); x.strokeStyle = '#14243d'; x.lineWidth = 4 * u; x.stroke();
  const from = -see.tw - Math.PI / 2; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R - 5 * u, from - .73, from + .73); x.closePath(); x.fillStyle = '#cf3f2a3d'; x.fill(); // too close to the wind
  x.save(); x.rotate(-see.tw); x.beginPath(); for (const [p, q] of [[0, -72], [-9, -86], [-3.5, -84], [-3.5, -96], [3.5, -96], [3.5, -84], [9, -86]]) x.lineTo(p * u, q * u); x.closePath(); x.fillStyle = '#fffaf0'; x.fill(); x.strokeStyle = '#14243d'; x.lineWidth = 2 * u; x.stroke(); x.restore();
  for (const o of see.o) if (o[1] < 400) dot(o, 5, TEAMS[o[2]].color);
  if (see.a) dot(see.a, 5, '#e07a4a');
  if (see.g) { const [a, d, facing, k] = see.g, [px, py] = at(a, d), colour = see.cue && !see.cue[0] ? '#2f7d55' : k < 0 ? '#e0a030' : '#cf3f2a';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(px, py); x.setLineDash([5 * u, 6 * u]); x.strokeStyle = colour; x.lineWidth = 3.5 * u; x.stroke(); x.setLineDash([]);
    x.save(); x.translate(px, py); x.rotate(facing); for (const [c, l] of [['#14243d', 11], [colour, 7]]) { x.beginPath(); x.moveTo(-13 * u, 0); x.lineTo(13 * u, 0); x.strokeStyle = c; x.lineWidth = l * u; x.stroke(); } x.beginPath(); x.moveTo(0, -11 * u); x.lineTo(7 * u, 2 * u); x.lineTo(-7 * u, 2 * u); x.closePath(); x.fillStyle = '#fffaf0'; x.fill(); x.restore(); }
  x.beginPath(); x.moveTo(0, -17 * u); x.quadraticCurveTo(11 * u, 0, 6 * u, 13 * u); x.lineTo(-6 * u, 13 * u); x.quadraticCurveTo(-11 * u, 0, 0, -17 * u); x.fillStyle = TEAMS[state?.seat?.boat ?? 0].color; x.fill(); x.strokeStyle = '#14243d'; x.lineWidth = 3 * u; x.stroke();
}
function tellHelm(d) {
  see = { ...d, level: see?.level }; const c = d.cue, now = !!c && !c[0], name = !d.g ? '' : d.g[3] < 0 ? L('Finish', 'Ziel') : d.g[3] ? `${L('Gate', 'Tor')} ${d.g[3]}` : L('Start', 'Start');
  const big = c ? (c[0] ? L(`Turn in ${c[0]}`, `Wende in ${c[0]}`) : c[1] > 0 ? L('TURN NOW ▶', 'JETZT DREHEN ▶') : L('◀ TURN NOW', '◀ JETZT DREHEN')) : name, small = d.g ? `${c ? `${name} · ` : ''}${Math.round(d.g[1] / 5) * 5} m` : '';
  const [b, s] = $('cue').children; if (b.textContent !== big) b.textContent = big; if (s.textContent !== small) s.textContent = small;
  if (now !== cued) { cued = now; document.body.classList.toggle('turn', now); if (now) nudge([70, 50, 70]); }
}

let lastSeat = '', buzzed = null, caught = false, cleans = null, crashes = null, edge = false;
function live(d) { // the boat right now, 30 times a second
  if (document.body.dataset.screen === 'sail') { if (d.caught && !caught) nudge(35); caught = d.caught || (caught && d.drive > .7); }
  if (d.cleans > (cleans ?? d.cleans)) nudge(60); cleans = d.cleans;
  if (d.crashes > (crashes ?? d.crashes)) nudge(200, 'bad'); else if (d.edge && !edge) nudge([25, 40, 25], 'bad'); crashes = d.crashes; edge = d.edge; // the foils hiss: ease off
  if (d.o) tellHelm(d); else if (cued) { cued = false; document.body.classList.remove('turn'); }
  Object.assign(boat, { rel: d.rel, side: d.side, heel: d.heel, level: d.level, front: d.front, drive: Math.max(0, Math.min(1, d.drive)), luff: Math.min(1, d.luff) });
}
function render() {
  const s = state, seat = s.seat, t = seat && TEAMS[seat.boat], key = seat ? seat.boat + seat.role : '';
  document.body.style.setProperty('--team', t ? t.color : '#173a66'); document.body.style.setProperty('--on', t ? t.on : '#efe5c9');
  if (key !== lastSeat) { // a new job starts with a fresh sail; the same job after a gap goes on where it was
    lastSeat = key; out.sheet = !restored && s.mine ? s.mine.m : .35; out.front = !restored && !!s.mine?.f; held.steer = held.weight = 0; }
  restored = true;
  if (s.phase === 'sail' && seat && !s.finish) {
    const screen = s.righting != null ? 'shake' : seat.role;
    if (document.body.dataset.screen !== screen) { show(screen); if (screen === 'shake') { held.weight = 0; nudge(300, 'bad'); } }
    $('bar').firstElementChild.style.width = `${(s.righting ?? 0) * 100}%`;
    const bad = ['leanL', 'leanR', 'off', 'over', 'irons', 'early', 'front', 'giveway', 'around'].includes(s.hint), mine = bad || seat.role === 'sail';
    if (bad && buzzed !== s.hint) nudge(80, 'bad'); buzzed = bad ? s.hint : null;
    for (const h of all('.hint')) { h.textContent = mine && s.hint ? HINTS[s.hint] : ''; h.classList.toggle('bad', bad); }
    for (const h of all('.top')) h.textContent = `${t.name} · ${ROLES[seat.role]} · ${s.clock < 0 ? `${L('Start in', 'Start in')} ${Math.ceil(-s.clock)}` : ordinal(s.place)}`;
    boat.brakes = s.hint === 'front'; $('front').hidden = s.boat === 'ac40';
    $('hull').setAttribute('d', !s.boat || s.boat === 'nacra17' ? 'M-34-6H-20V2Q-27 9-34 2ZM20-6H34V2Q27 9 20 2Z' : 'M-28-8H28Q22 9 0 9 -22 9-28-8Z'); // two hulls or one
    if (s.righting != null) out.front = false;
    return;
  }
  show('wait'); out.front = false;
  for (const x of ['team', 'how']) $(x).hidden = false;
  $('team').textContent = t ? `${t.name}${s.mate ? ` · ${L('with', 'mit')} ${s.mate}` : ''}` : '';
  $('title').textContent = s.finish ? `${ordinal(s.finish)}!` : !t ? L('You are in!', 'Du bist dabei!') : s.phase === 'podium' ? `${s.points[seat.boat]} ${L('points', 'Punkte')}` : ROLES[seat.role];
  $('how').textContent = s.finish ? L('Finished! Watch the others.', 'Im Ziel! Schau den anderen zu.') : !t ? L('Waiting for a seat on a boat.', 'Warte auf einen Platz im Boot.') : s.phase === 'podium' ? L('Thanks for sailing!', 'Danke fürs Mitsegeln!')
    : how(seat.role, s.boat) + (mustSpin ? ` ${L('First, someone spins for wind and waves.', 'Erst dreht jemand für Wind und Wellen.')}` : s.phase === 'intro' ? ` ${L('Hold the phone upright, that is straight ahead. Then tap Ready.', 'Halte das Handy aufrecht, das ist geradeaus. Tippe dann auf Bereit.')}` : '');
  const askReady = !!t && (s.phase === 'intro' || s.phase === 'results');
  mustSpin = s.phase === 'intro' && s.spin < 2; $('ready').disabled = mustSpin && s.spin === 1;
  $('ready').hidden = !askReady; $('ready').textContent = mustSpin ? (s.spin ? L('Spinning…', 'Dreht …') : L('Spin the wheels!', 'Räder drehen!')) : s.ready ? L('Waiting for the others…', 'Warte auf die anderen…') : s.phase === 'intro' ? L('Ready', 'Bereit') : L('Next race', 'Nächstes Rennen');
  $('swap').hidden = !(t && s.phase === 'intro'); $('feel').hidden = touch || seat?.role !== 'helm' || s.phase !== 'intro';
}

let said = '', saidAt = 0, again = 0;
setInterval(() => { // 60 times a second: read the phone, tell the computer
  if (!room) return;
  const now = performance.now();
  // the sensor went quiet (some phones stop it after a call or a change of app): sliders until it is back
  if (tilt.up && !touch && now - tilt.at > 1500 && !document.hidden) { setTouch(true); auto = true; } else if (touch && auto && tilt.up && now - tilt.at < 300) { setTouch(false); auto = false; }
  const ease = (from, to) => from + (to - from) * .2;
  const w = wheelAngle(), l = leanAngle();
  out.steer = touch ? ease(out.steer, held.steer) : w === null ? out.steer * .95 : shape(w, ...STEERING[steering]);
  out.weight = touch ? ease(out.weight, held.weight) : l === null ? out.weight * .95 : out.weight + (shape(l, 52, 1.2, .035) - out.weight) * .5;
  const r = (v) => Math.round(v * 200) / 200, say = [r(out.steer), r(out.sheet), r(out.weight), tilt.shakes, +out.front], key = say.join();
  // Only what changed goes out at once, otherwise a sign of life ten times a second: less traffic in the Wi-Fi with six phones.
  if (restored && (key !== said || again > 0 || now - saidAt > 100)) { if (key !== said) again = 2; else again--; said = key; saidAt = now; const [s, m, w1, k, f] = say; room.fast({ t: 'in', q: ++q, s, m, w: w1, k, f }); }
  if (document.body.dataset.screen === 'helm') drawLook();
  if (document.body.dataset.screen === 'sail') drawSail();
  $('lean').firstElementChild.style.left = `${50 + out.weight * 44}%`;
  if (touch) for (const b of all('.slide')) { const span = b.offsetWidth / 2 - 40; b.firstElementChild.style.transform = `translateX(${held[b.dataset.hold] * span}px)`; }
}, 16);

// This tab was already playing (the phone reloaded the page, or fetched a new version): straight back to the same seat.
if (page.get('tk-room') && store.get('tk-name') && (!$('code').value || $('code').value === page.get('tk-room'))) {
  $('code').value = page.get('tk-room'); connect(page.get('tk-room'), store.get('tk-name')); awake();
  askTilt().then((ok) => {
    if (ok || !mustAsk()) return startTilt(); // most phones remember the permission; the others want a tap before they tell how they are held
    $('resume').hidden = false; $('resume').textContent = L('Tap to go on', 'Tippen und weiter geht’s');
    $('resume').onclick = async () => { $('resume').hidden = true; wakeAudio(); await askTilt(); startTilt(); };
  });
}
