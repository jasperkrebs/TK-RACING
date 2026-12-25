import { joinRoom, cleanCode } from '../src/net/room.js';
import { L, TEAMS, ROLES, HINTS, RACE_TEXT, ordinal } from '../src/text.js';
import { tilt, askTilt, wheelAngle, leanAngle, shape } from './tilt.js';

const $ = (id) => document.getElementById(id), all = (s) => document.querySelectorAll(s);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const id = store.get('tk-id') || Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36)).join(''); store.set('tk-id', id);

$('lname').textContent = L('Your name', 'Dein Name'); $('lcode').textContent = L('Code on the TV', 'Code vom Fernseher');
$('enter').textContent = L('Join', 'Mitspielen'); $('ready').textContent = L('Ready', 'Bereit'); $('swap').textContent = L('Swap jobs with partner', 'Aufgaben tauschen');
$('shake').querySelector('h1').textContent = L('Shake!', 'Schütteln!'); $('shake').querySelector('p').textContent = L('You capsized. Shake the phone, or tap fast.', 'Gekentert! Handy schütteln oder schnell tippen.');
$('name').value = store.get('tk-name') || ''; $('code').value = cleanCode(location.hash.slice(1));
addEventListener('hashchange', () => { $('code').value = cleanCode(location.hash.slice(1)); });

let room, state = null, touch = false, q = 0;
const out = { steer: 0, sheet: .35, weight: 0 }, centre = { helm: null, sail: null }, held = { steer: 0, weight: 0 };

$('join').onsubmit = async (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), code = cleanCode($('code').value);
  if (!name || code.length < 4) return;
  document.activeElement?.blur(); store.set('tk-name', name);
  await askTilt();                                    // first thing in the tap, or iPhones refuse
  setTouch(!tilt.allowed); setTimeout(() => { if (!tilt.up) setTouch(true); }, 1500);
  awake();
  room?.stop();
  room = joinRoom(code, () => ({ t: 'hello', id, name }), { message: (d) => { if (d?.t === 's') { state = d; render(); } }, status });
  document.body.dataset.screen = 'wait'; $('title').textContent = L('Joining…', 'Verbinde…');
  for (const x of ['ready', 'swap', 'team', 'how']) $(x).hidden = true;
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
$('ready').onclick = () => { recentre(); room?.send({ t: 'ready' }); };
$('swap').onclick = () => room?.send({ t: 'swap' });
for (const b of all('[data-hold]')) {
  const k = b.dataset.hold, on = (v) => (e) => { e.preventDefault(); held[k] = v ? +b.dataset.v : 0; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', on(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, on(false));
}
// The sail: drag the boom around the mast. Only the angle counts, on whichever side the wind holds it.
let grab = null;
const boat = { rel: 1.5, side: 1, swing: 1, best: null };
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
const wedge = (side, deg, half = 8, r0 = 84, r1 = 116) => {
  const p = (r, d) => { const a = d * Math.PI / 180; return `${side * Math.sin(a) * r} ${Math.cos(a) * r}`; }, s = side > 0 ? 0 : 1;
  return `M${p(r0, deg - half)}L${p(r1, deg - half)}A${r1} ${r1} 0 0 ${s} ${p(r1, deg + half)}L${p(r0, deg + half)}A${r0} ${r0} 0 0 ${1 - s} ${p(r0, deg - half)}Z`;
};
function drawSail() {
  const near = (from, to) => from + (to - 2 * Math.PI * Math.round((to - from) / (2 * Math.PI)) - from) * .3;
  boat.seen = near(boat.seen ?? boat.rel, boat.rel); boat.swing += Math.max(-.12, Math.min(.12, boat.side - boat.swing));
  $('wind').setAttribute('transform', `rotate(${-boat.seen * 180 / Math.PI})`);
  $('boom').setAttribute('transform', `rotate(${-out.sheet * 90 * boat.swing})`);
  $('cloth').setAttribute('d', `M0 0Q${boat.swing * 30} 50 0 98`);
  $('best').style.display = boat.best === null ? 'none' : '';
  if (boat.best !== null) { boat.shown = (boat.shown ?? boat.best) + (boat.best - (boat.shown ?? boat.best)) * .3; $('best').setAttribute('d', wedge(boat.side, boat.shown * 90)); }
}
$('shake').addEventListener('pointerdown', () => { tilt.shakes++; });
for (const n of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => { if (['helm', 'sail', 'shake'].includes(document.body.dataset.screen)) e.preventDefault(); }, { passive: false });

const HOW = {
  helm: L('You steer. Hold the phone in front of you like a steering wheel and turn it left or right.', 'Du steuerst. Halte das Handy wie ein Lenkrad vor dich und dreh es nach links oder rechts.'),
  sail: L('You set the sail angle: drag the boom around the mast into the green sweet spot. It moves whenever the boat turns: nearly closed towards the wind, half open with wind from the side, wide open with wind from behind. Tilt the phone left or right to lean against the wind.', 'Du stellst den Segelwinkel ein: Zieh den Baum um den Mast in den grünen Bereich. Der wandert, wenn das Boot dreht: fast zu gegen den Wind, halb offen bei Wind von der Seite, weit offen bei Wind von hinten. Kipp das Handy nach links oder rechts, um dich gegen den Wind zu lehnen.'),
};
$('wheel').firstElementChild.innerHTML = Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45})"><path d="M-4 0H4V-88H-4Z"/><rect x="-7" y="-98" width="14" height="30" rx="7"/></g>`).join('') + '<circle r="62" fill="none" stroke="currentColor" stroke-width="15"/><circle r="17"/><path d="M-6-62H6V-46H-6Z" fill="#cf3f2a"/>';
$('wheel').style.fill = 'currentColor';

let lastSeat = '', buzzed = null;
function render() {
  const s = state, seat = s.seat, t = seat && TEAMS[seat.boat], key = seat ? seat.boat + seat.role : '';
  document.body.style.setProperty('--team', t ? t.color : '#173a66'); document.body.style.setProperty('--on', t ? t.on : '#efe5c9');
  if (key !== lastSeat) { lastSeat = key; out.sheet = .35; recentre(); }
  if (s.phase === 'sail' && seat && !s.finish) {
    const screen = s.righting != null ? 'shake' : seat.role;
    if (document.body.dataset.screen !== screen) { document.body.dataset.screen = screen; if (centre[seat.role] === null) recentre(); if (screen === 'shake') navigator.vibrate?.(300); }
    $('bar').firstElementChild.style.width = `${(s.righting ?? 0) * 100}%`;
    const bad = ['leanL', 'leanR', 'off', 'irons', 'early'].includes(s.hint), mine = bad || seat.role === 'sail';
    if (bad && buzzed !== s.hint) navigator.vibrate?.(80); buzzed = bad ? s.hint : null;
    for (const h of all('.hint')) { h.textContent = mine && s.hint ? HINTS[s.hint] : ''; h.classList.toggle('bad', bad); }
    for (const h of all('.top')) h.textContent = `${t.name} · ${ROLES[seat.role]} · ${s.clock < 0 ? `${L('Start in', 'Start in')} ${Math.ceil(-s.clock)}` : ordinal(s.place)}`;
    Object.assign(boat, { rel: s.rel, side: s.side, best: s.best });
    return;
  }
  document.body.dataset.screen = 'wait';
  for (const x of ['team', 'how']) $(x).hidden = false;
  $('team').textContent = t ? `${t.name}${s.mate ? ` · ${L('with', 'mit')} ${s.mate}` : ''}` : '';
  $('title').textContent = s.finish ? `${ordinal(s.finish)}!` : !t ? L('You are in!', 'Du bist dabei!') : s.phase === 'podium' ? `${s.points[seat.boat]} ${L('points', 'Punkte')}` : ROLES[seat.role];
  $('how').textContent = s.finish ? L('Finished! Watch the others.', 'Im Ziel! Schau den anderen zu.') : !t ? L('Waiting for a seat on a boat.', 'Warte auf einen Platz im Boot.') : s.phase === 'podium' ? L('Thanks for sailing!', 'Danke fürs Mitsegeln!')
    : HOW[seat.role] + (s.phase === 'intro' ? ` ${L('Hold it comfortably, then tap Ready.', 'Halte es bequem und tippe dann auf Bereit.')}` : '');
  const askReady = !!t && (s.phase === 'intro' || s.phase === 'results');
  $('ready').hidden = !askReady; $('ready').textContent = s.ready ? L('Waiting for the others…', 'Warte auf die anderen…') : s.phase === 'intro' ? L('Ready', 'Bereit') : L('Next race', 'Nächstes Rennen');
  $('swap').hidden = !(t && s.phase === 'intro'); 
}

setInterval(() => { // 30 times a second: read the phone, tell the computer
  if (!room) return;
  const ease = (from, to) => from + (to - from) * .3;
  const w = wheelAngle(), l = leanAngle();
  out.steer = touch ? ease(out.steer, held.steer) : w === null || centre.helm === null ? out.steer * .9 : shape(w, centre.helm, 50);
  out.weight = touch ? ease(out.weight, held.weight) : l === null || centre.sail === null ? out.weight * .9 : shape(l, centre.sail, 32);
  const r = (v) => Math.round(v * 1000) / 1000;
  room.send({ t: 'in', q: ++q, s: r(out.steer), m: r(out.sheet), w: r(out.weight), k: tilt.shakes });
  $('wheel').firstElementChild.setAttribute('transform', `rotate(${out.steer * 80})`);
  if (document.body.dataset.screen === 'sail') drawSail();
  $('lean').firstElementChild.style.left = `${50 + out.weight * 44}%`;
}, 33);
