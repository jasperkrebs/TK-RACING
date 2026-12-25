// Handy (/) und Tisch (/tisch) in einer Seite. Der Server schickt nach jeder Aktion den ganzen sichtbaren Stand.
const board = location.pathname === '/tisch', key = 'sm' + location.search;
const PRICE = { Gold: 4, Seide: 3, 'Gewürze': 2 };
const ROLE = {
  'Zöllner': 'Du darfst einmal im Spiel eine angebotene Karte heimlich ansehen.',
  'Fälscherin': 'Verkaufst du Gerümpel, bringt dir das erste Mal den Preis am Ende noch einmal.',
  Diplomat: 'Du darfst einmal eine Strafe abwehren. Schalte den Schutz vorher ein.',
  'Händlerin': '+5 am Ende, wenn Gold, Seide und Gewürze in deinem Lager liegen.',
  Sammler: '+2 am Ende für jede Seide in deinem Lager.',
  Bankier: '+4 am Ende, einfach so.',
};
const ICON = {
  Gold: '<path d="M14 18h20l6 20H8z" fill="#f2a93b"/><path d="M14 18h20l2 7H12z" fill="#ffd27a"/>',
  Seide: '<path d="M10 12h26v24q-4 5-8 0t-9 0-9 0z" fill="#a23b6b"/><ellipse cx="23" cy="12" rx="13" ry="4.5" fill="#d873a0"/><path d="M17 20v13M25 20v13" stroke="#d873a0" stroke-width="2"/>',
  'Gewürze': '<path d="M9 28h30q-2 13-15 13T9 28z" fill="#2f8f83"/><path d="M12 28q5-16 12-16t12 16z" fill="#b8432f"/><circle cx="21" cy="21" r="1.6" fill="#f6ead2"/><circle cx="27" cy="24" r="1.6" fill="#f6ead2"/>',
  'Gerümpel': '<path d="M14 14h17l-2 26H16z" fill="#8c8292"/><path d="M12 14h21M31 18q8 1 6 8t-7 6" fill="none" stroke="#5d5463" stroke-width="3"/><path d="M20 14l3 9-4 5 4 12" fill="none" stroke="#2a1635" stroke-width="1.8"/>',
};
const $ = id => document.getElementById(id);
let token = localStorage.getItem(key) || '', S, sel = {}, es, until = 0, rang = true, busy = false, urlIndex = 0, sound, wasMine = false;

function connect() {
  es?.close();
  es = new EventSource('/events?' + (board ? 'tisch' : 'token=' + token));
  es.onopen = () => { $('net').hidden = true; };
  es.onerror = () => { $('net').hidden = false; if (es.readyState === 2) setTimeout(connect, 2000); };
  es.onmessage = e => {
    S = JSON.parse(e.data);
    if (S.offer) { if (Date.now() > until) rang = false; until = Date.now() + S.offer.left; if (!S.offer.left) rang = true; } else { until = 0; rang = true; }
    if (!S.me || S.phase !== 'play' || S.turn !== S.me.i || S.offer) sel = {};
    render();
  };
}
async function send(a) {
  if (busy) return;
  busy = true;
  try {
    const r = await fetch('/api', { method: 'POST', body: JSON.stringify({ ...a, token }) }), j = await r.json();
    $('err').textContent = j.error || '';
    if (j.token) { token = j.token; localStorage.setItem(key, token); connect(); }
  } catch { $('err').textContent = 'Der Laptop antwortet nicht. Bist du im selben WLAN?'; }
  busy = false;
}
function pick(k, v) { sel[k] = v; render(); }
function offer() { send({ type: 'offer', ...sel }); }
function begin() { sound ||= new (window.AudioContext || window.webkitAudioContext)(); send({ type: 'start' }); }
function sure(b, type) { if (b.dataset.sure) send({ type }); else { b.dataset.sure = 1; b.textContent = 'Wirklich? Nochmal tippen'; } }
function gong() {
  if (!sound) return;
  for (const [f, v] of [[220, .3], [331, .15], [554, .08]]) {
    const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime;
    o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + 2);
    o.connect(g).connect(sound.destination); o.start(); o.stop(t + 2);
  }
}

const btn = (label, click, extra = '') => `<button type="button" onclick='${click}' ${extra}>${label}</button>`;
const face = c => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICON[c]}</svg><span>${c}</span>`;
const clock = () => '<div class="clock"><i></i></div><p id="secs"></p>';
const coins = n => n + (Math.abs(n) === 1 ? ' Münze' : ' Münzen');

function tick() {
  const bar = document.querySelector('.clock i'); if (!bar) return;
  const left = Math.max(0, until - Date.now()), text = left ? `Noch ${Math.ceil(left / 1000)} Sekunden zum Reden` : 'Zeit ist um. Bitte entscheiden!';
  bar.style.transform = `scaleX(${left / 30000})`;
  if ($('secs').textContent !== text) $('secs').textContent = text;
  if (!left && !rang) { rang = true; if (board) gong(); }
}
setInterval(tick, 100);

const scores = () => '<table><tr><th>Name<th>Münzen<th>Hand<th>Lager</tr>' + S.players.map((p, i) =>
  `<tr class="${S.phase === 'play' && i === S.turn ? 'now' : ''}"><td>${p.name}<td>${p.coins}<td>${p.cards}<td>${p.stock}`).join('') + '</table>';

function result() {
  const win = S.ranking.filter(r => r.place === 1).map(r => r.name);
  const names = win.length > 1 ? win.slice(0, -1).join(', ') + ' und ' + win.at(-1) : win[0];
  return `<h2>${win.length > 1 ? `Geteilter Sieg: ${names}` : `${names} gewinnt!`}</h2>`
    + '<table><tr><th>Platz und Name<th>Münzen<th>Lager<th>Bonus<th>Gesamt</tr>' + S.ranking.map(r =>
      `<tr class="${r.place === 1 ? 'now' : ''}"><td>${r.place}. ${r.name}<small>${r.role}</small><td>${r.coins}<td>${r.stock}<td>${r.bonus}<td><b>${r.total}</b>`).join('') + '</table>'
    + (S.ranking.some((r, i, a) => a[i + 1]?.total === r.total) ? '<p><small>Bei gleicher Punktzahl zählt, wer mehr Gold im Lager hat.</small></p>' : '');
}
const rules = () => `<details ${$('rules')?.open ? 'open' : ''} id="rules"><summary>Regeln und Werte</summary><ul>
<li>Biete eine Karte verdeckt an. Du darfst dabei lügen.</li>
<li>Kaufen: Der Preis wird bezahlt, die Karte kommt ins Lager.</li>
<li>„Lüge!“: Wer falsch liegt, zahlt den Preis an den anderen. Die Karte ist weg.</li>
<li>Preis und Wert am Ende: Gold 4 und 7, Seide 3 und 5, Gewürze 2 und 3. Gerümpel ist nichts wert.</li>
<li>Im Spiel sind 8 Gold, 8 Seide, 8 Gewürze und 12 Gerümpel. Schulden sind erlaubt.</li></ul></details>`;

function table() {
  const reset = btn('Alles zurücksetzen', 'sure(this,"reset")', 'class="quiet"');
  if (S.phase === 'lobby') {
    const url = S.urls[urlIndex % S.urls.length]; let join = '<h2>Kein WLAN gefunden</h2><p>Verbinde den Laptop mit dem WLAN und lade diese Seite neu.</p>';
    if (url) {
      const q = qrcode(0, 'M'); q.addData(url); q.make();
      join = `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><p class="url">${url}</p>`
        + (S.urls.length > 1 ? `<p>${btn('Klappt nicht? Andere Adresse zeigen', 'urlIndex++;render()', 'class="quiet"')}</p>` : '');
    }
    const missing = S.size - S.players.length;
    return `<div class="board"><section><h2>Mit dem Handy scannen</h2><p>Alle müssen im selben WLAN sein.</p>${join}</section><section><h2>${S.players.length} von ${S.size} dabei</h2><table>`
      + S.players.map((p, i) => `<tr><td>${p.name}<td>${btn('Entfernen', `send({type:"remove",name:S.players[${i}].name})`, 'class="quiet"')}`).join('')
      + `</table><div class="controls">${btn(missing ? `Es ${missing === 1 ? 'fehlt' : 'fehlen'} noch ${missing}` : 'Spiel starten', 'begin()', missing ? 'disabled' : 'class="go"')}${reset}</div></section></div>`;
  }
  if (S.phase === 'end') return `<p class="news">${S.news}</p>${result()}<div class="controls">${btn('Neues Spiel, gleiche Leute', 'begin()', 'class="go"')}${reset}</div>`;
  const o = S.offer, l = S.last; let stage;
  if (o) stage = `<div class="show"><span class="card back"></span><div><h2>${S.players[o.seller].name} bietet ${S.players[o.buyer].name} <em>${o.claim}</em> an</h2><p>Preis: ${coins(o.price)}. Glaubt ihr das?</p></div></div>${clock()}`;
  else {
    stage = l ? `<div class="show"><span class="card flip ${l.buy ? 'back' : ''}">${l.buy ? '' : face(l.card)}</span><div><p class="verdict ${l.buy ? '' : l.truth ? 'true' : 'lie'}">${l.buy ? 'Gekauft' : l.truth ? 'Das war die Wahrheit' : 'Gelogen!'}</p><p>${S.news}</p></div></div>` : `<p class="news">${S.news}</p>`;
    stage += `<h2 style="margin-top:1em"><em>${S.players[S.turn].name}</em> ist dran</h2>`;
  }
  return `<div class="board"><section class="stage">${stage}</section><section>${scores()}<div class="controls">${reset}</div></section></div>`;
}

function phone() {
  const m = S.me, o = S.offer;
  if (S.phase === 'end') return result() + '<p>Am Laptop könnt ihr ein neues Spiel starten.</p>';
  if (!m) return `<h2>${S.phase === 'play' ? 'Das Spiel läuft schon' : 'Wer bist du?'}</h2>${S.phase === 'play' ? '<p>Warst du dabei? Dann gib deinen Namen von vorhin ein.</p>' : ''}
    <form onsubmit='event.preventDefault();send({type:"join",name:$("name").value})'><label for="name">Dein Name</label><input id="name" maxlength="14" autocomplete="off"><button class="go wide">Mitspielen</button></form>` + rules();
  if (S.phase === 'lobby') return `<h2>Du bist dabei, ${S.players[m.i].name}.</h2><p>${S.players.length} von ${S.size} sind da. Das Spiel startet am Laptop.</p><p>${S.players.map(p => p.name).join(', ')}</p>` + rules();

  const mine = S.turn === m.i && !o, name = i => S.players[i].name;
  let h = `<div class="me"><div><b class="coins">${S.players[m.i].coins}</b>Münzen</div><p><b>${m.role}${m.used ? ' (verbraucht)' : ''}</b>${ROLE[m.role]}</p></div>`;
  if (o && o.buyer === m.i) h += `<div class="call"><h2>${name(o.seller)} bietet dir „${o.claim}“ an</h2>${clock()}<div class="row">${btn(`Kaufen<small>für ${coins(o.price)}</small>`, 'send({type:"decide",buy:true})', 'class="go"')}${btn(`Lüge!<small>Strafe: ${o.price}</small>`, 'send({type:"decide",buy:false})', 'class="no"')}</div></div>`;
  else if (o) h += `<div class="call"><h2>${o.seller === m.i ? 'Du bietest' : name(o.seller) + ' bietet'} ${name(o.buyer)} „${o.claim}“ an</h2>${clock()}</div>`;
  else h += `<p class="news">${S.news}</p>` + (mine ? '' : `<h2>${name(S.turn)} ist dran</h2>`);
  if (o && m.role === 'Zöllner' && !m.used && o.seller !== m.i) h += btn('Karte heimlich ansehen', 'send({type:"peek"})', 'class="wide"');
  if (m.got) h += `<p class="news">${m.got.card === m.got.claim ? 'Ehrlicher Handel' : 'Geschwindelt'}: Du hast <b>${m.got.card}</b> bekommen.</p>`;
  if (m.peek) h += `<p class="news">Heimlich gesehen: <b>${m.peek}</b></p>`;
  if (m.role === 'Diplomat' && !m.used) h += btn(m.armed ? 'Schutz ist an' : 'Schutz einschalten', 'send({type:"arm"})', `class="wide ${m.armed ? 'on' : ''}" aria-pressed="${m.armed}"`);
  h += `<h2>${mine ? 'Du bist dran. Wähle eine Karte' : 'Deine Hand'}</h2><div class="hand">` + m.hand.map((c, i) => btn(face(c), `pick("card",${i})`, `class="card ${sel.card === i ? 'on' : ''}" ${mine ? '' : 'disabled'}`)).join('') + '</div>';
  if (mine) {
    h += '<h2>Ich behaupte, es ist</h2><div class="row">' + Object.keys(PRICE).map(g => btn(`${g}<small>Preis ${PRICE[g]}</small>`, `pick("claim","${g}")`, sel.claim === g ? 'class="on"' : '')).join('') + '</div>';
    h += '<h2>Ich biete es an</h2><div class="pick">' + S.players.map((p, i) => i === m.i ? '' : btn(p.name + (m.lastBuyer === i ? '<small>war gerade</small>' : ''), `pick("buyer",${i})`, (sel.buyer === i ? 'class="on" ' : '') + (m.lastBuyer === i && S.size > 2 ? 'disabled' : ''))).join('') + '</div>';
    h += '<p>' + btn('Anbieten', 'offer()', `class="go wide" ${sel.card != null && sel.claim && sel.buyer != null ? '' : 'disabled'}`) + '</p>';
  }
  return h + `<h2>Dein Lager</h2><p>${m.stock.join(', ') || 'noch leer'}</p>` + scores() + rules();
}

function render() {
  $('round').textContent = S.phase === 'play' ? `Runde ${S.round} von ${S.rounds}` : '';
  // Beim Tippen des Namens nicht dazwischenfunken
  if (!board && !S.me && S.phase !== 'end' && $('name') && $('app').dataset.phase === S.phase) return;
  $('app').dataset.phase = S.phase;
  $('app').innerHTML = board ? table() : phone();
  tick();
  const mine = !!S.me && S.phase === 'play' && (S.offer ? S.offer.buyer : S.turn) === S.me.i;
  if (mine && !wasMine) { scrollTo(0, 0); try { navigator.vibrate?.(120); } catch {} }
  wasMine = mine;
}
if (board) { document.body.classList.add('table'); document.documentElement.classList.add('big'); }
connect();
