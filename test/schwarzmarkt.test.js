import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ROUNDS } from '../schwarzmarkt/game.js';

function setup() {
  const g = createGame(6), t = ['Anna', 'Ben', 'Cleo', 'Dani', 'Eli', 'Fips'].map(n => g.join(n));
  g.start();
  g.state.players.forEach(p => { p.role = 'Bankier'; });
  return { g, t, p: g.state.players };
}
const offer = (s, card, claim, buyer) => { const i = s.g.state.turn % 6; s.p[i].hand[0] = card; s.g.act(s.t[i], { type: 'offer', card: 0, claim, buyer }); };
const decide = (s, i, buy) => s.g.act(s.t[i], { type: 'decide', buy });

test('verteilt je 5 Karten, 20 Münzen und sechs verschiedene Rollen', () => {
  const g = createGame(6); 'abcdef'.split('').forEach(n => g.join(n)); g.start();
  assert.ok(g.state.players.every(p => p.hand.length === 5 && p.coins === 20));
  assert.equal(new Set(g.state.players.map(p => p.role)).size, 6);
});
test('Kaufen: Käufer zahlt, Karte ins Lager', () => {
  const s = setup(); offer(s, 'Gerümpel', 'Gold', 1); decide(s, 1, true);
  assert.deepEqual([s.p[0].coins, s.p[1].coins, s.p[1].stock], [24, 16, ['Gerümpel']]);
});
test('Lüge!: wer falsch liegt, zahlt, Karte ist weg', () => {
  const s = setup(); offer(s, 'Gerümpel', 'Seide', 1); decide(s, 1, false);
  assert.deepEqual([s.p[0].coins, s.p[1].coins], [17, 23]);
  offer(s, 'Gold', 'Gold', 2); decide(s, 2, false);
  assert.deepEqual([s.p[1].coins, s.p[2].coins, s.p[2].stock], [27, 16, []]);
});
test('Diplomat wehrt genau eine Strafe ab', () => {
  const s = setup(); s.p[1].role = 'Diplomat'; s.g.act(s.t[1], { type: 'arm' });
  offer(s, 'Gold', 'Gold', 1); decide(s, 1, false);
  assert.deepEqual([s.p[0].coins, s.p[1].coins, s.p[1].used], [20, 20, true]);
  assert.throws(() => s.g.act(s.t[1], { type: 'arm' }));
});
test('Zöllner sieht die Karte, sonst niemand', () => {
  const s = setup(); s.p[3].role = 'Zöllner'; offer(s, 'Gerümpel', 'Gold', 1); s.g.act(s.t[3], { type: 'peek' });
  assert.equal(s.g.view(s.t[3]).me.peek, 'Gerümpel');
  for (const x of [s.t[1], s.t[2], null]) assert.ok(!JSON.stringify({ ...s.g.view(x), me: null }).includes('Gerümpel'));
  assert.throws(() => s.g.act(s.t[3], { type: 'peek' }));
});
test('Kauf verrät dem Tisch die Karte nicht', () => {
  const s = setup(); offer(s, 'Gerümpel', 'Gold', 1); decide(s, 1, true);
  assert.ok(!JSON.stringify(s.g.view(null)).includes('Gerümpel'));
  assert.equal(s.g.view(s.t[1]).me.got.card, 'Gerümpel');
  assert.ok(!s.g.view(s.t[0]).me.got);
});
test('ungültige Züge werden abgelehnt', () => {
  const s = setup(), bad = a => assert.throws(() => s.g.act(s.t[0], { type: 'offer', card: 0, claim: 'Gold', buyer: 1, ...a }));
  bad({ claim: 'Gerümpel' }); bad({ claim: 'constructor' }); bad({ card: 'length' }); bad({ card: 9 }); bad({ buyer: 0 }); bad({ buyer: 6 });
  assert.throws(() => s.g.act(s.t[1], { type: 'offer', card: 0, claim: 'Gold', buyer: 2 }));
  assert.equal(s.p[0].hand.length, 5);
});
test('nicht zweimal hintereinander derselbe Käufer', () => {
  const s = setup();
  for (let i = 0; i < 6; i++) { offer(s, 'Gold', 'Gold', (i + 1) % 6); decide(s, (i + 1) % 6, true); }
  assert.throws(() => offer(s, 'Gold', 'Gold', 1)); offer(s, 'Gold', 'Gold', 2);
});
test('Abrechnung: Rollenbonus, Gold bei Gleichstand, geteilter Sieg', () => {
  const s = setup();
  const last = 6 * ROUNDS - 1; s.g.state.turn = last;
  const set = (i, role, coins, stock, forged = 0) => Object.assign(s.p[i], { role, coins, stock, forged });
  set(0, 'Händlerin', 10, ['Gold', 'Seide', 'Gewürze']);  // 10+15+5 = 30, 1 Gold
  set(1, 'Sammler', 16, ['Seide', 'Seide']);              // 16+10+4 = 30, 0 Gold
  set(2, 'Bankier', 19, ['Gold']);                        // 19+7+4 = 30, 1 Gold
  set(3, 'Fälscherin', 5, [], 4);
  set(4, 'Zöllner', 0, []); set(5, 'Diplomat', 0, []);
  offer(s, 'Gerümpel', 'Gewürze', 4); decide(s, 4, true);
  const r = Object.fromEntries(s.g.state.ranking.map(x => [x.name, [x.total, x.place]]));
  assert.deepEqual(r, { Anna: [30, 1], Cleo: [30, 1], Ben: [30, 3], Dani: [9, 4], Fips: [2, 5], Eli: [-2, 6] });
});
test('Fälscherin bekommt nur das erste Gerümpel extra, erst am Ende', () => {
  const s = setup(); s.p[0].role = 'Fälscherin'; offer(s, 'Gerümpel', 'Gold', 1); decide(s, 1, true);
  assert.deepEqual([s.p[0].coins, s.p[0].forged], [24, 4]);
  s.g.state.turn = 6; offer(s, 'Gerümpel', 'Seide', 2); decide(s, 2, true);
  assert.equal(s.p[0].forged, 4);
});
test('zurück an den Platz mit neuem Handy, doppelte Namen nur dann', () => {
  const g = createGame(2); g.join('Anna'); assert.throws(() => g.join('anna')); g.join('Ben'); g.start();
  assert.throws(() => g.join('Cleo'));
  assert.equal(g.view(g.join('ANNA')).me.i, 0);
});
test('gespeicherter Stand geht nach dem Neuladen weiter', () => {
  const s = setup(); offer(s, 'Gold', 'Gold', 1);
  const g = createGame(6, JSON.parse(JSON.stringify(s.g.state)));
  g.act(s.t[1], { type: 'decide', buy: true });
  assert.deepEqual([g.view(s.t[1]).me.stock, g.state.turn], [['Gold'], 1]);
});
