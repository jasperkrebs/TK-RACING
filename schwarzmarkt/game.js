// Schwarzmarkt: die Spielregeln, ohne Netzwerk. Läuft im Browser am Tisch. Getestet mit: npm test

export const ROUNDS = 4, TALK_MS = 30000;
export const PRICE = { Gold: 4, Seide: 3, 'Gewürze': 2 };
const VALUE = { Gold: 7, Seide: 5, 'Gewürze': 3, 'Gerümpel': 0 };
const DECK = { Gold: 8, Seide: 8, 'Gewürze': 8, 'Gerümpel': 12 };
const ROLES = ['Zöllner', 'Fälscherin', 'Diplomat', 'Händlerin', 'Sammler', 'Bankier'];

const random = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const need = (ok, message) => { if (!ok) throw Object.assign(new Error(message), { rule: true }); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const count = (list, x) => list.filter(c => c === x).length;

// saved: ein früherer Stand (game.state), damit der Tisch nach dem Neuladen weitermacht
export function createGame(size = 6, saved = null) {
  let G;
  const reset = () => { G = { phase: 'lobby', players: [], turn: 0, offer: null, last: null, news: 'Wartet auf Mitspielende.', ranking: null }; };
  if (saved) G = saved; else reset();

  function join(rawName) {
    const name = String(rawName || '').replace(/[<>&"']/g, '').trim().slice(0, 14);
    need(name, 'Bitte gib deinen Namen ein.');
    const token = newToken();
    const same = G.players.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (G.phase !== 'lobby') {
      // Handy gewechselt oder Browser geleert: mit demselben Namen zurück an den Platz
      need(same, 'Das Spiel läuft schon. Warst du dabei? Dann gib genau deinen Namen von vorhin ein.');
      same.token = token;
      G.news = `${same.name} spielt jetzt auf einem anderen Handy weiter.`;
      return token;
    }
    need(!same, 'Den Namen gibt es schon. Nimm bitte einen anderen.');
    need(G.players.length < size, 'Kein Platz frei.');
    G.players.push({ name, token });
    G.news = `${name} ist dabei.`;
    return token;
  }

  function remove(name) {
    need(G.phase === 'lobby', 'Das geht nur vor dem Spiel.');
    G.players = G.players.filter(p => p.name !== name);
    G.news = `${name} ist nicht mehr dabei.`;
  }

  function start() {
    need(G.phase !== 'play', 'Das Spiel läuft schon.');
    need(G.players.length === size, `Es müssen ${size} Personen beigetreten sein.`);
    const deck = shuffle(Object.entries(DECK).flatMap(([k, n]) => Array(n).fill(k)));
    const roles = shuffle([...ROLES]);
    G.players.forEach((p, i) => Object.assign(p, {
      hand: deck.splice(0, 5), stock: [], coins: 20, role: roles[i % roles.length],
      used: false, armed: false, forged: 0, lastBuyer: null, peek: null, got: null,
    }));
    Object.assign(G, { phase: 'play', turn: 0, offer: null, last: null, ranking: null, news: 'Der Markt ist eröffnet.' });
  }

  // Strafe nach „Lüge!“. Gibt zurück, ob der Diplomat sie abgewehrt hat.
  function fine(from, to, sum) {
    if (from.armed) { from.armed = false; from.used = true; return true; }
    from.coins -= sum; to.coins += sum;
    return false;
  }

  function finish() {
    G.ranking = G.players.map(p => {
      const stock = p.stock.reduce((s, c) => s + VALUE[c], 0);
      let bonus = 0;
      if (p.role === 'Fälscherin') bonus = p.forged;
      if (p.role === 'Händlerin' && Object.keys(PRICE).every(g => p.stock.includes(g))) bonus = 5;
      if (p.role === 'Sammler') bonus = 2 * count(p.stock, 'Seide');
      if (p.role === 'Bankier') bonus = 4;
      return { name: p.name, role: p.role, coins: p.coins, stock, bonus, total: p.coins + stock + bonus, gold: count(p.stock, 'Gold') };
    }).sort((a, b) => b.total - a.total || b.gold - a.gold);
    // Gleich viele Punkte und gleich viel Gold: geteilter Platz
    G.ranking.forEach((r, i, all) => {
      const up = all[i - 1];
      r.place = up && up.total === r.total && up.gold === r.gold ? up.place : i + 1;
    });
    G.phase = 'end';
  }

  function act(token, a) {
    const me = G.players.find(p => p.token === token);
    need(me, 'Bitte neu beitreten.');
    need(G.phase === 'play', 'Gerade läuft kein Spiel.');
    const seller = G.players[G.turn % size], o = G.offer;
    if (a.type === 'offer') {
      need(me === seller && !o, 'Du bist nicht dran.');
      const buyer = Number.isInteger(a.buyer) && G.players[a.buyer];
      const card = Number.isInteger(a.card) && me.hand[a.card];
      need(card && Object.hasOwn(PRICE, a.claim) && buyer && buyer !== me, 'Wähle Karte, Ware und Käufer.');
      need(size < 3 || a.buyer !== me.lastBuyer, 'Nicht zweimal hintereinander dieselbe Person.');
      me.hand.splice(a.card, 1); me.lastBuyer = a.buyer;
      G.offer = { seller: G.turn % size, buyer: a.buyer, claim: a.claim, card, until: Date.now() + TALK_MS };
      G.last = null; G.players.forEach(p => { p.got = null; });
      G.news = `${me.name} bietet ${buyer.name} „${a.claim}“ an.`;
    } else if (a.type === 'decide') {
      need(o && G.players[o.buyer] === me, 'Du bist nicht Käufer.');
      need(typeof a.buy === 'boolean', 'Kaufen oder Lüge?');
      const price = PRICE[o.claim], s = G.players[o.seller], truth = o.card === o.claim;
      if (a.buy) {
        me.coins -= price; s.coins += price; me.stock.push(o.card);
        me.got = { card: o.card, claim: o.claim };
        // Fälscherin-Bonus erst bei der Abrechnung, sonst verrät der Münzstand die Karte
        if (s.role === 'Fälscherin' && o.card === 'Gerümpel' && !s.forged) s.forged = price;
        G.news = `${me.name} kauft „${o.claim}“ von ${s.name} für ${price} Münzen.`;
        G.last = { buy: true, claim: o.claim };
      } else {
        const [loser, winner] = truth ? [me, s] : [s, me];
        const saved = fine(loser, winner, price);
        G.news = `${me.name} ruft „Lüge!“. Es war ${o.card}: ${truth ? `${s.name} hat die Wahrheit gesagt` : `${s.name} hat gelogen`}. `
          + (saved ? `${loser.name} ist Diplomat und zahlt nicht.` : `${loser.name} zahlt ${price} Münzen an ${winner.name}.`);
        G.last = { buy: false, claim: o.claim, card: o.card, truth };
      }
      G.offer = null; G.players.forEach(p => { p.peek = null; }); G.turn++;
      if (G.turn >= size * ROUNDS) finish();
    } else if (a.type === 'peek') {
      need(me.role === 'Zöllner' && !me.used && o && G.players[o.seller] !== me, 'Geht gerade nicht.');
      me.used = true; me.peek = o.card;
    } else if (a.type === 'arm') {
      need(me.role === 'Diplomat' && !me.used, 'Geht gerade nicht.');
      me.armed = !me.armed;
    } else need(false, 'Unbekannte Aktion.');
  }

  // Jeder bekommt nur, was er sehen darf. Ohne gültigen Platz (Tisch) gibt es kein „me“.
  function view(token) {
    const i = token ? G.players.findIndex(p => p.token === token) : -1, me = G.players[i], o = G.offer;
    return {
      phase: G.phase, size, news: G.news, last: G.last, ranking: G.ranking,
      round: Math.min(ROUNDS, Math.floor(G.turn / size) + 1), rounds: ROUNDS, turn: G.turn % size,
      players: G.players.map(p => ({ name: p.name, coins: p.coins ?? 20, cards: p.hand?.length ?? 0, stock: p.stock?.length ?? 0 })),
      offer: o && { seller: o.seller, buyer: o.buyer, claim: o.claim, price: PRICE[o.claim], left: Math.max(0, o.until - Date.now()) },
      me: me && { i, hand: me.hand || [], stock: me.stock || [], role: me.role, used: me.used, armed: me.armed, peek: me.peek, got: me.got, lastBuyer: me.lastBuyer },
    };
  }

  return { join, remove, start, reset, act, view, get state() { return G; } };
}
