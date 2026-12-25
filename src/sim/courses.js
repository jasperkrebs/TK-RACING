// Course positions are in metres: u = towards the wind, c = to the right when looking at the wind.
// [u, c, facing] where facing is the direction (degrees, 0 = towards the wind, 90 = right) you pass the gate.
// start: direction across the start line, which lies at 0, 0.
export const GATE_HALF = 28;   // half the width between the posts
export const START_HALF = 62;
export const ROUNDS = 3;       // races in a match

const twice = (lap) => [...lap, ...lap];
export const COURSES = [
  // straight into the wind and back with it, twice, like most regattas
  { id: 'updown', start: 0, bounds: [-230, 480, -210, 210], gates: twice([[390, 0, 0], [80, 0, 180]]) },
  // up to the top mark, out to the side mark, back to the bottom mark, twice
  { id: 'triangle', start: 0, bounds: [-230, 480, -210, 340], gates: twice([[380, 0, 60], [215, 230, 180], [80, 0, -60]]) },
  // these two open like SailGP: a sprint with the wind from the side to a first "speed gate"
  { id: 'winding', start: 95, bounds: [-150, 490, -260, 470], gates: [[-10, 230, 90], [100, 365, 15], [320, 250, -45], [380, 30, -110], [215, -70, 165], [150, 130, 120], [-10, 230, 90], [100, 365, 15], [320, 250, -45], [380, 30, -110]] },
  { id: 'slalom', start: 95, bounds: [-150, 610, -260, 350], gates: [[-10, 230, 40], [170, 130, 0], [330, 230, 0], [490, 110, -75], [430, -80, 180], [310, 60, 180], [190, -90, 180], [90, 90, 130], [-10, 230, 90], [130, 270, -40], [230, 60, -100]] },
];
// The five fields of the two wheels, from gentle to extreme. wind in m/s, shift: how far the wind swings (degrees).
export const WINDS = [{ wind: 6.6, shift: 0, gusts: 5 }, { wind: 8, shift: 2, gusts: 6 }, { wind: 9.4, shift: 3, gusts: 8 }, { wind: 10.8, shift: 6, gusts: 9 }, { wind: 12.6, shift: 8, gusts: 10 }];
export const SEAS = [.08, .25, .6, 1.1, 1.6];

// One race: a course and where the two wheels stopped (0..4).
export function makeRace(course, wind, sea) {
  const worst = Math.max(wind, sea);
  return { ...COURSES[course], ...WINDS[wind], sea: SEAS[sea], gust: .4, countdown: 40, greatWave: sea > 1, look: worst < 2 ? 'morning' : worst < 3 ? 'afternoon' : 'storm' };
}
