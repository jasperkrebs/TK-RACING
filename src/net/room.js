// Phones and computer talk directly (WebRTC). PeerJS's free server only introduces them.
// For tests or an own server: add ?peer=host:port to the address of both pages.
const own = new URLSearchParams(location.search).get('peer');
const options = () => {
  if (!own) return {};
  const [host, port] = own.split(':');
  return { host, port: +port || 443, path: '/', secure: !port || +port === 443 };
};
const PREFIX = 'tk-racing-v1-', LETTERS = 'BCDFGHJKLMNPRSTVWXZ';
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

// on: { code(c), status(ok), join(conn), message(conn, data), leave(conn) }
export function hostRoom(on) {
  let code = null, tries = 0, peer;
  try { code = sessionStorage.getItem('tk-code'); } catch { /* private mode */ }
  const open = () => {
    code ||= newCode();
    peer = new Peer(PREFIX + code, options());
    peer.on('open', () => { tries = 0; try { sessionStorage.setItem('tk-code', code); } catch { /* fine */ } on.code(code); on.status(true); });
    peer.on('connection', (c) => {
      c.on('open', () => on.join(c));
      c.on('data', (d) => { if (d && typeof d === 'object') on.message(c, d); });
      c.on('close', () => on.leave(c)); c.on('error', () => on.leave(c));
    });
    // Losing the introduction server does not hurt phones that are already connected.
    peer.on('disconnected', () => { on.status(false); setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') { // our own code after a reload, or someone else's
        peer.destroy(); if (++tries > 4) { code = null; tries = 0; } setTimeout(open, 1500);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        on.status(false); if (peer.destroyed) setTimeout(open, 3000);
      }
    });
  };
  addEventListener('beforeunload', () => peer?.destroy());
  open();
}

// on: { status('connecting' | 'open' | 'lost' | 'noroom' | 'offline'), message(data) }
export function joinRoom(code, hello, on) {
  let peer, conn, stopped = false, timer, heard = 0;
  const again = (ms) => { clearTimeout(timer); if (!stopped) timer = setTimeout(connect, ms); };
  function connect() {
    if (stopped) return;
    conn?.close();
    if (!peer || peer.destroyed) {
      peer = new Peer(options());
      peer.on('open', dial);
      peer.on('error', (e) => { on.status(e.type === 'peer-unavailable' ? 'noroom' : 'offline'); again(2500); });
    } else if (peer.disconnected) { peer.reconnect(); again(3000); } else dial();
  }
  function dial() {
    clearTimeout(timer);
    const c = conn = peer.connect(PREFIX + code, { reliable: false, serialization: 'json' });
    again(9000); // no answer: try again
    c.on('open', () => { if (c !== conn) return; clearTimeout(timer); heard = Date.now(); c.send(hello()); on.status('open'); });
    c.on('data', (d) => { if (c === conn) { heard = Date.now(); on.message(d); } });
    c.on('close', () => { if (c === conn && !stopped) { on.status('lost'); again(700); } });
  }
  setInterval(() => { if (!stopped && conn?.open && Date.now() - heard > 4000) { heard = Date.now(); on.status('lost'); connect(); } }, 1000);
  on.status('connecting'); connect();
  return {
    send(d) { if (conn?.open && (conn.dataChannel?.bufferedAmount ?? 0) < 4000) conn.send(d); },
    stop() { stopped = true; clearTimeout(timer); peer?.destroy(); },
  };
}
