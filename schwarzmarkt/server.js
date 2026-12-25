// Schwarzmarkt: lokaler Spielserver ohne Abhängigkeiten. Start: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { exec } = require('child_process');
const { createGame } = require('./game.js');

const PORT = Number(process.env.PORT) || 3000;
const game = createGame(Number(process.env.PLAYERS) || 6);
const clients = new Set();
const FILES = {
  '/': ['index.html', 'text/html'], '/tisch': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/qrcode.js': ['qrcode.js', 'text/javascript'],
};

// Adressen im WLAN, die wahrscheinlichste zuerst (virtuelle Adapter von WSL, VirtualBox usw. ans Ende)
function addresses() {
  const score = ({ name, address }) =>
    (/virtual|vethernet|vmware|vbox|wsl|docker|hyper-v|tailscale|zerotier|vpn|tun|tap/i.test(name) ? 10 : 0)
    + (address.startsWith('169.254.') ? 20 : 0)
    + (/wi-?fi|wlan|wl|^en0/i.test(name) ? 0 : 2) + (address.startsWith('192.168.') ? 0 : 1);
  return Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => list.filter(n => n.family === 'IPv4' && !n.internal).map(n => ({ name, address: n.address })))
    .sort((a, b) => score(a) - score(b)).map(a => `http://${a.address}:${PORT}`);
}

const push = c => {
  const v = game.view(c.token);
  if (c.table) v.urls = addresses();
  c.res.write(`data: ${JSON.stringify(v)}\n\n`);
};
setInterval(() => clients.forEach(c => c.res.write(':\n\n')), 20000);

function command(a) {
  if (a.type === 'join') return { token: game.join(a.name) };
  if (a.type === 'remove') game.remove(a.name);
  else if (a.type === 'start') game.start();
  else if (a.type === 'reset') game.reset();
  else game.act(a.token, a);
  return {};
}

const server = http.createServer((req, res) => {
  const [route, query] = req.url.split('?');
  if (route === '/events') {
    const q = new URLSearchParams(query);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    const c = { res, token: q.get('token'), table: q.has('tisch') };
    clients.add(c); push(c);
    req.on('close', () => clients.delete(c));
    return;
  }
  if (req.method === 'POST' && route === '/api') {
    const parts = []; let length = 0;
    req.on('data', d => { parts.push(d); length += d.length; if (length > 2000) req.destroy(); });
    req.on('end', () => {
      let out;
      try {
        out = command(JSON.parse(Buffer.concat(parts).toString('utf8')));
      } catch (e) {
        res.statusCode = 400;
        out = { error: e.rule ? e.message : 'Das hat nicht geklappt.' };
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(out));
      if (res.statusCode === 200) clients.forEach(push);
    });
    return;
  }
  const file = Object.hasOwn(FILES, route) && FILES[route];
  if (!file) { res.statusCode = 404; res.end(); return; }
  res.writeHead(200, { 'Content-Type': `${file[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
  res.end(fs.readFileSync(path.join(__dirname, 'public', file[0])));
});

const table = `http://localhost:${PORT}/tisch`;
const openTable = () => {
  if (!process.argv.includes('--open')) return;
  const open = { win32: 'start ""', darwin: 'open' }[process.platform];
  if (open) exec(`${open} ${table}`);
};
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`\nAnschluss ${PORT} ist schon belegt. Wahrscheinlich läuft das Spiel bereits: ${table}`);
  openTable();
  setTimeout(() => process.exit(1), 1000);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\nSchwarzmarkt läuft. Dieses Fenster offen lassen.\n\nTisch-Ansicht am Laptop: ${table}`);
  addresses().forEach(a => console.log(`Adresse für die Handys:  ${a}`));
  openTable();
});
