// Phones and computer talk directly (WebRTC). PeerJS's free server only introduces them.
// Every phone has two lines to the computer:
//   sure  in order, nothing gets lost: joining, buttons, what to show
//   fast  a lost message is never sent again: steering and the live picture, where only the newest counts
// For tests or an own server: add ?peer=host:port to the address of both pages.
const own = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('peer');
const options = () => {
  if (!own) return {};
  const [host, port] = own.split(':');
  return { host, port: +port || 443, path: '/', secure: !port || +port === 443 };
};
const PREFIX = 'tk-racing-v1-', LETTERS = 'BCDFGHJKLMNPRSTVWXZ', FAST = 77;
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

// Lets a numbered message through only if it is newer than everything before it.
export const newest = () => { let last = -1; return (n) => { if (!(n > last)) return false; last = n; return true; }; };

function openFast(c, on) {
  try {
    const f = c.fast = c.peerConnection.createDataChannel('fast', { negotiated: true, id: FAST, ordered: false, maxRetransmits: 0 });
    f.onmessage = (e) => { try { const d = JSON.parse(e.data); if (d && typeof d === 'object') on(d); } catch { /* half a message */ } };
  } catch { /* everything then takes the sure line */ }
}
// What does not fit through right now is left out: the next message is newer anyway.
export function sendFast(c, d) {
  try {
    if (c.fast?.readyState === 'open') { if (c.fast.bufferedAmount < 1500) c.fast.send(JSON.stringify(d)); return; }
    if (c.open && (c.dataChannel?.bufferedAmount ?? 0) < 1500) c.send(d);
  } catch { /* closing */ }
}
export function sendSure(c, d) { try { if (c?.open) c.send(d); } catch { /* closing */ } }
export const clogged = (c) => (c?.dataChannel?.bufferedAmount ?? 0) > 4000;

// on: { code(c), status(ok), message(conn, data), leave(conn) }
export function hostRoom(on) {
  let code = null, tries = 0, peer;
  try { code = sessionStorage.getItem('tk-code'); } catch { /* private mode */ }
  const open = () => {
    code ||= newCode();
    const p = peer = new Peer(PREFIX + code, options());
    p.on('open', () => { tries = 0; try { sessionStorage.setItem('tk-code', code); } catch { /* fine */ } on.code(code); on.status(true); });
    p.on('connection', (c) => {
      c.on('open', () => openFast(c, (d) => on.message(c, d)));
      c.on('data', (d) => { if (d && typeof d === 'object') on.message(c, d); });
      c.on('close', () => on.leave(c)); c.on('error', () => on.leave(c));
    });
    // Losing the introduction server does not hurt phones that are already connected.
    p.on('disconnected', () => on.status(false));
    p.on('error', (e) => {
      if (e.type === 'unavailable-id') { // our own code after a reload, or someone else's
        p.destroy(); if (++tries > 4) { code = null; tries = 0; } setTimeout(open, 1500);
      } else if (p.destroyed && p === peer) { on.status(false); setTimeout(open, 3000); }
    });
  };
  // a phone that dropped out needs the server to find its way back, so keep trying to reach it
  setInterval(() => { if (peer && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* next time */ } }, 3000);
  addEventListener('beforeunload', () => peer?.destroy());
  open();
}

// on: { status('connecting' | 'open' | 'lost' | 'noroom' | 'offline'), message(data) }
// The line in use is only given up once a new one stands, so a short gap in the Wi-Fi heals by itself.
export function joinRoom(code, hello, on) {
  const QUIET = 1800, PATIENCE = 6000;   // ms without a word: look for a new line; how long a new line may take
  let peer, peers = [], conn = null, next = null, since = 0, fails = 0, heard = 0, stopped = false, shown = '';
  const status = (s) => { if (s !== shown) { shown = s; on.status(s); } };
  const drop = () => { for (const p of peers) if (p !== peer) p.destroy(); peers = peers.filter((p) => p === peer); }; // the earlier introductions
  const alive = () => conn?.open && Date.now() - heard < QUIET;
  function fresh() { // a new introduction, for example after the phone changed its network
    const p = peer = new Peer(options()); next = null; if (!conn?.open) drop(); peers.push(p);
    p.on('open', () => { if (p === peer && !next) dial(); });
    p.on('error', (e) => { if (p !== peer || alive()) return; status(e.type === 'peer-unavailable' ? 'noroom' : shown === 'lost' ? 'lost' : 'offline'); if (next) { next.close(); next = null; } fails++; since = Date.now() - PATIENCE + 1500; });
  }
  function dial() {
    since = Date.now(); if (next) next.close();
    const c = next = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    if (!c) { next = null; return; }
    const hear = (d) => { if (c === conn) { heard = Date.now(); if (shown !== 'open') status('open'); on.message(d); } };
    c.on('open', () => {
      if (stopped || c !== next) return c.close();
      const old = conn; conn = c; next = null; fails = 0; heard = Date.now(); openFast(c, hear); sendSure(c, hello()); status('open');
      old?.close(); drop();
    });
    c.on('data', hear);
    c.on('close', () => { if (c === conn) { conn = null; look(); } });
    c.on('error', () => { if (c === next) { next = null; fails++; } });
  }
  function look(now) { // called often: is everything all right, and if not, what next?
    if (stopped || alive()) return;
    if (conn || shown === 'open') status('lost');
    if (!now && since && Date.now() - since < PATIENCE) return;
    if (next) fails++;
    since = Date.now();
    if (!peer || peer.destroyed || fails >= 2) { fails = 0; fresh(); } else if (peer.disconnected) { fails++; try { peer.reconnect(); } catch { fresh(); } } else if (peer.open) dial();
  }
  const timer = setInterval(look, 300), wake = () => { if (!document.hidden) setTimeout(() => look(true), 400); }; // back from another app: the old line gets a moment to speak up
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);
  status('connecting'); since = Date.now(); fresh();
  return {
    fast(d) { if (conn?.open) sendFast(conn, d); },
    sure(d) { if (conn?.open) sendSure(conn, d); },
    stop() { stopped = true; clearInterval(timer); for (const e of ['online', 'pageshow']) removeEventListener(e, wake); document.removeEventListener('visibilitychange', wake); for (const p of peers) p.destroy(); },
    get conn() { return conn; },
  };
}
