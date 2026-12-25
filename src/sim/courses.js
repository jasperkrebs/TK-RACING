// Course positions are in metres: u = towards the wind, c = to the right when looking at the wind.
// [u, c, facing] where facing is the direction (degrees, 0 = towards the wind, 90 = right) you pass the gate.
// Every race opens like SailGP: a sprint with the wind from the side to a first "speed gate", then the course winds
// through all directions. start: direction across the line, which lies at 0, 0.
export const GATE_HALF = 28;   // half the width between the posts
export const START_HALF = 62;

export const RACES = [
  { id: 'morning', wind: 8, shift: 0, gust: .4, gusts: 6, sea: .22, countdown: 45, look: 'morning', greatWave: false, start: 95,
    bounds: [-150, 440, -260, 340], gates: [[20, 230, 60], [240, 150, -30], [330, -30, -90], [150, -140, 190], [20, 40, 100], [20, 230, 60], [240, 150, -30], [330, -30, -90], [150, -140, 190], [20, 40, 100]] },
  { id: 'afternoon', wind: 9.4, shift: 3, gust: .4, gusts: 8, sea: .6, countdown: 40, look: 'afternoon', greatWave: true, start: 95,
    bounds: [-150, 490, -260, 470], gates: [[-10, 230, 90], [100, 365, 15], [320, 250, -45], [380, 30, -110], [215, -70, 165], [150, 130, 120], [-10, 230, 90], [100, 365, 15], [320, 250, -45], [380, 30, -110]] },
  { id: 'storm', wind: 10.8, shift: 7, gust: .4, gusts: 9, sea: 1.1, countdown: 40, look: 'storm', greatWave: true, start: 95,
    bounds: [-150, 610, -260, 350], gates: [[-10, 230, 40], [170, 130, 0], [330, 230, 0], [490, 110, -75], [430, -80, 180], [310, 60, 180], [190, -90, 180], [90, 90, 130], [-10, 230, 90], [130, 270, -40], [230, 60, -100]] },
];
