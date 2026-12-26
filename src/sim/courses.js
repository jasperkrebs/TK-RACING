// Course positions are in metres: u = towards the wind, c = to the right when looking at the wind.
// [u, c, facing] where facing is the direction (degrees, 0 = towards the wind, 90 = right) you have to pass the gate:
// in from the side you come from, and if the course turns back, around the outside of one of its posts.
// start: direction across the start line, which lies at 0, 0.
export const GATE_HALF = 34;   // half the width between the posts
export const START_HALF = 62;
export const ROUNDS = 3;       // races in a match

const twice = (lap) => [...lap, ...lap];
export const COURSES = [
  // straight into the wind and back with it, twice, like most regattas
  { id: 'updown', start: 0, bounds: [-230, 480, -210, 210], gates: twice([[390, 0, 0], [80, 0, 180]]) },
  // up to the top mark, out to the side mark, back to the bottom mark, twice
  { id: 'triangle', start: 0, bounds: [-230, 480, -210, 340], gates: twice([[380, 0, 60], [215, 230, 180], [80, 0, -60]]) },
  // these two open like SailGP: a sprint with the wind from the side to a first "speed gate"
  { id: 'winding', start: 95, bounds: [-150, 490, -260, 470], gates: [[-10, 230, 110], [100, 365, 15], [320, 250, -20], [380, 30, -110], [215, -70, 165], [150, 130, 120], [-10, 230, 110], [100, 365, 15], [320, 250, -20], [380, 30, -110]] },
  { id: 'slalom', start: 95, bounds: [-150, 610, -260, 400], gates: [[-10, 230, 40], [170, 130, 0], [330, 230, 0], [490, 110, -75], [430, -80, -160], [310, 60, 180], [190, -90, 180], [90, 90, 130], [60, 292, 60], [220, 290, 0], [300, -90, -80]] },
];
// The five fields of the two wheels, from gentle to extreme. wind in m/s, shift: how far the wind swings (degrees).
export const WINDS = [{ wind: 6.6, shift: 0, gusts: 5 }, { wind: 8, shift: 2, gusts: 6 }, { wind: 9.4, shift: 3, gusts: 8 }, { wind: 10.8, shift: 6, gusts: 9 }, { wind: 12.6, shift: 8, gusts: 10 }];
export const SEAS = [.08, .25, .6, 1.1, 1.6];

export const DISTANCE = { min: 300, max: 1000, step: 50, usual: 400 }; // metres between two gates, as the slider sets them

// Metres between two gates of a course, on average.
export function legLength(course, spread = 1) {
  const g = [[0, 0], ...COURSES[course].gates]; let sum = 0;
  for (let i = 1; i < g.length; i++) sum += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]);
  return sum / (g.length - 1) * spread;
}
const DRAWN = COURSES.reduce((sum, _, i) => sum + legLength(i), 0) / COURSES.length;
export const spreadFor = (metres) => metres / DRAWN; // the courses above, stretched so that the gates are this far apart on average
// One race: a course, where the two wheels stopped (0..4) and how far apart the gates are.
export function makeRace(course, wind, sea, spread = 1) {
  const worst = Math.max(wind, sea), c = COURSES[course], wide = (x) => Math.sign(x) * ((Math.abs(x) - 90) * spread + 90), [u0, u1, c0, c1] = c.bounds;
  return { ...c, gates: c.gates.map(([u, x, dir]) => [u * spread, x * spread, dir]), bounds: [u0, wide(u1), Math.min(c0, wide(c0)), Math.max(c1, wide(c1))], ...WINDS[wind], gusts: Math.round(WINDS[wind].gusts * .65 * Math.max(1, spread) ** 1.3), sea: SEAS[sea], gust: .5, countdown: 40, spread, greatWave: sea > 1, look: worst < 2 ? 'morning' : worst < 3 ? 'afternoon' : 'storm' };
}
