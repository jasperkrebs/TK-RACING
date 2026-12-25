import { joinRoom, cleanCode } from '../src/net/room.js';
import { L, TEAMS, ROLES, HINTS, RACE_TEXT, ordinal } from '../src/text.js';
import { tilt, askTilt, wheelAngle, leanAngle, shape } from './tilt.js';

const $ = (id) => document.getElementById(id), all = (s) => document.querySelectorAll(s);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const id = store.get('tk-id') || Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36)).join(''); store.set('tk-id', id);

$('lname').textContent = L('Your name', 'Dein Name'); $('lcode').textContent = L('Code on the TV', 'Code vom Fernseher');
$('enter').textContent = L('Join', 'Mitspielen'); $('ready').textContent = L('Ready', 'Bereit'); $('swap').textContent = L('Swap jobs with partner', 'Aufgaben tauschen');
$('lout').textContent = L('let out', 'rauslassen'); $('lin').textContent = L('pull in', 'reinholen');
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
// The sail: drag anywhere on the area, no need to hit the handle.
let grab = null;
$('sheet').addEventListener('pointerdown', (e) => { $('sheet').setPointerCapture(e.pointerId); grab = { id: e.pointerId, y: e.clientY, v: out.sheet }; });
$('sheet').addEventListener('pointermove', (e) => { if (grab?.id === e.pointerId) out.sheet = Math.max(0, Math.min(1, grab.v + (grab.y - e.clientY) / ($('rope').clientHeight * .8))); });
for (const n of ['pointerup', 'pointercancel']) $('sheet').addEventListener(n, (e) => { if (grab?.id === e.pointerId) grab = null; });
$('shake').addEventListener('pointerdown', () => { tilt.shakes++; });
for (const n of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => { if (['helm', 'sail', 'shake'].includes(document.body.dataset.screen)) e.preventDefault(); }, { passive: false });

const HOW = {
  helm: L('You steer. Hold the phone in front of you like a steering wheel and turn it left or right.', 'Du steuerst. Halte das Handy wie ein Lenkrad vor dich und dreh es nach links oder rechts.'),
  sail: L('You set the sail: slide up to let it out, down to pull it in. Tilt the phone left or right to lean against the wind.', 'Du bedienst das Segel: hoch schieben lässt es raus, runter holt es rein. Kipp das Handy nach links oder rechts, um dich gegen den Wind zu lehnen.'),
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
    $('best').hidden = s.trim == null; if (s.trim != null) $('best').style.top = `${10 + (1 - Math.max(0, Math.min(1, s.sheet - s.trim))) * 80}%`;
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
  $('knob').style.top = `${10 + (1 - out.sheet) * 80}%`; $('lean').firstElementChild.style.left = `${50 + out.weight * 44}%`;
}, 33);
