// Handys und Tisch sprechen direkt miteinander (WebRTC). Der kostenlose PeerJS-Server stellt sie nur einander vor.
// Eigene Datei statt src/net/room.js: Karten brauchen zuverlässige Zustellung und eigene Codes, das Segelspiel nicht.
// Zum Testen: ?peer=host:port an beide Adressen hängen.
const own = new URLSearchParams(location.search).get('peer');
const options = () => {
  if (!own) return {};
  const [host, port] = own.split(':');
  return { host, port: +port || 443, path: '/', secure: !port || +port === 443 };
};
const PREFIX = 'tk-schwarzmarkt-v1-', LETTERS = 'BCDFGHJKLMNPRSTVWXZ', BEAT = 1500, SILENCE = 7000;
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = s => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

// on: { code(c), status(ok), message(conn, data), leave(conn) }; busy(): läuft ein Spiel, dessen Code bleiben soll?
export function openTable(on, busy) {
  let code = localStorage.getItem('sm-code'), tries = 0, peer;
  const conns = new Set();
  const open = () => {
    code ||= newCode();
    peer = new Peer(PREFIX + code, options());
    peer.on('open', () => { tries = 0; localStorage.setItem('sm-code', code); on.code(code); on.status(true); });
    peer.on('connection', c => {
      const gone = () => { if (conns.delete(c)) on.leave(c); };
      c.on('open', () => conns.add(c));
      c.on('data', d => { if (d && typeof d === 'object') on.message(c, d); });
      c.on('close', gone); c.on('error', gone);
    });
    // Schon verbundene Handys brauchen den Vermittler nicht mehr
    peer.on('disconnected', () => { on.status(false); setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { // nach Neuladen oder Absturz ist der eigene Code kurz noch belegt
        peer.destroy(); if (++tries > (busy() ? 60 : 4)) { code = null; tries = 0; } setTimeout(open, 1500);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        on.status(false); if (peer.destroyed) setTimeout(open, 3000);
      }
    });
  };
  addEventListener('pagehide', () => peer?.destroy());
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  setInterval(() => conns.forEach(c => c.open && c.send({ t: 'beat' })), BEAT);
  open();
}

// on: { status('connecting' | 'open' | 'lost' | 'noroom' | 'offline'), message(data) }
export function joinTable(code, hello, on) {
  let peer, conn, timer, heard = 0;
  const again = ms => { clearTimeout(timer); timer = setTimeout(connect, ms); };
  function connect() {
    conn?.close();
    if (!peer || peer.destroyed) {
      peer = new Peer(options());
      peer.on('open', dial);
      peer.on('error', e => { on.status(e.type === 'peer-unavailable' ? 'noroom' : 'offline'); again(2500); });
    } else if (peer.disconnected) { peer.reconnect(); again(3000); } else dial();
  }
  function dial() {
    clearTimeout(timer);
    const c = conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    again(9000); // keine Antwort: noch einmal
    c.on('open', () => { if (c !== conn) return; clearTimeout(timer); heard = Date.now(); c.send(hello()); on.status('open'); });
    c.on('data', d => { if (c === conn) { heard = Date.now(); if (d.t !== 'beat') on.message(d); } });
    c.on('close', () => { if (c === conn) { on.status('lost'); again(700); } });
  }
  const check = () => { if (conn?.open && Date.now() - heard > SILENCE) { heard = Date.now(); on.status('lost'); connect(); } };
  setInterval(check, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  on.status('connecting'); connect();
  return { send(d) { if (!conn?.open) return false; conn.send(d); return true; } };
}
